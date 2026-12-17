<?php
require __DIR__.'/../app/Support/GatewaySupport.php';
use App\Support\GatewaySupport as G;

$pass = 0; $fail = 0;
function check(string $n, bool $ok) { global $pass, $fail; $ok ? $pass++ : $fail++; echo ($ok ? 'PASS ' : 'FAIL ').$n."\n"; }

check('minor usd', G::minorUnits(12.34, 'USD') === 1234);
check('minor float trap', G::minorUnits(19.99, 'INR') === 1999 && G::minorUnits(1.15, 'USD') === 115);
check('minor jpy', G::minorUnits(500, 'jpy') === 500);
check('from minor', G::fromMinor(1234, 'USD') === 12.34 && G::fromMinor(500, 'JPY') === 500.0);

$secret = 'whsec_test'; $body = '{"id":"evt_1"}'; $now = 1700000000;
$sig = hash_hmac('sha256', $now.'.'.$body, $secret);
check('stripe ok', G::stripeSignatureValid($body, "t=$now,v1=$sig", $secret, $now));
check('stripe bad sig', ! G::stripeSignatureValid($body, "t=$now,v1=deadbeef", $secret, $now));
check('stripe tampered body', ! G::stripeSignatureValid($body.' ', "t=$now,v1=$sig", $secret, $now));
check('stripe replay (old)', ! G::stripeSignatureValid($body, "t=$now,v1=$sig", $secret, $now + 4000));
check('stripe wrong secret', ! G::stripeSignatureValid($body, "t=$now,v1=$sig", 'other', $now));
check('stripe empty secret', ! G::stripeSignatureValid($body, "t=$now,v1=$sig", '', $now));
check('stripe multi v1', G::stripeSignatureValid($body, "t=$now,v1=aaaa,v1=$sig", $secret, $now));
check('stripe malformed', ! G::stripeSignatureValid($body, 'garbage', $secret, $now));

$rs = hash_hmac('sha256', $body, 'rz');
check('razorpay ok', G::razorpaySignatureValid($body, $rs, 'rz'));
check('razorpay bad', ! G::razorpaySignatureValid($body, 'x', 'rz') && ! G::razorpaySignatureValid($body, $rs, ''));

check('phone india 10 digit', G::normalizePhone('98765 43210', '91') === '+919876543210');
check('phone leading zero', G::normalizePhone('09876543210', '91') === '+919876543210');
check('phone plus keeps', G::normalizePhone('+1 (415) 555-2671', '91') === '+14155552671');
check('phone 00 prefix', G::normalizePhone('0044 20 7946 0958', '91') === '+442079460958');
check('phone too short', G::normalizePhone('12345', '91') === null);
check('phone empty/garbage', G::normalizePhone('', '91') === null && G::normalizePhone('abc', '91') === null);
check('phone no default cc', G::normalizePhone('9876543210') === '+9876543210');

check('template url', G::fillTemplate('https://x/api?to={to}&text={message}', '+91 98', 'Hi & bye', 'url') === 'https://x/api?to=%2B91%2098&text=Hi%20%26%20bye');
check('template json', G::fillTemplate('{"to":"{to}","msg":"{message}"}', '+91', "say \"hi\"\nnow", 'json') === '{"to":"+91","msg":"say \\"hi\\"\\nnow"}');
echo "\n$pass passed, $fail failed\n";
exit($fail ? 1 : 0);
