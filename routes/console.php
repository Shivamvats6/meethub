<?php

use Illuminate\Support\Facades\Schedule;

/*
| One cron entry runs everything on shared hosting:
|   * * * * * cd /path/to/app && php artisan schedule:run >> /dev/null 2>&1
| The scheduler below processes queued jobs (emails, reminders, meeting creation)
| without needing a permanent queue worker / Supervisor.
*/
Schedule::command('workflows:run')->everyMinute()->withoutOverlapping(5);

Schedule::command('queue:work --stop-when-empty --max-time=50 --tries=3')
    ->everyMinute()
    ->withoutOverlapping(5);
