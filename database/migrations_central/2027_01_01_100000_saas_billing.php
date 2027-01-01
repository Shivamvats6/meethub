<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $t) {
            $t->id();
            $t->string('name', 80);
            $t->string('slug', 60)->unique();
            $t->string('description', 255)->nullable();
            $t->string('currency', 3)->default('INR');
            $t->decimal('price_monthly', 12, 2)->nullable();   // null = this billing period is not offered
            $t->decimal('price_yearly', 12, 2)->nullable();
            $t->decimal('price_lifetime', 12, 2)->nullable();  // one-time payment, never expires
            $t->unsignedInteger('max_users')->nullable();       // null = unlimited
            $t->unsignedInteger('max_event_types')->nullable();
            $t->text('features')->nullable();                   // one feature per line
            $t->boolean('is_active')->default(true);
            $t->boolean('is_popular')->default(false);
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });

        Schema::create('billing_orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $t->foreignId('plan_id')->nullable()->constrained('plans')->nullOnDelete();
            $t->string('period', 10);                            // monthly | yearly | lifetime
            $t->decimal('amount', 12, 2);
            $t->string('currency', 3);
            $t->string('gateway', 10);                           // stripe | razorpay
            $t->string('gateway_ref')->nullable()->index();      // checkout session id / payment link id
            $t->string('gateway_payment_id')->nullable()->unique();
            $t->string('status', 10)->default('pending');        // pending | paid
            $t->timestamp('paid_at')->nullable();
            $t->timestamps();
        });

        Schema::table('tenants', function (Blueprint $t) {
            $t->foreignId('plan_id')->nullable()->after('status')->constrained('plans')->nullOnDelete();
            $t->string('billing_period', 10)->nullable()->after('plan_id');
            $t->boolean('is_trial')->default(false)->after('billing_period');
        });
    }

    public function down(): void
    {
        Schema::table('tenants', function (Blueprint $t) {
            $t->dropConstrainedForeignId('plan_id');
            $t->dropColumn(['billing_period', 'is_trial']);
        });
        Schema::dropIfExists('billing_orders');
        Schema::dropIfExists('plans');
    }
};
