<?php

namespace App\Services\Billing;

use App\Models\BillingOrder;
use App\Models\Plan;
use App\Models\PlatformSetting;
use App\Models\Tenant;
use App\Models\TenantPayment;
use App\Support\BillingRules;
use App\Support\GatewaySupport;
use App\Support\Platform;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * Platform subscription billing: customers pay the platform owner (Stripe OR Razorpay, whichever the super admin
 * switched on) for a plan, monthly / yearly / one-time (lifetime). A paid order extends the workspace's "valid until".
 */
class SubscriptionBilling
{
    /** The active gateway, or null when it is not chosen or its keys are missing. */
    public static function gateway(): ?string
    {
        $g = (string) PlatformSetting::get('billing_gateway', '');

        if ($g === 'stripe' && PlatformSetting::get('stripe_secret')) {
            return 'stripe';
        }
        if ($g === 'razorpay' && PlatformSetting::get('razorpay_key_id') && PlatformSetting::get('razorpay_key_secret')) {
            return 'razorpay';
        }

        return null;
    }

    /** "The SaaS has started": a gateway works AND at least one plan is on sale. Until then workspaces behave as before. */
    public static function live(): bool
    {
        try {
            return self::gateway() !== null && Plan::where('is_active', true)->exists();
        } catch (\Throwable $e) {
            return false; // billing tables not migrated yet
        }
    }

    public static function trialDays(): int
    {
        return max(1, (int) PlatformSetting::get('trial_days', 14));
    }

    /** @return array<int, array<string, mixed>> */
    public static function plans(): array
    {
        return Plan::where('is_active', true)->orderBy('sort')->orderBy('id')->get()->map(fn (Plan $p) => $p->present())->all();
    }

    public function startTrial(Tenant $tenant, ?int $planId = null): void
    {
        $first = ($planId ? Plan::where('is_active', true)->find($planId) : null)
            ?? Plan::where('is_active', true)->orderBy('sort')->orderBy('id')->first();
        $tenant->update([
            'plan_id' => $first?->id, 'is_trial' => true, 'billing_period' => null,
            'valid_until' => BillingRules::trialEnd(now()->format('Y-m-d'), self::trialDays()),
        ]);
    }

    /** Creates the order and the hosted payment page. @return string URL to send the customer to */
    /** Price for a plan + period after an optional coupon. @return array{0: float, 1: float, 2: ?\App\Models\Coupon} [final, discount, coupon] */
    public static function quote(Plan $plan, string $period, ?string $code): array
    {
        $price = (float) $plan->priceFor($period);
        if (! $code || trim($code) === '') {
            return [$price, 0.0, null];
        }
        [$c, $problem] = \App\Models\Coupon::check($code, $plan);
        if (! $c) {
            throw new \RuntimeException($problem ?? 'That coupon code is not valid.');
        }
        [$final, $off] = $c->apply($price);

        return [$final, $off, $c];
    }

    public function checkout(Tenant $tenant, Plan $plan, string $period, string $returnUrl, ?string $coupon = null): string
    {
        $gateway = self::gateway();
        $price = $plan->priceFor($period);

        if (! $gateway) {
            throw new \RuntimeException('Online payments are not switched on yet.');
        }
        if (! in_array($period, BillingRules::PERIODS, true) || ! $plan->is_active || ! $price || $price <= 0) {
            throw new \RuntimeException('That plan or billing period is not available.');
        }

        [$final, $off, $cp] = self::quote($plan, $period, $coupon);
        $order = BillingOrder::create([
            'tenant_id' => $tenant->id, 'plan_id' => $plan->id, 'period' => $period,
            'amount' => $final, 'currency' => strtoupper($plan->currency), 'gateway' => $gateway, 'status' => 'pending',
            'coupon_id' => $cp?->id, 'discount' => $off,
        ]);

        if ($final <= 0) { // a 100% coupon: nothing to charge, activate straight away
            $this->settle($order->id, 'coupon-'.($cp?->code ?? 'free'), 0, true);

            return $returnUrl.'?paid=1';
        }
        $minor = GatewaySupport::minorUnits($final, $plan->currency);
        $title = $plan->name.' plan - '.BillingRules::periodLabel($period).' ('.Platform::name().')';

        $url = $gateway === 'razorpay'
            ? $this->razorpay($order, $tenant, $minor, $title, $returnUrl)
            : $this->stripe($order, $tenant, $minor, $title, $returnUrl);

        return $url;
    }

