<?php
// Standalone checks for dashboard/analytics maths: php tests/stats_check.php
require __DIR__.'/../app/Support/Stats.php';

use App\Support\Stats;

$fail = 0;
$check = function (string $name, $got, $want) use (&$fail) {
    $ok = $got === $want;
    echo ($ok ? 'PASS' : 'FAIL')." $name\n";
    if (! $ok) { $fail++; echo '  got:  '.json_encode($got)."\n  want: ".json_encode($want)."\n"; }
};

$now = strtotime('2026-12-13 12:00:00 UTC');
$row = fn (string $s, string $start, int $min = 30) => ['status' => $s, 'starts' => strtotime($start.' UTC'), 'ends' => strtotime($start.' UTC') + $min * 60];

$rows = [
    $row('confirmed', '2026-12-10 10:00:00'),   // completed
    $row('confirmed', '2026-12-11 10:00:00'),   // completed
    $row('confirmed', '2026-12-13 11:45:00'),   // ends 12:15 -> still upcoming
    $row('confirmed', '2026-12-20 10:00:00'),   // upcoming
    $row('cancelled', '2026-12-12 10:00:00'),
    $row('no_show', '2026-12-09 10:00:00'),
];
$s = Stats::summarize($rows, $now);
$check('total', $s['total'], 6);
$check('completed', $s['completed'], 2);
$check('upcoming', $s['upcoming'], 2);
$check('cancelled', $s['cancelled'], 1);
$check('no_show', $s['no_show'], 1);
$check('cancel_rate', $s['cancel_rate'], 16.7);
$check('no_show_rate = no-show / held', $s['no_show_rate'], 33.3);
$check('completion_rate', $s['completion_rate'], 50.0);
$e = Stats::summarize([], $now);
$check('empty: zero rates, no division error', [$e['total'], $e['cancel_rate'], $e['no_show_rate'], $e['completion_rate']], [0, 0.0, 0.0, 0.0]);

$check('pctChange up', Stats::pctChange(12, 10), 20.0);
$check('pctChange down', Stats::pctChange(5, 10), -50.0);
$check('pctChange from zero is null', Stats::pctChange(5, 0), null);

// daily series in India time: 2026-12-12 20:00 UTC is already 13 Dec 01:30 IST
$series = Stats::dailySeries([
    $row('confirmed', '2026-12-12 20:00:00'),
    $row('confirmed', '2026-12-12 05:00:00'),
    $row('cancelled', '2026-12-12 06:00:00'),
    $row('confirmed', '2026-11-01 05:00:00'), // outside the window
], 'Asia/Kolkata', '2026-12-12', 3);
$check('series length', count($series), 3);
$check('series dates', array_column($series, 'date'), ['2026-12-12', '2026-12-13', '2026-12-14']);
$check('series counts (timezone aware)', array_column($series, 'count'), [1, 1, 0]);
$check('series cancelled', array_column($series, 'cancelled'), [1, 0, 0]);

$b = Stats::busiest([
    $row('confirmed', '2026-12-14 04:30:00'), // Monday 10:00 IST
    $row('confirmed', '2026-12-14 05:00:00'), // Monday 10:30 IST
    $row('cancelled', '2026-12-15 05:00:00'),
], 'Asia/Kolkata');
$check('busiest weekday (Monday = 1)', $b['weekday'][1], 2);
$check('busiest ignores cancelled', $b['weekday'][2], 0);
$check('busiest hour', $b['hour'][10], 2);

exit($fail ? 1 : 0);
