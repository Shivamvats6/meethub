<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $t) {
            // null = a plain invoice. Otherwise {enabled, mode, place_of_supply, client_gstin, breakup[], cgst, sgst, igst}
            $t->json('gst')->nullable()->after('tax_amount');
        });
    }

    public function down(): void
    {
        Schema::table('invoices', fn (Blueprint $t) => $t->dropColumn('gst'));
    }
};
