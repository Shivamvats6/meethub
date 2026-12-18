<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Enquiries sent from the public website's contact form. Central database only. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_leads', function (Blueprint $t) {
            $t->id();
            $t->string('name', 120);
            $t->string('email', 190);
            $t->string('phone', 40)->nullable();
            $t->string('company', 160)->nullable();
            $t->text('message');
            $t->string('ip', 45)->nullable();
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_leads');
    }
};
