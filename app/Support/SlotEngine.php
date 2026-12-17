<?php

namespace App\Support;

use DateTimeImmutable;
use DateTimeZone;

/**
 * Pure availability calculator (no database, no framework) so it can be unit tested.
 *
 * Config keys:
 *  host_tz        string   IANA timezone of the host, e.g. "Asia/Kolkata"
 *  duration       int      meeting length in minutes
 *  interval       int      distance between slot starts in minutes (defaults to duration)
 *  buffer_before  int      minutes kept free before a meeting
 *  buffer_after   int      minutes kept free after a meeting
 *  min_notice     int      minimum minutes between "now" and the slot start
 *  max_days       int      how many days ahead bookings are allowed
 *  weekly         array    [dow(0=Sun..6) => [['09:00','17:00'], ...]]
 *  overrides      array    ['Y-m-d' => null (day off) | [['10:00','14:00'], ...]] (host-local dates)
 *  busy           array    [[startTs, endTs], ...] unix seconds (bookings, external calendars)
 *  existing       array    [startTs, ...] confirmed bookings of THIS event type (for limits)
 *  daily_limit    ?int     max bookings per host-local day for this event type
 *  weekly_limit   ?int     max bookings per host-local ISO week for this event type
 */
class SlotEngine
{
    /**
     * @param  array<string, mixed>  $c
     * @return array<int, int> sorted unique unix timestamps (UTC seconds) of slot starts within [$fromTs, $toTs]
     */
    public function slots(int $fromTs, int $toTs, int $now, array $c): array
    {
        $tz = new DateTimeZone($c['host_tz']);
        $duration = max(1, (int) $c['duration']);
        $interval = max(1, (int) ($c['interval'] ?? $duration));
        $bufBefore = max(0, (int) ($c['buffer_before'] ?? 0)) * 60;
        $bufAfter = max(0, (int) ($c['buffer_after'] ?? 0)) * 60;
        $earliest = $now + max(0, (int) ($c['min_notice'] ?? 0)) * 60;
        $latest = $now + max(1, (int) ($c['max_days'] ?? 60)) * 86400;
        $weekly = $c['weekly'] ?? [];
        $overrides = $c['overrides'] ?? [];
        $busy = $c['busy'] ?? [];
        $dailyLimit = $c['daily_limit'] ?? null;
        $weeklyLimit = $c['weekly_limit'] ?? null;

        // Count existing bookings per host-local day and ISO week for the limits.
        $perDay = [];
        $perWeek = [];
        foreach ($c['existing'] ?? [] as $ts) {
            $d = (new DateTimeImmutable('@'.$ts))->setTimezone($tz);
            $perDay[$d->format('Y-m-d')] = ($perDay[$d->format('Y-m-d')] ?? 0) + 1;
            $perWeek[$d->format('o-W')] = ($perWeek[$d->format('o-W')] ?? 0) + 1;
        }

        $startDay = (new DateTimeImmutable('@'.$fromTs))->setTimezone($tz)->setTime(12, 0)->modify('-1 day');
        $endDay = (new DateTimeImmutable('@'.$toTs))->setTimezone($tz)->setTime(12, 0)->modify('+1 day');

        $result = [];

        for ($day = $startDay; $day <= $endDay; $day = $day->modify('+1 day')) {
            $dateKey = $day->format('Y-m-d');

            if ($dailyLimit !== null && ($perDay[$dateKey] ?? 0) >= $dailyLimit) {
                continue;
            }
            if ($weeklyLimit !== null && ($perWeek[$day->format('o-W')] ?? 0) >= $weeklyLimit) {
                continue;
            }

            if (array_key_exists($dateKey, $overrides)) {
                $intervals = $overrides[$dateKey] ?? [];
            } else {
                $intervals = $weekly[(int) $day->format('w')] ?? [];
            }

            foreach ($intervals as [$startTime, $endTime]) {
                $windowStart = $this->localTs($dateKey, $startTime, $tz);
                $windowEnd = $this->localTs($dateKey, $endTime, $tz);

                for ($s = $windowStart; $s + $duration * 60 <= $windowEnd; $s += $interval * 60) {
                    $e = $s + $duration * 60;

                    if ($s < $fromTs || $s > $toTs || $s < $earliest || $s > $latest) {
                        continue;
                    }

                    // Meeting plus its buffers must not touch any busy period.
                    $from = $s - $bufBefore;
                    $to = $e + $bufAfter;
                    $blocked = false;
                    foreach ($busy as [$bs, $be]) {
                        if ($from < $be && $to > $bs) {
                            $blocked = true;
                            break;
                        }
                    }

                    if (! $blocked) {
                        $result[$s] = $s;
                    }
                }
            }
        }

        ksort($result);

        return array_values($result);
    }

    /** @param array<string, mixed> $c */
    public function isAvailable(int $startTs, int $now, array $c): bool
    {
        return in_array($startTs, $this->slots($startTs, $startTs, $now, $c), true);
    }

    private function localTs(string $date, string $time, DateTimeZone $tz): int
    {
        $dt = DateTimeImmutable::createFromFormat('Y-m-d H:i', $date.' '.substr($time, 0, 5), $tz);

        return $dt->getTimestamp();
    }
}
