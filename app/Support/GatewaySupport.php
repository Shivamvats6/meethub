<?php

namespace App\Support;

/** Pure helpers for payment gateways and SMS (no framework needed, so they are unit-testable). */
class GatewaySupport
{
    private const ZERO_DECIMAL = ['JPY', 'KRW', 'VND', 'CLP', 'UGX'];

    /** 12.34 USD => 1234, 500 JPY => 500 */
    public static function minorUnits(float $amount, string $currency): int
    {
        return (int) round($amount * (in_array(strtoupper($currency), self::ZERO_DECIMAL, true) ? 1 : 100));
    }

    public static function fromMinor(int $minor, string $currency): float
    {
        return in_array(strtoupper($currency), self::ZERO_DECIMAL, true) ? (float) $minor : round($minor / 100, 2);
    }

    /** Stripe-Signature: "t=1700000000,v1=hex[,v1=hex...]". Signed payload is "t.body". */
    public static function stripeSignatureValid(string $payload, string $header, string $secret, int $now, int $tolerance = 300): bool
    {
        if ($secret === '' || $header === '') {
            return false;
        }

        $t = null;
        $sigs = [];
        foreach (explode(',', $header) as $part) {
            [$k, $v] = array_pad(explode('=', trim($part), 2), 2, '');
            if ($k === 't') {
                $t = (int) $v;
            } elseif ($k === 'v1') {
                $sigs[] = $v;
            }
        }

        if (! $t || ! $sigs || abs($now - $t) > $tolerance) {
            return false;
        }

        $expected = hash_hmac('sha256', $t.'.'.$payload, $secret);

        foreach ($sigs as $s) {
            if (hash_equals($expected, $s)) {
                return true;
            }
        }

        return false;
    }

    /** X-Razorpay-Signature = hex HMAC-SHA256 of the raw body. */
    public static function razorpaySignatureValid(string $payload, string $signature, string $secret): bool
    {
        return $secret !== '' && $signature !== '' && hash_equals(hash_hmac('sha256', $payload, $secret), $signature);
    }

    /**
     * Turns what a guest typed into +E.164-ish digits. Returns null when it cannot be a phone number.
     * A bare 10-digit number gets the default country code (e.g. "91" for India).
     */
    public static function normalizePhone(?string $raw, ?string $defaultCountryCode = null): ?string
    {
        $raw = trim((string) $raw);
        if ($raw === '') {
            return null;
        }

        $plus = str_starts_with($raw, '+');
        $digits = preg_replace('/\D+/', '', $raw);

        if (! $plus && str_starts_with($digits, '00')) {
            $plus = true;
            $digits = substr($digits, 2);
        }

        if (! $plus) {
            $digits = ltrim($digits, '0') === '' ? '' : $digits;
            if ($defaultCountryCode && strlen($digits) <= 11) {
                $digits = $defaultCountryCode.ltrim($digits, '0');
            }
        }

        return strlen($digits) >= 8 && strlen($digits) <= 15 ? '+'.$digits : null;
    }

    /** Fills {to} and {message} in a template for the custom SMS gateway. $mode: url | json | form */
    public static function fillTemplate(string $template, string $to, string $message, string $mode): string
    {
        $enc = match ($mode) {
            'json' => fn ($v) => trim(json_encode($v, JSON_UNESCAPED_UNICODE), '"'),
            default => fn ($v) => rawurlencode($v),
        };

        return str_replace(['{to}', '{message}'], [$enc($to), $enc($message)], $template);
    }
}
