<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Workflow extends Model
{
    public const TRIGGERS = ['booking_confirmed', 'booking_rescheduled', 'booking_cancelled', 'before_meeting', 'after_meeting', 'no_show'];
    public const TIMED = ['before_meeting', 'after_meeting'];

    protected $fillable = ['name', 'channel', 'trigger', 'offset_minutes', 'audience', 'event_type_id', 'subject', 'body', 'is_active'];

    protected $casts = ['is_active' => 'boolean', 'offset_minutes' => 'integer'];

    public function eventType(): BelongsTo
    {
        return $this->belongsTo(EventType::class);
    }

    public function isTimed(): bool
    {
        return in_array($this->trigger, self::TIMED, true);
    }
}
