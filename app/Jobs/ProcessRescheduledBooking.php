<?php

namespace App\Jobs;

use App\Models\Booking;
use App\Services\Meetings\MeetingProviderFactory;
use App\Services\WorkflowRunner;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/** Moves the meeting / calendar entries to the new time and sends the "rescheduled" workflows. */
class ProcessRescheduledBooking implements ShouldQueue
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

        try {
            $factory->for($booking->meeting_provider)->update($booking);
            $booking->update(['meeting_error' => null]);
        } catch (\Throwable $e) {
            $booking->update(['meeting_error' => mb_substr('Could not move the meeting to the new time: '.$e->getMessage(), 0, 500)]);
            report($e);
        }

        \App\Services\AvailabilityService::bustBusy($booking->host_id); // Google/Outlook event moved: re-read free/busy
        $booking = $booking->fresh(['eventType', 'host']);
        $workflows->fire('booking_rescheduled', $booking);
        app(\App\Services\GuestNotifier::class)->rescheduled($booking);
        app(\App\Services\GuestNotifier::class)->organizer($booking, 'rescheduled');
    }
}
