<?php
require __DIR__.'/../app/Support/InvoiceMath.php';
require __DIR__.'/../app/Support/ContractMerge.php';
use App\Support\ContractMerge;
use App\Support\InvoiceMath;

$pass = 0; $fail = 0;
function check(string $n, bool $ok) { global $pass, $fail; $ok ? $pass++ : $fail++; echo ($ok ? 'PASS ' : 'FAIL ').$n."\n"; }

$t = InvoiceMath::totals([['description' => 'Design', 'qty' => 2, 'price' => 100.10], ['description' => 'Hosting', 'qty' => 1, 'price' => 49.99]], 18, 10);
check('subtotal', $t['subtotal'] === 250.19);
check('discount', $t['discount'] === 10.0);
check('tax 18% of 240.19', $t['tax'] === 43.23);
check('total', $t['total'] === 283.42);
$e = InvoiceMath::totals([['description' => '', 'qty' => 0, 'price' => 0]], 18, 0);
check('empty rows dropped', $e['items'] === [] && $e['total'] === 0.0);
$d = InvoiceMath::totals([['description' => 'x', 'qty' => 1, 'price' => 50]], 0, 999);
check('discount capped at subtotal', $d['discount'] === 50.0 && $d['total'] === 0.0);
$n = InvoiceMath::totals([['description' => 'x', 'qty' => -3, 'price' => -5]], -10, -4);
check('negatives clamp to zero', $n['total'] === 0.0 && $n['discount'] === 0.0);
$f = InvoiceMath::totals([['description' => 'h', 'qty' => 1.5, 'price' => 33.33]], 0, 0);
check('fractional qty', $f['subtotal'] === 50.0);
check('number pad', InvoiceMath::number('INV-', 7) === 'INV-0007' && InvoiceMath::number('INV-', 12345) === 'INV-12345');

$r = ContractMerge::render('Hi {{client_name}} on {{ date }} {{nope}}', ['client_name' => 'Asha', 'date' => '1 Jan']);
check('merge known', str_starts_with($r, 'Hi Asha on 1 Jan'));
check('unknown tag kept', str_contains($r, '{{nope}}') && ContractMerge::hasUnfilled($r));
check('no unfilled', ! ContractMerge::hasUnfilled('all good'));
$png = 'data:image/png;base64,'.base64_encode("\x89PNG\r\n\x1a\n".str_repeat('a', 50));
check('png ok', ContractMerge::validSignatureImage($png));
check('empty ok', ContractMerge::validSignatureImage(null));
check('svg rejected', ! ContractMerge::validSignatureImage('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='));
check('js rejected', ! ContractMerge::validSignatureImage('javascript:alert(1)'));
check('fake png rejected', ! ContractMerge::validSignatureImage('data:image/png;base64,'.base64_encode('not a png at all')));
check('oversize rejected', ! ContractMerge::validSignatureImage('data:image/png;base64,'.str_repeat('A', 300000)));
echo "\n$pass passed, $fail failed\n";
exit($fail ? 1 : 0);
