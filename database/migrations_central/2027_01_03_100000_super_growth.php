<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'central';

    public function up(): void
    {
        $s = Schema::connection('central');

        $s->create('coupons', function (Blueprint $t) {
            $t->id();
            $t->string('code', 40)->unique();
            $t->string('description', 160)->nullable();
            $t->string('type', 10);                       // percent | fixed
            $t->decimal('value', 10, 2);
            $t->string('currency', 3)->nullable();        // fixed coupons only work in this currency
            $t->unsignedInteger('max_uses')->nullable();  // null = unlimited
            $t->unsignedInteger('used_count')->default(0);
            $t->date('expires_at')->nullable();
            $t->unsignedBigInteger('plan_id')->nullable(); // null = every plan
            $t->boolean('is_active')->default(true);
            $t->timestamps();
        });

        $s->table('billing_orders', function (Blueprint $t) {
            $t->unsignedBigInteger('coupon_id')->nullable();
            $t->decimal('discount', 12, 2)->default(0);
        });

        $s->create('admin_audit', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('admin_id')->nullable();
            $t->string('admin_email', 190)->nullable();
            $t->unsignedBigInteger('tenant_id')->nullable()->index();
            $t->string('action', 60);
            $t->string('detail', 255)->nullable();
            $t->string('ip', 45)->nullable();
            $t->timestamp('created_at')->useCurrent();
        });

        $s->create('billing_reminders', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('tenant_id')->index();
            $t->string('kind', 12);                        // d7 d3 d1 x1 x7 manual
            $t->date('valid_until')->nullable();
            $t->string('email', 190)->nullable();
            $t->boolean('sent')->default(true);
            $t->timestamp('created_at')->useCurrent();
            $t->unique(['tenant_id', 'kind', 'valid_until']);
        });
    }

    public function down(): void
    {
        $s = Schema::connection('central');
        $s->dropIfExists('billing_reminders');
        $s->dropIfExists('admin_audit');
        $s->table('billing_orders', fn (Blueprint $t) => $t->dropColumn(['coupon_id', 'discount']));
        $s->dropIfExists('coupons');
    }
};
