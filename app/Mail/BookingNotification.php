<?php

namespace App\Mail;

use App\Models\Booking;
use App\Models\Setting;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

/**
 * Confirmation / cancellation email for the invitee or the host.
 * (Phase 2 replaces this with editable templates in the workflow builder.)
 */
class BookingNotification extends Mailable
{
    use SerializesModels;

    public function __construct(
        public Booking $booking,
        public string $type,      // confirmed | cancelled
        public string $audience,  // invitee | host
    ) {
    }

    public function build(): static
    {
        $b = $this->booking;
        $app = Setting::get('app_name', config('app.name'));
        $tz = $this->audience === 'invitee' ? $b->invitee_timezone : ($b->host->timezone ?: 'UTC');
        $when = $b->starts_at->copy()->setTimezone($tz)->format('l, F j, Y \a\t g:i A').' ('.$tz.')';

        $subject = match ($this->type) {
            'cancelled' => 'Cancelled: '.$b->eventType->name.' with '.($this->audience === 'invitee' ? $b->host->name : $b->invitee_name),
            default => ($this->audience === 'host' ? 'New booking: ' : 'Confirmed: ').$b->eventType->name.' with '.($this->audience === 'invitee' ? $b->host->name : $b->invitee_name),
        };

        return $this->subject($subject)->view('emails.booking', [
            'booking' => $b,
            'type' => $this->type,
            'audience' => $this->audience,
            'when' => $when,
            'appName' => $app,
            'color' => Setting::get('primary_color', '#DC2626'),
            'manageUrl' => url('/booking/'.$b->uuid.'?token='.$b->cancel_token),
        ]);
    }
}
