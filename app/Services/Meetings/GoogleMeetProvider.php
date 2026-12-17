<?php

namespace App\Services\Meetings;

use App\Models\Booking;
use App\Services\CalendarSync;

class GoogleMeetProvider implements MeetingProvider
{
    public function __construct(private CalendarSync $sync)
    {
    }

    public function create(Booking $booking): MeetingResult
    {
        $r = $this->sync->create($booking, null, 'google_meet');

        return new MeetingResult($r['url'], $r['refs']['google'] ?? null, $r['refs']);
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
