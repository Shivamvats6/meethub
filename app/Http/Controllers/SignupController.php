<?php

namespace App\Http\Controllers;

use App\Models\Plan;
use App\Models\Tenant;
use App\Services\Billing\SubscriptionBilling;
use App\Services\TenantProvisioner;
use App\Support\Platform;
use App\Support\TenantRules;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

/** Public self-service sign-up with a free trial. Opens only once online billing is live. */
class SignupController extends Controller
{
    public function page(): View
    {
        return view('site.signup', [
            'brand' => Platform::branding(),
            'live' => SubscriptionBilling::live(),
            'plans' => SubscriptionBilling::live() ? SubscriptionBilling::plans() : [],
            'trialDays' => SubscriptionBilling::trialDays(),
        ]);
    }

    /** Step 1 of sign-up: email a 6-digit code to the address being registered. */
    public function code(Request $request): JsonResponse
    {
        if (! SubscriptionBilling::live()) {
            return response()->json(['message' => 'Sign-ups are not open yet.'], 403);
        }
        $d = $request->validate(['email' => 'required|email|max:190']);
        $email = strtolower($d['email']);
        $code = \App\Support\Otp::issue('signup', 'signup', $email);
        if ($code !== null && ! \App\Support\Otp::send($email, $code, 'signup', Platform::name())) {
            return response()->json(['message' => 'We could not send the email right now. Please try again shortly.'], 503);
        }

        return response()->json(['ok' => true, 'resend_in' => \App\Support\Otp::RESEND_SECONDS]);
    }

    public function store(Request $request, TenantProvisioner $provisioner): JsonResponse
    {
        if ($request->filled('website')) { // honeypot
            return response()->json(['ok' => true]);
        }
        if (! SubscriptionBilling::live()) {
            return response()->json(['message' => 'Sign-ups are not open yet.'], 403);
        }

        \App\Support\Tz::fix($request);
        $d = $request->validate([
            'company' => 'required|string|max:120',
            'slug' => 'nullable|string|max:40',
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:190',
            'password' => 'required|string|min:8|max:100',
            'timezone' => 'nullable|timezone:all_with_bc',
            'plan_id' => 'nullable|integer',
            'code' => 'required|digits:6',
        ]);
        if (! \App\Support\Otp::check('signup', 'signup', $d['email'], $d['code'], false)) {
            \App\Support\Otp::fail();
        }

        if (! empty($d['slug'])) {
            $slug = strtolower(trim($d['slug']));
            if (! TenantRules::isValidSlug($slug) || Tenant::where('slug', $slug)->exists()) {
                $m = 'That web address is not available. Use 3-32 letters, numbers or single dashes.';

                return response()->json(['message' => $m, 'errors' => ['slug' => [$m]]], 422);
            }
        } else {
            $base = TenantRules::suggestSlug($d['company']);
            $slug = $base;
            for ($i = 2; ! TenantRules::isValidSlug($slug) || Tenant::where('slug', $slug)->exists(); $i++) {
                if ($i > 60) {
                    return response()->json(['message' => 'Please choose a web address.', 'errors' => ['slug' => ['Please choose a web address.']]], 422);
                }
                $slug = substr($base !== '' ? $base : 'team', 0, 27).'-'.$i;
            }
        }

        // burn the code only now, so a taken web address does not cost the customer a new code
        if (! \App\Support\Otp::check('signup', 'signup', $d['email'], $d['code'])) {
            \App\Support\Otp::fail();
        }

        $tenant = $provisioner->create([
            'slug' => $slug, 'name' => $d['company'],
            'admin_name' => $d['name'], 'admin_email' => $d['email'], 'admin_password' => $d['password'],
            'timezone' => $d['timezone'] ?? 'Asia/Kolkata',
            'contact_name' => $d['name'], 'contact_email' => $d['email'],
            'notes' => 'Self-service sign-up',
        ]);

        app(SubscriptionBilling::class)->startTrial($tenant, isset($d['plan_id']) ? (int) $d['plan_id'] : null);

        // straight into the new workspace (same signed-link sign-in the "Sign in" box uses)
        $user = \App\Support\Tenancy::run($tenant, fn () => \App\Models\User::where('email', strtolower($d['email']))->value('id'));
        URL::forceRootUrl(Platform::baseUrl());
        $url = URL::temporarySignedRoute('tenant.sso', now()->addSeconds(60), ['tenant' => $tenant->slug, 'user' => $user, 'remember' => 1]);
        URL::forceRootUrl(null);

        return response()->json(['url' => $url, 'slug' => $tenant->slug], 201);
    }
}
