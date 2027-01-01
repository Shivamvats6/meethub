<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\TenantPayment;
use Illuminate\Http\JsonResponse;

class SuperDashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $today = now()->startOfDay();
        $all = Tenant::all();

        $state = fn (Tenant $t) => $t->status === Tenant::PROVISIONING ? 'provisioning' : ($t->blockedReason() ?? 'active');
        $counts = ['total' => $all->count(), 'active' => 0, 'suspended' => 0, 'expired' => 0, 'provisioning' => 0];
        foreach ($all as $t) {
            $counts[$state($t)]++;
        }

        $expiring = $all->filter(fn (Tenant $t) => $t->status === Tenant::ACTIVE && $t->valid_until
                && $t->valid_until->gte($today) && $t->valid_until->lte($today->copy()->addDays(14)))
            ->sortBy('valid_until')->take(10)->values()
            ->map(fn (Tenant $t) => $this->row($t, $state($t)));

        $paid = TenantPayment::where('paid_on', '>=', $today->copy()->subDays(30))
            ->selectRaw('currency, sum(amount) as total')->groupBy('currency')->pluck('total', 'currency');

        $recentPayments = TenantPayment::orderByDesc('paid_on')->orderByDesc('id')->limit(8)->get()->map(function ($p) use ($all) {
            $t = $all->firstWhere('id', $p->tenant_id);

            return [
                'id' => $p->id, 'tenant_name' => $t?->name, 'tenant_slug' => $t?->slug,
                'amount' => $p->amount, 'currency' => $p->currency, 'paid_on' => $p->paid_on?->format('Y-m-d'),
                'months_added' => $p->months_added,
            ];
        });

        return response()->json([
            'counts' => $counts,
            'expiring' => $expiring,
            'received_30d' => $paid,
            'recent_payments' => $recentPayments,
            'revenue' => $this->revenue($all, $today),
            'newest' => $all->sortByDesc('id')->take(5)->values()->map(fn (Tenant $t) => $this->row($t, $state($t))),
        ]);
    }

    /** @return array<string, mixed> */
    private function row(Tenant $t, string $state): array
    {
        return [
            'id' => $t->id, 'slug' => $t->slug, 'name' => $t->name, 'state' => $state,
            'valid_until' => $t->valid_until?->format('Y-m-d'),
        ];
    }

    /** Money and growth numbers, per currency (mixed currencies are never added together). */
    private function revenue($all, $today): array
    {
        $payments = TenantPayment::where('paid_on', '>=', $today->copy()->subDays(60))->get();
        $days = collect(range(29, 0))->map(fn ($i) => $today->copy()->subDays($i)->format('Y-m-d'));
        $currencies = TenantPayment::distinct()->pluck('currency')->filter()->values();

        $money = [];
        foreach ($currencies as $cur) {
            $p = $payments->where('currency', $cur);
            $cut = $today->copy()->subDays(30);
            $cur30 = (float) $p->filter(fn ($x) => $x->paid_on->gte($cut))->sum('amount');
            $prev30 = (float) $p->filter(fn ($x) => $x->paid_on->lt($cut))->sum('amount');
            $byDay = $p->groupBy(fn ($x) => $x->paid_on->format('Y-m-d'))->map(fn ($g) => (float) $g->sum('amount'));

            // MRR: every paying, running customer's latest payment, spread over the months it covered. Lifetime deals are not recurring.
            $mrr = 0.0;
            foreach ($all as $t) {
                if ($t->is_trial || $t->status === 'suspended' || $t->billing_period === 'lifetime' || ! $t->valid_until || $t->valid_until->lt($today)) {
                    continue;
                }
                $last = TenantPayment::where('tenant_id', $t->id)->where('currency', $cur)->orderByDesc('paid_on')->orderByDesc('id')->first();
                if ($last) {
                    $mrr += \App\Support\BillingRules::monthlyValue((float) $last->amount, (int) $last->months_added);
                }
            }

            $money[] = [
                'currency' => $cur, 'mrr' => round($mrr, 2), 'arr' => round($mrr * 12, 2),
                'revenue_30d' => round($cur30, 2), 'revenue_prev_30d' => round($prev30, 2),
                'series' => $days->map(fn ($d) => round((float) ($byDay[$d] ?? 0), 2))->all(),
            ];
        }

        $everPaid = TenantPayment::distinct()->pluck('tenant_id')->flip();
        $recent = $all->filter(fn ($t) => $t->created_at && $t->created_at->gte($today->copy()->subDays(90)));
        $convertedN = $recent->filter(fn ($t) => isset($everPaid[$t->id]))->count();
        $churned = $all->filter(fn ($t) => isset($everPaid[$t->id]) && ! $t->is_trial && $t->valid_until
            && $t->valid_until->lt($today) && $t->valid_until->gte($today->copy()->subDays(30)) && $t->billing_period !== 'lifetime')->count();
        $payingNow = $all->filter(fn ($t) => isset($everPaid[$t->id]) && ! $t->is_trial && $t->status !== 'suspended' && (! $t->valid_until || $t->valid_until->gte($today)))->count();
        $signupsByDay = $all->groupBy(fn ($t) => $t->created_at?->format('Y-m-d'))->map->count();
        $plans = \App\Models\Plan::pluck('name', 'id');

        return [
            'money' => $money,
            'signups' => $days->map(fn ($d) => (int) ($signupsByDay[$d] ?? 0))->all(),
            'days' => $days->all(),
            'trials_active' => $all->filter(fn ($t) => $t->is_trial && $t->valid_until && $t->valid_until->gte($today))->count(),
            'trials_ending_7d' => $all->filter(fn ($t) => $t->is_trial && $t->valid_until && $t->valid_until->between($today, $today->copy()->addDays(7)))->count(),
            'paying' => $payingNow,
            'conversion_pct' => $recent->count() ? round($convertedN * 100 / $recent->count(), 1) : null,
            'churned_30d' => $churned,
            'churn_pct' => ($churned + $payingNow) ? round($churned * 100 / ($churned + $payingNow), 1) : null,
            'by_plan' => $all->groupBy('plan_id')->map(fn ($g, $id) => ['plan' => $id ? ($plans[$id] ?? 'Plan #'.$id) : 'No plan', 'customers' => $g->count()])->values()->all(),
        ];
    }
}
