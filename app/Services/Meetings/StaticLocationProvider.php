<?php

namespace App\Services\Meetings;

use App\Models\Booking;
use App\Services\CalendarSync;

/**
 * Locations that need no platform API: a custom link, a phone call or an in-person address.
 * The booking is still added to any connected calendar (Google / Outlook).
 */
class StaticLocationProvider implements MeetingProvider
{
    public function __construct(private CalendarSync $sync)
    {
    }

    public function create(Booking $booking): MeetingResult
    {
        $details = $booking->eventType->location_details ?? [];

        $text = match ($booking->meeting_provider) {
            'custom' => $details['custom_url'] ?? null,
            'phone' => $details['phone'] ?? null,
            'in_person' => $details['address'] ?? null,
            default => null,
        };

        $r = $this->sync->create($booking, $text);

        return new MeetingResult($text, null, $r['refs']);
    }

    public function update(Booking $booking): void
    {
        $this->sync->update($booking);
    }

    public function cancel(Booking $booking): void
    {
        $this->sync->delete($booking);
    }
}
