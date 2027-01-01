<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class SettingsController extends Controller
{
    /** Public: used by the login page and booking pages for branding. */
    public function branding(): JsonResponse
    {
        return response()->json($this->brandingPayload());
    }

    /** Web app manifest (installable PWA). Dynamic so the app name and theme colour follow Settings > Branding. */
    public function manifest(): \Illuminate\Http\JsonResponse
    {
        $name = Setting::get('app_name', \App\Support\Platform::name());
        $color = Setting::get('primary_color', '#DC2626');
        $scope = rtrim((string) parse_url(url('/'), PHP_URL_PATH), '/').'/';
        $icon = fn (string $f, int $n, string $purpose = 'any') => [
            'src' => \App\Support\Platform::pwaIcon($f), 'sizes' => $n.'x'.$n, 'type' => 'image/png', 'purpose' => $purpose,
        ];

        return response()->json([
            'id' => $scope,
            'name' => $name,
            'short_name' => mb_substr($name, 0, 12),
            'description' => 'Scheduling, bookings, contacts, contracts and invoices.',
            'start_url' => $scope.'?source=pwa',
            'scope' => $scope,
            'display' => 'standalone',
            'orientation' => 'any',
            'background_color' => '#F8FAFC',
            'theme_color' => $color,
            'icons' => [
                $icon('icon-192.png', 192), $icon('icon-512.png', 512),
                $icon('maskable-192.png', 192, 'maskable'), $icon('maskable-512.png', 512, 'maskable'),
            ],
            'shortcuts' => [
                ['name' => 'Bookings', 'url' => $scope.'bookings?source=pwa', 'icons' => [$icon('icon-192.png', 192)]],
                ['name' => 'Calendar', 'url' => $scope.'calendar?source=pwa', 'icons' => [$icon('icon-192.png', 192)]],
            ],
        ], 200, ['Content-Type' => 'application/manifest+json', 'Cache-Control' => 'public, max-age=3600']);
    }

    /** Admin: everything the settings screen needs (SMTP password is never returned). */
    public function show(): JsonResponse
    {
        return response()->json([
            'branding' => $this->brandingPayload(),
            'smtp' => [
                'smtp_host' => Setting::get('smtp_host'),
                'smtp_port' => Setting::get('smtp_port', '587'),
                'smtp_username' => Setting::get('smtp_username'),
                'smtp_password_set' => (bool) Setting::get('smtp_password'),
                'smtp_encryption' => Setting::get('smtp_encryption', 'tls'),
                'mail_from_address' => Setting::get('mail_from_address'),
                'mail_from_name' => Setting::get('mail_from_name'),
            ],
            // Google / Zoom / Microsoft / Webex apps are owned by the platform (super admin), not by the workspace.
            'google' => [
                'available' => \App\Support\Platform::isConfigured('google'),
                'login_enabled' => Setting::get('google_login_enabled') !== '0',
            ],
            'uses_platform_smtp' => ! Setting::usesOwnSmtp() && (bool) \App\Models\PlatformSetting::get('smtp_host'),
            'own_smtp_allowed' => Setting::ownSmtpAllowed(),
        ]);
    }

    /** Workspace-level toggle for "Sign in with Google" (the Google app itself is owned by the platform). */
    public function updateGoogle(Request $request): JsonResponse
    {
        $data = $request->validate(['login_enabled' => 'required|boolean']);

        if ($data['login_enabled'] && ! \App\Support\Platform::isConfigured('google')) {
            return response()->json(['message' => 'Google sign-in is not available on this platform yet. Please contact support.'], 422);
        }
        Setting::put('google_login_enabled', $data['login_enabled'] ? '1' : '0');

        return response()->json(['ok' => true]);
    }

    public function updateBranding(Request $request): JsonResponse
    {
        $data = $request->validate([
            'app_name' => 'required|string|max:100',
            'primary_color' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'logo_size' => 'sometimes|integer|min:20|max:120',   // logo height in px (sidebar, login, booking pages)
            'icon_size' => 'sometimes|integer|min:20|max:64',    // small app icon in px (phone header)
        ]);

        Setting::putMany(array_map(fn ($v) => (string) $v, $data));

        return response()->json($this->brandingPayload());
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        // SVG is intentionally not allowed (can carry scripts).
        $request->validate(['logo' => 'required|image|mimes:png,jpg,jpeg,webp|max:2048']);
        $this->storeBrandFile($request->file('logo'), 'logo_path', 'logo');

        return response()->json($this->brandingPayload());
    }

    public function removeLogo(): JsonResponse
    {
        $this->dropBrandFile('logo_path');

        return response()->json($this->brandingPayload());
    }

    public function uploadFavicon(Request $request): JsonResponse
    {
        $request->validate(['favicon' => 'required|file|mimes:png,jpg,jpeg,webp,ico|max:512']);
        $this->storeBrandFile($request->file('favicon'), 'favicon_path', 'favicon');

        return response()->json($this->brandingPayload());
    }

    public function removeFavicon(): JsonResponse
    {
        $this->dropBrandFile('favicon_path');

        return response()->json($this->brandingPayload());
    }

    private function storeBrandFile(\Illuminate\Http\UploadedFile $file, string $setting, string $prefix): void
    {
        $slug = \App\Support\Tenancy::current()?->slug ?? '_shared';
        $dir = public_path('uploads/'.$slug);
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $ext = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension());
        $name = $prefix.'-'.time().'.'.$ext;
        $file->move($dir, $name);

        $this->dropBrandFile($setting); // remove the previous file
        Setting::put($setting, 'uploads/'.$slug.'/'.$name);
    }

    private function dropBrandFile(string $setting): void
    {
        $old = Setting::get($setting);
        if ($old && is_file(public_path($old))) {
            @unlink(public_path($old));
        }
        Setting::put($setting, null);
    }

    public function updateSmtp(Request $request): JsonResponse
    {
        if (! Setting::ownSmtpAllowed()) {
            return response()->json(['message' => 'Email is managed by the platform. Your emails are sent from the platform mail server.'], 403);
        }

        $data = $request->validate([
            'smtp_host' => 'nullable|string',
            'smtp_port' => 'nullable|integer',
            'smtp_username' => 'nullable|string',
            'smtp_password' => 'nullable|string', // empty = keep existing
            'smtp_encryption' => 'required|in:tls,ssl,none',
            'mail_from_address' => 'required|email',
            'mail_from_name' => 'nullable|string',
        ]);

        if (blank($data['smtp_host'] ?? null) && (filled($data['smtp_username'] ?? null) || filled($request->input('smtp_password')))) {
            return response()->json(['message' => 'Enter the SMTP host too (for Gmail it is smtp.gmail.com). Without a host no email can be sent.', 'errors' => ['smtp_host' => ['The SMTP host is required.']]], 422);
        }

        $password = $data['smtp_password'] ?? null;
        unset($data['smtp_password']);

        Setting::putMany(array_map(fn ($v) => $v === null ? null : (string) $v, $data));

        if ($password !== null && $password !== '') {
            Setting::put('smtp_password', $password, true);
        }

        return response()->json(['ok' => true]);
    }

    public function testSmtp(Request $request): JsonResponse
    {
        Setting::applyMailConfig();

        if (! Setting::mailReady()) {
            return response()->json(['ok' => false, 'message' => 'No SMTP host is saved yet, so nothing was sent. Enter the SMTP host (for Gmail: smtp.gmail.com), save, then test again.'], 422);
        }

        try {
            Mail::raw('Your SMTP settings work.', function ($message) use ($request) {
                $message->to($request->user()->email)->subject(Setting::get('app_name', \App\Support\Platform::name()).' test email');
            });
        } catch (\Throwable $e) {
            return response()->json(['ok' => false, 'message' => $e->getMessage()], 422);
        }

        return response()->json(['ok' => true, 'message' => 'Test email sent to '.$request->user()->email.'.']);
    }

    /** @return array<string, mixed> */
    private function brandingPayload(): array
    {
        $logo = Setting::get('logo_path');
        $inactive = \App\Support\Tenancy::current()?->blockedReason();

        return [
            'app_name' => Setting::get('app_name', \App\Support\Platform::name()),
            'primary_color' => Setting::get('primary_color', '#DC2626'),
            'logo_url' => $logo ? asset($logo) : null,
            'logo_size' => (int) Setting::get('logo_size', 36),
            'icon_size' => (int) Setting::get('icon_size', 32),
            'favicon_url' => ($fav = Setting::get('favicon_path')) ? asset($fav) : null,
            'google_login' => (bool) GoogleLoginController::enabled(),
            'billing_live' => \App\Services\Billing\SubscriptionBilling::live(),
            'trial_days_left' => ($t = \App\Support\Tenancy::current()) && $t->is_trial && $t->valid_until
                ? (int) now()->startOfDay()->diffInDays($t->valid_until->copy()->startOfDay(), false) : null,
            'inactive' => $inactive, // 'suspended' | 'expired' | null
            'inactive_message' => $inactive ? (\App\Models\PlatformSetting::get('inactive_message')
                ?: 'This workspace is currently unavailable. Please contact the account owner or support.') : null,
        ];
    }
}
