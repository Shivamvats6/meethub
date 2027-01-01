<?php

namespace App\Support;

use App\Models\PlatformSetting;

/** Platform-level (shared) integration credentials and URLs. */
class Platform
{
    public const OAUTH = ['google', 'zoom', 'microsoft', 'webex'];

    /** Site root (scheme + host, no workspace path). APP_URL when set, else the current request. */
    /** Product name used in emails and as the default workspace name. */
    public static function name(): string
    {
        try {
            $n = trim((string) \App\Models\PlatformSetting::get('brand_name', ''));
        } catch (\Throwable $e) {
            $n = '';
        }

        return $n !== '' ? $n : 'BookMe21.com';
    }

    /** Platform (super admin) branding: name, logo, favicon. Used on /super, the landing page and the central legal pages. */
    public static function branding(): array
    {
        $logo = \App\Models\PlatformSetting::get('brand_logo_path');
        $fav = \App\Models\PlatformSetting::get('brand_favicon_path');

        return [
            'name' => self::name(),
            'logo_url' => $logo ? asset($logo) : asset('brand/bookme21-logo.png'),
            'favicon_url' => $fav ? asset($fav) : null,
            'logo_size' => (int) \App\Models\PlatformSetting::get('brand_logo_size', 36),
            'pwa_icon_url' => self::pwaIcon('icon-192.png'),
            'google_login' => self::isConfigured('google'),
            'pwa_custom' => (bool) \App\Models\PlatformSetting::get('pwa_icon_version'),
        ];
    }

    /** URL of one installable-app icon: the uploaded set if there is one, else the bundled default. */
    public static function pwaIcon(string $file): string
    {
        $v = \App\Models\PlatformSetting::get('pwa_icon_version');

        return $v
            ? asset('uploads/_platform/pwa/'.$file).'?v='.$v
            : asset('icons/'.$file);
    }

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
