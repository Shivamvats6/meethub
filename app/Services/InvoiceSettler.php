<?php

namespace App\Services;

use App\Mail\WorkflowMail;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/** Keeps an invoice's status in step with its payments (used by manual and online payments). */
class InvoiceSettler
{
    public function settle(Invoice $invoice): void
    {
        $invoice->loadSum('payments', 'amount');

        if ($invoice->status === 'void') {
            return;
        }

        $paid = $invoice->balance() <= 0.001 && $invoice->total > 0;

        if ($paid && $invoice->status !== 'paid') {
            $invoice->forceFill(['status' => 'paid', 'paid_at' => now()])->save();
            \App\Services\Notify::invoicePaid($invoice);
        } elseif (! $paid && $invoice->status === 'paid') {
            $invoice->forceFill(['status' => 'sent', 'paid_at' => null])->save();
        }
    }

    /**
     * A payment confirmed by a gateway webhook. Idempotent: the same gateway reference is only ever recorded once.
     */
    public function recordOnline(int $invoiceId, float $amount, string $method, string $reference): bool
    {
        $recorded = DB::transaction(function () use ($invoiceId, $amount, $method, $reference) {
            $invoice = Invoice::whereKey($invoiceId)->lockForUpdate()->first();

            if (! $invoice || $invoice->status === 'void' || InvoicePayment::where('reference', $reference)->exists()) {
                return null;
            }

            $invoice->loadSum('payments', 'amount');
            $amount = min(round($amount, 2), $invoice->balance());

            if ($amount <= 0) {
                return null;
            }

            InvoicePayment::create([
                'invoice_id' => $invoice->id, 'amount' => $amount, 'paid_on' => now()->toDateString(),
                'method' => $method, 'note' => 'Paid online', 'reference' => $reference,
            ]);

            $this->settle($invoice);

            return $invoice->fresh();
        });

        if ($recorded && $recorded->status === 'paid') {
            try {
                Mail::to($recorded->client_email)->send(WorkflowMail::business("Payment received: {$recorded->number}", "Hi {$recorded->client_name},\n\nWe received your payment for invoice {$recorded->number}. Thank you!\n\n{$recorded->url()}"));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $recorded !== null;
    }
}
