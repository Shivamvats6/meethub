<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Rebrand to BookMe21.com: forget the old MeetHub/SchedulePro name and the old uploaded logo / favicon / app icons
 * so the bundled BookMe21 files show. Anything the platform owner uploads afterwards is kept.
 */
return new class extends Migration
{
    public function up(): void
    {
        $t = DB::table('platform_settings');
        $t->where('key', 'brand_name')->whereIn('value', ['MeetHub', 'SchedulePro', 'Meethub', 'Schedulepro'])->delete();
        DB::table('platform_settings')->whereIn('key', ['brand_logo_path', 'brand_favicon_path', 'pwa_icon_version'])->delete();
    }

    public function down(): void
    {
    }
};
