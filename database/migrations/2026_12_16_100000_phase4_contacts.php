<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contacts', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('phone', 50)->nullable();
            $table->string('company')->nullable();
            $table->string('status', 20)->default('new'); // new | contacted | qualified | customer | lost
            $table->json('tags')->nullable();
            $table->text('notes')->nullable();
            $table->string('source', 20)->default('booking'); // booking | lead | manual
            $table->dateTime('last_activity_at')->nullable();
            $table->timestamps();

            $table->index('status');
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->foreignId('contact_id')->nullable()->constrained()->nullOnDelete();
        });

        Schema::table('routing_submissions', function (Blueprint $table) {
            $table->foreignId('contact_id')->nullable()->constrained()->nullOnDelete();
        });

        // Backfill: every guest who already booked becomes a contact.
        $now = now();
        DB::table('bookings')->orderBy('id')->select('id', 'invitee_name', 'invitee_email', 'starts_at')->chunkById(200, function ($rows) use ($now) {
            foreach ($rows as $b) {
                $email = mb_strtolower(trim($b->invitee_email));
                $id = DB::table('contacts')->where('email', $email)->value('id');

                if (! $id) {
                    $id = DB::table('contacts')->insertGetId([
                        'name' => $b->invitee_name, 'email' => $email, 'status' => 'new', 'source' => 'booking',
                        'last_activity_at' => $b->starts_at, 'created_at' => $now, 'updated_at' => $now,
                    ]);
                }

                DB::table('bookings')->where('id', $b->id)->update(['contact_id' => $id]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('routing_submissions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('contact_id');
        });
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropConstrainedForeignId('contact_id');
        });
        Schema::dropIfExists('contacts');
    }
};
