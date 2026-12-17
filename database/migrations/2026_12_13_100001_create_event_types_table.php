<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_types', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('slug');
            $table->text('description')->nullable();
            $table->unsignedSmallInteger('duration_minutes')->default(30);
            $table->string('color', 7)->default('#DC2626');
            // Allowed meeting locations the guest can pick from, e.g. ["google_meet","phone"]
            $table->json('locations');
            // {"custom_url": "...", "phone": "...", "address": "..."}
            $table->json('location_details')->nullable();
            $table->unsignedSmallInteger('buffer_before')->default(0);
            $table->unsignedSmallInteger('buffer_after')->default(0);
            $table->unsignedInteger('min_notice_minutes')->default(240);
            $table->unsignedSmallInteger('max_days_ahead')->default(60);
            $table->unsignedSmallInteger('slot_interval')->nullable(); // null = same as duration
            $table->unsignedSmallInteger('daily_limit')->nullable();
            $table->unsignedSmallInteger('weekly_limit')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['user_id', 'slug']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_types');
    }
};
