<?php

namespace App\Services;

use App\Mail\WorkflowMail;
use App\Models\Booking;
use App\Models\Setting;
use App\Models\Workflow;
use App\Models\WorkflowLog;
use Illuminate\Support\Facades\Mail;

/** Sends the emails configured under Workflows (confirmation, reminders, follow-ups ...). */
class WorkflowRunner
{
    public const MERGE_TAGS = [
        'invitee_name', 'invitee_email', 'host_name', 'event_name', 'date', 'time', 'datetime', 'timezone', 'duration',
        'location', 'meeting_link', 'notes', 'cancel_reason', 'manage_link', 'reschedule_link', 'cancel_link',
        'booking_page_link', 'answers', 'app_name',
    ];

    /** Immediate triggers: booking_confirmed, booking_rescheduled, booking_cancelled, no_show. */
    public function fire(string $trigger, Booking $booking): void
    {
        $booking->loadMissing(['eventType', 'host']);

        $workflows = Workflow::where('trigger', $trigger)->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('event_type_id')->orWhere('event_type_id', $booking->event_type_id))
            ->get();

        $runKey = $trigger === 'booking_rescheduled' ? 'r'.$booking->reschedule_count : 'once';

        foreach ($workflows as $workflow) {
            $this->send($workflow, $booking, $runKey);
        }
    }

    /** Called every minute by the scheduler: reminders (before_meeting) and follow-ups (after_meeting). */
    public function runDue(int $limit = 100): int
    {
        $sent = 0;
        $now = now();

        $workflows = Workflow::where('is_active', true)->whereIn('trigger', Workflow::TIMED)->get();

        foreach ($workflows as $workflow) {
            $query = Booking::with(['eventType', 'host'])->where('status', 'confirmed');

            if ($workflow->event_type_id) {
                $query->where('event_type_id', $workflow->event_type_id);
            }

            if ($workflow->trigger === 'before_meeting') {
                $query->where('starts_at', '>', $now)->where('starts_at', '<=', $now->copy()->addMinutes($workflow->offset_minutes));
            } else {
                $due = $now->copy()->subMinutes($workflow->offset_minutes);
                // Only the last 2 days, so a long outage does not trigger a flood of old follow-ups.
                $query->where('ends_at', '<=', $due)->where('ends_at', '>', $due->copy()->subDays(2));
            }

            $query->whereNotIn('id', WorkflowLog::where('workflow_id', $workflow->id)->select('booking_id'))->limit($limit);

            foreach ($query->get() as $booking) {
                // A reminder whose time had already passed when the booking was made is skipped, not sent late.
                $skip = $workflow->trigger === 'before_meeting'
                    && $booking->created_at->gt($booking->starts_at->copy()->subMinutes($workflow->offset_minutes));

                if ($this->send($workflow, $booking, 't'.$booking->starts_at->timestamp, $skip)) {
                    $sent++;
                }
            }
        }

        return $sent;
    }

    /** Sends one workflow email once per (workflow, booking, audience, run key). Returns true if it was sent. */
    public function send(Workflow $workflow, Booking $booking, string $runKey, bool $skip = false): bool
    {
        $log = WorkflowLog::firstOrCreate(
            ['workflow_id' => $workflow->id, 'booking_id' => $booking->id, 'audience' => $workflow->audience, 'run_key' => $runKey],
            ['status' => $skip ? 'skipped' : 'pending']
        );

        if (! $log->wasRecentlyCreated || $skip) {
            return false;
        }

        // SMS workflows need the SMS add-on and a phone number; otherwise they are skipped, not failed.
        if ($workflow->channel === 'sms' && (! \App\Services\Addons\SmsService::enabled() || ! $booking->invitee_phone)) {
            $log->update(['status' => 'skipped']);

            return false;
        }

        if ($workflow->channel !== 'sms' && ! Setting::mailReady()) {
            $log->update(['status' => 'failed', 'error' => 'Email is not set up (Settings → Email / SMTP), so nothing was sent.']);

            return false;
        }

        try {
            $to = $workflow->channel === 'sms' ? (string) $booking->invitee_phone : ($workflow->audience === 'host' ? $booking->host->email : $booking->invitee_email);
            $this->deliver($workflow, $booking, $to);
            $log->update(['status' => 'sent']);

            return true;
        } catch (\Throwable $e) {
            report($e);
            $log->update(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 500)]);

            return false;
        }
    }

    public function deliver(Workflow $workflow, Booking $booking, string $to): void
    {
        $data = self::mergeData($booking, $workflow->audience);

        if ($workflow->channel === 'sms') {
            app(\App\Services\Addons\SmsService::class)->send($to, self::render($workflow->body, $data));

            return;
        }

        $host = $workflow->audience === 'host';
        $icsTriggers = ['booking_confirmed' => 'PUBLISH', 'booking_rescheduled' => 'PUBLISH', 'booking_cancelled' => 'CANCEL', 'before_meeting' => 'PUBLISH'];
        $method = $icsTriggers[$workflow->trigger] ?? null;

        Mail::to($to)->send(new WorkflowMail(
            subject: self::render($workflow->subject, $data),
            bodyText: self::render($workflow->body, $data),
            // Guests hear from the host by name; the host's own alerts come from the platform and replies go to the guest.
            senderName: $host ? null : $booking->host->name,
            replyAddress: $host ? $booking->invitee_email : $booking->host->email,
            replyLabel: $host ? $booking->invitee_name : $booking->host->name,
            ics: $method ? self::ics($booking, $method, $host ? 'host' : 'invitee') : null,
            icsMethod: $method ?? 'PUBLISH',
        ));
    }

    /** Calendar file for a booking (same UID every time, so a reschedule / cancel updates the entry). */
    public static function ics(Booking $b, string $method = 'PUBLISH', string $audience = 'invitee'): string
    {
        $b->loadMissing(['eventType', 'host']);
        $d = self::mergeData($b, $audience);
        $who = $audience === 'host' ? $b->invitee_name : $b->host->name;
        $host = parse_url(url('/'), PHP_URL_HOST) ?: 'bookme21.com';

        return \App\Support\Ics::build([
            'uid' => $b->uuid.'@'.$host,
            'start' => $b->starts_at->getTimestamp(),
            'end' => ($b->ends_at ?? $b->starts_at->copy()->addMinutes((int) $b->eventType->duration_minutes))->getTimestamp(),
            'title' => $b->eventType->name.' with '.$who,
            'description' => trim(($d['meeting_link'] ? 'Join: '.$d['meeting_link']."\n" : '').'Manage: '.$d['manage_link']),
            'location' => $d['location'],
            'url' => $d['meeting_link'] ?: null,
            'organizer_name' => $b->host->name,
            'organizer_email' => $b->host->email,
            'sequence' => (int) ($b->reschedule_count ?? 0),
        ], $method, (string) Setting::get('app_name', \App\Support\Platform::name()));
    }

    /** @return array<string,string> */
    public static function mergeData(Booking $b, string $audience): array
    {
        $b->loadMissing(['eventType', 'host']);

        $tz = $audience === 'host' ? ($b->host->timezone ?: 'UTC') : ($b->invitee_timezone ?: 'UTC');
        $local = $b->starts_at->copy()->setTimezone($tz);

        $labels = ['google_meet' => 'Google Meet', 'zoom' => 'Zoom', 'teams' => 'Microsoft Teams', 'webex' => 'Webex',
            'custom' => 'Online meeting', 'phone' => 'Phone call', 'in_person' => 'In person'];
        $url = $b->meeting_url;
        $isLink = $url && preg_match('#^https?://#i', $url);

        $location = $url ?: ($b->meeting_error ? ($labels[$b->meeting_provider] ?? $b->meeting_provider).' (link will be shared separately)' : ($labels[$b->meeting_provider] ?? $b->meeting_provider));
        if ($url && ! $isLink && $b->meeting_provider === 'phone') {
            $location = 'Phone: '.$url;
        }

        $manage = $b->manageUrl();

        return [
            'invitee_name' => $b->invitee_name,
            'invitee_email' => $b->invitee_email,
            'host_name' => $b->host->name,
            'event_name' => $b->eventType->name,
            'date' => $local->format('l, F j, Y'),
            'time' => $local->format('g:i A'),
            'datetime' => $local->format('l, F j, Y \a\t g:i A').' ('.$tz.')',
            'timezone' => $tz,
            'duration' => (string) $b->eventType->duration_minutes,
            'location' => $location,
            'meeting_link' => $isLink ? $url : '',
            'notes' => (string) ($b->notes ?: '-'),
            'cancel_reason' => $b->cancel_reason ? 'Reason: '.$b->cancel_reason : '',
            'manage_link' => $manage,
            'reschedule_link' => $manage.'&reschedule=1',
            'cancel_link' => $manage,
            'booking_page_link' => url('/book/'.$b->host->slug),
            'answers' => self::answersText($b),
            'app_name' => (string) Setting::get('app_name', \App\Support\Platform::name()),
        ];
    }

    /** "Answers:\nQuestion: value" lines, or an empty string when the guest answered nothing. */
    public static function answersText(Booking $b): string
    {
        $lines = [];
        foreach ($b->answers ?? [] as $a) {
            $v = $a['value'] ?? '';
            $lines[] = ($a['label'] ?? '').': '.(is_array($v) ? implode(', ', $v) : $v);
        }

        return $lines ? "Answers:\n".implode("\n", $lines) : '';
    }

    /** Replaces {{tags}}; unknown tags are left empty. */
    public static function render(string $template, array $data): string
    {
        return preg_replace_callback('/\{\{\s*([a-z_]+)\s*\}\}/', fn ($m) => $data[$m[1]] ?? '', $template);
    }
}
