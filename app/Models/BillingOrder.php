<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BillingOrder extends Model
{
    protected $connection = 'central';

    protected $fillable = ['tenant_id', 'plan_id', 'period', 'amount', 'currency', 'gateway', 'gateway_ref', 'gateway_payment_id', 'status', 'paid_at', 'coupon_id', 'discount'];

    protected function casts(): array
    {
        return ['paid_at' => 'datetime'];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }
}
