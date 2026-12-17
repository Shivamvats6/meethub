<?php

namespace App\Console\Commands;

use App\Models\SuperAdmin;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class SaasInstall extends Command
{
    protected $signature = 'saas:install {--name=} {--email=} {--password=} {--force : Skip the old-database warning}';

    protected $description = 'Set up the central platform database and create the first super admin (safe to run again)';

    public function handle(): int
    {
        if (config('database.connections.central.driver') !== 'mysql') {
            $this->error('SchedulePro SaaS needs MySQL/MariaDB (set DB_CONNECTION=mysql in .env). Each customer gets their own MySQL database.');

            return self::FAILURE;
        }

        try {
            Schema::connection('central')->getConnection()->getPdo();
        } catch (\Throwable $e) {
            $this->error('Cannot connect to the central database: '.$e->getMessage());
            $this->line('Check DB_HOST, DB_DATABASE, DB_USERNAME and DB_PASSWORD in .env.');

            return self::FAILURE;
        }

        if (Schema::connection('central')->hasTable('bookings') && ! $this->option('force')) {
            $this->warn('This database already contains customer tables (bookings, users...). It looks like the OLD single-company SchedulePro.');
            $this->line('For SaaS use a NEW empty database for the platform (DB_DATABASE in .env), e.g. schedulepro_central.');
            if (! $this->confirm('Continue and use this database anyway?', false)) {
                return self::FAILURE;
            }
        }

        $this->info('Creating platform tables...');
        Artisan::call('migrate', ['--database' => 'central', '--path' => 'database/migrations_central', '--force' => true]);
        $this->line(trim(Artisan::output()));

        if (SuperAdmin::query()->exists()) {
            $this->info('A super admin already exists. Platform is ready.');

            return self::SUCCESS;
        }

        $this->info('Create the super admin account (you, the owner of the SaaS).');
        $data = [
            'name' => $this->option('name') ?: $this->ask('Your name'),
            'email' => $this->option('email') ?: $this->ask('Email'),
            'password' => $this->option('password') ?: $this->secret('Password (min 10 characters)'),
        ];

        $v = Validator::make($data, ['name' => 'required|string|max:120', 'email' => 'required|email', 'password' => 'required|string|min:10']);
        if ($v->fails()) {
            foreach ($v->errors()->all() as $m) {
                $this->error($m);
            }

            return self::FAILURE;
        }

        SuperAdmin::create($data);

        $this->info('Done. Open  '.rtrim((string) config('app.url'), '/').'/super  and sign in.');

        return self::SUCCESS;
    }
}
