<?php

namespace App\Services\Meetings;

use App\Models\Booking;
use App\Services\CalendarSync;

/** Microsoft Teams link, created as an Outlook calendar event with an online meeting. */
class TeamsProvider implements MeetingProvider
{
    public function __construct(private CalendarSync $sync)
    {
    }

    public function create(Booking $booking): MeetingResult
    {
        $r = $this->sync->create($booking, null, 'teams');

        return new MeetingResult($r['url'], $r['refs']['microsoft'] ?? null, $r['refs']);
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
