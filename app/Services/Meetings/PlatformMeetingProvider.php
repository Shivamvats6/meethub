<?php

namespace App\Services\Meetings;

use App\Models\Booking;
use App\Services\CalendarSync;
use App\Services\OAuth\OAuthClient;
use RuntimeException;

/** Shared logic for platforms that own a meeting object (Zoom, Webex); calendars get an entry with the join link. */
abstract class PlatformMeetingProvider implements MeetingProvider
{
    public function __construct(protected CalendarSync $sync)
    {
    }

    abstract protected function client(): OAuthClient;

    abstract protected function label(): string;

    public function create(Booking $booking): MeetingResult
    {
        $integration = $booking->host->integration($this->client()->key());

        if (! $integration) {
            throw new RuntimeException($this->label().' is not connected for the host, so no '.$this->label().' link could be created.');
        }

        $meeting = $this->client()->createMeeting($integration, $booking);
        $r = $this->sync->create($booking, $meeting['join_url']);

        return new MeetingResult($meeting['join_url'], $meeting['id'], $r['refs']);
    }

    public function update(Booking $booking): void
    {
        $integration = $booking->host->integration($this->client()->key());

        if ($integration && $booking->meeting_external_id) {
            $this->client()->updateMeeting($integration, $booking->meeting_external_id, $booking);
        }

        $this->sync->update($booking);
    }

    public function cancel(Booking $booking): void
    {
        $integration = $booking->host->integration($this->client()->key());

        try {
            if ($integration && $booking->meeting_external_id) {
                $this->client()->deleteMeeting($integration, $booking->meeting_external_id);
            }
        } finally {
            $this->sync->delete($booking);
        }
    }
}
