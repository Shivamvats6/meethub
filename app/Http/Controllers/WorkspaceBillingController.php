<?php

namespace App\Http\Controllers;

use App\Models\EventType;
use App\Models\Plan;
use App\Models\User;
use App\Services\Billing\SubscriptionBilling;
use App\Support\BillingRules;
use App\Support\Platform;
use App\Support\Tenancy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** A workspace's own plan screen: see the plan / trial, pick a plan and pay (Stripe or Razorpay, as set by the platform owner). */
class WorkspaceBillingController extends Controller
{
    /** Admin: current plan, trial, usage and the plans on sale. */
    public function show(): JsonResponse
    {
        $t = Tenancy::current();
        $days = $t->valid_until ? (int) now()->startOfDay()->diffInDays($t->valid_until->copy()->startOfDay(), false) : null;

        return response()->json([
            'live' => SubscriptionBilling::live(),
            'gateway' => SubscriptionBilling::gateway(),
            'is_trial' => (bool) $t->is_trial,
            'valid_until' => $t->valid_until?->format('Y-m-d'),
            'days_left' => $days,
            'period' => $t->billing_period,
            'plan' => $t->plan?->present(),
            'usage' => ['users' => User::count(), 'event_types' => EventType::count()],
            'plans' => SubscriptionBilling::live() ? SubscriptionBilling::plans() : [],
        ]);
    }

    public function checkout(Request $request): JsonResponse
    {
        return $this->startCheckout($request);
    }

    /** No login: an EXPIRED workspace has no usable session, but it must still be able to renew. */
    public function publicPlans(): JsonResponse
    {
        $t = Tenancy::current();

        return response()->json([
            'live' => SubscriptionBilling::live(),
            'workspace' => $t->name,
            'plans' => SubscriptionBilling::live() ? SubscriptionBilling::plans() : [],
        ]);
    }

    public function publicCheckout(Request $request): JsonResponse
    {
        return $this->startCheckout($request);
    }

    /** Live price preview for a coupon code (no order is created). */
    public function coupon(Request $request): JsonResponse
    {
        $d = $request->validate(['plan_id' => 'required|integer', 'period' => 'required|in:'.implode(',', BillingRules::PERIODS), 'coupon' => 'required|string|max:40']);
        $plan = Plan::where('is_active', true)->find($d['plan_id']);
        if (! $plan || ! $plan->priceFor($d['period'])) {
            return response()->json(['message' => 'That plan is not available.'], 422);
        }
        try {
            [$final, $off, $c] = SubscriptionBilling::quote($plan, $d['period'], $d['coupon']);
        } catch (\RuntimeException $e) {
            return response()->json(['valid' => false, 'message' => $e->getMessage()]);
        }

        return response()->json(['valid' => true, 'code' => $c->code, 'final' => $final, 'discount' => $off, 'original' => (float) $plan->priceFor($d['period']), 'currency' => strtoupper($plan->currency)]);
    }

    private function startCheckout(Request $request): JsonResponse
    {
        $d = $request->validate(['plan_id' => 'required|integer', 'period' => 'required|in:'.implode(',', BillingRules::PERIODS), 'coupon' => 'nullable|string|max:40']);
        $t = Tenancy::current();
        $plan = Plan::where('is_active', true)->find($d['plan_id']);

        if (! $plan) {
            return response()->json(['message' => 'That plan is not available.'], 422);
        }

        try {
            $url = app(SubscriptionBilling::class)->checkout($t, $plan, $d['period'], Platform::baseUrl().'/'.$t->slug.'/billing', $d['coupon'] ?? null);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Could not start the payment: '.$e->getMessage()], 422);
        }

        return response()->json(['url' => $url]);
    }
}
