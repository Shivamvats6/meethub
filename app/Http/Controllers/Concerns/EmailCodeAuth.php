<?php

namespace App\Http\Controllers\Concerns;

use App\Support\Otp;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Email-code flows shared by workspace sign-in and platform-admin sign-in:
 * forgot password (code + new password) and passwordless sign-in (code only).
 * Answers never reveal whether an email has an account.
 */
trait EmailCodeAuth
{
    abstract protected function codeScope(): string;

    abstract protected function codeAppName(): string;

    abstract protected function accountByEmail(string $email): ?Model;

    abstract protected function signInAs(Request $request, Model $account): JsonResponse;

    protected function minPassword(): int
    {
        return 8;
    }

    private function sendCode(Request $request, string $purpose): JsonResponse
    {
        $email = strtolower($request->validate(['email' => 'required|email|max:190'])['email']);
        if ($this->accountByEmail($email)) {
            $code = Otp::issue($this->codeScope(), $purpose, $email);
            if ($code !== null && ! Otp::send($email, $code, $purpose, $this->codeAppName())) {
                return response()->json(['message' => 'Email is not set up on this server yet. Please contact support.'], 503);
            }
        }

        return response()->json(['ok' => true, 'resend_in' => Otp::RESEND_SECONDS]);
    }

    public function forgot(Request $request): JsonResponse
    {
        return $this->sendCode($request, 'reset');
    }

    public function reset(Request $request): JsonResponse
    {
        $d = $request->validate(['email' => 'required|email', 'code' => 'required|digits:6', 'password' => 'required|string|min:'.$this->minPassword().'|max:100|confirmed']);
        $account = $this->accountByEmail($d['email']);
        if (! $account || ! Otp::check($this->codeScope(), 'reset', $d['email'], $d['code'])) {
            Otp::fail();
        }
        $account->forceFill(['password' => $d['password'], 'remember_token' => null])->save();

        return response()->json(['ok' => true]);
    }

    public function loginCode(Request $request): JsonResponse
    {
        return $this->sendCode($request, 'login');
    }

    public function loginVerify(Request $request): JsonResponse
    {
        $d = $request->validate(['email' => 'required|email', 'code' => 'required|digits:6', 'remember' => 'sometimes|boolean']);
        $account = $this->accountByEmail($d['email']);
        if (! $account || ! Otp::check($this->codeScope(), 'login', $d['email'], $d['code'])) {
            Otp::fail();
        }

        return $this->signInAs($request, $account);
    }
}
