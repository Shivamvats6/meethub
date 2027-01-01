<?php

namespace App\Http\Controllers;

use App\Mail\WorkflowMail;
use App\Models\Contact;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\Setting;
use App\Support\InvoiceMath;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/** Invoices with manual payment tracking (no payment gateway). */
class InvoiceController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status');

        $rows = Invoice::query()->withSum('payments', 'amount')
            ->when($request->query('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('number', 'like', "%{$s}%")->orWhere('client_name', 'like', "%{$s}%")->orWhere('client_email', 'like', "%{$s}%")))
            ->when($request->query('contact_id'), fn ($q, $id) => $q->where('contact_id', $id))
            ->when($request->query('from'), fn ($q, $d) => $q->whereDate('issue_date', '>=', $d))
            ->when($request->query('to'), fn ($q, $d) => $q->whereDate('issue_date', '<=', $d))
            ->orderByDesc('id')->limit(2000)->get()
            ->map(fn (Invoice $i) => $this->present($i));

        if ($status) {
            $rows = $rows->where('status', $status)->values();
        }

        return response()->json(['invoices' => $rows, 'summary' => $this->summary()]);
    }

    /** CSV of invoices for the accountant, with GST columns when used. */
    public function export(Request $request): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        return response()->streamDownload(function () use ($request) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Number', 'Status', 'Issue date', 'Due date', 'Client', 'Client email', 'Client GSTIN', 'Place of supply', 'Currency', 'Subtotal', 'Discount', 'CGST', 'SGST', 'IGST', 'Tax total', 'Total', 'Paid', 'Balance']);

            Invoice::query()->withSum('payments', 'amount')
                ->when($request->query('from'), fn ($q, $d) => $q->whereDate('issue_date', '>=', $d))
                ->when($request->query('to'), fn ($q, $d) => $q->whereDate('issue_date', '<=', $d))
                ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
                ->orderBy('id')->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $i) {
                        $g = $i->gst ?? [];
                        fputcsv($out, array_map(fn ($v) => is_string($v) && $v !== '' && in_array($v[0], ['=', '+', '-', '@'], true) ? "'".$v : $v, [
                            $i->number, $i->displayStatus(), $i->issue_date->toDateString(), $i->due_date->toDateString(), $i->client_name, $i->client_email,
                            $g['client_gstin'] ?? '', $g['place_name'] ?? '', $i->currency, $i->subtotal, $i->discount,
                            $g['cgst'] ?? '', $g['sgst'] ?? '', $g['igst'] ?? '', $i->tax_amount, $i->total, $i->paidAmount(), $i->balance(),
                        ]));
                    }
                });

            fclose($out);
        }, 'invoices-'.date('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }

    public function show(Invoice $invoice): JsonResponse
    {
        $invoice->loadSum('payments', 'amount');

        return response()->json(['invoice' => $this->present($invoice, true)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $calc = $this->calc($data);

        $invoice = DB::transaction(function () use ($data, $calc, $request) {
            $prefix = (string) Setting::get('invoice_prefix', 'INV-');
            $n = max(1, (int) Setting::get('invoice_next', 1));

            while (Invoice::where('number', InvoiceMath::number($prefix, $n))->exists()) {
                $n++;
            }

            $invoice = Invoice::create($this->fields($data, $calc) + [
                'number' => InvoiceMath::number($prefix, $n),
                'created_by' => $request->user()->id,
                'status' => 'draft',
            ]);

            Setting::put('invoice_next', (string) ($n + 1));

            return $invoice;
        });

        return response()->json(['invoice' => $this->present($invoice->loadSum('payments', 'amount'), true)], 201);
    }

    public function update(Request $request, Invoice $invoice): JsonResponse
    {
        if (! in_array($invoice->status, ['draft', 'sent'], true)) {
            return response()->json(['message' => 'Paid or void invoices cannot be edited.'], 422);
        }

        $data = $this->validated($request);
        $calc = $this->calc($data);
        $invoice->update($this->fields($data, $calc));
        $invoice->loadSum('payments', 'amount');
        $this->settle($invoice);

        return response()->json(['invoice' => $this->present($invoice->refresh()->loadSum('payments', 'amount'), true)]);
    }

    public function send(Invoice $invoice): JsonResponse
    {
        if (! in_array($invoice->status, ['draft', 'sent'], true)) {
            return response()->json(['message' => 'This invoice cannot be sent.'], 422);
        }

        if (! \App\Models\Setting::mailReady()) {
            return response()->json(['message' => \App\Models\Setting::MAIL_NOT_READY, 'code' => 'mail_not_ready'], 422);
        }

        $biz = BusinessController::info();
        $due = $invoice->due_date->format('M j, Y');
        $text = "Hi {$invoice->client_name},\n\n{$biz['business_name']} has sent you invoice {$invoice->number} for {$this->money($invoice->total, $invoice->currency)}, due {$due}.\n\nView and print it here:\n{$invoice->url()}".($biz['payment_instructions'] !== '' ? "\n\nHow to pay:\n{$biz['payment_instructions']}" : '');

        try {
            Mail::to($invoice->client_email)->send(WorkflowMail::business("Invoice {$invoice->number} from {$biz['business_name']}", $text, 'View & pay invoice', "Invoice {$invoice->number}"));
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'Could not send the email. Check Settings → Email (SMTP). '.$e->getMessage()], 422);
        }

        $invoice->forceFill(['status' => 'sent', 'sent_at' => now()])->save();

        if ($invoice->contact_id) {
            Contact::whereKey($invoice->contact_id)->update(['last_activity_at' => now()]);
        }

        return response()->json(['invoice' => $this->present($invoice->loadSum('payments', 'amount'), true)]);
    }

    public function addPayment(Request $request, Invoice $invoice): JsonResponse
    {
        if ($invoice->status === 'void') {
            return response()->json(['message' => 'This invoice is void.'], 422);
        }

        $invoice->loadSum('payments', 'amount');
        $data = $request->validate([
            'amount' => 'required|numeric|min:0.01|max:99999999',
            'paid_on' => 'nullable|date',
            'method' => 'nullable|string|max:40',
            'note' => 'nullable|string|max:255',
        ]);

        if (round((float) $data['amount'], 2) > $invoice->balance() + 0.001) {
            return response()->json(['message' => 'That is more than the balance due ('.$this->money($invoice->balance(), $invoice->currency).').'], 422);
        }

        InvoicePayment::create([
            'invoice_id' => $invoice->id,
            'amount' => round((float) $data['amount'], 2),
            'paid_on' => $data['paid_on'] ?? now()->toDateString(),
            'method' => $data['method'] ?? null,
            'note' => $data['note'] ?? null,
        ]);

        $invoice = $invoice->fresh()->loadSum('payments', 'amount');
        $this->settle($invoice);

        if ($invoice->status === 'paid') {
            $this->mailQuiet($invoice->client_email, "Payment received: {$invoice->number}", "Hi {$invoice->client_name},\n\nWe received your payment for invoice {$invoice->number}. Thank you!\n\n{$invoice->url()}");
        }

        return response()->json(['invoice' => $this->present($invoice->fresh()->loadSum('payments', 'amount'), true)]);
    }

    public function deletePayment(Invoice $invoice, InvoicePayment $payment): JsonResponse
    {
        abort_unless($payment->invoice_id === $invoice->id, 404);
        $payment->delete();

        $invoice = $invoice->fresh()->loadSum('payments', 'amount');
        $this->settle($invoice);

        return response()->json(['invoice' => $this->present($invoice->fresh()->loadSum('payments', 'amount'), true)]);
    }

    public function void(Invoice $invoice): JsonResponse
    {
        $invoice->update(['status' => 'void']);

        return response()->json(['invoice' => $this->present($invoice->loadSum('payments', 'amount'), true)]);
    }

    public function destroy(Invoice $invoice): JsonResponse
    {
        if ($invoice->status !== 'draft') {
            return response()->json(['message' => 'Only drafts can be deleted. Void the invoice instead so the number stays on record.'], 422);
        }

        $invoice->delete();

        return response()->json(['ok' => true]);
    }

    /** Marks the invoice paid / back to sent depending on how much has been received. */
    private function settle(Invoice $invoice): void
    {
        app(\App\Services\InvoiceSettler::class)->settle($invoice);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        return $request->validate([
            'contact_id' => 'nullable|integer|exists:contacts,id',
            'client_name' => 'required|string|max:150',
            'client_email' => 'required|email|max:190',
            'client_company' => 'nullable|string|max:150',
            'client_address' => 'nullable|string|max:500',
            'currency' => 'required|in:'.implode(',', BusinessController::CURRENCIES),
            'issue_date' => 'required|date',
            'due_date' => 'required|date|after_or_equal:issue_date',
            'items' => 'required|array|min:1|max:100',
            'items.*.description' => 'nullable|string|max:300',
            'items.*.qty' => 'nullable|numeric|min:0|max:1000000',
            'items.*.price' => 'nullable|numeric|min:0|max:100000000',
            'items.*.hsn' => 'nullable|string|max:12',
            'items.*.gst_rate' => 'nullable|numeric|min:0|max:100',
            'gst_enabled' => 'nullable|boolean',
            'place_of_supply' => ['nullable', 'string', 'in:'.implode(',', array_keys(InvoiceMath::STATES))],
            'client_gstin' => ['nullable', 'string', 'max:15', 'regex:/^[0-9A-Za-z]{15}$/'],
            'tax_percent' => 'nullable|numeric|min:0|max:100',
            'discount' => 'nullable|numeric|min:0|max:100000000',
            'notes' => 'nullable|string|max:2000',
        ]);
    }

    /** @return array<string, mixed> */
    private function calc(array $data): array
    {
        if (! empty($data['gst_enabled'])) {
            abort_unless(Setting::get('gst_enabled', '0') === '1', 422, 'Turn on GST billing in Business details first.');

            $own = (string) Setting::get('gst_state', '');
            $pos = (string) ($data['place_of_supply'] ?? '');
            $mode = $own === '' || $pos === '' ? 'gst' : ($own === $pos ? 'cgst_sgst' : 'igst');
            $calc = InvoiceMath::totalsGst($data['items'], (float) ($data['discount'] ?? 0), $mode);
            $calc['gst'] += [
                'place_of_supply' => $pos ?: null,
                'place_name' => InvoiceMath::STATES[$pos] ?? null,
                'client_gstin' => isset($data['client_gstin']) ? strtoupper($data['client_gstin']) : null,
                'seller_gstin' => (string) Setting::get('business_tax_id', ''),
            ];
        } else {
            $calc = InvoiceMath::totals($data['items'], (float) ($data['tax_percent'] ?? 0), (float) ($data['discount'] ?? 0));
            $calc['gst'] = null;
        }

        abort_if(count($calc['items']) === 0, 422, 'Add at least one line item.');

        return $calc;
    }

    /** @return array<string, mixed> */
    private function fields(array $data, array $calc): array
    {
        return [
            'contact_id' => $data['contact_id'] ?? null,
            'client_name' => $data['client_name'],
            'client_email' => mb_strtolower($data['client_email']),
            'client_company' => $data['client_company'] ?? null,
            'client_address' => $data['client_address'] ?? null,
            'currency' => $data['currency'],
            'issue_date' => Carbon::parse($data['issue_date'])->toDateString(),
            'due_date' => Carbon::parse($data['due_date'])->toDateString(),
            'items' => $calc['items'],
            'tax_percent' => $calc['gst'] ? 0.0 : (float) ($data['tax_percent'] ?? 0),
            'gst' => $calc['gst'],
            'discount' => $calc['discount'],
            'subtotal' => $calc['subtotal'],
            'tax_amount' => $calc['tax'],
            'total' => $calc['total'],
            'notes' => $data['notes'] ?? null,
        ];
    }

    /** Totals per currency, since an agency can bill in more than one. */
    private function summary(): array
    {
        $open = Invoice::where('status', 'sent')->withSum('payments', 'amount')->get();
        $out = [];

        foreach ($open as $i) {
            $s = &$out[$i->currency];
            $s ??= ['currency' => $i->currency, 'outstanding' => 0.0, 'overdue' => 0.0, 'paid_this_month' => 0.0];
            $s['outstanding'] = round($s['outstanding'] + $i->balance(), 2);

            if ($i->displayStatus() === 'overdue') {
                $s['overdue'] = round($s['overdue'] + $i->balance(), 2);
            }
            unset($s);
        }

        $monthStart = now()->startOfMonth()->toDateString();
        $paid = InvoicePayment::join('invoices', 'invoices.id', '=', 'invoice_payments.invoice_id')
            ->where('invoice_payments.paid_on', '>=', $monthStart)->where('invoices.status', '!=', 'void')
            ->selectRaw('invoices.currency as currency, sum(invoice_payments.amount) as total')->groupBy('invoices.currency')->pluck('total', 'currency');

        foreach ($paid as $cur => $total) {
            $out[$cur] ??= ['currency' => $cur, 'outstanding' => 0.0, 'overdue' => 0.0, 'paid_this_month' => 0.0];
            $out[$cur]['paid_this_month'] = round((float) $total, 2);
        }

        return array_values($out);
    }

    private function money(float $v, string $cur): string
    {
        return $cur.' '.number_format($v, 2);
    }

    private function mailQuiet(string $to, string $subject, string $text): void
    {
        try {
            Mail::to($to)->send(WorkflowMail::business($subject, $text, 'View invoice', $subject));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** @return array<string, mixed> */
    public static function presentPublic(Invoice $i): array
    {
        return (new self)->present($i, true, true);
    }

    /** @return array<string, mixed> */
    private function present(Invoice $i, bool $full = false, bool $public = false): array
    {
        $out = [
            'id' => $i->id,
            'number' => $i->number,
            'status' => $i->displayStatus(),
            'raw_status' => $i->status,
            'contact_id' => $i->contact_id,
            'client_name' => $i->client_name,
            'client_email' => $i->client_email,
            'currency' => $i->currency,
            'issue_date' => $i->issue_date->toDateString(),
            'due_date' => $i->due_date->toDateString(),
            'total' => $i->total,
            'paid' => $i->paidAmount(),
            'balance' => $i->balance(),
            'sent_at' => $i->sent_at?->toIso8601String(),
            'link' => $i->status === 'draft' ? null : $i->url(),
        ];

        if ($full) {
            $out += [
                'client_company' => $i->client_company,
                'client_address' => $i->client_address,
                'items' => $i->items,
                'tax_percent' => $i->tax_percent,
                'discount' => $i->discount,
                'subtotal' => $i->subtotal,
                'tax_amount' => $i->tax_amount,
                'gst' => $i->gst,
                'notes' => $i->notes,
                'viewed_at' => $i->viewed_at?->toIso8601String(),
                'paid_at' => $i->paid_at?->toIso8601String(),
                'payments' => $i->payments->map(fn ($p) => ['id' => $p->id, 'amount' => $p->amount, 'paid_on' => $p->paid_on->toDateString(), 'method' => $p->method, 'note' => $public ? null : $p->note])->values(),
            ];
        }

        return $out;
    }
}
