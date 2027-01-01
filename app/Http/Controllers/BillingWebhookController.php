<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Services\Billing\SubscriptionBilling;
use App\Support\GatewaySupport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Stripe / Razorpay call these when a PLATFORM subscription payment succeeds (no cookies; the signature is checked instead). */
class BillingWebhookController extends Controller
{
    public function stripe(Request $request, SubscriptionBilling $billing): JsonResponse
    {
        $payload = $request->getContent();

        if (! GatewaySupport::stripeSignatureValid($payload, (string) $request->header('Stripe-Signature'), (string) PlatformSetting::get('stripe_webhook_secret'), time())) {
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        $event = json_decode($payload, true) ?: [];
        $obj = $event['data']['object'] ?? [];

        if (in_array($event['type'] ?? '', ['checkout.session.completed', 'checkout.session.async_payment_succeeded'], true)
            && ($obj['payment_status'] ?? '') === 'paid' && ! empty($obj['metadata']['order_id'])) {
            $billing->settle(
                (int) $obj['metadata']['order_id'],
                'stripe:'.($obj['payment_intent'] ?? $obj['id'] ?? uniqid()),
                (int) ($obj['amount_total'] ?? 0)
            );
        }

        return response()->json(['ok' => true]);
    }

    public function razorpay(Request $request, SubscriptionBilling $billing): JsonResponse
    {
        $payload = $request->getContent();

        if (! GatewaySupport::razorpaySignatureValid($payload, (string) $request->header('X-Razorpay-Signature'), (string) PlatformSetting::get('razorpay_webhook_secret'))) {
            return response()->json(['message' => 'Invalid signature'], 400);
        }

        $event = json_decode($payload, true) ?: [];
        $payment = $event['payload']['payment']['entity'] ?? [];
        $orderId = $event['payload']['payment_link']['entity']['notes']['order_id'] ?? ($payment['notes']['order_id'] ?? null);

        if (($event['event'] ?? '') === 'payment_link.paid' && $orderId && ! empty($payment['id'])) {
            $billing->settle((int) $orderId, 'razorpay:'.$payment['id'], (int) ($payment['amount'] ?? 0));
        }

        return response()->json(['ok' => true]);
    }
}
