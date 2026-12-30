<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Support\InvoiceMath;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Your company details used on contracts and invoices. Everyone can read, admins edit. */
class BusinessController extends Controller
{
    public const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'AUD', 'CAD', 'AED', 'SGD', 'NZD', 'ZAR', 'JPY'];

    private const KEYS = [
        'business_name', 'business_email', 'business_phone', 'business_address', 'business_tax_id',
        'invoice_prefix', 'default_currency', 'default_tax', 'default_terms', 'payment_instructions',
        'gst_enabled', 'gst_state', 'gst_default_rate',
    ];

    /** @return array<string, string> */
    public static function info(): array
    {
        return [
            'business_name' => (string) Setting::get('business_name', Setting::get('app_name', \App\Support\Platform::name())),
            'business_email' => (string) Setting::get('business_email', ''),
            'business_phone' => (string) Setting::get('business_phone', ''),
            'business_address' => (string) Setting::get('business_address', ''),
            'business_tax_id' => (string) Setting::get('business_tax_id', ''),
            'invoice_prefix' => (string) Setting::get('invoice_prefix', 'INV-'),
            'default_currency' => (string) Setting::get('default_currency', 'USD'),
            'default_tax' => (string) Setting::get('default_tax', '0'),
            'default_terms' => (string) Setting::get('default_terms', 'Payment is due by the due date shown above.'),
            'payment_instructions' => (string) Setting::get('payment_instructions', ''),
            'gst_enabled' => (string) Setting::get('gst_enabled', '0'),
            'gst_state' => (string) Setting::get('gst_state', ''),
            'gst_default_rate' => (string) Setting::get('gst_default_rate', '18'),
        ];
    }

    /** The part safe to show on public pages. */
    public static function publicInfo(): array
    {
        $logo = Setting::get('logo_path');

        return array_intersect_key(self::info(), array_flip([
            'business_name', 'business_email', 'business_phone', 'business_address', 'business_tax_id', 'payment_instructions', 'gst_state',
        ])) + ['logo_url' => $logo ? asset($logo) : null];
    }

    public function show(): JsonResponse
    {
        return response()->json(['business' => self::info(), 'currencies' => self::CURRENCIES, 'states' => InvoiceMath::STATES]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'business_name' => 'required|string|max:150',
            'business_email' => 'nullable|email|max:190',
            'business_phone' => 'nullable|string|max:50',
            'business_address' => 'nullable|string|max:500',
            'business_tax_id' => 'nullable|string|max:60',
            'invoice_prefix' => ['required', 'string', 'max:12', 'regex:/^[A-Za-z0-9_\-\/]+$/'],
            'default_currency' => 'required|in:'.implode(',', self::CURRENCIES),
            'default_tax' => 'required|numeric|min:0|max:100',
            'default_terms' => 'nullable|string|max:1000',
            'payment_instructions' => 'nullable|string|max:1500',
            'gst_enabled' => 'nullable|in:0,1',
            'gst_state' => ['nullable', 'string', 'in:'.implode(',', array_keys(InvoiceMath::STATES))],
            'gst_default_rate' => 'nullable|numeric|min:0|max:100',
        ]);

        if (($data['gst_enabled'] ?? '0') === '1' && empty($data['business_tax_id'])) {
            return response()->json(['message' => 'Enter your GSTIN in "Tax / GST ID" to turn GST billing on.'], 422);
        }

        foreach (self::KEYS as $k) {
            Setting::put($k, isset($data[$k]) ? (string) $data[$k] : '');
        }

        return response()->json(['business' => self::info()]);
    }
}
