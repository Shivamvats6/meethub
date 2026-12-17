<?php

namespace App\Support;

/**
 * Decides where a routing-form submission goes. First matching rule wins, otherwise the fallback.
 * Pure PHP (tested with php tests/forms_check.php).
 *
 * Rule: {field_id, operator, value, action}   Action: {type: event_type|message|redirect, ...}
 */
final class RoutingEngine
{
    public const OPERATORS = ['equals', 'not_equals', 'contains', 'any_of', 'gt', 'lt', 'not_empty'];

    /**
     * @param  array<int, array<string,mixed>>  $rules
     * @param  array<string,mixed>  $fallback
     * @param  array<string, string|array<int,string>>  $answers  field id => value
     * @return array{action: array<string,mixed>, rule_index: int|null}
     */
    public static function evaluate(array $rules, array $fallback, array $answers): array
    {
        foreach ($rules as $i => $rule) {
            if (self::matches($rule, $answers)) {
                return ['action' => $rule['action'] ?? $fallback, 'rule_index' => $i];
            }
        }

        return ['action' => $fallback, 'rule_index' => null];
    }

    /** @param  array<string,mixed>  $rule  @param  array<string, string|array<int,string>>  $answers */
    public static function matches(array $rule, array $answers): bool
    {
        $field = (string) ($rule['field_id'] ?? '');
        $op = (string) ($rule['operator'] ?? '');
        $expected = trim((string) ($rule['value'] ?? ''));

        $given = $answers[$field] ?? '';
        $values = array_map(fn ($v) => mb_strtolower(trim((string) $v)), is_array($given) ? $given : [$given]);
        $values = array_values(array_filter($values, fn ($v) => $v !== ''));
        $exp = mb_strtolower($expected);

        switch ($op) {
            case 'not_empty':
                return count($values) > 0;
            case 'equals':
                return in_array($exp, $values, true);
            case 'not_equals':
                return ! in_array($exp, $values, true);
            case 'contains':
                foreach ($values as $v) {
                    if ($exp !== '' && str_contains($v, $exp)) {
                        return true;
                    }
                }

                return false;
            case 'any_of':
                $list = array_filter(array_map(fn ($s) => mb_strtolower(trim($s)), explode(',', $expected)), fn ($s) => $s !== '');

                return (bool) array_intersect($values, $list);
            case 'gt':
            case 'lt':
                foreach ($values as $v) {
                    if (is_numeric($v) && is_numeric($expected)) {
                        if ($op === 'gt' ? (float) $v > (float) $expected : (float) $v < (float) $expected) {
                            return true;
                        }
                    }
                }

                return false;
            default:
                return false;
        }
    }
}
