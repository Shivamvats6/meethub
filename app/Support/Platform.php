<?php

namespace App\Support;

use App\Models\PlatformSetting;

/** Platform-level (shared) integration credentials and URLs. */
class Platform
{
    public const OAUTH = ['google', 'zoom', 'microsoft', 'webex'];

    /** Site root (scheme + host, no workspace path). APP_URL when set, else the current request. */
    public static function baseUrl(): string
    {
        $u = rtrim((string) config('app.url'), '/');

        if ($u !== '' && $u !== 'http://localhost') {
            return $u;
        }

        return app()->runningInConsole() ? ($u ?: 'http://localhost') : request()->getSchemeAndHttpHost();
    }

    /** The ONE redirect URI registered per provider in Google Cloud / Zoom / Azure / Webex. */
    public static function redirectUri(string $provider): string
    {
        return self::baseUrl().'/oauth/'.$provider.'/callback';
    }

    public static function clientId(string $provider): ?string
    {
        return PlatformSetting::get($provider.'_client_id');
    }

    public static function clientSecret(string $provider): ?string
    {
        return PlatformSetting::get($provider.'_client_secret');
    }

    public static function isConfigured(string $provider): bool
    {
        return (bool) (self::clientId($provider) && self::clientSecret($provider));
    }
}
