<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use Illuminate\Http\JsonResponse;

/** /i/{token}: the client's view of an invoice (print-friendly). */
class InvoicePublicController extends Controller
{
    public function show(string $token): JsonResponse
    {
        $i = Invoice::where('token', $token)->withSum('payments', 'amount')->first();

        abort_if(! $i || $i->status === 'draft', 404, 'Invoice not found.');

        if ($i->viewed_at === null) {
            $i->forceFill(['viewed_at' => now()])->save();
        }

        $terms = (string) \App\Models\Setting::get('default_terms', '');

        return response()->json([
            'invoice' => InvoiceController::presentPublic($i),
            'business' => BusinessController::publicInfo(),
            'terms' => $terms,
            'online_payment' => \App\Services\Addons\PaymentGateway::provider() !== null && in_array($i->status, ['sent'], true) && $i->balance() > 0,
        ]);
    }
}
