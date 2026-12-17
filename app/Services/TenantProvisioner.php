<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantRules;
use App\Support\Tenancy;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Creates, upgrades and removes customer workspaces (each with its own database). */
class TenantProvisioner
{
    public static function dbPrefix(): string
    {
        return (string) env('TENANCY_DB_PREFIX', 'sp_');
    }

    /** Can the application create databases itself? (VPS with a MySQL user that has CREATE privilege.) */
    public static function autoCreate(): bool
    {
        return filter_var(env('TENANCY_AUTO_CREATE_DB', true), FILTER_VALIDATE_BOOLEAN);
    }

    /**
     * @param  array<string, mixed>  $d  slug, name, admin_name, admin_email, admin_password, timezone, valid_until?, contact_*, notes?,
     *                                   and for an existing empty database: db_name, db_host?, db_port?, db_username?, db_password?
     */
    public function create(array $d): Tenant
    {
        $slug = strtolower((string) $d['slug']);

        if (! TenantRules::isValidSlug($slug)) {
            throw ValidationException::withMessages(['slug' => 'Use 3-32 letters, numbers or single dashes. This name may also be reserved.']);
        }
        if (Tenant::where('slug', $slug)->exists()) {
            throw ValidationException::withMessages(['slug' => 'That address is already taken.']);
        }

        $managed = empty($d['db_name']);
        $dbName = $managed ? TenantRules::dbName(self::dbPrefix(), $slug) : (string) $d['db_name'];

        if (! TenantRules::isSafeDbName($dbName)) {
            throw ValidationException::withMessages(['db_name' => 'Database names may only contain letters, numbers and underscores.']);
        }
        if (Tenant::where('db_name', $dbName)->exists()) {
            throw ValidationException::withMessages(['db_name' => 'That database is already used by another workspace.']);
        }
        if ($managed && ! self::autoCreate()) {
            throw ValidationException::withMessages(['db_name' => 'Automatic database creation is switched off on this server. Create an empty database in your hosting panel and enter its details.']);
        }

        $tenant = Tenant::create([
            'slug' => $slug,
            'name' => $d['name'],
            'status' => Tenant::PROVISIONING,
            'valid_until' => $d['valid_until'] ?? null,
            'db_name' => $dbName,
            'db_managed' => $managed,
            'db_host' => $managed ? null : ($d['db_host'] ?? null),
            'db_port' => $managed ? null : ($d['db_port'] ?? null),
            'db_username' => $managed ? null : ($d['db_username'] ?? null),
            'db_password' => $managed ? null : ($d['db_password'] ?? null),
            'contact_name' => $d['contact_name'] ?? null,
            'contact_email' => $d['contact_email'] ?? null,
            'contact_phone' => $d['contact_phone'] ?? null,
            'notes' => $d['notes'] ?? null,
        ]);

        $createdDb = false;

        try {
            if ($managed) {
                DB::connection('central')->statement("CREATE DATABASE `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                $createdDb = true;
            }

            $this->migrate($tenant);

            Tenancy::run($tenant, function () use ($d, $tenant) {
                User::create([
                    'name' => $d['admin_name'],
                    'email' => strtolower($d['admin_email']),
                    'password' => $d['admin_password'],
                    'role' => User::ROLE_ADMIN,
                    'timezone' => $d['timezone'] ?? 'UTC',
                ]);

                Setting::putMany([
                    'app_name' => $tenant->name,
                    'primary_color' => '#DC2626',
                    'timezone' => $d['timezone'] ?? 'UTC',
                    'mail_from_name' => $tenant->name,
                    'mail_from_address' => strtolower($d['admin_email']),
                ]);
            });

            $tenant->update(['status' => Tenant::ACTIVE, 'provisioned_at' => now()]);
        } catch (\Throwable $e) {
            // Leave nothing half-built behind.
            try {
                if ($createdDb) {
                    DB::connection('central')->statement("DROP DATABASE IF EXISTS `{$dbName}`");
                }
            } catch (\Throwable $ignored) {
            }
            $tenant->delete();

            throw $e;
        }

        return $tenant->refresh();
    }

    /** Bring a workspace database up to date (safe to run any number of times). */
    public function migrate(Tenant $tenant): string
    {
        return Tenancy::run($tenant, function () {
            Artisan::call('migrate', ['--database' => 'tenant', '--path' => 'database/migrations', '--force' => true]);

            return trim(Artisan::output());
        });
    }

    /** Remove the workspace record, and its database too when we created it. */
    public function delete(Tenant $tenant): bool
    {
        $dropped = false;

        if ($tenant->db_managed && TenantRules::isSafeDbName($tenant->db_name)) {
            DB::connection('central')->statement("DROP DATABASE IF EXISTS `{$tenant->db_name}`");
            $dropped = true;
        }

        $tenant->delete();

        return $dropped;
    }
}
