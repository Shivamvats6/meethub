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
            $table->string('invitee_phone', 30)->nullable()->after('invitee_email');
        });

        Schema::table('workflows', function (Blueprint $table) {
            $table->string('channel', 10)->default('email')->after('name'); // email | sms
        });

        Schema::table('invoice_payments', function (Blueprint $table) {
            $table->string('reference', 120)->nullable()->unique()->after('note'); // gateway payment id (makes webhooks idempotent)
        });

        // Two ready-made SMS workflows, switched off until SMS is set up under Add-ons.
        $now = now();
        DB::table('workflows')->insert([
            [
                'name' => 'SMS: booking confirmation', 'channel' => 'sms', 'trigger' => 'booking_confirmed', 'offset_minutes' => 0,
                'audience' => 'invitee', 'event_type_id' => null, 'subject' => 'SMS: booking confirmation', 'is_active' => false,
                'body' => 'Hi {{invitee_name}}, your {{event_name}} with {{host_name}} is confirmed for {{date}} at {{time}} ({{timezone}}). Details: {{manage_link}}',
                'created_at' => $now, 'updated_at' => $now,
            ],
            [
                'name' => 'SMS: reminder 1 hour before', 'channel' => 'sms', 'trigger' => 'before_meeting', 'offset_minutes' => 60,
                'audience' => 'invitee', 'event_type_id' => null, 'subject' => 'SMS: reminder', 'is_active' => false,
                'body' => 'Reminder: {{event_name}} with {{host_name}} today at {{time}} ({{timezone}}). Join: {{meeting_link}}',
                'created_at' => $now, 'updated_at' => $now,
            ],
        ]);
    }

    public function down(): void
    {
        DB::table('workflows')->where('channel', 'sms')->delete();
        Schema::table('invoice_payments', fn (Blueprint $t) => $t->dropColumn('reference'));
        Schema::table('workflows', fn (Blueprint $t) => $t->dropColumn('channel'));
        Schema::table('bookings', fn (Blueprint $t) => $t->dropColumn('invitee_phone'));
    }
};