    private function stripe(BillingOrder $order, Tenant $tenant, int $minor, string $title, string $returnUrl): string
    {
        $res = Http::withToken((string) PlatformSetting::get('stripe_secret'))->asForm()->timeout(30)
            ->post('https://api.stripe.com/v1/checkout/sessions', [
                'mode' => 'payment',
                'success_url' => $returnUrl.'?paid=1',
                'cancel_url' => $returnUrl,
                'customer_email' => $tenant->contact_email ?: null,
                'client_reference_id' => 'order-'.$order->id,
                'metadata' => ['order_id' => (string) $order->id],
                'payment_intent_data' => ['metadata' => ['order_id' => (string) $order->id]],
                'line_items' => [[
                    'quantity' => 1,
                    'price_data' => ['currency' => strtolower($order->currency), 'unit_amount' => $minor, 'product_data' => ['name' => $title]],
                ]],
            ]);

        if (! $res->successful() || empty($res->json('url'))) {
            throw new \RuntimeException((string) ($res->json('error.message') ?: 'Stripe refused the request.'));
        }

        $order->update(['gateway_ref' => (string) $res->json('id')]);

        return (string) $res->json('url');
    }

    private function razorpay(BillingOrder $order, Tenant $tenant, int $minor, string $title, string $returnUrl): string
    {
        $res = Http::withBasicAuth((string) PlatformSetting::get('razorpay_key_id'), (string) PlatformSetting::get('razorpay_key_secret'))
            ->timeout(30)->post('https://api.razorpay.com/v1/payment_links', array_filter([
                'amount' => $minor,
                'currency' => $order->currency,
                'description' => $title,
                'reference_id' => 'order-'.$order->id.'-'.substr(md5((string) microtime(true)), 0, 6),
                'customer' => array_filter(['name' => $tenant->contact_name ?: $tenant->name, 'email' => $tenant->contact_email]),
                'notify' => ['email' => false, 'sms' => false],
                'notes' => ['order_id' => (string) $order->id],
                'callback_url' => $returnUrl.'?paid=1',
                'callback_method' => 'get',
            ]));

        if (! $res->successful() || empty($res->json('short_url'))) {
            throw new \RuntimeException((string) ($res->json('error.description') ?: 'Razorpay refused the request.'));
        }

        $order->update(['gateway_ref' => (string) $res->json('id')]);

        return (string) $res->json('short_url');
    }

    /**
     * Called by the gateway webhooks when money has arrived. Safe to call twice for the same payment.
     *
     * @return bool true when the workspace was extended now
     */
    public function settle(int $orderId, string $paymentId, int $paidMinor, bool $free = false): bool
    {
        return DB::connection('central')->transaction(function () use ($orderId, $paymentId, $paidMinor, $free) {
            $order = BillingOrder::lockForUpdate()->find($orderId);

            if (! $order || $order->status === 'paid') {
                return false;
            }
            if (! $free && ! BillingRules::paidEnough($paidMinor, GatewaySupport::minorUnits((float) $order->amount, $order->currency))) {
                report(new \RuntimeException("Billing order {$order->id}: gateway reported {$paidMinor}, expected more."));

                return false;
            }

            $tenant = Tenant::lockForUpdate()->find($order->tenant_id);
            if (! $tenant) {
                return false;
            }

            $today = now()->format('Y-m-d');
            $until = BillingRules::validUntilAfter($order->period, $tenant->valid_until?->format('Y-m-d'), $today, (bool) $tenant->is_trial);

            $tenant->update([
                'plan_id' => $order->plan_id, 'billing_period' => $order->period, 'is_trial' => false, 'valid_until' => $until,
                // a workspace the owner suspended by hand stays suspended; only an expired one comes back
                'status' => $tenant->status === 'suspended' ? 'suspended' : 'active',
            ]);

            TenantPayment::create([
                'tenant_id' => $tenant->id, 'amount' => $order->amount, 'currency' => $order->currency, 'paid_on' => $today,
                'method' => ucfirst($order->gateway), 'reference' => $paymentId,
                'months_added' => BillingRules::months($order->period), 'valid_until_after' => $until,
                'note' => 'Online: '.($order->plan?->name ?? 'plan').' ('.BillingRules::periodLabel($order->period).')',
            ]);

            $order->update(['status' => 'paid', 'paid_at' => now(), 'gateway_payment_id' => $paymentId]);
            if ($order->coupon_id) {
                \App\Models\Coupon::where('id', $order->coupon_id)->increment('used_count');
            }

            return true;
        });
    }
}
