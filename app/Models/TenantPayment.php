<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantPayment extends Model
{
    protected $connection = 'central';

    protected $fillable = ['tenant_id', 'amount', 'currency', 'paid_on', 'method', 'reference', 'months_added', 'valid_until_after', 'note'];

    protected function casts(): array
    {
        return ['paid_on' => 'date', 'valid_until_after' => 'date', 'amount' => 'float'];
    }
}
