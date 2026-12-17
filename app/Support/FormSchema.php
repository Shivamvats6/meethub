<?php

namespace App\Support;

/**
 * Question definitions (booking questions and routing-form fields) and answer validation.
 * Pure PHP so it can be tested without Laravel: php tests/forms_check.php
 */
final class FormSchema
{
    public const TYPES = ['text', 'textarea', 'email', 'phone', 'number', 'select', 'radio', 'checkbox'];
    public const CHOICE = ['select', 'radio', 'checkbox'];
    public const MAX_FIELDS = 20;

    /**
     * Cleans what the form builder sends: valid types, unique ids, trimmed options.
     *
     * @param  array<int, mixed>  $fields
     * @return array<int, array{id:string,label:string,type:string,required:bool,options:array<int,string>}>
     */
    public static function normalize(array $fields): array
    {
        $out = [];
        $seen = [];

        foreach ($fields as $f) {
            if (! is_array($f) || count($out) >= self::MAX_FIELDS) {
                continue;
            }

            $label = trim((string) ($f['label'] ?? ''));
            if ($label === '') {
                continue;
            }

            $type = (string) ($f['type'] ?? 'text');
            $type = in_array($type, self::TYPES, true) ? $type : 'text';

            $id = (string) ($f['id'] ?? '');
            if (! preg_match('/^[a-z0-9_]{3,40}$/', $id) || isset($seen[$id])) {
                do {
                    $id = 'q_'.bin2hex(random_bytes(4));
                } while (isset($seen[$id]));
            }
            $seen[$id] = true;

            $options = [];
            if (in_array($type, self::CHOICE, true)) {
                foreach ((array) ($f['options'] ?? []) as $o) {
                    $o = trim((string) $o);
                    if ($o !== '' && ! in_array($o, $options, true) && count($options) < 50) {
                        $options[] = mb_substr($o, 0, 120);
                    }
                }
                if (! $options) {
                    $type = 'text'; // a choice question without choices makes no sense
                }
            }

            $out[] = [
                'id' => $id,
                'label' => mb_substr($label, 0, 200),
                'type' => $type,
                'required' => ! empty($f['required']),
                'options' => $options,
            ];
        }

        return $out;
    }

    /**
     * @param  array<int, array<string,mixed>>  $fields  normalized fields
     * @param  array<string, mixed>  $answers  question id => value
     * @return array{0: array<int, array{id:string,label:string,type:string,value:string|array<int,string>}>, 1: array<string,string>}  [answers, errors by field id]
     */
    public static function validateAnswers(array $fields, array $answers): array
    {
        $clean = [];
        $errors = [];

        foreach ($fields as $f) {
            $id = $f['id'];
            $raw = $answers[$id] ?? null;
            $label = $f['label'];

            if ($f['type'] === 'checkbox') {
                $vals = array_values(array_filter(array_map(fn ($v) => trim((string) $v), is_array($raw) ? $raw : ($raw === null || $raw === '' ? [] : [$raw])), fn ($v) => $v !== ''));
                if (! $vals) {
                    if (! empty($f['required'])) {
                        $errors[$id] = $label.' is required.';
                    }
                    continue;
                }
                foreach ($vals as $v) {
                    if (! in_array($v, $f['options'], true)) {
                        $errors[$id] = $label.' has an invalid choice.';
                        continue 2;
                    }
                }
                $clean[] = ['id' => $id, 'label' => $label, 'type' => 'checkbox', 'value' => $vals];
                continue;
            }

            $v = is_array($raw) || $raw === null ? '' : trim((string) $raw);

            if ($v === '') {
                if (! empty($f['required'])) {
                    $errors[$id] = $label.' is required.';
                }
                continue;
            }

            $max = $f['type'] === 'textarea' ? 2000 : ($f['type'] === 'phone' ? 40 : 500);
            if (mb_strlen($v) > $max) {
                $errors[$id] = $label.' is too long.';
                continue;
            }

            if ($f['type'] === 'email' && ! filter_var($v, FILTER_VALIDATE_EMAIL)) {
                $errors[$id] = $label.' must be a valid email.';
                continue;
            }
            if ($f['type'] === 'number' && ! is_numeric($v)) {
                $errors[$id] = $label.' must be a number.';
                continue;
            }
            if (in_array($f['type'], ['select', 'radio'], true) && ! in_array($v, $f['options'], true)) {
                $errors[$id] = $label.' has an invalid choice.';
                continue;
            }

            $clean[] = ['id' => $id, 'label' => $label, 'type' => $f['type'], 'value' => $v];
        }

        return [$clean, $errors];
    }

    /** @param  string|array<int,string>  $value */
    public static function display($value): string
    {
        return is_array($value) ? implode(', ', $value) : (string) $value;
    }
}
