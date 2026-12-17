<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('event_type_id')->constrained()->cascadeOnDelete();
            $table->foreignId('host_id')->constrained('users')->cascadeOnDelete();

            $table->dateTime('starts_at'); // stored in UTC
            $table->dateTime('ends_at');

            $table->string('invitee_name');
            $table->string('invitee_email');
            $table->string('invitee_timezone', 64)->default('UTC');
            $table->text('notes')->nullable();
            $table->json('answers')->nullable(); // custom form answers (Phase 3)

            $table->string('status', 20)->default('confirmed'); // confirmed | cancelled
            $table->string('cancelled_by', 20)->nullable();     // host | invitee
            $table->text('cancel_reason')->nullable();

            $table->string('meeting_provider', 30); // google_meet | custom | phone | in_person (zoom/teams/webex later)
            $table->text('meeting_url')->nullable();           // join link, phone number or address
            $table->string('meeting_external_id')->nullable(); // e.g. Google event id
            $table->text('meeting_error')->nullable();

            $table->string('cancel_token', 64);

            // Attribution for analytics (Phase 4)
            $table->string('utm_source')->nullable();
            $table->string('utm_medium')->nullable();
            $table->string('utm_campaign')->nullable();

            $table->timestamps();

            $table->index(['host_id', 'starts_at']);
            $table->index(['event_type_id', 'starts_at']);
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
