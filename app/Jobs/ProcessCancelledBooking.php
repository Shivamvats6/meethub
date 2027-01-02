<?php

namespace App\Jobs;

use App\Models\Booking;
use App\Services\Meetings\MeetingProviderFactory;
use App\Services\WorkflowRunner;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/** Removes the meeting / calendar entries and sends the cancellation workflows. */
class ProcessCancelledBooking implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public function __construct(public int $bookingId)
    {
    }

    public function handle(MeetingProviderFactory $factory, WorkflowRunner $workflows): void
    {
        $booking = Booking::with(['eventType.user', 'host'])->find($this->bookingId);

        if (! $booking) {
            return;
        }

        try {
            $factory->for($booking->meeting_provider)->cancel($booking);
        } catch (\Throwable $e) {
            report($e);
        }

        \App\Services\AvailabilityService::bustBusy($booking->host_id); // Google/Outlook event moved: re-read free/busy
        $workflows->fire('booking_cancelled', $booking);
        app(\App\Services\GuestNotifier::class)->cancelled($booking);
        app(\App\Services\GuestNotifier::class)->organizer($booking, 'cancelled');
    }
}
