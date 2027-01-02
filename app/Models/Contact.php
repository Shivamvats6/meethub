<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Contact extends Model
{
    public const STATUSES = ['new', 'contacted', 'qualified', 'customer', 'lost'];

    protected $fillable = ['name', 'email', 'phone', 'company', 'website', 'status', 'tags', 'notes', 'source', 'last_activity_at'];

    protected $casts = ['tags' => 'array', 'last_activity_at' => 'datetime'];

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function contracts(): HasMany
    {
        return $this->hasMany(Contract::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(RoutingSubmission::class);
    }
}
