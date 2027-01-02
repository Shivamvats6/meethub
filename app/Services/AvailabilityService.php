<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\EventType;
use App\Models\User;
use App\Services\OAuth\MicrosoftGraph;
use App\Support\SlotEngine;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * Loads everything the SlotEngine needs from the database (and Google Calendar) for one event type.
 */
class AvailabilityService
{
    public function __construct(private SlotEngine $engine, private GoogleCalendar $google, private MicrosoftGraph $graph)
    {
    }

    /** The same event type, evaluated against one specific host's calendar. */
    public function forHost(EventType $eventType, User $host): EventType
    {
        $copy = clone $eventType;
        $copy->setRelation('user', $host);

        return $copy;
    }

    /**
     * Slots for any event type. Round-robin: a time is offered when at least one team member is free.
     *
     * @return array<int, int>
     */
    public function eventSlots(EventType $eventType, int $fromTs, int $toTs, bool $fresh = false, ?int $ignoreBookingId = null): array
    {
        if (! $eventType->isRoundRobin()) {
            return $this->slots($eventType, $fromTs, $toTs, $fresh, $ignoreBookingId);
        }

        $all = [];
        foreach ($eventType->hosts as $host) {
            $all = array_merge($all, $this->slots($this->forHost($eventType, $host), $fromTs, $toTs, $fresh, $ignoreBookingId));
        }

        $all = array_values(array_unique($all));
        sort($all);

        return $all;
    }

    /** @return array<int, int> slot start timestamps (UTC seconds) */
    public function slots(EventType $eventType, int $fromTs, int $toTs, bool $fresh = false, ?int $ignoreBookingId = null): array
    {
        return $this->engine->slots($fromTs, $toTs, time(), $this->config($eventType, $fromTs, $toTs, $fresh, $ignoreBookingId));
    }

    /** @param  int|null  $ignoreBookingId  a booking being rescheduled must not block its own new time */
    public function isAvailable(EventType $eventType, int $startTs, bool $fresh = true, ?int $ignoreBookingId = null): bool
    {
        return $this->engine->isAvailable($startTs, time(), $this->config($eventType, $startTs, $startTs, $fresh, $ignoreBookingId));
    }

