<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('super_admins', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('password');
            $table->rememberToken();
            $table->timestamps();
        });

        // One row per customer workspace. Billing is offline: the owner records payments and sets "valid until".
        Schema::create('tenants', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 32)->unique();          // the URL: yourdomain.com/{slug}
            $table->string('name');                        // company name
            $table->string('status', 20)->default('provisioning'); // provisioning | active | suspended
            $table->date('valid_until')->nullable();       // null = no expiry
            $table->string('db_name', 64)->unique();
            $table->boolean('db_managed')->default(true);  // true = we created the database and may drop it
            $table->string('db_host')->nullable();         // null = same server as the central database
            $table->unsignedInteger('db_port')->nullable();
            $table->string('db_username')->nullable();
            $table->text('db_password')->nullable();       // encrypted
            $table->string('contact_name')->nullable();
            $table->string('contact_email')->nullable();
            $table->string('contact_phone', 40)->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('provisioned_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'valid_until']);
        });

        Schema::create('tenant_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->decimal('amount', 12, 2)->default(0);
            $table->string('currency', 3)->default('INR');
            $table->date('paid_on');
            $table->string('method', 40)->nullable();      // UPI, bank transfer, cash...
            $table->string('reference')->nullable();
            $table->unsignedSmallInteger('months_added')->default(0);
            $table->date('valid_until_after')->nullable(); // snapshot, for the ledger
            $table->text('note')->nullable();
            $table->timestamps();
        });

        // Platform-wide settings: shared OAuth apps (Google/Zoom/Microsoft/Webex), fallback SMTP, grace days...
        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->boolean('is_encrypted')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['platform_settings', 'tenant_payments', 'tenants', 'super_admins'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
