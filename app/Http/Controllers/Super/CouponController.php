<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\AdminAudit;
use App\Models\Coupon;
use App\Models\Plan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class CouponController extends Controller
{
    public function index(): JsonResponse
    {
        $plans = Plan::pluck('name', 'id');

        return response()->json(['coupons' => Coupon::orderByDesc('id')->get()->map(fn (Coupon $c) => $c->toArray() + [
            'plan' => $c->plan_id ? ($plans[$c->plan_id] ?? null) : null,
            'expires_at' => $c->expires_at?->format('Y-m-d'),
        ])]);
    }

    public function store(Request $request): JsonResponse
    {
        $d = $this->validated($request);
        $d['code'] = Coupon::normalize($d['code']);
        if ($d['code'] === '' || Coupon::where('code', $d['code'])->exists()) {
            throw ValidationException::withMessages(['code' => 'That code is empty or already exists.']);
        }
        $c = Coupon::create($d);
        AdminAudit::record('coupon.create', null, $c->code);

        return response()->json(['coupon' => $c], 201);
    }

    public function update(Request $request, Coupon $coupon): JsonResponse
    {
        $d = $this->validated($request);
        unset($d['code']); // a code never changes once customers may have it
        $coupon->update($d);
        AdminAudit::record('coupon.update', null, $coupon->code);

        return response()->json(['coupon' => $coupon]);
    }

    public function destroy(Coupon $coupon): JsonResponse
    {
        AdminAudit::record('coupon.delete', null, $coupon->code);
        $coupon->used_count > 0 ? $coupon->update(['is_active' => false]) : $coupon->delete();

        return response()->json(['ok' => true]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $d = $request->validate([
            'code' => 'required|string|max:40',
            'description' => 'nullable|string|max:160',
            'type' => 'required|in:percent,fixed',
            'value' => 'required|numeric|min:0.01|max:99999999',
            'currency' => 'nullable|string|size:3',
            'max_uses' => 'nullable|integer|min:1',
            'expires_at' => 'nullable|date',
            'plan_id' => 'nullable|integer|exists:central.plans,id',
            'is_active' => 'boolean',
        ]);
        if ($d['type'] === 'percent' && $d['value'] > 100) {
            throw ValidationException::withMessages(['value' => 'A percentage cannot be more than 100.']);
        }
        if ($d['type'] === 'fixed' && empty($d['currency'])) {
            throw ValidationException::withMessages(['currency' => 'Choose the currency for a fixed discount.']);
        }
        $d['currency'] = $d['type'] === 'fixed' ? strtoupper($d['currency']) : null;

        return $d;
    }
}
