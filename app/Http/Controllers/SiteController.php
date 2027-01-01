<?php

namespace App\Http\Controllers;

use App\Models\SiteLead;
use App\Support\Platform;
use App\Support\Site;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Contracts\View\View;

/** Public marketing website at "/" and its contact form. */
class SiteController extends Controller
{
    public function home(): View
    {
        $live = \App\Services\Billing\SubscriptionBilling::live();

        return view('site.home', [
            'c' => Site::content(), 'brand' => Platform::branding(),
            'billingLive' => $live,
            'plans' => $live ? \App\Services\Billing\SubscriptionBilling::plans() : [],
            'trialDays' => \App\Services\Billing\SubscriptionBilling::trialDays(),
        ]);
    }

    /** Public "Log in" page: finds the person's workspace from email + password (or sends them to their workspace address). */
    public function login(): View
    {
        return view('site.login', ['brand' => Platform::branding()]);
    }

    public function lead(Request $request): JsonResponse
    {
        // Hidden field that real visitors never fill; bots usually do.
        if ($request->filled('website')) {
            return response()->json(['ok' => true]);
        }

        $d = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:190',
            'phone' => 'nullable|string|max:40',
            'company' => 'nullable|string|max:160',
            'message' => 'required|string|max:3000',
        ]);

        SiteLead::create($d + ['ip' => $request->ip()]);

        return response()->json(['ok' => true]);
    }
}
