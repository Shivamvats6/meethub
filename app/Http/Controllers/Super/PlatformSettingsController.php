<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Support\Platform;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Super admin: the shared integration apps, fallback SMTP and offline-billing rules. Secrets are never sent back. */
class PlatformSettingsController extends Controller
{
    public function show(): JsonResponse
    {
        $apps = [];
        foreach (Platform::OAUTH as $p) {
            $apps[$p] = [
                'client_id' => PlatformSetting::get($p.'_client_id'),
                'client_secret_set' => (bool) PlatformSetting::get($p.'_client_secret'),
                'redirect_uri' => Platform::redirectUri($p),
            ];
        }
        $apps['microsoft']['tenant'] = PlatformSetting::get('microsoft_tenant', 'common');

        return response()->json([
            'base_url' => Platform::baseUrl(),
            'base_url_is_default' => in_array(rtrim((string) config('app.url'), '/'), ['', 'http://localhost'], true),
            'branding' => Platform::branding(),
            'apps' => $apps,
            'smtp' => [
                'smtp_host' => PlatformSetting::get('smtp_host'),
                'smtp_port' => PlatformSetting::get('smtp_port', '587'),
                'smtp_username' => PlatformSetting::get('smtp_username'),
                'smtp_password_set' => (bool) PlatformSetting::get('smtp_password'),
                'smtp_encryption' => PlatformSetting::get('smtp_encryption', 'tls'),
                'mail_from_address' => PlatformSetting::get('mail_from_address'),
            ],
            'billing' => [
                'grace_days' => (int) PlatformSetting::get('grace_days', 0),
                'inactive_message' => PlatformSetting::get('inactive_message'),
                'legal_email' => PlatformSetting::get('legal_email'),
                'gateway' => PlatformSetting::get('billing_gateway', ''),
                'trial_days' => (int) PlatformSetting::get('trial_days', 14),
                'allow_workspace_smtp' => PlatformSetting::get('allow_workspace_smtp', '1') !== '0',
                'reminders_enabled' => PlatformSetting::get('reminders_enabled', '1') !== '0',
                'stripe_secret_set' => (bool) PlatformSetting::get('stripe_secret'),
                'stripe_webhook_secret_set' => (bool) PlatformSetting::get('stripe_webhook_secret'),
                'razorpay_key_id' => PlatformSetting::get('razorpay_key_id'),
                'razorpay_key_secret_set' => (bool) PlatformSetting::get('razorpay_key_secret'),
                'razorpay_webhook_secret_set' => (bool) PlatformSetting::get('razorpay_webhook_secret'),
                'live' => \App\Services\Billing\SubscriptionBilling::live(),
                'webhook_stripe' => Platform::baseUrl().'/webhooks/billing/stripe',
                'webhook_razorpay' => Platform::baseUrl().'/webhooks/billing/razorpay',
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $d = $request->validate([
            'apps' => 'sometimes|array',
            'apps.*.client_id' => 'nullable|string|max:300',
            'apps.*.client_secret' => 'nullable|string|max:500', // empty = keep existing
            'apps.microsoft.tenant' => 'nullable|string|max:100',
            'smtp' => 'sometimes|array',
            'smtp.smtp_host' => 'nullable|string|max:190',
            'smtp.smtp_port' => 'nullable|integer|min:1|max:65535',
            'smtp.smtp_username' => 'nullable|string|max:190',
            'smtp.smtp_password' => 'nullable|string|max:300',
            'smtp.smtp_encryption' => 'nullable|in:tls,ssl,none',
            'smtp.mail_from_address' => 'nullable|email|max:190',
            'billing' => 'sometimes|array',
            'billing.grace_days' => 'nullable|integer|min:0|max:90',
            'billing.inactive_message' => 'nullable|string|max:500',
            'billing.legal_email' => 'nullable|email|max:190',
            'billing.gateway' => 'nullable|in:,stripe,razorpay',
            'billing.trial_days' => 'nullable|integer|min:1|max:90',
            'billing.allow_workspace_smtp' => 'nullable|boolean',
            'billing.reminders_enabled' => 'nullable|boolean',
            'billing.stripe_secret' => 'nullable|string|max:300',
            'billing.stripe_webhook_secret' => 'nullable|string|max:300',
            'billing.razorpay_key_id' => 'nullable|string|max:120',
            'billing.razorpay_key_secret' => 'nullable|string|max:300',
            'billing.razorpay_webhook_secret' => 'nullable|string|max:300',
        ]);

        foreach (($d['apps'] ?? []) as $provider => $a) {
            if (! in_array($provider, Platform::OAUTH, true)) {
                continue;
            }
            if (array_key_exists('client_id', $a)) {
                PlatformSetting::put($provider.'_client_id', trim((string) $a['client_id']) ?: null);
            }
            if (! empty($a['client_secret'])) {
                PlatformSetting::put($provider.'_client_secret', trim($a['client_secret']), true);
            }
            if ($provider === 'microsoft' && array_key_exists('tenant', $a)) {
                PlatformSetting::put('microsoft_tenant', trim((string) $a['tenant']) ?: 'common');
            }
        }

        if (isset($d['smtp'])) {
            $s = $d['smtp'];
            foreach (['smtp_host', 'smtp_port', 'smtp_username', 'smtp_encryption', 'mail_from_address'] as $k) {
                if (array_key_exists($k, $s)) {
                    PlatformSetting::put($k, ($s[$k] === null || $s[$k] === '') ? null : (string) $s[$k]);
                }
            }
            if (! empty($s['smtp_password'])) {
                PlatformSetting::put('smtp_password', $s['smtp_password'], true);
            }
        }

        if (isset($d['billing'])) {
            PlatformSetting::put('grace_days', (string) (int) ($d['billing']['grace_days'] ?? 0));
            PlatformSetting::put('inactive_message', trim((string) ($d['billing']['inactive_message'] ?? '')) ?: null);
            PlatformSetting::put('legal_email', trim((string) ($d['billing']['legal_email'] ?? '')) ?: null);

            $b = $d['billing'];
            if (array_key_exists('gateway', $b)) {
                PlatformSetting::put('billing_gateway', $b['gateway'] ?: null);
            }
            if (! empty($b['trial_days'])) {
                PlatformSetting::put('trial_days', (string) (int) $b['trial_days']);
            }
            if (array_key_exists('reminders_enabled', $b)) {
                PlatformSetting::put('reminders_enabled', $b['reminders_enabled'] ? '1' : '0');
            }
            if (array_key_exists('allow_workspace_smtp', $b)) {
                PlatformSetting::put('allow_workspace_smtp', $b['allow_workspace_smtp'] ? '1' : '0');
            }
            if (array_key_exists('razorpay_key_id', $b)) {
                PlatformSetting::put('razorpay_key_id', trim((string) $b['razorpay_key_id']) ?: null);
            }
            foreach (['stripe_secret', 'stripe_webhook_secret', 'razorpay_key_secret', 'razorpay_webhook_secret'] as $k) {
                if (! empty($b[$k])) {
                    PlatformSetting::put($k, trim($b[$k]), true); // empty = keep the saved secret
                }
            }
        }

        PlatformSetting::flush();

        return $this->show();
    }

    /** Public (no login): the sign-in page needs the name and logo before anyone is authenticated. */
    public function branding(): JsonResponse
    {
        return response()->json(Platform::branding());
    }

    public function updateBranding(Request $request): JsonResponse
    {
        $d = $request->validate([
            'name' => 'required|string|max:60',
            'logo_size' => 'required|integer|min:20|max:120',
        ]);
        PlatformSetting::put('brand_name', trim($d['name']));
        PlatformSetting::put('brand_logo_size', (string) $d['logo_size']);

        return response()->json(Platform::branding());
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        // SVG is intentionally not allowed (can carry scripts).
        $request->validate(['logo' => 'required|image|mimes:png,jpg,jpeg,webp|max:2048']);
        $this->store($request->file('logo'), 'brand_logo_path', 'logo');

        return response()->json(Platform::branding());
    }

    public function removeLogo(): JsonResponse
    {
        $this->drop('brand_logo_path');

        return response()->json(Platform::branding());
    }

    public function uploadFavicon(Request $request): JsonResponse
    {
        $request->validate(['favicon' => 'required|file|mimes:png,jpg,jpeg,webp,ico|max:512']);
        $this->store($request->file('favicon'), 'brand_favicon_path', 'favicon');

        return response()->json(Platform::branding());
    }

    public function removeFavicon(): JsonResponse
    {
        $this->drop('brand_favicon_path');

        return response()->json(Platform::branding());
    }

    /** One picture in, the whole installable-app icon set out (192/512, maskable, Apple touch, favicon). */
    public function uploadPwaIcon(Request $request): JsonResponse
    {
        $request->validate(['icon' => 'required|file|mimes:png,jpg,jpeg,webp|max:4096|dimensions:min_width=256,min_height=256']);
        $dir = public_path('uploads/_platform/pwa');
        try {
            \App\Support\PwaIcons::build($request->file('icon')->getRealPath(), $dir);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
        PlatformSetting::put('pwa_icon_version', (string) time());

        return response()->json(Platform::branding());
    }

    public function removePwaIcon(): JsonResponse
    {
        foreach (glob(public_path('uploads/_platform/pwa/*.png')) ?: [] as $f) {
            @unlink($f);
        }
        PlatformSetting::put('pwa_icon_version', null);

        return response()->json(Platform::branding());
    }

    private function store(\Illuminate\Http\UploadedFile $file, string $key, string $prefix): void
    {
        $dir = public_path('uploads/_platform');
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $ext = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension());
        $name = $prefix.'-'.time().'.'.$ext;
        $file->move($dir, $name);

        $this->drop($key);
        PlatformSetting::put($key, 'uploads/_platform/'.$name);
    }

    private function drop(string $key): void
    {
        $old = PlatformSetting::get($key);
        if ($old && is_file(public_path($old))) {
            @unlink(public_path($old));
        }
        PlatformSetting::put($key, null);
    }
}
