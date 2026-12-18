<?php
// php tests/site_check.php  (pure PHP, no framework)
namespace Illuminate\Support { if (!class_exists(Str::class)) { class Str {} } }
namespace {
require __DIR__.'/../app/Support/Site.php';
use App\Support\Site;
$d = Site::defaults(); $fail = 0;
$ok = function ($c, $m) use (&$fail) { echo ($c ? 'ok   ' : 'FAIL ').$m."\n"; if (!$c) $fail++; };
$in = $d; $in['hero']['title'] = str_repeat('x', 999); $in['hero']['primary_link'] = 'javascript:alert(1)';
$in['hero']['image'] = '../../.env'; $in['features']['items'][0]['icon'] = 'nope'; $in['evil'] = 'x';
$in['features']['items'] = array_merge($in['features']['items'], array_fill(0, 40, $in['features']['items'][0]));
$o = Site::sanitize($in);
$ok(strlen($o['hero']['title']) <= 240, 'long text trimmed');
$ok($o['hero']['primary_link'] !== 'javascript:alert(1)', 'javascript: link rejected');
$ok(strpos($o['hero']['image'], '..') === false, 'path traversal rejected');
$ok(in_array($o['features']['items'][0]['icon'], Site::ICONS, true), 'bad icon replaced');
$ok(!isset($o['evil']), 'unknown keys dropped');
$ok(count($o['features']['items']) <= 24, 'list capped');
$ok(Site::sanitize($d)['hero']['title'] === $d['hero']['title'], 'defaults round-trip');
exit($fail ? 1 : 0);
}
