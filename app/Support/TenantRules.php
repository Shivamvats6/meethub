<?php

namespace App\Support;

use DateTimeImmutable;

/**
 * Pure rules for workspaces (no framework needed, so they are unit-testable):
 * URL slugs, database names, OAuth "state" strings that carry the workspace, expiry maths.
 */
class TenantRules
{
    /** First URL segments that must never become a workspace (routes, public files, common words). */
    public const RESERVED = [
        'super', 'api', 'oauth', 'auth', 'login', 'logout', 'register', 'signup', 'install', 'webhooks', 'up',
        'build', 'images', 'icons', 'storage', 'vendor', 'assets', 'static', 'public', 'hot', 'index', 'sw', 'offline',
        'manifest', 'favicon', 'robots', 'admin', 'app', 'www', 'mail', 'dashboard', 'help', 'support', 'docs', 'status',
        'sitemap', 'site', 'uploads', 'pricing', 'about', 'terms', 'privacy', 'contact', 'blog', 'demo', 'test', 'book', 'booking', 'null', 'undefined',
    ];

    public static function isValidSlug(string $slug): bool
    {
        return (bool) preg_match('/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/', $slug)
            && ! str_contains($slug, '--')
            && ! in_array($slug, self::RESERVED, true);
    }

    /** Turn "Acme Corp!" into a candidate slug ("acme-corp"). May still be invalid/reserved: check with isValidSlug. */
    public static function suggestSlug(string $name): string
    {
        $s = strtolower(trim(preg_replace('/[^a-zA-Z0-9]+/', '-', $name) ?? '', '-'));

        return substr($s, 0, 32);
    }

    /** MySQL database name for a workspace, e.g. prefix "sp_" + "acme-corp" = "sp_acme_corp". */
    public static function dbName(string $prefix, string $slug): string
    {
        $prefix = preg_replace('/[^a-z0-9_]/', '', strtolower($prefix)) ?? '';

        return substr($prefix.str_replace('-', '_', $slug), 0, 64);
    }

    public static function isSafeDbName(string $name): bool
    {
        return (bool) preg_match('/^[A-Za-z0-9_]{1,64}$/', $name);
    }

    /** OAuth state that remembers which workspace started the flow: "slug~purpose~nonce". */
    public static function makeState(string $slug, string $purpose, string $nonce): string
    {
        return $slug.'~'.$purpose.'~'.$nonce;
    }

    /** @return array{slug: string, purpose: string, nonce: string}|null */
    public static function parseState(string $state): ?array
    {
        $parts = explode('~', $state, 3);

        if (count($parts) !== 3 || ! preg_match('/^[a-z0-9-]{1,32}$/', $parts[0]) || ! preg_match('/^[a-z-]{1,20}$/', $parts[1]) || ! preg_match('/^[A-Za-z0-9]{16,80}$/', $parts[2])) {
            return null;
        }

        return ['slug' => $parts[0], 'purpose' => $parts[1], 'nonce' => $parts[2]];
    }

    /** New "valid until" after a payment: counts from today, or from the current end date if still in the future. */
    public static function extendValidUntil(?string $current, string $today, int $months): string
    {
        $t = new DateTimeImmutable($today);
        $base = ($current && new DateTimeImmutable($current) > $t) ? new DateTimeImmutable($current) : $t;

        if ($months <= 0) {
            return $base->format('Y-m-d');
        }

        $day = (int) $base->format('j');
        $first = $base->modify('first day of this month')->modify('+'.$months.' months');
        $day = min($day, (int) $first->format('t'));

        return $first->setDate((int) $first->format('Y'), (int) $first->format('n'), $day)->format('Y-m-d');
    }

    /** 'suspended' | 'expired' | null (usable). */
    public static function blockedReason(string $status, ?string $validUntil, string $today, int $graceDays = 0): ?string
    {
        if ($status === 'suspended' || $status === 'provisioning') {
            return 'suspended';
        }

        if ($validUntil !== null) {
            $last = (new DateTimeImmutable($validUntil))->modify('+'.max(0, $graceDays).' days');
            if ($last < new DateTimeImmutable($today)) {
                return 'expired';
            }
        }

        return null;
    }
}
