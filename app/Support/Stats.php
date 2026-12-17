<?php

namespace App\Support;

use DateTimeImmutable;
use DateTimeZone;

/**
 * Number crunching for the dashboard and analytics (pure PHP, tested by tests/stats_check.php).
 * A row is: ['status' => string, 'starts' => int ts, 'ends' => int ts].
 */
final class Stats
{
    /**
     * @param  array<int, array{status:string,starts:int,ends:int}>  $rows
     * @return array{total:int,completed:int,upcoming:int,cancelled:int,no_show:int,cancel_rate:float,no_show_rate:float,completion_rate:float}
     */
    public static function summarize(array $rows, int $now): array
    {
        $completed = $upcoming = $cancelled = $noShow = 0;

        foreach ($rows as $r) {
            if ($r['status'] === 'cancelled') {
                $cancelled++;
            } elseif ($r['status'] === 'no_show') {
                $noShow++;
            } elseif ($r['ends'] <= $now) {
                $completed++;
            } else {
                $upcoming++;
            }
        }

        $total = count($rows);
        $held = $completed + $noShow;
        $closed = $completed + $noShow + $cancelled;

        return [
            'total' => $total,
            'completed' => $completed,
            'upcoming' => $upcoming,
            'cancelled' => $cancelled,
            'no_show' => $noShow,
            'cancel_rate' => $total ? round($cancelled / $total * 100, 1) : 0.0,
            'no_show_rate' => $held ? round($noShow / $held * 100, 1) : 0.0,
            'completion_rate' => $closed ? round($completed / $closed * 100, 1) : 0.0,
        ];
    }

    /** Percent change from $prev to $cur; null when there is nothing to compare with. */
    public static function pctChange(float $cur, float $prev): ?float
    {
        if ($prev == 0.0) {
            return null;
        }

        return round(($cur - $prev) / $prev * 100, 1);
    }

    /**
     * Bookings per local day for $days days starting at $startDate (Y-m-d in $tz). Cancelled bookings are counted separately.
     *
     * @param  array<int, array{status:string,starts:int,ends:int}>  $rows
     * @return array<int, array{date:string,count:int,cancelled:int}>
     */
    public static function dailySeries(array $rows, string $tz, string $startDate, int $days): array
    {
        $zone = new DateTimeZone($tz);
        $out = [];
        $index = [];
        $d = new DateTimeImmutable($startDate.' 00:00:00', $zone);

        for ($i = 0; $i < $days; $i++) {
            $key = $d->modify("+{$i} day")->format('Y-m-d');
            $index[$key] = count($out);
            $out[] = ['date' => $key, 'count' => 0, 'cancelled' => 0];
        }

        foreach ($rows as $r) {
            $key = (new DateTimeImmutable('@'.$r['starts']))->setTimezone($zone)->format('Y-m-d');
            if (! isset($index[$key])) {
                continue;
            }
            $r['status'] === 'cancelled' ? $out[$index[$key]]['cancelled']++ : $out[$index[$key]]['count']++;
        }

        return $out;
    }

    /**
     * Busiest weekdays (0 = Sunday) and hours of the day, cancelled bookings excluded.
     *
     * @param  array<int, array{status:string,starts:int,ends:int}>  $rows
     * @return array{weekday: array<int,int>, hour: array<int,int>}
     */
    public static function busiest(array $rows, string $tz): array
    {
        $zone = new DateTimeZone($tz);
        $weekday = array_fill(0, 7, 0);
        $hour = array_fill(0, 24, 0);

        foreach ($rows as $r) {
            if ($r['status'] === 'cancelled') {
                continue;
            }
            $local = (new DateTimeImmutable('@'.$r['starts']))->setTimezone($zone);
            $weekday[(int) $local->format('w')]++;
            $hour[(int) $local->format('G')]++;
        }

        return ['weekday' => $weekday, 'hour' => $hour];
    }
}
