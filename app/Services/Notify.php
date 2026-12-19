<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\Booking;
use App\Models\Contract;
use App\Models\Invoice;
use App\Models\RoutingSubmission;
use App\Models\User;
use Illuminate\Support\Carbon;

/**
 * In-app notifications (the bell). Every method is safe to call from any flow: a failure here
 * is reported but never breaks a booking, a signature or a payment.
 */
class Notify
{
    public const LEADS = [5, 10, 15, 30, 60];
    public const TONES = ['meethub', 'dew', 'glass', 'marimba', 'bowl', 'sunrise', 'lullaby', 'bell'];

    /** @param  iterable<int>  $userIds */
    public static function send(iterable $userIds, string $type, string $title, ?string $body, string $url, ?string $key = null): void
    {
        try {
            foreach (collect($userIds)->filter()->unique() as $uid) {
                $dedupe = $key ? mb_substr($key, 0, 80) : null;
                if ($dedupe && AppNotification::where('user_id', $uid)->where('dedupe_key', $dedupe)->exists()) {
                    continue;
                }
                AppNotification::create([
                    'user_id' => $uid, 'type' => $type, 'title' => mb_substr($title, 0, 250),
                    'body' => $body ? mb_substr($body, 0, 480) : null, 'url' => $url, 'dedupe_key' => $dedupe,
                ]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }

    private static function admins(): array
    {
        return User::where('role', User::ROLE_ADMIN)->pluck('id')->all();
    }

    private static function when(Carbon $d, ?string $tz): string
    {
        return $d->copy()->setTimezone($tz ?: 'UTC')->format('D, M j · g:i A');
    }

    private static function label(Booking $b): string
    {
        return $b->eventType?->name ?? 'a meeting';
    }

    public static function bookingCreated(Booking $b): void
    {
        $b->loadMissing('eventType', 'host');
        $when = self::when($b->starts_at, $b->host?->timezone);
        self::send(array_merge([$b->host_id], self::admins()), 'booking', 'New booking received',
            "{$b->invitee_name} booked ".self::label($b)." · {$when}", '/bookings', "booking:{$b->id}");
    }

    public static function bookingCancelled(Booking $b, string $by): void
    {
        if ($by === 'host') {
            return; // they did it themselves
        }
        $b->loadMissing('eventType', 'host');
        self::send(array_merge([$b->host_id], self::admins()), 'cancel', 'Meeting cancelled',
            "{$b->invitee_name} cancelled ".self::label($b).' · '.self::when($b->starts_at, $b->host?->timezone), '/bookings', "cancel:{$b->id}");
    }

    public static function bookingRescheduled(Booking $b): void
    {
        $b->loadMissing('eventType', 'host');
        self::send(array_merge([$b->host_id], self::admins()), 'resched', 'Meeting rescheduled',
            "{$b->invitee_name} moved ".self::label($b).' to '.self::when($b->starts_at, $b->host?->timezone), '/bookings',
            "resched:{$b->id}:{$b->reschedule_count}");
    }

    public static function contractSigned(Contract $c): void
    {
        self::send(array_merge([$c->created_by ?? null], self::admins()), 'contract', 'Contract signed',
            "{$c->title} was signed by {$c->signature_name}", '/contracts', "contract:{$c->id}");
    }

    public static function invoicePaid(Invoice $i): void
    {
        self::send(array_merge([$i->created_by ?? null], self::admins()), 'invoice', 'Invoice paid',
            "{$i->number} from {$i->client_name} is fully paid", '/invoices', "invoice:{$i->id}");
    }

    public static function lead(RoutingSubmission $s): void
    {
        if (! $s->qualified) {
            return;
        }
        self::send(self::admins(), 'lead', 'New qualified lead',
            ($s->name ?: $s->email ?: 'Someone').' came through a routing form', '/forms', "lead:{$s->id}");
    }

    /** "Starting soon" + "starting now" reminders for one user, created lazily whenever their app polls. */
    public static function reminders(User $u): void
    {
        try {
            $lead = in_array((int) $u->notif_lead, self::LEADS, true) ? (int) $u->notif_lead : 10;
            $now = now();

            Booking::with('eventType')->where('host_id', $u->id)->where('status', 'confirmed')
                ->where('starts_at', '>', $now->copy()->subMinute())->where('starts_at', '<=', $now->copy()->addMinutes($lead))
                ->get()->each(function (Booking $b) use ($u, $now) {
                    $mins = (int) ceil($now->diffInSeconds($b->starts_at, false) / 60);
                    $stamp = $b->starts_at->timestamp;
                    $name = $b->invitee_name.' · '.self::label($b);
                    if ($mins <= 1) {
                        self::send([$u->id], 'reminder', 'Meeting starting now', $name, '/calendar', "now:{$b->id}:{$stamp}");
                    } else {
                        self::send([$u->id], 'reminder', "Starting in {$mins} min", $name, '/calendar', "soon:{$b->id}:{$stamp}");
                    }
                });
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
