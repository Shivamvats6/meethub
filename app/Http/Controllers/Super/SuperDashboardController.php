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
}
