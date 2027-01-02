<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Booking extends Model
{
    protected $fillable = [
        'uuid', 'event_type_id', 'host_id', 'starts_at', 'ends_at',
        'invitee_name', 'invitee_email', 'invitee_timezone', 'notes', 'answers',
        'status', 'cancelled_by', 'cancel_reason',
        'meeting_provider', 'meeting_url', 'meeting_external_id', 'meeting_error',
        'cancel_token', 'utm_source', 'utm_medium', 'utm_campaign',
        'calendar_refs', 'reschedule_count', 'contact_id', 'invitee_phone', 'invitee_company', 'invitee_website', 'guests',
    ];

    protected $casts = [
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
        'answers' => 'array',
        'calendar_refs' => 'array',
        'guests' => 'array',
    ];

    public function eventType(): BelongsTo
    {
        return $this->belongsTo(EventType::class);
    }

    public function host(): BelongsTo
    {
        return $this->belongsTo(User::class, 'host_id');
    }

    public function manageUrl(): string
    {
        return url('/booking/'.$this->uuid.'?token='.$this->cancel_token);
    }

    public function isCancelled(): bool
    {
        return $this->status === 'cancelled';
    }
}
