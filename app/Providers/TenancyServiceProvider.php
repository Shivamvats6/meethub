<?php

namespace App\Providers;

use App\Models\SuperAdmin;
use App\Support\Tenancy;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\ServiceProvider;

/**
 * Wires up database-per-customer tenancy without touching Laravel's stock config files:
 * connection aliases, the super-admin guard, and tenant-aware queue jobs.
 */
class TenancyServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $default = (string) config('database.default');

        // "central" is the platform database: a copy of whatever DB_* in .env points at.
        config([
            'database.central_default' => $default,
            'database.connections.central' => config("database.connections.{$default}"),
            // Jobs from every workspace share ONE queue table in the central database; each job remembers its workspace.
            'queue.connections.database.connection' => 'central',
            'queue.failed.database' => 'central',
            // Super-admin login (separate from workspace users).
            'auth.guards.super' => ['driver' => 'session', 'provider' => 'super_admins'],
            'auth.providers.super_admins' => ['driver' => 'eloquent', 'model' => SuperAdmin::class],
        ]);
    }

    public function boot(): void
    {
        // Stamp every queued job with the workspace that created it...
        Queue::createPayloadUsing(function () {
            $t = Tenancy::current();

            return $t ? ['tenant_id' => $t->id] : [];
        });

        // ...and switch to that workspace while a worker runs it. The 'sync' driver (dispatchAfterResponse) runs inside
        // the same web request, which is already in the right workspace, so it must not be switched or reset.
        Queue::before(function (JobProcessing $e) {
            if ($e->connectionName === 'sync') {
                return;
            }
            $id = $e->job->payload()['tenant_id'] ?? null;
            $id ? Tenancy::activateById((int) $id) : Tenancy::deactivate();
        });
        Queue::after(fn ($e) => $e->connectionName === 'sync' ? null : Tenancy::deactivate());
        Queue::failing(fn ($e) => $e->connectionName === 'sync' ? null : Tenancy::deactivate());
    }
}
