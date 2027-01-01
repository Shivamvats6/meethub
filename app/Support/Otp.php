<?php

namespace App\Support;

use App\Mail\OtpMail;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * 6-digit email codes (sign-up check, password reset, passwordless login).
 * Only a keyed hash is stored; a code lives 10 minutes, allows 5 wrong tries and can be re-sent after 45 seconds.
 */
class Otp
{
    public const TTL_MIN = 10;
    public const MAX_TRIES = 5;
    public const RESEND_SECONDS = 45;

    private static function table()
    {
        return DB::connection('central')->table('email_otps');
    }

    private static function hash(string $scope, string $purpose, string $email, string $code): string
    {
        return hash_hmac('sha256', $scope.'|'.$purpose.'|'.strtolower($email).'|'.$code, (string) config('app.key'));
    }

    /** Creates a fresh code. Returns null when it was asked for again too quickly (nothing is sent then). */
    public static function issue(string $scope, string $purpose, string $email): ?string
    {
        $email = strtolower(trim($email));
        $last = self::table()->where(['scope' => $scope, 'purpose' => $purpose, 'email' => $email])->orderByDesc('id')->first();
        if ($last && strtotime($last->sent_at) > time() - self::RESEND_SECONDS) {
            return null;
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        self::table()->where(['scope' => $scope, 'purpose' => $purpose, 'email' => $email])->delete();
        self::table()->insert([
            'scope' => $scope, 'purpose' => $purpose, 'email' => $email, 'code_hash' => self::hash($scope, $purpose, $email, $code),
            'attempts' => 0, 'expires_at' => now()->addMinutes(self::TTL_MIN), 'sent_at' => now(), 'created_at' => now(), 'updated_at' => now(),
        ]);

        return $code;
    }

    /** True once, for the right code. Wrong tries are counted; too many burns the code. */
    public static function check(string $scope, string $purpose, string $email, string $code, bool $consume = true): bool
    {
        $email = strtolower(trim($email));
        $row = self::table()->where(['scope' => $scope, 'purpose' => $purpose, 'email' => $email])->orderByDesc('id')->first();
        if (! $row || strtotime($row->expires_at) < time() || $row->attempts >= self::MAX_TRIES) {
            return false;
        }
        if (! hash_equals($row->code_hash, self::hash($scope, $purpose, $email, trim($code)))) {
            self::table()->where('id', $row->id)->increment('attempts');

            return false;
        }
        if ($consume) {
            self::table()->where('id', $row->id)->delete();
        }

        return true;
    }

    public static function fail(string $field = 'code'): never
    {
        throw ValidationException::withMessages([$field => 'That code is wrong or has expired. Request a new one.']);
    }

    /** Sends through the platform mail server (the same one used for everything that has no workspace SMTP). */
    public static function send(string $email, string $code, string $purpose, string $appName): bool
    {
        return PlatformMailer::send($email, new OtpMail($code, $purpose, $appName), $appName);
    }
}
