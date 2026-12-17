<?php
// Standalone check for the template merge logic: php tests/workflow_render_check.php
require __DIR__.'/../app/Services/WorkflowRunner.php';

use App\Services\WorkflowRunner;

$fail = 0;
$check = function (string $name, $got, $want) use (&$fail) {
    $ok = $got === $want;
    echo ($ok ? 'PASS' : 'FAIL')." $name\n";
    if (! $ok) { $fail++; echo "  got:  ".var_export($got, true)."\n  want: ".var_export($want, true)."\n"; }
};

$d = ['invitee_name' => 'Sarah', 'event_name' => '30 min'];
$check('replaces tags', WorkflowRunner::render('Hi {{invitee_name}}, {{event_name}}', $d), 'Hi Sarah, 30 min');
$check('tolerates spaces', WorkflowRunner::render('Hi {{ invitee_name }}', $d), 'Hi Sarah');
$check('unknown tag is empty', WorkflowRunner::render('A{{nope}}B', $d), 'AB');
$check('same tag twice', WorkflowRunner::render('{{invitee_name}}/{{invitee_name}}', $d), 'Sarah/Sarah');
$check('no tags untouched', WorkflowRunner::render("Plain\ntext", $d), "Plain\ntext");
$check('every advertised merge tag is plain a-z_', count(array_filter(WorkflowRunner::MERGE_TAGS, fn ($t) => ! preg_match('/^[a-z_]+$/', $t))), 0);

exit($fail ? 1 : 0);
