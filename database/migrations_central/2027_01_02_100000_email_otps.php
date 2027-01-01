<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'central';

    public function up(): void
    {
        Schema::connection('central')->create('email_otps', function (Blueprint $t) {
            $t->id();
            $t->string('scope', 60);      // signup | super | t:{workspace-slug}
            $t->string('purpose', 20);    // signup | reset | login
            $t->string('email', 190);
            $t->string('code_hash', 64);
            $t->unsignedTinyInteger('attempts')->default(0);
            $t->timestamp('expires_at');
            $t->timestamp('sent_at');
            $t->timestamps();
            $t->index(['scope', 'purpose', 'email']);
        });
    }

    public function down(): void
    {
        Schema::connection('central')->dropIfExists('email_otps');
    }
};
