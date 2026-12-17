<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Database-per-customer tenancy (connections, super admin guard, tenant-aware queue).
        $this->app->register(TenancyServiceProvider::class);
    }

    public function boot(): void
    {
        // A workspace's mail settings are applied when that workspace becomes active (see Tenancy::activate).
    }
}
