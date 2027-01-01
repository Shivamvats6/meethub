<?php
// Standalone: php tests/mail_format_check.php
require __DIR__.'/../app/Support/MailFormat.php';
require __DIR__.'/../app/Support/Ics.php';

use App\Support\Ics;
use App\Support\MailFormat;

$fail = 0; $n = 0;
$check = function (string $name, $got, $want) use (&$fail, &$n) {
    $n++; $ok = $got === $want;
    echo ($ok ? 'PASS' : 'FAIL')." $name\n";
    if (! $ok) { $fail++; echo '  got:  '.var_export($got, true)."\n  want: ".var_export($want, true)."\n"; }
};

$t = "Hi Sarah,\n\nYour 30 min with Priya is confirmed.\n\nWhen: Monday, January 4, 2027 at 3:00 PM (Asia/Kolkata)\nDuration: 30 minutes\nWhere: https://meet.google.com/abc-defg-hij\n\nNeed to change plans?\nReschedule: https://bookme21.com/booking/x?token=1&reschedule=1\nCancel: https://bookme21.com/booking/x?token=1\n\nBookMe21";
$p = MailFormat::parse($t);
$check('greeting', $p['greeting'], 'Hi Sarah,');
$check('3 detail rows', count($p['details']), 3);
$check('where stays a row (link)', $p['details'][2]['url'], 'https://meet.google.com/abc-defg-hij');
$check('2 action buttons', array_column($p['actions'], 'label'), ['Reschedule', 'Cancel']);
$check('one details card only', count(array_filter($p['blocks'], fn ($b) => $b['type'] === 'details')), 1);
$check('paragraph after rows kept', in_array('Need to change plans?', array_column(array_filter($p['blocks'], fn ($b) => $b['type'] === 'p'), 'text'), true), true);

$inv = MailFormat::parse("Hi Raj,\n\nAcme has sent you invoice INV-1 for INR 1,000.00, due Jan 9, 2027.\n\nView and print it here:\nhttps://x.test/i/abc\n\nHow to pay:\nUPI: acme@upi", 'View & pay invoice');
$check('bare url -> cta button', $inv['actions'], [['label' => 'View & pay invoice', 'url' => 'https://x.test/i/abc']]);
$check('sentence with colon is not a row', count(array_filter($inv['details'], fn ($d) => $d['label'] === 'View and print it here')), 0);

$xss = MailFormat::linkify('<script>alert(1)</script> https://a.test/x', '#DC2626');
$check('linkify escapes html', str_contains($xss, '<script>'), false);
$check('linkify links urls', str_contains($xss, 'href="https://a.test/x"'), true);

$check('bad colour falls back', MailFormat::color('red;background:url(x)'), '#DC2626');
$check('good colour kept', MailFormat::color('#0A1B2c'), '#0A1B2c');
$check('display name strips header injection', MailFormat::displayName("Bob\r\nBcc: a@b.c <x>"), 'Bob Bcc: a b.c x');
$check('via name', MailFormat::viaName('Priya Sharma', 'BookMe21'), 'Priya Sharma via BookMe21');
$check('no double via', MailFormat::viaName('BookMe21', 'BookMe21'), 'BookMe21');
$check('long name trimmed to 60', mb_strlen(MailFormat::viaName(str_repeat('A', 120), 'BookMe21')) <= 60, true);

$ics = Ics::build(['uid' => 'u1@bookme21.com', 'start' => 1798797600, 'end' => 1798799400, 'title' => 'Intro, call; with Priya', 'location' => 'https://meet.google.com/x', 'organizer_name' => 'Priya', 'organizer_email' => 'p@x.com', 'sequence' => 2]);
$check('ics wraps', str_starts_with($ics, "BEGIN:VCALENDAR\r\n") && str_ends_with($ics, "END:VCALENDAR\r\n"), true);
$check('ics escapes , ;', str_contains($ics, 'SUMMARY:Intro\, call\; with Priya'), true);
$check('ics sequence', str_contains($ics, "SEQUENCE:2\r\n"), true);
$check('ics utc times', str_contains($ics, 'DTSTART:20270101T'), true);
$check('cancel method', str_contains(Ics::build(['uid' => 'u', 'start' => 1, 'end' => 2, 'title' => 't'], 'CANCEL'), "STATUS:CANCELLED\r\n"), true);
$long = Ics::build(['uid' => 'u', 'start' => 1, 'end' => 2, 'title' => str_repeat('x', 200)]);
$check('ics lines folded <= 75', max(array_map('strlen', explode("\r\n", $long))) <= 75, true);

echo "\n".($n - $fail)." passed, $fail failed\n";
exit($fail ? 1 : 0);
