<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('app_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 30);            // booking | cancel | resched | contract | invoice | lead | reminder
            $table->string('title');
            $table->string('body', 500)->nullable();
            $table->string('url', 120)->nullable();  // in-app path, e.g. /bookings
            $table->string('dedupe_key', 80)->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'dedupe_key']);
            $table->index(['user_id', 'id']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->boolean('notif_sound')->default(true);
            $table->string('notif_tone', 20)->default('meethub');
            $table->unsignedTinyInteger('notif_volume')->default(70);
            $table->unsignedSmallInteger('notif_lead')->default(10); // minutes before a meeting
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['notif_sound', 'notif_tone', 'notif_volume', 'notif_lead']);
        });
        Schema::dropIfExists('app_notifications');
    }
};
