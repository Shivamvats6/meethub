<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_types', function (Blueprint $table) {
            $table->string('kind', 20)->default('one_on_one'); // one_on_one | round_robin
            $table->json('questions')->nullable();             // custom booking questions
        });

        Schema::create('event_type_hosts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_type_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unique(['event_type_id', 'user_id']);
        });

        Schema::create('routing_forms', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->json('fields');
            $table->json('rules')->nullable();
            $table->json('fallback')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('routing_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('routing_form_id')->constrained()->cascadeOnDelete();
            $table->string('name')->nullable();
            $table->string('email')->nullable();
            $table->json('answers');
            $table->string('outcome', 20);            // event_type | message | redirect
            $table->string('outcome_label')->nullable(); // event type name / redirect url / message
            $table->boolean('qualified')->default(false);
            $table->foreignId('booking_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->index(['routing_form_id', 'created_at']);
        });

        // The host's confirmation email should show the guest's answers.
        $row = DB::table('workflows')->where('trigger', 'booking_confirmed')->where('audience', 'host')->first();
        if ($row && ! str_contains($row->body, '{{answers}}')) {
            DB::table('workflows')->where('id', $row->id)->update(['body' => $row->body."\n\n{{answers}}", 'updated_at' => now()]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('routing_submissions');
        Schema::dropIfExists('routing_forms');
        Schema::dropIfExists('event_type_hosts');
        Schema::table('event_types', function (Blueprint $table) {
            $table->dropColumn(['kind', 'questions']);
        });
    }
};
