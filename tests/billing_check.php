<?php
require __DIR__.'/../app/Support/TenantRules.php';
require __DIR__.'/../app/Support/BillingRules.php';
use App\Support\BillingRules as B;

$pass = 0; $fail = 0;
function check(string $n, bool $ok) { global $pass, $fail; $ok ? $pass++ : $fail++; echo ($ok ? 'PASS ' : 'FAIL ').$n."\n"; }

check('months', B::months('monthly') === 1 && B::months('yearly') === 12 && B::months('lifetime') === 0);
check('monthly from today', B::validUntilAfter('monthly', null, '2027-01-10', false) === '2027-02-10');
check('yearly from today', B::validUntilAfter('yearly', null, '2027-01-10', false) === '2028-01-10');
check('renew early keeps remaining days', B::validUntilAfter('monthly', '2027-03-20', '2027-03-01', false) === '2027-04-20');
check('expired renew counts from today', B::validUntilAfter('monthly', '2027-01-01', '2027-03-05', false) === '2027-04-05');
check('trial days are not carried over', B::validUntilAfter('monthly', '2027-03-20', '2027-03-01', true) === '2027-04-01');
check('lifetime never expires', B::validUntilAfter('lifetime', '2027-03-20', '2027-03-01', false) === null);
check('month end clamp', B::validUntilAfter('monthly', null, '2027-01-31', false) === '2027-02-28');
check('paid enough', B::paidEnough(49900, 49900) && B::paidEnough(50000, 49900));
check('underpaid', ! B::paidEnough(100, 49900) && ! B::paidEnough(0, 0));
check('limit unlimited', B::withinLimit(null, 999));
check('limit reached', B::withinLimit(3, 2) && ! B::withinLimit(3, 3));
check('trial end', B::trialEnd('2027-01-01', 14) === '2027-01-15' && B::trialEnd('2027-01-01', 0) === '2027-01-02');
check('percent coupon', B::discounted('percent', 20, 1000) === [800.0, 200.0]);
check('fixed coupon', B::discounted('fixed', 150, 1000) === [850.0, 150.0]);
check('coupon never below zero', B::discounted('fixed', 5000, 1000) === [0.0, 1000.0]);
check('100 percent is free', B::discounted('percent', 100, 499) === [0.0, 499.0]);
check('percent over 100 is capped', B::discounted('percent', 250, 100)[0] === 0.0);
check('reminder days', B::reminderKind(7) === 'd7' && B::reminderKind(3) === 'd3' && B::reminderKind(1) === 'd1' && B::reminderKind(-1) === 'x1' && B::reminderKind(-7) === 'x7');
check('no reminder other days', B::reminderKind(5) === null && B::reminderKind(0) === null);
check('monthly value', B::monthlyValue(12000, 12) === 1000.0 && B::monthlyValue(499, 1) === 499.0 && B::monthlyValue(44999, 0) === 0.0);
echo "\n$pass passed, $fail failed\n";
exit($fail ? 1 : 0);
