<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\BillingOrder;
use App\Models\Plan;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Super admin: the plans customers can buy, and the online orders. */
class PlanController extends Controller
{
    public function index(): JsonResponse
    {
        $counts = Tenant::query()->whereNotNull('plan_id')->selectRaw('plan_id, count(*) c')->groupBy('plan_id')->pluck('c', 'plan_id');

        return response()->json(['plans' => Plan::orderBy('sort')->orderBy('id')->get()->map(fn (Plan $p) => $p->toArray() + ['workspaces' => (int) ($counts[$p->id] ?? 0)])]);
    }

    public function store(Request $request): JsonResponse
    {
        $d = $this->validated($request);
        $d['slug'] = $this->slug($d['name']);

        return response()->json(['plan' => Plan::create($d)], 201);
    }

    public function update(Request $request, Plan $plan): JsonResponse
    {
        $plan->update($this->validated($request));

        return response()->json(['plan' => $plan->refresh()]);
    }

    /** Plans already bought by a workspace are kept (switched off), never deleted, so history stays correct. */
    public function destroy(Plan $plan): JsonResponse
    {
        if (Tenant::where('plan_id', $plan->id)->exists() || BillingOrder::where('plan_id', $plan->id)->exists()) {
            $plan->update(['is_active' => false]);

            return response()->json(['ok' => true, 'deactivated' => true]);
        }
        $plan->delete();

        return response()->json(['ok' => true]);
    }

    public function orders(): JsonResponse
    {
        $rows = BillingOrder::with(['tenant:id,name,slug', 'plan:id,name'])->orderByDesc('id')->limit(200)->get()->map(fn (BillingOrder $o) => [
            'id' => $o->id, 'workspace' => $o->tenant?->name, 'slug' => $o->tenant?->slug, 'plan' => $o->plan?->name,
            'period' => $o->period, 'amount' => (float) $o->amount, 'currency' => $o->currency, 'gateway' => $o->gateway,
            'status' => $o->status, 'paid_at' => $o->paid_at?->toDateTimeString(), 'created_at' => $o->created_at?->toDateTimeString(),
        ]);

        return response()->json(['orders' => $rows]);
    }

    private function validated(Request $request): array
    {
        $d = $request->validate([
            'name' => 'required|string|max:80',
            'description' => 'nullable|string|max:255',
            'currency' => 'required|string|size:3',
            'price_monthly' => 'nullable|numeric|min:0|max:99999999',
            'price_yearly' => 'nullable|numeric|min:0|max:99999999',
            'price_lifetime' => 'nullable|numeric|min:0|max:99999999',
            'max_users' => 'nullable|integer|min:1|max:100000',
            'max_event_types' => 'nullable|integer|min:1|max:100000',
            'features' => 'nullable|string|max:3000',
            'is_active' => 'boolean',
            'is_popular' => 'boolean',
            'sort' => 'nullable|integer|min:0|max:1000',
        ]);
        $d['currency'] = strtoupper($d['currency']);
        foreach (['price_monthly', 'price_yearly', 'price_lifetime'] as $k) {
            if (empty($d[$k])) {
                $d[$k] = null; // 0 / empty = not offered for this period
            }
        }
        $d['sort'] = $d['sort'] ?? 0;

        if (! $d['price_monthly'] && ! $d['price_yearly'] && ! $d['price_lifetime']) {
            abort(response()->json(['message' => 'Set a price for at least one billing period.', 'errors' => ['price_monthly' => ['Set a price for at least one billing period.']]], 422));
        }

        return $d;
    }

    private function slug(string $name): string
    {
        $base = Str::slug($name) ?: 'plan';
        $slug = $base;
        for ($i = 2; Plan::where('slug', $slug)->exists(); $i++) {
            $slug = $base.'-'.$i;
        }

        return $slug;
    }
}