    /** @return array<string, mixed> */
    public function config(EventType $eventType, int $fromTs, int $toTs, bool $fresh = false, ?int $ignoreBookingId = null): array
    {
        $host = $eventType->user;
        $tz = $host->timezone ?: 'UTC';

        // An event type can carry its own weekly hours (and date-specific hours) instead of the host's defaults.
        $custom = is_array($eventType->custom_availability) && ! empty($eventType->custom_availability['weekly']) ? $eventType->custom_availability : null;

        $weekly = [];
        if ($custom) {
            foreach ($custom['weekly'] as $day => $intervals) {
                foreach ($intervals as $i) {
                    $weekly[(int) $day][] = [$i['start'], $i['end']];
                }
            }
        } else {
            foreach ($host->availabilityRules()->orderBy('start_time')->get() as $rule) {
                $weekly[(int) $rule->day_of_week][] = [$rule->start_time, $rule->end_time];
            }
        }

        $fromDate = Carbon::createFromTimestamp($fromTs, $tz)->subDays(2)->toDateString();
        $toDate = Carbon::createFromTimestamp($toTs, $tz)->addDays(2)->toDateString();

        $overrides = [];
        foreach ($host->dateOverrides()->whereBetween('date', [$fromDate, $toDate])->get() as $o) {
            $key = substr((string) $o->date, 0, 10);
            if ($o->is_unavailable) {
                $overrides[$key] = null;
            } elseif (array_key_exists($key, $overrides) && $overrides[$key] === null) {
                continue; // a "day off" entry wins
            } else {
                $overrides[$key][] = [$o->start_time, $o->end_time];
            }
        }

        // Date-specific hours of this event type win over the host's own entries for the same date.
        $eventOverrides = [];
        foreach ($custom['overrides'] ?? [] as $o) {
            $key = $o['date'];
            if (! empty($o['is_unavailable'])) {
                $eventOverrides[$key] = null;
            } elseif (! array_key_exists($key, $eventOverrides) || $eventOverrides[$key] !== null) {
                $eventOverrides[$key][] = [$o['start'], $o['end']];
            }
        }
        foreach ($eventOverrides as $key => $value) {
            $overrides[$key] = $value;
        }

        // Existing confirmed bookings of this host (all event types) block time.
        $padFrom = $fromTs - 86400;
        $padTo = $toTs + 86400;
        $busy = [];
        Booking::where('host_id', $host->id)
            ->when($ignoreBookingId, fn ($q) => $q->where('id', '!=', $ignoreBookingId))
            ->where('status', 'confirmed')
            ->where('starts_at', '<', Carbon::createFromTimestampUTC($padTo))
            ->where('ends_at', '>', Carbon::createFromTimestampUTC($padFrom))
            ->get(['starts_at', 'ends_at'])
            ->each(function ($b) use (&$busy) {
                $busy[] = [$b->starts_at->timestamp, $b->ends_at->timestamp];
            });

        $busy = array_merge(
            $busy,
            $this->externalBusy('google', $this->google, $host, $padFrom, $padTo, $fresh),
            $this->externalBusy('microsoft', $this->graph, $host, $padFrom, $padTo, $fresh),
        );

        // Bookings of THIS event type around the range (for daily / weekly limits).
        $existing = Booking::where('event_type_id', $eventType->id)
            ->when($ignoreBookingId, fn ($q) => $q->where('id', '!=', $ignoreBookingId))
            ->where('status', 'confirmed')
            ->where('starts_at', '>=', Carbon::createFromTimestampUTC($fromTs - 8 * 86400))
            ->where('starts_at', '<=', Carbon::createFromTimestampUTC($toTs + 8 * 86400))
            ->get(['starts_at'])
            ->map(fn ($b) => $b->starts_at->timestamp)
            ->all();

        return [
            'host_tz' => $tz,
            'duration' => $eventType->duration_minutes,
            'interval' => $eventType->slot_interval ?: $eventType->duration_minutes,
            'buffer_before' => $eventType->buffer_before,
            'buffer_after' => $eventType->buffer_after,
            'min_notice' => $eventType->min_notice_minutes,
            'max_days' => $eventType->max_days_ahead,
            'weekly' => $weekly,
            'overrides' => $overrides,
            'busy' => $busy,
            'existing' => $existing,
            'daily_limit' => $eventType->daily_limit,
            'weekly_limit' => $eventType->weekly_limit,
        ];
    }

    /** Drop cached external free/busy for a host (call after any booking change so freed slots reappear at once). */
    public static function bustBusy(int $hostId): void
    {
        Cache::put('busyv:'.$hostId, (int) Cache::get('busyv:'.$hostId, 0) + 1, 86400);
    }

    /**
     * Busy periods from a connected external calendar (Google or Outlook), cached for 60 seconds.
     *
     * @param  GoogleCalendar|MicrosoftGraph  $client
     * @return array<int, array{0:int,1:int}>
     */
    private function externalBusy(string $provider, $client, $host, int $fromTs, int $toTs, bool $fresh): array
    {
        $integration = $host->integration($provider);

        if (! $integration || ! $client->isConfigured()) {
            return [];
        }

        $key = 'busy:'.Cache::get('busyv:'.$host->id, 0).':'.$provider.':'.$host->id.':'.intdiv($fromTs, 3600).':'.intdiv($toTs, 3600);

        if (! $fresh && Cache::has($key)) {
            return Cache::get($key);
        }

        try {
            $busy = $client->freeBusy($integration, $fromTs, $toTs);
            Cache::put($key, $busy, 60);

            return $busy;
        } catch (\Throwable $e) {
            // Never block booking because an external calendar is unreachable; just log it.
            Log::warning(ucfirst($provider).' free/busy failed: '.$e->getMessage());

            return [];
        }
    }
}
