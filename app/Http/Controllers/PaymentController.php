<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Services\Addons\PaymentGateway;
use App\Services\InvoiceSettler;
use App\Support\Addons;
use App\Support\GatewaySupport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Online payment of an invoice (client side) and the gateway webhooks that confirm it. */
class PaymentController extends Controller
{
    public function pay(string $token, PaymentGateway $gateway): JsonResponse
    {
        abort_unless(PaymentGateway::provider(), 404, 'Online payment is not available.');

        $invoice = Invoice::where('token', $token)->withSum('payments', 'amount')->first();
        abort_if(! $invoice || in_array($invoice->status, ['draft', 'void', 'paid'], true), 404, 'This invoice cannot be paid online.');

        try {
            return response()->json(['url' => $gateway->checkoutUrl($invoice, $invoice->url())]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['message' => 'Could not start the payment: '.$e->getMessage()], 422);
        }
    }

    public function stripeWebhook(Request $request, InvoiceSettler $settler): JsonResponse
    {
        $payload = $request->getContent();

        if (! GatewaySupport::stripeSignatureValid($payload, (string) $request->header('Stripe-Signature'), (string) Addons::get('payments', 'stripe_webhook_secret'), time())) {
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        $event = json_decode($payload, true) ?: [];
        $obj = $event['data']['object'] ?? [];

        if (in_array($event['type'] ?? '', ['checkout.session.completed', 'checkout.session.async_payment_succeeded'], true)
            && ($obj['payment_status'] ?? '') === 'paid' && ! empty($obj['metadata']['invoice_id'])) {
            $settler->recordOnline(
                (int) $obj['metadata']['invoice_id'],
                GatewaySupport::fromMinor((int) ($obj['amount_total'] ?? 0), (string) ($obj['currency'] ?? 'usd')),
                'Stripe',
                'stripe:'.($obj['payment_intent'] ?? $obj['id'] ?? uniqid())
            );
        }

        return response()->json(['ok' => true]);
    }

    public function razorpayWebhook(Request $request, InvoiceSettler $settler): JsonResponse
    {
        $payload = $request->getContent();

        if (! GatewaySupport::razorpaySignatureValid($payload, (string) $request->header('X-Razorpay-Signature'), (string) Addons::get('payments', 'razorpay_webhook_secret'))) {
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        $event = json_decode($payload, true) ?: [];
        $payment = $event['payload']['payment']['entity'] ?? [];
        $invoiceId = $event['payload']['payment_link']['entity']['notes']['invoice_id'] ?? ($payment['notes']['invoice_id'] ?? null);

        if (($event['event'] ?? '') === 'payment_link.paid' && $invoiceId && ! empty($payment['id'])) {
            $settler->recordOnline(
                (int) $invoiceId,
                GatewaySupport::fromMinor((int) ($payment['amount'] ?? 0), (string) ($payment['currency'] ?? 'INR')),
                'Razorpay',
                'razorpay:'.$payment['id']
            );
        }

        return response()->json(['ok' => true]);
    }
}
