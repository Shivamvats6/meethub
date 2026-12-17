<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

/**
 * Settings that belong to the whole platform (not a single customer): the shared Google / Zoom /
 * Microsoft / Webex OAuth apps, the fallback SMTP server, grace days. Stored in the CENTRAL database.
 */
class PlatformSetting extends Model
{
    protected $connection = 'central';

    protected $fillable = ['key', 'value', 'is_encrypted'];

    protected $casts = ['is_encrypted' => 'boolean'];

    /** @var array<string, string|null>|null */
    private static ?array $bag = null;

    /** @return array<string, string|null> */
    private static function all_(): array
    {
        if (self::$bag === null) {
            self::$bag = [];
            foreach (self::query()->get() as $row) {
                $v = $row->value;
                if ($row->is_encrypted && $v !== null && $v !== '') {
                    try {
                        $v = Crypt::decryptString($v);
                    } catch (\Throwable $e) {
                        $v = null;
                    }
                }
                self::$bag[$row->key] = $v;
            }
        }

        return self::$bag;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        try {
            $v = self::all_()[$key] ?? null;
        } catch (\Throwable $e) {
            return $default; // central tables not created yet
        }

        return ($v === null || $v === '') ? $default : $v;
    }

    public static function put(string $key, ?string $value, bool $encrypt = false): void
    {
        $stored = ($encrypt && $value !== null && $value !== '') ? Crypt::encryptString($value) : $value;
        self::updateOrCreate(['key' => $key], ['value' => $stored, 'is_encrypted' => $encrypt]);
        self::$bag = null;
    }

    public static function flush(): void
    {
        self::$bag = null;
    }
}
