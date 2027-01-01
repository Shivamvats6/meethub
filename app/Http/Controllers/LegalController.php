<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\Setting;
use App\Support\Tenancy;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Str;

/** Public Privacy Policy and Terms pages: one set for the platform (/privacy, /terms) and one per workspace (/{slug}/privacy). */
class LegalController extends Controller
{
    private const UPDATED = '17 December 2026';

    public function privacy(): View
    {
        return Tenancy::current() ? view('legal.privacy', $this->data('privacy')) : $this->platform('privacy');
    }

    public function terms(): View
    {
        return Tenancy::current() ? view('legal.terms', $this->data('terms')) : $this->platform('terms');
    }

    /** The platform's own policy pages are written in Markdown (resources/legal/*.md) and split into numbered sections. */
    private function platform(string $page): View
    {
        $md = (string) file_get_contents(resource_path('legal/'.$page.'.md'));
        $parts = preg_split('/^## /m', $md);
        array_shift($parts); // title and effective-date lines: shown in the page header instead
        $sections = [];
        foreach ($parts as $i => $part) {
            [$heading, $body] = array_pad(explode("\n", $part, 2), 2, '');
            $title = trim(preg_replace('/^\d+\.\s*/', '', $heading));
            $html = Str::markdown(trim($body), ['html_input' => 'strip', 'allow_unsafe_links' => false]);
            $html = str_replace('<a href="http', '<a target="_blank" rel="noopener" href="http', $html);
            $sections[] = ['id' => 's'.($i + 1), 'n' => str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT), 'title' => $title, 'html' => $html];
        }

        return view('legal.platform', array_merge($this->data($page), ['sections' => $sections, 'updated' => 'January 1, 2027', 'email' => 'welcome@bookme21.com']));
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
            'privacyUrl' => $base.($tenant ? '/privacy' : '/privacy-policy'),
            'termsUrl' => $base.($tenant ? '/terms' : '/terms-and-conditions'),
            'updated' => self::UPDATED,
        ];
    }
}
