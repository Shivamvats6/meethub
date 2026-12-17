<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->json('calendar_refs')->nullable();                 // {"google":"id","microsoft":"id"}
            $table->unsignedInteger('reschedule_count')->default(0);
        });

        Schema::create('workflows', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('trigger', 30);   // booking_confirmed | booking_rescheduled | booking_cancelled | before_meeting | after_meeting | no_show
            $table->unsignedInteger('offset_minutes')->default(0); // only for before_meeting / after_meeting
            $table->string('audience', 10)->default('invitee');   // invitee | host
            $table->foreignId('event_type_id')->nullable()->constrained()->cascadeOnDelete(); // null = all event types
            $table->string('subject');
            $table->text('body');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['trigger', 'is_active']);
        });

        Schema::create('workflow_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workflow_id')->constrained()->cascadeOnDelete();
            $table->foreignId('booking_id')->constrained()->cascadeOnDelete();
            $table->string('audience', 10);
            $table->string('run_key', 40);
            $table->string('status', 10)->default('pending'); // pending | sent | failed | skipped
            $table->text('error')->nullable();
            $table->timestamps();

            $table->unique(['workflow_id', 'booking_id', 'audience', 'run_key'], 'workflow_logs_unique');
        });

        $now = now();
        $rows = [
            ['Booking confirmed (invitee)', 'booking_confirmed', 0, 'invitee', 'Confirmed: {{event_name}} with {{host_name}}',
                "Hi {{invitee_name}},\n\nYour {{event_name}} with {{host_name}} is confirmed.\n\nWhen: {{datetime}}\nDuration: {{duration}} minutes\nWhere: {{location}}\n\nNeed to change plans?\nReschedule: {{reschedule_link}}\nCancel: {{cancel_link}}\n\n{{app_name}}", 1],
            ['Booking confirmed (host)', 'booking_confirmed', 0, 'host', 'New booking: {{event_name}} with {{invitee_name}}',
                "{{invitee_name}} ({{invitee_email}}) booked {{event_name}}.\n\nWhen: {{datetime}}\nDuration: {{duration}} minutes\nWhere: {{location}}\nNotes: {{notes}}\n\nManage: {{cancel_link}}", 1],
            ['Booking rescheduled (invitee)', 'booking_rescheduled', 0, 'invitee', 'Rescheduled: {{event_name}} with {{host_name}}',
                "Hi {{invitee_name}},\n\nYour {{event_name}} with {{host_name}} has a new time.\n\nWhen: {{datetime}}\nWhere: {{location}}\n\nReschedule again: {{reschedule_link}}\nCancel: {{cancel_link}}\n\n{{app_name}}", 1],
            ['Booking rescheduled (host)', 'booking_rescheduled', 0, 'host', 'Rescheduled: {{event_name}} with {{invitee_name}}',
                "{{invitee_name}} moved {{event_name}}.\n\nNew time: {{datetime}}\nWhere: {{location}}", 1],
            ['Booking cancelled (invitee)', 'booking_cancelled', 0, 'invitee', 'Cancelled: {{event_name}} with {{host_name}}',
                "Hi {{invitee_name}},\n\nYour {{event_name}} with {{host_name}} on {{datetime}} was cancelled.\n{{cancel_reason}}\n\n{{app_name}}", 1],
            ['Booking cancelled (host)', 'booking_cancelled', 0, 'host', 'Cancelled: {{event_name}} with {{invitee_name}}',
                "{{event_name}} with {{invitee_name}} on {{datetime}} was cancelled.\n{{cancel_reason}}", 1],
            ['Reminder: 24 hours before', 'before_meeting', 1440, 'invitee', 'Reminder: {{event_name}} tomorrow',
                "Hi {{invitee_name}},\n\nThis is a reminder of your {{event_name}} with {{host_name}}.\n\nWhen: {{datetime}}\nWhere: {{location}}\n\nCan't make it? Reschedule: {{reschedule_link}}", 1],
            ['Reminder: 1 hour before', 'before_meeting', 60, 'invitee', 'Starting soon: {{event_name}}',
                "Hi {{invitee_name}},\n\nYour {{event_name}} with {{host_name}} starts in about an hour.\n\nWhen: {{datetime}}\nJoin: {{location}}", 1],
            ['Follow-up: thank you', 'after_meeting', 60, 'invitee', 'Thanks for meeting, {{invitee_name}}',
                "Hi {{invitee_name}},\n\nThank you for taking the time to meet with {{host_name}}. If you would like to book another time, you can do so here: {{booking_page_link}}\n\n{{app_name}}", 0],
            ['No-show follow-up', 'no_show', 0, 'invitee', 'Sorry we missed you',
                "Hi {{invitee_name}},\n\nWe missed you at {{event_name}} on {{datetime}}. You can pick a new time here: {{booking_page_link}}\n\n{{app_name}}", 0],
        ];

        foreach ($rows as [$name, $trigger, $offset, $audience, $subject, $body, $active]) {
            DB::table('workflows')->insert([
                'name' => $name, 'trigger' => $trigger, 'offset_minutes' => $offset, 'audience' => $audience,
                'subject' => $subject, 'body' => $body, 'is_active' => $active, 'created_at' => $now, 'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('workflow_logs');
        Schema::dropIfExists('workflows');
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropColumn(['calendar_refs', 'reschedule_count']);
        });
    }
};
