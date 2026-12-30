<?php

namespace App\Http\Controllers;

use App\Services\Addons\AiService;
use App\Services\Addons\PaymentGateway;
use App\Services\Addons\SmsService;
use App\Support\Addons;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Admin page "Add-ons": turn AI, online payments and SMS on/off and keep their keys. */
class AddonController extends Controller
{
    /** What the app needs to know to show or hide features (any signed-in user). */
    public function status(): JsonResponse
    {
        return response()->json([
            'ai' => Addons::enabled('ai'),
            'payments' => Addons::enabled('payments') ? Addons::get('payments', 'provider', 'stripe') : null,
            'sms' => Addons::enabled('sms'),
        ]);
    }

    public function show(): JsonResponse
    {
        $out = [];

        foreach (Addons::FIELDS as $addon => $fields) {
            $row = ['enabled' => Setting::get("addon_{$addon}_enabled") === '1', 'configured' => Addons::configured($addon), 'fields' => []];

            foreach ($fields as $name => [$secret]) {
                $row['fields'][$name] = $secret ? ['set' => Addons::get($addon, $name) !== null] : ['value' => Addons::get($addon, $name) ?? ''];
            }

            $out[$addon] = $row;
        }

        return response()->json([
            'addons' => $out,
            'webhooks' => ['stripe' => url('/webhooks/stripe'), 'razorpay' => url('/webhooks/razorpay')],
        ]);
    }

    public function update(Request $request, string $addon): JsonResponse
    {
        abort_unless(isset(Addons::FIELDS[$addon]), 404);

        $rules = ['enabled' => 'required|boolean'];
        foreach (Addons::FIELDS[$addon] as $name => [, $rule]) {
            $rules[$name] = $rule;
        }
        $data = $request->validate($rules);

        foreach (Addons::FIELDS[$addon] as $name => [$secret]) {
            if (! array_key_exists($name, $data)) {
                continue;
            }

            // A blank secret means "keep the saved one".
            if ($secret && ($data[$name] === null || $data[$name] === '')) {
                continue;
            }

            Addons::set($addon, $name, $data[$name] === null ? '' : (string) $data[$name]);
        }

        if ($data['enabled'] && ! Addons::configured($addon)) {
            Setting::put("addon_{$addon}_enabled", '0');

            return response()->json(['message' => 'Fill in the required keys first, then turn it on.'], 422);
        }

        Setting::put("addon_{$addon}_enabled", $data['enabled'] ? '1' : '0');

        return $this->show();
    }

    public function test(Request $request, string $addon): JsonResponse
    {
        abort_unless(isset(Addons::FIELDS[$addon]), 404);

        if (! Addons::configured($addon)) {
            return response()->json(['message' => 'Save the keys first.'], 422);
        }

        try {
            $message = match ($addon) {
                'ai' => 'AI replied: '.mb_substr(app(AiService::class)->complete('Reply with the single word OK.', [['role' => 'user', 'content' => 'Say OK']], 20), 0, 60),
                'payments' => app(PaymentGateway::class)->test(),
                'sms' => $this->testSms($request),
            };
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json(['message' => $message]);
    }

    private function testSms(Request $request): string
    {
        $data = $request->validate(['phone' => 'required|string|max:30']);
        app(SmsService::class)->send($data['phone'], 'Test message from '.Setting::get('app_name', \App\Support\Platform::name()).'. SMS is working.');

        return 'Test SMS sent to '.SmsService::normalize($data['phone']).'.';
    }
}
