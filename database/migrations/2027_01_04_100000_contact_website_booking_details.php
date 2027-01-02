<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Clients can carry a website; a booking remembers the company and website the guest entered. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contacts', function (Blueprint $t) {
            $t->string('website', 190)->nullable()->after('company');
        });

        Schema::table('bookings', function (Blueprint $t) {
            $t->string('invitee_company', 150)->nullable();
            $t->string('invitee_website', 190)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('contacts', fn (Blueprint $t) => $t->dropColumn('website'));
        Schema::table('bookings', fn (Blueprint $t) => $t->dropColumn(['invitee_company', 'invitee_website']));
    }
};
