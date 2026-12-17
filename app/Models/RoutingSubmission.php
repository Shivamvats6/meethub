<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RoutingSubmission extends Model
{
    protected $fillable = ['routing_form_id', 'name', 'email', 'answers', 'outcome', 'outcome_label', 'qualified', 'booking_id', 'contact_id'];

    protected $casts = ['answers' => 'array', 'qualified' => 'boolean'];

    public function form(): BelongsTo
    {
        return $this->belongsTo(RoutingForm::class, 'routing_form_id');
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}
