<?php

namespace App\Models;

use App\Support\BillingRules;
use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $connection = 'central';

    protected $fillable = ['code', 'description', 'type', 'value', 'currency', 'max_uses', 'used_count', 'expires_at', 'plan_id', 'is_active'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'expires_at' => 'date', 'value' => 'float'];
    }

    public static function normalize(string $code): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9_-]/', '', trim($code)));
    }

    /** @return array{0: ?self, 1: ?string} [coupon, problem] */
    public static function check(string $code, Plan $plan): array
    {
        $c = self::where('code', self::normalize($code))->first();
        if (! $c || ! $c->is_active) {
            return [null, 'That coupon code is not valid.'];
        }
        if ($c->expires_at && $c->expires_at->lt(now()->startOfDay())) {
            return [null, 'That coupon has expired.'];
        }
        if ($c->max_uses !== null && $c->used_count >= $c->max_uses) {
            return [null, 'That coupon has been fully used.'];
        }
        if ($c->plan_id && $c->plan_id !== $plan->id) {
            return [null, 'That coupon does not apply to this plan.'];
        }
        if ($c->type === 'fixed' && strtoupper((string) $c->currency) !== strtoupper($plan->currency)) {
            return [null, 'That coupon is not valid for this plan\'s currency.'];
        }

        return [$c, null];
    }

    /** @return array{0: float, 1: float} [final, discount] */
    public function apply(float $price): array
    {
        return BillingRules::discounted($this->type, (float) $this->value, $price);
    }
}
