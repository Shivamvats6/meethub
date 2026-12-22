<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Accepts every timezone name PHP can load, including legacy aliases such as Asia/Calcutta
 * (browsers still report those) which the built-in "timezone" rule can reject on some servers.
 */
class AnyTimezone implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        try {
            new \DateTimeZone((string) $value);
        } catch (\Throwable $e) {
            $fail('The :attribute must be a valid timezone.');
        }
    }
}
