<?php

namespace App\Support;

use App\Models\PlatformSetting;
use Illuminate\Contracts\Mail\Mailable;
use Illuminate\Support\Facades\Mail;

/** Sends one email through the platform SMTP server (Super admin -> Platform -> Default email server). */
class PlatformMailer
{
    public static function configured(): bool
    {
        return (bool) PlatformSetting::get('smtp_host');
    }

    public static function send(string $to, Mailable $mail, string $fromName): bool
    {
        if (! self::configured()) {
            return false;
        }
        $enc = PlatformSetting::get('smtp_encryption', 'tls');
        config([
            'mail.default' => 'smtp',
            'mail.mailers.smtp.host' => PlatformSetting::get('smtp_host'),
            'mail.mailers.smtp.port' => (int) PlatformSetting::get('smtp_port', 587),
            'mail.mailers.smtp.username' => PlatformSetting::get('smtp_username'),
            'mail.mailers.smtp.password' => PlatformSetting::get('smtp_password'),
            'mail.mailers.smtp.scheme' => $enc === 'ssl' ? 'smtps' : 'smtp',
            'mail.from.address' => PlatformSetting::get('mail_from_address', config('mail.from.address')),
            'mail.from.name' => $fromName,
        ]);
        app('mail.manager')->forgetMailers();

        try {
            Mail::to($to)->send($mail);

            return true;
        } catch (\Throwable $e) {
            report($e);

            return false;
        }
    }
}
