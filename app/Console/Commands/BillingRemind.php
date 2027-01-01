<?php

namespace App\Console\Commands;

use App\Services\Billing\RenewalReminders;
use Illuminate\Console\Command;

class BillingRemind extends Command
{
    protected $signature = 'billing:remind';

    protected $description = 'Email customers whose trial or subscription ends soon (or just ended)';

    public function handle(RenewalReminders $r): int
    {
        $this->info('Reminders sent: '.$r->run());

        return self::SUCCESS;
    }
}
