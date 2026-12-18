<?php

namespace App\Support;

use App\Models\Setting;

/**
 * Optional add-ons (AI assistant, online payments, SMS). Everything is configured from the admin panel,
 * stored in the settings table (secrets encrypted) and switched off until an admin turns it on.
 */
class Addons
{
    /** name => [secret?, rule]. Only these keys can be saved. */
    public const FIELDS = [
        'ai' => [
            'provider' => [false, 'required|in:anthropic,openai,gemini'],
            'api_key' => [true, 'nullable|string|max:300'],
            'model' => [false, 'nullable|string|max:100'],
            'base_url' => [false, 'nullable|url|max:200'],
        ],
        'payments' => [
            'provider' => [false, 'required|in:stripe,razorpay'],
            'stripe_secret' => [true, 'nullable|string|max:300'],
            'stripe_webhook_secret' => [true, 'nullable|string|max:300'],
            'razorpay_key_id' => [false, 'nullable|string|max:100'],
            'razorpay_key_secret' => [true, 'nullable|string|max:300'],
            'razorpay_webhook_secret' => [true, 'nullable|string|max:300'],
        ],
        'sms' => [
            'provider' => [false, 'required|in:twilio,http'],
            'twilio_sid' => [false, 'nullable|string|max:100'],
            'twilio_token' => [true, 'nullable|string|max:300'],
            'twilio_from' => [false, 'nullable|string|max:50'],
            'default_country_code' => [false, 'nullable|regex:/^[0-9]{1,4}$/'],
            'collect_phone' => [false, 'nullable|in:0,1'],
            'http_url' => [false, 'nullable|string|max:500'],
            'http_method' => [false, 'nullable|in:GET,POST'],
            'http_content_type' => [false, 'nullable|in:form,json'],
            'http_headers' => [true, 'nullable|string|max:1000'],
            'http_body' => [false, 'nullable|string|max:2000'],
        ],
    ];

    public static function get(string $addon, string $name, ?string $default = null): ?string
    {
        $v = Setting::get("addon_{$addon}_{$name}", $default);

        return $v === null || $v === '' ? $default : (string) $v;
    }

    public static function set(string $addon, string $name, ?string $value): void
    {
        $secret = self::FIELDS[$addon][$name][0] ?? false;
        Setting::put("addon_{$addon}_{$name}", $value, $secret);
    }

    /** Switched on by an admin AND the required keys are filled in. */
    public static function enabled(string $addon): bool
    {
        return Setting::get("addon_{$addon}_enabled") === '1' && self::configured($addon);
    }

    public static function configured(string $addon): bool
    {
        return match ($addon) {
            'ai' => self::get('ai', 'api_key') !== null,
            'payments' => self::get('payments', 'provider', 'stripe') === 'stripe'
                ? self::get('payments', 'stripe_secret') !== null
                : (self::get('payments', 'razorpay_key_id') !== null && self::get('payments', 'razorpay_key_secret') !== null),
            'sms' => self::get('sms', 'provider', 'twilio') === 'twilio'
                ? (self::get('sms', 'twilio_sid') !== null && self::get('sms', 'twilio_token') !== null && self::get('sms', 'twilio_from') !== null)
                : self::get('sms', 'http_url') !== null,
            default => false,
        };
    }
}
