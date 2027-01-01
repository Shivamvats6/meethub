<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    use \App\Http\Controllers\Concerns\EmailCodeAuth;

    protected function codeScope(): string
    {
        return 't:'.\App\Support\Tenancy::current()?->slug;
    }

    protected function codeAppName(): string
    {
        return \App\Models\Setting::get('app_name', \App\Support\Platform::name());
    }

    protected function accountByEmail(string $email): ?\Illuminate\Database\Eloquent\Model
    {
        return User::whereRaw('lower(email) = ?', [strtolower($email)])->first();
    }

    protected function signInAs(Request $request, \Illuminate\Database\Eloquent\Model $account): JsonResponse
    {
        Auth::login($account, $request->boolean('remember', true));
        $request->session()->regenerate();
        $request->session()->put('tenant_id', \App\Support\Tenancy::current()?->id);

        return response()->json(['user' => $this->present($account)]);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            throw ValidationException::withMessages([
                'email' => 'These credentials do not match our records.',
            ]);
        }

        $request->session()->regenerate();
        $request->session()->put('tenant_id', \App\Support\Tenancy::current()?->id);

        return response()->json(['user' => $this->present($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['ok' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->present($request->user()),
            'impersonating' => (bool) $request->session()->get('impersonated', false),
        ]);
    }

    /** @return array<string, mixed> */
    public static function present(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'slug' => $user->slug,
            'email' => $user->email,
            'role' => $user->role,
            'timezone' => $user->timezone,
            'job_title' => $user->job_title,
        ];
    }
}
