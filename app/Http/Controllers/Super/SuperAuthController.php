<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class SuperAuthController extends Controller
{
    use \App\Http\Controllers\Concerns\EmailCodeAuth;

    protected function minPassword(): int
    {
        return 10;
    }

    protected function codeScope(): string
    {
        return 'super';
    }

    protected function codeAppName(): string
    {
        return \App\Support\Platform::name();
    }

    protected function accountByEmail(string $email): ?\Illuminate\Database\Eloquent\Model
    {
        return \App\Models\SuperAdmin::whereRaw('lower(email) = ?', [strtolower($email)])->first();
    }

    protected function signInAs(Request $request, \Illuminate\Database\Eloquent\Model $account): JsonResponse
    {
        Auth::guard('super')->login($account, $request->boolean('remember', true));
        $request->session()->regenerate();

        return response()->json(['user' => ['id' => $account->id, 'name' => $account->name, 'email' => $account->email]]);
    }

    public function login(Request $request): JsonResponse
    {
        $c = $request->validate(['email' => 'required|email', 'password' => 'required|string']);

        if (! Auth::guard('super')->attempt($c, $request->boolean('remember'))) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }

        $request->session()->regenerate();

        return response()->json(['user' => $this->present($request)]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('super')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['ok' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->present($request)]);
    }

    public function password(Request $request): JsonResponse
    {
        $d = $request->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:10|confirmed',
        ]);

        $admin = $request->user('super');

        if (! Hash::check($d['current_password'], $admin->password)) {
            throw ValidationException::withMessages(['current_password' => 'Current password is wrong.']);
        }

        $admin->update(['password' => $d['password']]);

        return response()->json(['ok' => true]);
    }

    /** @return array<string, mixed> */
    private function present(Request $request): array
    {
        $a = $request->user('super');

        return ['id' => $a->id, 'name' => $a->name, 'email' => $a->email];
    }
}
