<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Support\Platform;
use App\Support\Tenancy;
use App\Support\TenantRules;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * "Sign in with Google". Uses the platform's Google OAuth client,
 * but with its own redirect URI and only the openid/email/profile scopes.
 *
 * On by default as soon as the platform's Google app is set up (a workspace admin can switch it off).
 * Only people who already have an account (matched by verified Google email) can sign in:
 * this is a private, invite-only app, so Google never creates accounts by itself.
 */
class GoogleLoginController extends Controller
{
    private const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';
    private const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

    public static function redirectUri(): string
    {
        return Platform::redirectUri('google');
    }

    public static function enabled(): bool
    {
        return Setting::get('google_login_enabled') !== '0'
            && Platform::isConfigured('google');
    }

    public function redirect(Request $request): RedirectResponse
    {
        if (! self::enabled()) {
            return $this->fail('not_enabled');
        }

        $state = TenantRules::makeState((string) Tenancy::current()?->slug, 'login', Str::random(40));
        $request->session()->put('google_login_state', $state);

        return redirect()->away(self::AUTH_URL.'?'.http_build_query([
            'client_id' => Platform::clientId('google'),
            'redirect_uri' => self::redirectUri(),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'prompt' => 'select_account',
        ]));
    }

    public function callback(Request $request): RedirectResponse
    {
        if (! self::enabled()) {
            return $this->fail('not_enabled');
        }

        $expected = (string) $request->session()->pull('google_login_state', '');
        $given = (string) $request->query('state', '');
        if ($expected === '' || ! hash_equals($expected, $given)) {
            return $this->fail('state');
        }

        if ($request->filled('error') || ! $request->filled('code')) {
            return $this->fail('cancelled');
        }

        $token = Http::asForm()->timeout(15)->post(self::TOKEN_URL, [
            'code' => $request->query('code'),
            'client_id' => Platform::clientId('google'),
            'client_secret' => Platform::clientSecret('google'),
            'redirect_uri' => self::redirectUri(),
            'grant_type' => 'authorization_code',
        ]);
        if ($token->failed() || ! $token->json('access_token')) {
            return $this->fail('token');
        }

        $info = Http::withToken($token->json('access_token'))->timeout(15)->get(self::USERINFO_URL);
        if ($info->failed()) {
            return $this->fail('token');
        }

        $email = strtolower((string) $info->json('email'));
        // email_verified can arrive as bool or string depending on the endpoint.
        $verified = filter_var($info->json('email_verified'), FILTER_VALIDATE_BOOLEAN);
        if ($email === '' || ! $verified) {
            return $this->fail('unverified');
        }

        $user = User::whereRaw('lower(email) = ?', [$email])->first();
        if (! $user) {
            return $this->fail('no_account');
        }

        Auth::login($user, true);
        $request->session()->regenerate();
        $request->session()->put('tenant_id', Tenancy::current()?->id);

        return redirect('/');
    }

    private function fail(string $code): RedirectResponse
    {
        return redirect('/login?google_error='.$code);
    }
}
