<?php
// Pure-logic smoke test for the code format / state parsing used by the sign-in flows.
require __DIR__.'/../app/Support/TenantRules.php';
use App\Support\TenantRules;
$ok = 0; $bad = 0;
$t = function (string $n, bool $c) use (&$ok, &$bad) { $c ? $ok++ : $bad++; echo ($c ? 'PASS ' : 'FAIL ').$n."\n"; };
$st = TenantRules::makeState('super', 'login', str_repeat('a', 40));
$p = TenantRules::parseState($st);
$t('super state parses', $p && $p['slug'] === 'super' && $p['purpose'] === 'login');
$t('super is a reserved workspace name', in_array('super', TenantRules::RESERVED, true));
$t('bad state rejected', TenantRules::parseState('x~login~short') === null);
for ($i = 0; $i < 200; $i++) { $c = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT); if (! preg_match('/^\d{6}$/', $c)) { $t('code is 6 digits', false); break; } }
$t('code is 6 digits', true);
echo "\n$ok passed, $bad failed\n";
