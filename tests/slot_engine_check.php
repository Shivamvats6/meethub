<?php
// Standalone checks for App\Support\SlotEngine. Run: php tests/slot_engine_check.php
require __DIR__.'/../app/Support/SlotEngine.php';

use App\Support\SlotEngine;

$e = new SlotEngine();
$fail = 0;
function check(string $name, bool $ok, string $extra = ''): void {
    global $fail;
    echo ($ok ? "PASS " : "FAIL ").$name.($ok ? '' : "  $extra")."\n";
    if (! $ok) $fail++;
}
function ts(string $local, string $tz): int { return (new DateTimeImmutable($local, new DateTimeZone($tz)))->getTimestamp(); }
function lt(int $ts, string $tz, string $fmt = 'H:i'): string { return (new DateTimeImmutable('@'.$ts))->setTimezone(new DateTimeZone($tz))->format($fmt); }

$tz = 'Asia/Kolkata';
$base = [
    'host_tz' => $tz, 'duration' => 30, 'interval' => 30, 'buffer_before' => 0, 'buffer_after' => 0,
    'min_notice' => 0, 'max_days' => 365,
    'weekly' => [1 => [['09:00', '17:00']], 2 => [['09:00', '17:00']], 3 => [['09:00', '17:00']], 4 => [['09:00', '17:00']], 5 => [['09:00', '17:00']]],
    'overrides' => [], 'busy' => [], 'existing' => [],
];
$now = ts('2026-12-01 00:00', $tz);
$mon = '2026-12-14'; // Monday
$from = ts("$mon 00:00", $tz); $to = ts("$mon 23:59", $tz);

// 1. basic day
$s = $e->slots($from, $to, $now, $base);
check('monday 9-17 gives 16 slots', count($s) === 16, (string) count($s));
check('first slot 09:00, last 16:30', lt($s[0], $tz) === '09:00' && lt(end($s), $tz) === '16:30');

// 2. weekend empty
$sat = '2026-12-12';
check('saturday has no slots', count($e->slots(ts("$sat 00:00", $tz), ts("$sat 23:59", $tz), $now, $base)) === 0);

// 3. override day off / custom hours
$c = $base; $c['overrides'][$mon] = null;
check('day off override removes all slots', count($e->slots($from, $to, $now, $c)) === 0);
$c = $base; $c['overrides'][$mon] = [['10:00', '12:00']];
$s = $e->slots($from, $to, $now, $c);
check('custom hours override gives 4 slots', count($s) === 4 && lt($s[0], $tz) === '10:00');
$c = $base; $c['overrides'][$sat] = [['10:00', '11:00']];
check('override can open a weekend day', count($e->slots(ts("$sat 00:00", $tz), ts("$sat 23:59", $tz), $now, $c)) === 2);

// 4. multiple intervals (lunch break)
$c = $base; $c['weekly'][1] = [['09:00', '12:00'], ['13:00', '17:00']];
check('lunch break leaves 6 + 8 slots', count($e->slots($from, $to, $now, $c)) === 14);

// 5. busy blocks overlapping slots
$c = $base; $c['busy'] = [[ts("$mon 10:00", $tz), ts("$mon 11:00", $tz)]];
$s = $e->slots($from, $to, $now, $c);
$times = array_map(fn ($x) => lt($x, $tz), $s);
check('busy 10-11 removes 10:00 and 10:30 only', ! in_array('10:00', $times) && ! in_array('10:30', $times) && in_array('09:30', $times) && in_array('11:00', $times));

// 6. buffers
$c = $base; $c['busy'] = [[ts("$mon 10:00", $tz), ts("$mon 11:00", $tz)]]; $c['buffer_before'] = 15; $c['buffer_after'] = 15;
$times = array_map(fn ($x) => lt($x, $tz), $e->slots($from, $to, $now, $c));
check('15 min buffers also remove 09:30 and 11:00', ! in_array('09:30', $times) && ! in_array('11:00', $times) && in_array('09:00', $times) && in_array('11:30', $times), implode(',', $times));

