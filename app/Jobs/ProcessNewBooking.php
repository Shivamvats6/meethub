<?php

namespace App\Jobs;

use App\Models\Booking;
use App\Services\Meetings\MeetingProviderFactory;
use App\Services\WorkflowRunner;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/**
 * Creates the meeting (Meet / Zoom / Teams / Webex link + calendar entries) and sends the confirmation workflows.
 * Dispatched after the HTTP response so the invitee never waits for the platforms or SMTP.
 */
class ProcessNewBooking implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public function __construct(public int $bookingId)
    {
    }

    public function handle(MeetingProviderFactory $factory, WorkflowRunner $workflows): void
    {
        $booking = Booking::with(['eventType.user', 'host'])->find($this->bookingId);

        if (! $booking || $booking->isCancelled()) {
            return;
        }

        // Idempotent: don't create a second meeting if this job runs twice.
        if (! $booking->meeting_url && ! $booking->meeting_external_id && ! $booking->calendar_refs) {
            try {
                $result = $factory->for($booking->meeting_provider)->create($booking);
                $booking->update([
                    'meeting_url' => $result->url,
                    'meeting_external_id' => $result->externalId,
                    'calendar_refs' => $result->calendarRefs ?: null,
                    'meeting_error' => null,
                ]);
            } catch (\Throwable $e) {
                // Keep the booking; surface the problem to the host and still email the invitee.
                $booking->update(['meeting_error' => mb_substr($e->getMessage(), 0, 500)]);
                report($e);
            }
        }

        $booking = $booking->fresh(['eventType', 'host']);
        $workflows->fire('booking_confirmed', $booking);
        app(\App\Services\GuestNotifier::class)->invite($booking);
        app(\App\Services\GuestNotifier::class)->organizer($booking, 'confirmed');
    }
}
