<?php

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Services\TenantProvisioner;
use Illuminate\Console\Command;

class TenantsMigrate extends Command
{
    protected $signature = 'tenants:migrate {--tenant= : Only this workspace slug}';

    protected $description = 'Update every customer database to the latest version (run after each software update)';

    public function handle(TenantProvisioner $provisioner): int
    {
        $q = Tenant::query()->where('status', '!=', Tenant::PROVISIONING)->orderBy('id');
        if ($slug = $this->option('tenant')) {
            $q->where('slug', $slug);
        }

        $tenants = $q->get();
        if ($tenants->isEmpty()) {
            $this->info('No workspaces to update yet.');

            return self::SUCCESS;
        }

        $failed = 0;
        foreach ($tenants as $t) {
            try {
                $out = $provisioner->migrate($t);
                $this->line("✓ {$t->slug}  ".(str_contains($out, 'Nothing to migrate') ? 'already up to date' : 'updated'));
            } catch (\Throwable $e) {
                $failed++;
                $this->error("✗ {$t->slug}  ".$e->getMessage());
            }
        }

        $this->info(($tenants->count() - $failed).' of '.$tenants->count().' workspaces updated.');

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
