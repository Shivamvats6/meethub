<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class InvoicePayment extends Model
{
    protected $fillable = ['invoice_id', 'amount', 'paid_on', 'method', 'note'];

    protected $casts = ['paid_on' => 'date:Y-m-d', 'amount' => 'float'];
}
