<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\Setting;
use App\Support\Tenancy;
use Illuminate\Contracts\View\View;

/** Public Privacy Policy and Terms pages: one set for the platform (/privacy, /terms) and one per workspace (/{slug}/privacy). */
class LegalController extends Controller
{
    private const UPDATED = '17 December 2026';

    public function privacy(): View
    {
        return view('legal.privacy', $this->data('privacy'));
    }

    public function terms(): View
    {
        return view('legal.terms', $this->data('terms'));
    }

    /** @return array<string, mixed> */
    private function data(string $page): array
    {
        $tenant = Tenancy::current();
        $base = rtrim(url('/'), '/'); // already includes /{slug} inside a workspace
        $pb = $tenant ? null : \App\Support\Platform::branding();

        $email = $tenant
            ? (Setting::get('mail_from_address') ?: PlatformSetting::get('legal_email'))
            : PlatformSetting::get('legal_email');

        return [
            'page' => $page,
            'isTenant' => (bool) $tenant,
            'brand' => $tenant ? Setting::get('app_name', \App\Support\Platform::name()) : $pb['name'],
            'color' => $tenant ? Setting::get('primary_color', '#DC2626') : '#DC2626',
            'logo' => $tenant ? (($l = Setting::get('logo_path')) ? asset($l) : null) : $pb['logo_url'],
            'favicon' => $tenant ? (($f = Setting::get('favicon_path')) ? asset($f) : asset('icons/favicon-32.png')) : ($pb['favicon_url'] ?: asset('icons/favicon-32.png')),
            'email' => $email ?: 'support@devobyte.in',
            'home' => $tenant ? $base.'/login' : $base.'/',
            'privacyUrl' => $base.'/privacy',
            'termsUrl' => $base.'/terms',
            'updated' => self::UPDATED,
        ];
    }
}
