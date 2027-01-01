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

// Renewal reminders (7 / 3 / 1 day before the end date, 1 and 7 days after). Each goes out once.
Schedule::command('billing:remind')->dailyAt('09:00')->withoutOverlapping(30);
