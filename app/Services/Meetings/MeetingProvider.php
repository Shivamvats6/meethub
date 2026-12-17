<?php

namespace App\Services\Meetings;

use App\Models\Booking;

/** One class per meeting platform (Strategy pattern); registered in MeetingProviderFactory. */
interface MeetingProvider
{
    /** Create the meeting (and calendar entries) for a confirmed booking. */
    public function create(Booking $booking): MeetingResult;

    /** Move the meeting / calendar entries to the booking's new time. */
    public function update(Booking $booking): void;

    /** Remove the meeting / calendar entries when a booking is cancelled. */
    public function cancel(Booking $booking): void;
}
