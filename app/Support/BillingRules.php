<?php

namespace App\Support;

/** Pure billing rules (no framework needed, so they are unit-testable). */
class BillingRules
{
    public const PERIODS = ['monthly', 'yearly', 'lifetime'];

    public static function months(string $period): int
    {
        return match ($period) { 'monthly' => 1, 'yearly' => 12, default => 0 };
    }

    public static function periodLabel(string $period): string
    {
        return match ($period) { 'monthly' => 'Monthly', 'yearly' => 'Yearly', 'lifetime' => 'Lifetime (one-time)', default => ucfirst($period) };
    }

    /**
     * New "valid until" date after a paid order. Lifetime plans never expire (null).
     * Counts from today, or from the current end date when the workspace is still running (so nothing is lost).
     * A trial's remaining days are not carried over: the paid period starts today.
     */
    public static function validUntilAfter(string $period, ?string $current, string $today, bool $wasTrial): ?string
    {
        if ($period === 'lifetime') {
            return null;
        }

        return TenantRules::extendValidUntil($wasTrial ? null : $current, $today, self::months($period));
    }

    /** Does the amount reported by the gateway cover the order? (both in minor units, e.g. paise/cents) */
    public static function paidEnough(int $paidMinor, int $orderMinor): bool
    {
        return $orderMinor > 0 && $paidMinor >= $orderMinor;
    }

    /** Plan limit check. null limit = unlimited. */
    public static function withinLimit(?int $limit, int $currentCount): bool
    {
        return $limit === null || $currentCount < $limit;
    }

    public static function trialEnd(string $today, int $days): string
    {
        return (new \DateTimeImmutable($today))->modify('+'.max(1, $days).' days')->format('Y-m-d');
    }

    /** Price after a coupon. @return array{0: float, 1: float} [final price, discount] */
    public static function discounted(string $type, float $value, float $price): array
    {
        $off = $type === 'percent' ? round($price * min(100.0, max(0.0, $value)) / 100, 2) : round(max(0.0, $value), 2);
        $off = min($price, $off);

        return [round($price - $off, 2), $off];
    }

    /** Which reminder (if any) is due `$days` days before the end date (negative = days after it ended). */
    public static function reminderKind(int $days): ?string
    {
        return match (true) {
            $days === 7 => 'd7', $days === 3 => 'd3', $days === 1 => 'd1', $days === -1 => 'x1', $days === -7 => 'x7', default => null,
        };
    }

    /** Monthly-equivalent revenue of one paid period. Lifetime (0 months) is not recurring. */
    public static function monthlyValue(float $amount, int $months): float
    {
        return $months > 0 ? round($amount / $months, 2) : 0.0;
    }
}