// 7. minimum notice
$c = $base; $c['min_notice'] = 240; $nowMorning = ts("$mon 08:00", $tz);
$times = array_map(fn ($x) => lt($x, $tz), $e->slots($from, $to, $nowMorning, $c));
check('4h notice at 08:00 -> first slot 12:00', $times[0] === '12:00', $times[0] ?? 'none');

// 8. max days ahead
$c = $base; $c['max_days'] = 7;
check('max_days 7 blocks a date 13 days away', count($e->slots($from, $to, $now, $c)) === 0);

// 9. daily limit (existing bookings of this event type)
$c = $base; $c['daily_limit'] = 2; $c['existing'] = [ts("$mon 09:00", $tz), ts("$mon 15:00", $tz)];
check('daily limit reached -> no slots that day', count($e->slots($from, $to, $now, $c)) === 0);
$c['existing'] = [ts("$mon 09:00", $tz)];
check('daily limit not reached -> slots open', count($e->slots($from, $to, $now, $c)) === 16);

// 10. weekly limit
$c = $base; $c['weekly_limit'] = 1; $c['existing'] = [ts('2026-12-15 09:00', $tz)]; // Tuesday same ISO week
check('weekly limit reached blocks Monday of same week', count($e->slots($from, $to, $now, $c)) === 0);
check('weekly limit does not block next week', count($e->slots(ts('2026-12-21 00:00', $tz), ts('2026-12-21 23:59', $tz), $now, $c)) === 16);

// 11. range filtering
$s = $e->slots(ts("$mon 10:00", $tz), ts("$mon 11:00", $tz), $now, $base);
check('range 10:00-11:00 inclusive gives 3 slots', count($s) === 3);

// 12. 60-minute meetings with 30-minute interval
$c = $base; $c['duration'] = 60; $c['interval'] = 30;
check('60 min meeting, 30 min step -> 15 slots', count($e->slots($from, $to, $now, $c)) === 15);

// 13. DST: New York spring forward (2026-03-08). 9:00 local is EDT (UTC-4) = 13:00 UTC
$ny = 'America/New_York'; $nyNow = ts('2026-03-01 00:00', $ny);
$c = ['host_tz' => $ny, 'duration' => 60, 'min_notice' => 0, 'max_days' => 365, 'weekly' => [0 => [['09:00', '11:00']], 1 => [['09:00', '11:00']]]];
$s = $e->slots(ts('2026-03-08 00:00', $ny), ts('2026-03-08 23:59', $ny), $nyNow, $c);
check('DST day: 2 slots, first at 13:00 UTC', count($s) === 2 && gmdate('H:i', $s[0]) === '13:00', $s ? gmdate('H:i', $s[0]) : 'none');
$s = $e->slots(ts('2026-03-07 00:00', $ny), ts('2026-03-07 23:59', $ny), $nyNow, $c); // Saturday (no hours)
check('saturday before DST has no slots', count($s) === 0);
$c['weekly'][6] = [['09:00', '10:00']];
$s = $e->slots(ts('2026-03-07 00:00', $ny), ts('2026-03-07 23:59', $ny), $nyNow, $c);
check('day before DST: 9:00 local is 14:00 UTC (EST)', count($s) === 1 && gmdate('H:i', $s[0]) === '14:00');

// 14. isAvailable
$slot = ts("$mon 09:30", $tz);
check('isAvailable true for open slot', $e->isAvailable($slot, $now, $base));
check('isAvailable false for off-grid time', ! $e->isAvailable($slot + 600, $now, $base));
$c = $base; $c['busy'] = [[$slot, $slot + 1800]];
check('isAvailable false for busy slot', ! $e->isAvailable($slot, $now, $c));

echo $fail === 0 ? "\nAll checks passed\n" : "\n$fail check(s) FAILED\n";
exit($fail === 0 ? 0 : 1);
