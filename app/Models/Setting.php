<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

/**
 * Key/value application settings (branding, SMTP, integration credentials...).
 * Secrets are stored encrypted with APP_KEY.
 */
class Setting extends Model
{
    protected $fillable = ['key', 'value', 'is_encrypted'];

    protected $casts = ['is_encrypted' => 'boolean'];

    /** @var array<string, string|null>|null */
    private static ?array $bag = null;

    /** @return array<string, string|null> */
    private static function loadAll(): array
    {
        if (self::$bag === null) {
            self::$bag = [];

            foreach (self::query()->get() as $row) {
                $value = $row->value;

                if ($row->is_encrypted && $value !== null && $value !== '') {
                    try {
                        $value = Crypt::decryptString($value);
                    } catch (\Throwable $e) {
                        $value = null; // APP_KEY changed: secret is unreadable
                    }
                }

                self::$bag[$row->key] = $value;
            }
        }

        return self::$bag;
    }

    /** Forget the cached values (called when the active workspace changes). */
    public static function flush(): void
    {
        self::$bag = null;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        try {
            $bag = self::loadAll();
        } catch (\Throwable $e) {
            return $default; // table not created yet
        }

        return $bag[$key] ?? $default;
    }

    public static function put(string $key, ?string $value, bool $encrypt = false): void
    {
        $stored = ($encrypt && $value !== null && $value !== '') ? Crypt::encryptString($value) : $value;

        self::updateOrCreate(['key' => $key], ['value' => $stored, 'is_encrypted' => $encrypt]);

        self::$bag = null;
    }

    /**
     * @param  array<string, string|null>  $values
     * @param  array<int, string>  $encryptedKeys
     */
    public static function putMany(array $values, array $encryptedKeys = []): void
    {
        foreach ($values as $key => $value) {
            self::put($key, $value, in_array($key, $encryptedKeys, true));
        }
    }

    /**
     * Point Laravel's mailer at this workspace's own SMTP (Settings > Email). If the workspace has not set one up,
     * fall back to the platform SMTP configured by the SaaS owner, so customers can send mail from day one.
     */
    /** True when mail really leaves the server (an SMTP host is set) instead of just being written to the log. */
    public static function mailReady(): bool
    {
        return ! in_array((string) config('mail.default'), ['log', 'array', ''], true);
    }

    public const MAIL_NOT_READY = 'Email is not set up yet, so nothing can be sent. Open Settings → Email (SMTP), save your SMTP details and press "Send test email". You can also use "Get link without email" and share the link yourself.';

    /** May workspaces use their own SMTP server? The platform owner can switch this off (everyone then uses the platform mail server). */
    public static function ownSmtpAllowed(): bool
    {
        return \App\Models\PlatformSetting::get('allow_workspace_smtp', '1') !== '0';
    }

    /** True when this workspace sends with its own SMTP login (allowed AND configured). */
    public static function usesOwnSmtp(): bool
    {
        return self::ownSmtpAllowed() && (bool) self::get('smtp_host');
    }

    public static function applyMailConfig(): void
    {
        $own = self::usesOwnSmtp();
        $pick = fn (string $key, mixed $default = null) => $own ? self::get($key, $default) : \App\Models\PlatformSetting::get($key, $default);

        $host = $pick('smtp_host');

        if (! $host) {
            return;
        }

        $encryption = $pick('smtp_encryption', 'tls');
        $appName = self::get('app_name', \App\Support\Platform::name());

        config([
            'mail.default' => 'smtp',
            'mail.mailers.smtp.host' => $host,
            'mail.mailers.smtp.port' => (int) $pick('smtp_port', 587),
            'mail.mailers.smtp.username' => $pick('smtp_username'),
            'mail.mailers.smtp.password' => $pick('smtp_password'),
            'mail.mailers.smtp.scheme' => $encryption === 'ssl' ? 'smtps' : 'smtp',
            'mail.from.address' => $pick('mail_from_address', config('mail.from.address')),
            // Own SMTP: the workspace's chosen sender name. Platform SMTP: the workspace's app name, so guests see the customer's brand.
            'mail.from.name' => $own ? self::get('mail_from_name', $appName) : $appName,
        ]);
    }
}
