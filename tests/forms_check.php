<?php
// Standalone checks for question validation and routing rules: php tests/forms_check.php
require __DIR__.'/../app/Support/FormSchema.php';
require __DIR__.'/../app/Support/RoutingEngine.php';

use App\Support\FormSchema;
use App\Support\RoutingEngine;

$fail = 0;
$check = function (string $name, $got, $want) use (&$fail) {
    $ok = $got === $want;
    echo ($ok ? 'PASS' : 'FAIL')." $name\n";
    if (! $ok) { $fail++; echo '  got:  '.json_encode($got)."\n  want: ".json_encode($want)."\n"; }
};

// ---- normalize
$n = FormSchema::normalize([
    ['label' => ' Company ', 'type' => 'text', 'required' => true],
    ['label' => '', 'type' => 'text'],
    ['label' => 'Budget', 'type' => 'select', 'options' => ['Low', ' High ', 'Low', '']],
    ['label' => 'Pick', 'type' => 'radio', 'options' => []],
    ['label' => 'Weird', 'type' => 'nope'],
]);
$check('normalize drops empty labels', count($n), 4);
$check('normalize trims label', $n[0]['label'], 'Company');
$check('normalize dedupes options', $n[1]['options'], ['Low', 'High']);
$check('choice without options becomes text', $n[2]['type'], 'text');
$check('unknown type becomes text', $n[3]['type'], 'text');
$check('ids are generated', (bool) preg_match('/^q_[0-9a-f]{8}$/', $n[0]['id']), true);
$ids = array_column($n, 'id');
$check('ids unique', count($ids), count(array_unique($ids)));
$tooMany = FormSchema::normalize(array_fill(0, 30, ['label' => 'x']));
$check('max 20 fields', count($tooMany), 20);

// ---- validateAnswers
$fields = [
    ['id' => 'name_q', 'label' => 'Company', 'type' => 'text', 'required' => true, 'options' => []],
    ['id' => 'mail_q', 'label' => 'Work email', 'type' => 'email', 'required' => false, 'options' => []],
    ['id' => 'size_q', 'label' => 'Team size', 'type' => 'number', 'required' => false, 'options' => []],
    ['id' => 'plan_q', 'label' => 'Plan', 'type' => 'select', 'required' => true, 'options' => ['Free', 'Pro']],
    ['id' => 'tool_q', 'label' => 'Tools', 'type' => 'checkbox', 'required' => false, 'options' => ['A', 'B', 'C']],
];
[$ok, $err] = FormSchema::validateAnswers($fields, ['name_q' => ' Acme ', 'plan_q' => 'Pro', 'tool_q' => ['A', 'C'], 'mail_q' => 'x@y.com', 'size_q' => '12']);
$check('valid answers: no errors', $err, []);
$check('valid answers: trimmed value', $ok[0]['value'], 'Acme');
$check('valid answers: checkbox array', $ok[4]['value'], ['A', 'C']);
[, $err] = FormSchema::validateAnswers($fields, []);
$check('required fields reported', array_keys($err), ['name_q', 'plan_q']);
[, $err] = FormSchema::validateAnswers($fields, ['name_q' => 'A', 'plan_q' => 'Gold']);
$check('invalid select choice', array_keys($err), ['plan_q']);
[, $err] = FormSchema::validateAnswers($fields, ['name_q' => 'A', 'plan_q' => 'Pro', 'mail_q' => 'nope', 'size_q' => 'abc', 'tool_q' => ['Z']]);
$check('email/number/checkbox errors', array_keys($err), ['mail_q', 'size_q', 'tool_q']);
[$ok] = FormSchema::validateAnswers($fields, ['name_q' => 'A', 'plan_q' => 'Free', 'bogus' => 'ignored']);
$check('unknown answer keys ignored', array_column($ok, 'id'), ['name_q', 'plan_q']);
$check('display array', FormSchema::display(['A', 'B']), 'A, B');

// ---- routing
$fallback = ['type' => 'message', 'message' => 'Not a fit'];
$rules = [
    ['field_id' => 'size', 'operator' => 'gt', 'value' => '50', 'action' => ['type' => 'event_type', 'event_type_id' => 1]],
    ['field_id' => 'plan', 'operator' => 'equals', 'value' => 'Pro', 'action' => ['type' => 'event_type', 'event_type_id' => 2]],
    ['field_id' => 'country', 'operator' => 'any_of', 'value' => 'US, Canada', 'action' => ['type' => 'redirect', 'url' => 'https://x.test']],
];
$r = RoutingEngine::evaluate($rules, $fallback, ['size' => '120', 'plan' => 'Pro']);
$check('first matching rule wins', [$r['rule_index'], $r['action']['event_type_id']], [0, 1]);
$r = RoutingEngine::evaluate($rules, $fallback, ['size' => '10', 'plan' => 'pro']);
$check('equals is case-insensitive', [$r['rule_index'], $r['action']['event_type_id']], [1, 2]);
$r = RoutingEngine::evaluate($rules, $fallback, ['size' => '10', 'plan' => 'Free', 'country' => 'canada']);
$check('any_of list', $r['action']['type'], 'redirect');
$r = RoutingEngine::evaluate($rules, $fallback, ['size' => '10', 'plan' => 'Free', 'country' => 'India']);
$check('fallback when nothing matches', [$r['rule_index'], $r['action']['type']], [null, 'message']);
$check('contains', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'contains', 'value' => 'shop'], ['a' => 'My Shopify store']), true);
$check('contains on checkbox array', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'equals', 'value' => 'B'], ['a' => ['A', 'B']]), true);
$check('not_equals', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'not_equals', 'value' => 'x'], ['a' => 'y']), true);
$check('not_equals when empty answer', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'not_equals', 'value' => 'x'], []), true);
$check('lt', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'lt', 'value' => '5'], ['a' => '3']), true);
$check('gt with text answer is false', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'gt', 'value' => '5'], ['a' => 'many']), false);
$check('not_empty false when missing', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'not_empty'], []), false);
$check('unknown operator never matches', RoutingEngine::matches(['field_id' => 'a', 'operator' => 'zzz', 'value' => 'x'], ['a' => 'x']), false);

exit($fail ? 1 : 0);
