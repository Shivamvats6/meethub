<?php

namespace App\Support;

use App\Services\Billing\SubscriptionBilling;
use Illuminate\Http\JsonResponse;

/** Plan limits (users, event types). Only enforced once billing is live and the workspace is on a plan. */
class PlanLimits
{
    /** @return JsonResponse|null  a 402 response when the limit is reached, else null */
    public static function guard(string $what, int $currentCount): ?JsonResponse
    {
        try {
            $tenant = Tenancy::current();
            if (! $tenant || ! SubscriptionBilling::live() || ! $tenant->plan) {
                return null;
            }

            $limit = $what === 'users' ? $tenant->plan->max_users : $tenant->plan->max_event_types;

            if (BillingRules::withinLimit($limit, $currentCount)) {
                return null;
            }

            $label = $what === 'users' ? 'team members' : 'event types';

            return response()->json([
                'message' => "Your {$tenant->plan->name} plan allows {$limit} {$label}. Upgrade your plan to add more.",
                'code' => 'plan_limit',
            ], 402);
        } catch (\Throwable $e) {
            return null; // never block work because of a billing hiccup
        }
    }
}
