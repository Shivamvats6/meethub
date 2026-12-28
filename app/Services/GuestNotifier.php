<?php

namespace App\Services;

use App\Mail\WorkflowMail;
use App\Models\Booking;
use App\Models\Setting;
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
                Mail::to($to)->send(new WorkflowMail(strtr($subject, $map), strtr($body, $map)));
            } catch (\Throwable $e) {
                report($e);
            }
        }
    }
}
