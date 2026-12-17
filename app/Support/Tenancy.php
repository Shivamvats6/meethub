<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\Tenant;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;

/**
 * Database-per-customer tenancy.
 *
 *  - "central" connection: the platform database (tenants, super admins, platform settings, queue, super-admin sessions)
 *  - "tenant"  connection: re-pointed at the active customer's own database
 *
 * While a workspace is active the DEFAULT connection is "tenant", so every existing model, query, setting,
 * session and cache call works unchanged and can only ever see that customer's data. Models that must stay
 * central declare `$connection = 'central'`.
 */
class Tenancy
{
    private static ?Tenant $current = null;

    private static ?string $centralDefault = null;

    public static function current(): ?Tenant
    {
        return self::$current;
    }

    /** Name of the framework default connection when no workspace is active (the central database). */
    public static function centralDefault(): string
    {
        return self::$centralDefault ??= (string) config('database.central_default', config('database.default'));
    }

    /** Connection config for one workspace's database. @return array<string, mixed> */
    public static function connectionConfig(Tenant $t): array
    {
        $base = config('database.connections.central');

        $cfg = array_merge($base, ['database' => $t->db_name]);
        foreach (['host' => 'db_host', 'port' => 'db_port', 'username' => 'db_username'] as $k => $col) {
            if (! empty($t->{$col})) {
                $cfg[$k] = $t->{$col};
            }
        }
        if ($t->plainDbPassword() !== null) {
            $cfg['password'] = $t->plainDbPassword();
        }

        return $cfg;
    }

    /**
     * Make this workspace the active one for the rest of the request/job.
     *
     * @param  string|null  $baseUrl  scheme+host (no path). null = APP_URL. Used so url('/book/x') becomes .../acme/book/x
     */
    public static function activate(Tenant $t, ?string $baseUrl = null): void
    {
        self::centralDefault();
        config(['database.connections.tenant' => self::connectionConfig($t)]);
        DB::purge('tenant');
        DB::setDefaultConnection('tenant');
        self::$current = $t;

        $base = rtrim($baseUrl ?: Platform::baseUrl(), '/');
        URL::forceRootUrl($base.'/'.$t->slug);
        URL::useAssetOrigin($base); // /icons, /build, uploaded logos stay at the real site root

        Setting::flush();
        Setting::applyMailConfig();
    }

    public static function deactivate(): void
    {
        if (self::$current === null && DB::getDefaultConnection() === self::centralDefault()) {
            return;
        }

        self::$current = null;
        DB::setDefaultConnection(self::centralDefault());
        DB::purge('tenant');
        URL::forceRootUrl(null);
        URL::useAssetOrigin(null);
        Setting::flush();
    }

    public static function activateById(int $id): void
    {
        $t = Tenant::find($id);
        $t ? self::activate($t) : self::deactivate();
    }

    /** Run a callback inside a workspace, then go back to whatever was active before. */
    public static function run(Tenant $t, Closure $fn, ?string $baseUrl = null): mixed
    {
        $previous = self::$current;

        try {
            self::activate($t, $baseUrl);

            return $fn($t);
        } finally {
            $previous ? self::activate($previous) : self::deactivate();
        }
    }

    /** Run for every usable workspace (used by cron). One broken workspace never stops the others. */
    public static function each(Closure $fn, ?Closure $onError = null): void
    {
        Tenant::query()->where('status', Tenant::ACTIVE)->orderBy('id')->chunkById(50, function ($tenants) use ($fn, $onError) {
            foreach ($tenants as $t) {
                if (! $t->isUsable()) {
                    continue;
                }
                try {
                    self::run($t, $fn);
                } catch (\Throwable $e) {
                    report($e);
                    $onError?->__invoke($t, $e);
                }
            }
        });
    }
}
