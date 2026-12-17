<?php

namespace App\Console\Commands;

use App\Services\WorkflowRunner;
use App\Support\Tenancy;
use Illuminate\Console\Command;

class RunWorkflows extends Command
{
    protected $signature = 'workflows:run';

    protected $description = 'Send due reminder and follow-up messages for every active workspace';

    public function handle(): int
    {
        $total = 0;

        Tenancy::each(
            function () use (&$total) {
                $total += app(WorkflowRunner::class)->runDue();
            },
            fn ($tenant, $e) => $this->error("[{$tenant->slug}] ".$e->getMessage()),
        );

        $this->info("Sent {$total} workflow message(s).");

        return self::SUCCESS;
    }
}
