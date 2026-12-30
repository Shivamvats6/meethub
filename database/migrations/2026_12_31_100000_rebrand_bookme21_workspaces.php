<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Workspaces that still carry the old product name as their app name switch to BookMe21.com. Custom names are left alone. */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('settings')->where('key', 'app_name')->whereIn('value', ['MeetHub', 'SchedulePro', 'Meethub', 'Schedulepro'])
            ->update(['value' => 'BookMe21.com']);
        DB::table('settings')->where('key', 'mail_from_name')->whereIn('value', ['MeetHub', 'SchedulePro', 'Meethub', 'Schedulepro'])
            ->update(['value' => 'BookMe21.com']);
    }

    public function down(): void
    {
    }
};
