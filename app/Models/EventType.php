<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EventType extends Model
{
    public const LOCATIONS = ['google_meet', 'zoom', 'teams', 'webex', 'custom', 'phone', 'in_person'];

    protected $fillable = [
        'user_id', 'name', 'slug', 'description', 'duration_minutes', 'color', 'locations', 'location_details',
        'buffer_before', 'buffer_after', 'min_notice_minutes', 'max_days_ahead', 'slot_interval',
        'daily_limit', 'weekly_limit', 'is_active', 'kind', 'questions', 'custom_availability',
    ];

    protected $casts = [
        'locations' => 'array',
        'location_details' => 'array',
        'questions' => 'array',
        'custom_availability' => 'array',
        'is_active' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Team members who share a round-robin event type. */
    public function hosts(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'event_type_hosts');
    }

    public function isRoundRobin(): bool
    {
        return $this->kind === 'round_robin';
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function bookingUrl(): string
    {
        return url('/book/'.$this->user->slug.'/'.$this->slug);
    }
}
