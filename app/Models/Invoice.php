<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Invoice extends Model
{
    protected $fillable = [
        'token', 'number', 'contact_id', 'created_by', 'client_name', 'client_email', 'client_company', 'client_address',
        'status', 'currency', 'issue_date', 'due_date', 'items', 'tax_percent', 'discount', 'subtotal', 'tax_amount', 'gst', 'total',
        'notes', 'sent_at', 'viewed_at', 'paid_at',
    ];

    protected $casts = [
        'items' => 'array', 'gst' => 'array', 'issue_date' => 'date:Y-m-d', 'due_date' => 'date:Y-m-d',
        'tax_percent' => 'float', 'discount' => 'float', 'subtotal' => 'float', 'tax_amount' => 'float', 'total' => 'float',
        'sent_at' => 'datetime', 'viewed_at' => 'datetime', 'paid_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Invoice $i) {
            $i->token ??= Str::random(48);
        });
    }

    public function payments(): HasMany
    {
        return $this->hasMany(InvoicePayment::class)->orderBy('paid_on')->orderBy('id');
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    public function url(): string
    {
        return url('/i/'.$this->token);
    }

    public function paidAmount(): float
    {
        if (array_key_exists('payments_sum_amount', $this->attributes)) {
            return round((float) $this->attributes['payments_sum_amount'], 2);
        }

        return round((float) $this->payments()->sum('amount'), 2);
    }

    public function balance(): float
    {
        return round($this->total - $this->paidAmount(), 2);
    }

    /** Status shown to people: a sent invoice past its due date with money outstanding reads "overdue". */
    public function displayStatus(): string
    {
        if ($this->status === 'sent' && $this->due_date->endOfDay()->isPast() && $this->balance() > 0) {
            return 'overdue';
        }

        return $this->status;
    }
}
