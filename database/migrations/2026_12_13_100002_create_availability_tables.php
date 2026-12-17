<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Weekly working hours. One row per interval (a day can have several, e.g. lunch break).
        Schema::create('availability_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('day_of_week'); // 0 = Sunday ... 6 = Saturday
            $table->string('start_time', 5); // "09:00" (host-local)
            $table->string('end_time', 5);
            $table->timestamps();

            $table->index(['user_id', 'day_of_week']);
        });

        // Specific dates: either a day off or custom hours (host-local date).
        Schema::create('date_overrides', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->boolean('is_unavailable')->default(true);
            $table->string('start_time', 5)->nullable();
            $table->string('end_time', 5)->nullable();
            $table->timestamps();

            $table->index(['user_id', 'date']);
        });

        // Default Monday-Friday 9:00-17:00 for users that already exist.
        $now = now();
        foreach (DB::table('users')->pluck('id') as $userId) {
            foreach ([1, 2, 3, 4, 5] as $dow) {
                DB::table('availability_rules')->insert([
                    'user_id' => $userId, 'day_of_week' => $dow,
                    'start_time' => '09:00', 'end_time' => '17:00',
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('date_overrides');
        Schema::dropIfExists('availability_rules');
    }
};
