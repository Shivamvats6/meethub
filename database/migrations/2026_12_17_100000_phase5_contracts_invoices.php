<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contract_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->longText('body');
            $table->timestamps();
        });

        Schema::create('contracts', function (Blueprint $table) {
            $table->id();
            $table->string('token', 64)->unique();
            $table->foreignId('contact_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title');
            $table->longText('body');
            $table->string('signer_name');
            $table->string('signer_email');
            $table->string('status', 20)->default('draft'); // draft | sent | viewed | signed | declined | void
            $table->string('content_hash', 64)->nullable();  // sha256 of title+body at the moment it was sent
            $table->dateTime('sent_at')->nullable();
            $table->dateTime('viewed_at')->nullable();
            $table->dateTime('signed_at')->nullable();
            $table->dateTime('declined_at')->nullable();
            $table->string('decline_reason', 500)->nullable();
            $table->dateTime('expires_at')->nullable();
            $table->string('signature_name')->nullable();
            $table->mediumText('signature_image')->nullable(); // data:image/png;base64,...
            $table->string('signed_ip', 45)->nullable();
            $table->string('signed_user_agent', 255)->nullable();
            $table->timestamps();

            $table->index('status');
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('token', 64)->unique();
            $table->string('number', 40)->unique();
            $table->foreignId('contact_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('client_name');
            $table->string('client_email');
            $table->string('client_company')->nullable();
            $table->text('client_address')->nullable();
            $table->string('status', 20)->default('draft'); // draft | sent | paid | void  (overdue is computed)
            $table->string('currency', 3)->default('USD');
            $table->date('issue_date');
            $table->date('due_date');
            $table->json('items');
            $table->decimal('tax_percent', 5, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('subtotal', 12, 2)->default(0);
            $table->decimal('tax_amount', 12, 2)->default(0);
            $table->decimal('total', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->dateTime('sent_at')->nullable();
            $table->dateTime('viewed_at')->nullable();
            $table->dateTime('paid_at')->nullable();
            $table->timestamps();

            $table->index('status');
            $table->index('due_date');
        });

        Schema::create('invoice_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->decimal('amount', 12, 2);
            $table->date('paid_on');
            $table->string('method', 40)->nullable(); // bank transfer, UPI, cash, cheque...
            $table->string('note', 255)->nullable();
            $table->timestamps();
        });

        $now = now();
        DB::table('contract_templates')->insert([
            ['name' => 'Service agreement', 'created_at' => $now, 'updated_at' => $now, 'body' => <<<'TXT'
# Service Agreement

This agreement is made on {{date}} between {{business_name}} ("the Provider") and {{client_name}}{{client_company_suffix}} ("the Client").

# 1. Services
The Provider will deliver the services described in the proposal or order agreed between both parties.

# 2. Fees and payment
The Client agrees to pay the fees stated on the invoice(s) issued by the Provider, by the due date shown on each invoice.

# 3. Confidentiality
Both parties will keep confidential any non-public information shared during this engagement and will use it only for the purpose of this agreement.

# 4. Term and termination
Either party may end this agreement with 14 days written notice. Fees for work already delivered remain payable.

# 5. Liability
Except where the law does not allow it, the Provider's total liability is limited to the fees paid under this agreement.

By signing below, the Client confirms they have read and accept this agreement.
TXT],
            ['name' => 'Mutual NDA', 'created_at' => $now, 'updated_at' => $now, 'body' => <<<'TXT'
# Mutual Non-Disclosure Agreement

This agreement is made on {{date}} between {{business_name}} and {{client_name}}{{client_company_suffix}}.

# 1. Confidential information
Any non-public business, technical or financial information shared by either party is "Confidential Information".

# 2. Obligations
Each party will protect the other's Confidential Information with reasonable care, use it only to evaluate or perform the planned work together, and not disclose it to third parties without written consent.

# 3. Duration
These obligations continue for 3 years from the date above.

By signing below, both parties agree to these terms.
TXT],
            ['name' => 'Consultation agreement', 'created_at' => $now, 'updated_at' => $now, 'body' => <<<'TXT'
# Consultation Agreement

Date: {{date}}
Consultant: {{business_name}}
Client: {{client_name}} ({{client_email}})

# Scope
A consultation session to discuss the Client's goals and give recommendations. No result or outcome is guaranteed.

# Fees
The consultation fee is as agreed and will be invoiced separately.

# Cancellation
Please give at least 24 hours notice to cancel or reschedule.

By signing below, the Client accepts these terms.
TXT],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_payments');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('contracts');
        Schema::dropIfExists('contract_templates');
    }
};
