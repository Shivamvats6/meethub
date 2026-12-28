<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->json('guests')->nullable(); // [{"email": "...", "name": "..."}]: view-only attendees
        });

        Schema::table('event_types', function (Blueprint $table) {
            // null = use the host's own availability; otherwise {"weekly": {...}, "overrides": [...]}
            $table->json('custom_availability')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', fn (Blueprint $t) => $t->dropColumn('guests'));
        Schema::table('event_types', fn (Blueprint $t) => $t->dropColumn('custom_availability'));
    }
};
