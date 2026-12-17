<?php
// Standalone checks for tenancy rules: php tests/tenancy_check.php
require __DIR__.'/../app/Support/TenantRules.php';

use App\Support\TenantRules as R;

$fail = 0;
$check = function (string $name, $got, $want) use (&$fail) {
    $ok = $got === $want;
    echo ($ok ? 'PASS' : 'FAIL')." $name\n";
    if (! $ok) { $fail++; echo '  got:  '.json_encode($got)."\n  want: ".json_encode($want)."\n"; }
};

// slugs
foreach (['acme', 'acme-corp', 'a1b', 'my-company-2'] as $s) $check("valid slug $s", R::isValidSlug($s), true);
foreach (['', 'ab', 'Acme', 'acme_corp', '-acme', 'acme-', 'a--b', 'super', 'api', 'oauth', 'login', 'x.y', 'acme/../', str_repeat('a', 33), 'acme corp'] as $s) $check("invalid slug '$s'", R::isValidSlug($s), false);
$check('suggest slug', R::suggestSlug('Acme Corp!'), 'acme-corp');

// database names
$check('db name', R::dbName('sp_', 'acme-corp'), 'sp_acme_corp');
$check('safe db', R::isSafeDbName('sp_acme_corp'), true);
$check('unsafe db backtick', R::isSafeDbName('x`; DROP DATABASE y;--'), false);
$check('unsafe db dash', R::isSafeDbName('a-b'), false);

// OAuth state
$st = R::makeState('acme', 'login', str_repeat('A1', 20));
$check('state roundtrip', R::parseState($st), ['slug' => 'acme', 'purpose' => 'login', 'nonce' => str_repeat('A1', 20)]);
$check('state bad slug', R::parseState('Ac/me~login~'.str_repeat('a', 30)), null);
$check('state short nonce', R::parseState('acme~cal~abc'), null);
$check('state garbage', R::parseState('nonsense'), null);
$check('state injection', R::parseState("acme~cal~".str_repeat('a', 30)."\n../x"), null);

// payments extend the end date
$check('extend from none', R::extendValidUntil(null, '2026-12-16', 1), '2027-01-16');
$check('extend from expired', R::extendValidUntil('2026-01-01', '2026-12-16', 3), '2027-03-16');
$check('extend from future', R::extendValidUntil('2027-02-10', '2026-12-16', 1), '2027-03-10');
$check('month-end clamp', R::extendValidUntil('2027-01-31', '2026-12-16', 1), '2027-02-28');
$check('leap clamp', R::extendValidUntil(null, '2027-12-31', 2), '2028-02-29');
$check('12 months', R::extendValidUntil(null, '2026-12-16', 12), '2027-12-16');

// blocking
$check('active no end', R::blockedReason('active', null, '2026-12-16'), null);
$check('active future', R::blockedReason('active', '2026-12-20', '2026-12-16'), null);
$check('ends today still ok', R::blockedReason('active', '2026-12-16', '2026-12-16'), null);
$check('expired yesterday', R::blockedReason('active', '2026-12-15', '2026-12-16'), 'expired');
$check('grace covers', R::blockedReason('active', '2026-12-15', '2026-12-16', 3), null);
$check('grace over', R::blockedReason('active', '2026-12-10', '2026-12-16', 3), 'expired');
$check('suspended', R::blockedReason('suspended', '2030-01-01', '2026-12-16'), 'suspended');
$check('provisioning blocked', R::blockedReason('provisioning', null, '2026-12-16'), 'suspended');

echo $fail ? "\n$fail FAILED\n" : "\nAll tenancy checks passed.\n";
exit($fail ? 1 : 0);
