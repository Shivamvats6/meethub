<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function index(): JsonResponse
    {
        $users = User::orderBy('name')->get()->map(fn (User $u) => AuthController::present($u));

        return response()->json(['users' => $users]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($blocked = \App\Support\PlanLimits::guard('users', User::count())) {
            return $blocked;
        }

        \App\Support\Tz::fix($request);
        $data = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:8',
            'role' => ['required', Rule::in([User::ROLE_ADMIN, User::ROLE_MEMBER])],
            'job_title' => 'nullable|string|max:100',
            'timezone' => ['nullable', 'string', new \App\Rules\AnyTimezone],
        ]);

        $user = User::create($data + ['timezone' => \App\Models\Setting::get('timezone', 'UTC')]);

        return response()->json(['user' => AuthController::present($user)], 201);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|required|string|max:100',
            'email' => ['sometimes', 'required', 'email', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => 'nullable|string|min:8',
            'role' => ['sometimes', 'required', Rule::in([User::ROLE_ADMIN, User::ROLE_MEMBER])],
            'job_title' => 'nullable|string|max:100',
        ]);

        // Never let the last admin demote themselves.
        if (isset($data['role']) && $data['role'] !== User::ROLE_ADMIN && $user->isAdmin()
            && User::where('role', User::ROLE_ADMIN)->count() <= 1) {
            return response()->json(['message' => 'At least one administrator is required.'], 422);
        }

        if (empty($data['password'])) {
            unset($data['password']);
        }

        $user->update($data);

        return response()->json(['user' => AuthController::present($user->fresh())]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot delete your own account.'], 422);
        }

        $user->delete();

        return response()->json(['ok' => true]);
    }
}
