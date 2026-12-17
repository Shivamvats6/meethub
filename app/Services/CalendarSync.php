<?php

namespace App\Services;

use App\Models\Booking;
use App\Services\OAuth\MicrosoftGraph;
use RuntimeException;

/**
 * Keeps a booking in sync with the host's connected calendars (Google and/or Outlook).
 * Only the first calendar that receives the event invites the guest, so they never get two invitations.
 */
class CalendarSync
{
    public function __construct(private GoogleCalendar $google, private MicrosoftGraph $graph)
    {
    }

    /**
     * @param  string|null  $conference  'google_meet' | 'teams' | null (just add the entry, with $location as text)
     * @return array{url:?string, refs:array<string,string>}
     */
    public function create(Booking $booking, ?string $location = null, ?string $conference = null): array
    {
        $order = $conference === 'teams' ? ['microsoft', 'google'] : ['google', 'microsoft'];
        $url = null;
        $refs = [];

        foreach ($order as $provider) {
            $integration = $booking->host->integration($provider);
            $required = ($conference === 'google_meet' && $provider === 'google') || ($conference === 'teams' && $provider === 'microsoft');

            if (! $integration) {
                if ($required) {
                    throw new RuntimeException($provider === 'google'
                        ? 'Google Calendar is not connected for the host, so no Google Meet link could be created.'
                        : 'Microsoft is not connected for the host, so no Teams link could be created.');
                }
                continue;
            }

            try {
                $invite = empty($refs);

                if ($provider === 'google') {
                    $e = $this->google->createEvent($integration, $booking, $booking->eventType, $conference === 'google_meet', $url ?? $location, $invite);
                    $refs['google'] = $e['id'];
                    if ($conference === 'google_meet') {
                        $url = $e['meet_url'];
                    }
                } else {
                    $e = $this->graph->createEvent($integration, $booking, $booking->eventType, $conference === 'teams', $url ?? $location, $invite);
                    $refs['microsoft'] = $e['id'];
                    if ($conference === 'teams') {
                        $url = $e['join_url'];
                    }
                }
            } catch (\Throwable $e) {
                if ($required) {
                    throw $e;
                }
                report($e); // the booking is still valid if a secondary calendar fails
            }
        }

        return ['url' => $url, 'refs' => $refs];
    }

    public function update(Booking $booking): void
    {
        foreach ($this->refs($booking) as $provider => $id) {
            $integration = $booking->host->integration($provider);
            if (! $integration) {
                continue;
            }
            try {
                $provider === 'google'
                    ? $this->google->updateEvent($integration, $id, $booking)
                    : $this->graph->updateEvent($integration, $id, $booking);
            } catch (\Throwable $e) {
                report($e);
            }
        }
    }

    public function delete(Booking $booking): void
    {
        foreach ($this->refs($booking) as $provider => $id) {
            $integration = $booking->host->integration($provider);
            if (! $integration) {
                continue;
            }
            try {
                $provider === 'google'
                    ? $this->google->deleteEvent($integration, $id)
                    : $this->graph->deleteEvent($integration, $id);
            } catch (\Throwable $e) {
                report($e);
            }
        }
    }

    /** @return array<string,string> */
    private function refs(Booking $booking): array
    {
        $refs = $booking->calendar_refs ?? [];

        // Bookings made in Phase 1 stored the Google event id in meeting_external_id.
        if (! $refs && $booking->meeting_external_id && in_array($booking->meeting_provider, ['google_meet', 'custom', 'phone', 'in_person'], true)) {
            $refs = ['google' => $booking->meeting_external_id];
        }

        return $refs;
    }
}
