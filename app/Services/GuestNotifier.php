<?php

namespace App\Services;

use App\Mail\WorkflowMail;
use App\Models\Booking;
use App\Models\Setting;
use App\Models\Workflow;
use Illuminate\Support\Facades\Mail;

/**
 * Extra attendees added to a booking. They are told about the meeting (and when it moves or is cancelled),
 * but they get no manage link: only the person who booked can reschedule or cancel.
 */
class GuestNotifier
{
    public const MAX_GUESTS = 10;

    /**
     * Clean a raw guest list: valid unique emails, never the booker or the host, at most MAX_GUESTS.
     *
     * @param  array<int, mixed>|null  $raw  strings or ['email' => ..., 'name' => ...]
     * @param  array<int, string>  $exclude  emails that must not appear (booker, host)
     * @return array<int, array{email: string, name: ?string}>
     */
    public static function clean(?array $raw, array $exclude = []): array
    {
        $skip = array_map('strtolower', $exclude);
        $out = [];

        foreach ($raw ?? [] as $g) {
            $email = strtolower(trim(is_array($g) ? (string) ($g['email'] ?? '') : (string) $g));
            $name = is_array($g) && ! empty($g['name']) ? mb_substr(trim((string) $g['name']), 0, 120) : null;

            if (! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 || in_array($email, $skip, true) || isset($out[$email])) {
                continue;
            }

            $out[$email] = ['email' => $email, 'name' => $name];

            if (count($out) >= self::MAX_GUESTS) {
                break;
            }
        }

        return array_values($out);
    }

    /** @return array<int, string> */
    public static function emails(Booking $b): array
    {
        return array_values(array_filter(array_map(fn ($g) => $g['email'] ?? null, $b->guests ?? [])));
    }

    /** "You have been invited" mail. $only limits it to newly added guests. */
    public function invite(Booking $b, ?array $only = null): void
    {
        $this->send($b, $only, 'Invitation: {event} with {host}', "Hi,\n\n{invitee} has invited you to a meeting with {host}.\n\nMeeting: {event}\nWhen: {when}\nWhere: {where}\n\nThis invitation is view-only: only {invitee} can reschedule or cancel the meeting. If the plan changes you will get an email.\n\n{app}");
    }

    public function rescheduled(Booking $b): void
    {
        $this->send($b, null, 'Moved: {event} with {host}', "Hi,\n\nThe meeting {invitee} invited you to has a new time.\n\nMeeting: {event}\nNew time: {when}\nWhere: {where}\n\n{app}");
    }

    public function cancelled(Booking $b): void
    {
        $this->send($b, null, 'Cancelled: {event} with {host}', "Hi,\n\nThe meeting {event} with {host} on {when} was cancelled.\n\n{app}");
    }

    /**
     * Safety net so the organizer (host) always gets an email about a booking they own, also when they booked it
     * themselves from the dashboard. Skipped when an active "(host)" email workflow already covers this event,
     * because that workflow sends the organizer mail and a second one would be a duplicate.
     *
     * @param  string  $kind  confirmed | rescheduled | cancelled
     */
    public function organizer(Booking $b, string $kind): void
    {
        $trigger = ['confirmed' => 'booking_confirmed', 'rescheduled' => 'booking_rescheduled', 'cancelled' => 'booking_cancelled'][$kind] ?? null;
        $b->loadMissing(['eventType', 'host']);

        if (! $trigger || ! $b->host?->email || ! Setting::mailReady()) {
            return;
        }

        $covered = Workflow::where('trigger', $trigger)->where('audience', 'host')->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('channel')->orWhere('channel', '!=', 'sms'))
            ->where(fn ($q) => $q->whereNull('event_type_id')->orWhere('event_type_id', $b->event_type_id))
            ->exists();

        if ($covered) {
            return;
        }

        $d = WorkflowRunner::mergeData($b, 'host'); // times in the organizer's time zone
        $map = [
            '{event}' => $d['event_name'], '{invitee}' => $d['invitee_name'], '{email}' => $d['invitee_email'],
            '{when}' => $d['datetime'], '{where}' => $d['location'], '{notes}' => $d['notes'], '{reason}' => $d['cancel_reason'], '{app}' => $d['app_name'],
        ];

        [$subject, $body] = match ($kind) {
            'confirmed' => ['New booking: {event} with {invitee}', "Your meeting is booked.\n\nMeeting: {event}\nWith: {invitee} ({email})\nWhen: {when}\nWhere: {where}\nNotes: {notes}\n\n{app}"],
            'rescheduled' => ['Rescheduled: {event} with {invitee}', "A meeting has a new time.\n\nMeeting: {event}\nWith: {invitee} ({email})\nNew time: {when}\nWhere: {where}\n\n{app}"],
            default => ['Cancelled: {event} with {invitee}', "A meeting was cancelled.\n\nMeeting: {event}\nWith: {invitee} ({email})\nWas: {when}\n{reason}\n\n{app}"],
        };

        try {
            Mail::to($b->host->email)->send(new WorkflowMail(
                strtr($subject, $map), strtr($body, $map),
                replyAddress: $b->invitee_email, replyLabel: $b->invitee_name, // reply goes straight to the guest
                ics: WorkflowRunner::ics($b, $kind === 'cancelled' ? 'CANCEL' : 'PUBLISH', 'host'),
                icsMethod: $kind === 'cancelled' ? 'CANCEL' : 'PUBLISH',
            ));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    private function send(Booking $b, ?array $only, string $subject, string $body): void
    {
        $emails = self::emails($b);
        if ($only !== null) {
            $emails = array_values(array_intersect($emails, array_map('strtolower', $only)));
        }

        if (! $emails || ! Setting::mailReady()) {
            return;
        }

        $b->loadMissing(['eventType', 'host']);
        $d = WorkflowRunner::mergeData($b, 'invitee'); // times in the booker's time zone
        $map = [
            '{event}' => $d['event_name'], '{host}' => $d['host_name'], '{invitee}' => $d['invitee_name'],
            '{when}' => $d['datetime'], '{where}' => $d['location'], '{app}' => $d['app_name'],
        ];

        foreach ($emails as $to) {
            try {
                Mail::to($to)->send(new WorkflowMail(
                    strtr($subject, $map), strtr($body, $map),
                    senderName: $b->host->name, replyAddress: $b->host->email, replyLabel: $b->host->name,
                    ics: WorkflowRunner::ics($b, str_starts_with($subject, 'Cancelled') ? 'CANCEL' : 'PUBLISH', 'invitee'),
                    icsMethod: str_starts_with($subject, 'Cancelled') ? 'CANCEL' : 'PUBLISH',
                ));
            } catch (\Throwable $e) {
                report($e);
            }
        }
    }
}
