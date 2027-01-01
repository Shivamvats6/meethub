<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\SuperAdmin;
use App\Support\Platform;
use App\Support\TenantRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/** "Sign in with Google" for the platform admin. Same Google app and redirect URI as workspaces; only an existing admin email can enter. */
class SuperGoogleController extends Controller
{
    public function redirect(Request $request): RedirectResponse
    {
        if (! Platform::isConfigured('google')) {
            return $this->fail('not_enabled');
        }
        $state = TenantRules::makeState('super', 'login', Str::random(40));
        $request->session()->put('super_google_state', $state);

        return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query([
            'client_id' => Platform::clientId('google'), 'redirect_uri' => Platform::redirectUri('google'),
            'response_type' => 'code', 'scope' => 'openid email profile', 'state' => $state, 'prompt' => 'select_account',
        ]));
    }

    public function callback(Request $request): RedirectResponse
    {
        $expected = (string) $request->session()->pull('super_google_state', '');
        if (! Platform::isConfigured('google') || $expected === '' || ! hash_equals($expected, (string) $request->query('state', ''))) {
            return $this->fail('state');
        }
        if ($request->filled('error') || ! $request->filled('code')) {
            return $this->fail('cancelled');
        }

        $token = Http::asForm()->timeout(15)->post('https://oauth2.googleapis.com/token', [
            'code' => $request->query('code'), 'client_id' => Platform::clientId('google'), 'client_secret' => Platform::clientSecret('google'),
            'redirect_uri' => Platform::redirectUri('google'), 'grant_type' => 'authorization_code',
        ]);
        if ($token->failed() || ! $token->json('access_token')) {
            return $this->fail('token');
        }
        $info = Http::withToken($token->json('access_token'))->timeout(15)->get('https://openidconnect.googleapis.com/v1/userinfo');
        $email = strtolower((string) $info->json('email'));
        if ($info->failed() || $email === '' || ! filter_var($info->json('email_verified'), FILTER_VALIDATE_BOOLEAN)) {
            return $this->fail('unverified');
        }
        $admin = SuperAdmin::whereRaw('lower(email) = ?', [$email])->first();
        if (! $admin) {
            return $this->fail('no_account');
        }

        Auth::guard('super')->login($admin, true);
        $request->session()->regenerate();

        return redirect('/super');
    }

    private function fail(string $code): RedirectResponse
    {
        return redirect('/super?google_error='.$code);
    }
}
