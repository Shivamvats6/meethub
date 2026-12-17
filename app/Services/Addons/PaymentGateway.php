<?php

namespace App\Services\Addons;

use App\Models\Invoice;
use App\Support\Addons;
use App\Support\GatewaySupport;
use Illuminate\Support\Facades\Http;

/** Creates a hosted payment page (Stripe Checkout or a Razorpay Payment Link) for an invoice's remaining balance. */
class PaymentGateway
{
    public static function provider(): ?string
    {
        return Addons::enabled('payments') ? Addons::get('payments', 'provider', 'stripe') : null;
    }

    /** @return string URL to send the client to */
    public function checkoutUrl(Invoice $invoice, string $returnUrl): string
    {
        $invoice->loadSum('payments', 'amount');
        $minor = GatewaySupport::minorUnits($invoice->balance(), $invoice->currency);

        if ($minor <= 0) {
            throw new \RuntimeException('Nothing is due on this invoice.');
        }

        return self::provider() === 'razorpay'
            ? $this->razorpay($invoice, $minor, $returnUrl)
            : $this->stripe($invoice, $minor, $returnUrl);
    }

    private function stripe(Invoice $invoice, int $minor, string $returnUrl): string
    {
        $res = Http::withToken((string) Addons::get('payments', 'stripe_secret'))->asForm()->timeout(30)
            ->post('https://api.stripe.com/v1/checkout/sessions', [
                'mode' => 'payment',
                'success_url' => $returnUrl.'?paid=1',
                'cancel_url' => $returnUrl,
                'customer_email' => $invoice->client_email,
                'client_reference_id' => (string) $invoice->id,
                'metadata' => ['invoice_id' => (string) $invoice->id],
                'payment_intent_data' => ['metadata' => ['invoice_id' => (string) $invoice->id]],
                'line_items' => [[
                    'quantity' => 1,
                    'price_data' => [
                        'currency' => strtolower($invoice->currency),
                        'unit_amount' => $minor,
                        'product_data' => ['name' => 'Invoice '.$invoice->number],
                    ],
                ]],
            ]);

        if (! $res->successful() || ! $res->json('url')) {
            throw new \RuntimeException($res->json('error.message') ?: 'Stripe did not create a payment page ('.$res->status().').');
        }

        return $res->json('url');
    }

    private function razorpay(Invoice $invoice, int $minor, string $returnUrl): string
    {
        $res = Http::withBasicAuth((string) Addons::get('payments', 'razorpay_key_id'), (string) Addons::get('payments', 'razorpay_key_secret'))
            ->acceptJson()->timeout(30)
            ->post('https://api.razorpay.com/v1/payment_links', [
                'amount' => $minor,
                'currency' => strtoupper($invoice->currency),
                'accept_partial' => false,
                'reference_id' => $invoice->number.'-'.time(),
                'description' => 'Invoice '.$invoice->number,
                'customer' => ['name' => $invoice->client_name, 'email' => $invoice->client_email],
                'notify' => ['sms' => false, 'email' => false],
                'reminder_enable' => false,
                'notes' => ['invoice_id' => (string) $invoice->id],
                'callback_url' => $returnUrl.'?paid=1',
                'callback_method' => 'get',
            ]);

        if (! $res->successful() || ! $res->json('short_url')) {
            throw new \RuntimeException($res->json('error.description') ?: 'Razorpay did not create a payment link ('.$res->status().').');
        }

        return $res->json('short_url');
    }

    /** Quick credential check used by the "Test connection" button. */
    public function test(): string
    {
        if (Addons::get('payments', 'provider', 'stripe') === 'razorpay') {
            $res = Http::withBasicAuth((string) Addons::get('payments', 'razorpay_key_id'), (string) Addons::get('payments', 'razorpay_key_secret'))->acceptJson()->timeout(20)->get('https://api.razorpay.com/v1/payments', ['count' => 1]);
        } else {
            $res = Http::withToken((string) Addons::get('payments', 'stripe_secret'))->acceptJson()->timeout(20)->get('https://api.stripe.com/v1/balance');
        }

        if (! $res->successful()) {
            throw new \RuntimeException($res->json('error.message') ?: $res->json('error.description') ?: 'The gateway rejected these keys ('.$res->status().').');
        }

        return 'Keys accepted.';
    }
}
