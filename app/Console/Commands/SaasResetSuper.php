<?php

namespace App\Console\Commands;

use App\Models\SuperAdmin;
use Illuminate\Console\Command;

class SaasResetSuper extends Command
{
    protected $signature = 'saas:reset-super {email}';

    protected $description = 'Set a new password for a super admin (if you forgot it)';

    public function handle(): int
    {
        $admin = SuperAdmin::where('email', $this->argument('email'))->first();
        if (! $admin) {
            $this->error('No super admin with that email.');

            return self::FAILURE;
        }

        $pw = $this->secret('New password (min 10 characters)');
        if (strlen((string) $pw) < 10) {
            $this->error('Password must be at least 10 characters.');

            return self::FAILURE;
        }

        $admin->update(['password' => $pw]);
        $this->info('Password updated.');

        return self::SUCCESS;
    }
}
