<?php

namespace App\Http\Controllers;

use App\Models\Tenant;
use App\Support\TenantRules;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;

/**
 * Providers (Google, Zoom, Microsoft, Webex) only allow a fixed redirect URI, so the platform registers ONE
 * (/oauth/{provider}/callback). The `state` we sent carries "workspace~purpose~nonce"; this controller
 * forwards the browser to that workspace's own callback, where the session nonce is verified as before.
 * It never trusts the state beyond picking an existing workspace slug.
 */
class OAuthBounceController extends Controller
{
    public function handle(Request $request, string $provider): Response|\Illuminate\Http\RedirectResponse
    {
        $parsed = TenantRules::parseState((string) $request->query('state', ''));

        // Platform-admin "Sign in with Google" uses the reserved name `super` as its workspace.
        if ($parsed && $provider === 'google' && $parsed['slug'] === 'super' && $parsed['purpose'] === 'login') {
            return redirect('/super/auth/google/callback?'.http_build_query(Arr::only($request->query(), ['code', 'state', 'error', 'error_description', 'scope'])));
        }

        if (! $parsed || ! Tenant::where('slug', $parsed['slug'])->exists()) {
            return response()->view('workspace-missing', ['message' => 'This sign-in link is invalid or has expired. Please go back and try again.'], 400);
        }

        $path = ($provider === 'google' && $parsed['purpose'] === 'login')
            ? '/'.$parsed['slug'].'/auth/google/callback'
            : '/'.$parsed['slug'].'/integrations/'.$provider.'/callback';

        $query = Arr::only($request->query(), ['code', 'state', 'error', 'error_description', 'scope']);

        return redirect($path.'?'.http_build_query($query));
    }
}
