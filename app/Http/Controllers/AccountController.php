<?php

namespace App\Http\Controllers;

use App\Models\AdminAudit;
use App\Models\Integration;
use App\Models\User;
use App\Services\GoogleCalendar;
use App\Services\TenantProvisioner;
use App\Support\Tenancy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * Self-service data removal (Privacy Policy section 16).
 *  - Any member can delete their own account.
 *  - The workspace admin can delete the whole workspace and its database.
 * Google / calendar tokens are revoked at the provider first, then removed from our storage.
 */
class AccountController extends Controller
{
    public function destroyMe(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->confirm($request, $user);

        $otherAdmins = User::where('role', User::ROLE_ADMIN)->where('id', '!=', $user->id)->count();
        if ($user->role === User::ROLE_ADMIN && $otherAdmins === 0) {
            throw ValidationException::withMessages(['confirm' => 'You are the only admin. Delete the whole workspace instead, or make another person an admin first.']);
        }

        $this->revokeTokens($user);
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        $user->delete();

        return response()->json(['ok' => true]);
    }

    public function destroyWorkspace(Request $request, TenantProvisioner $provisioner): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->role === User::ROLE_ADMIN, 403);
        $this->confirm($request, $user);

        $tenant = Tenancy::current();
        $request->validate(['slug' => 'required|string']);
        if (! hash_equals($tenant->slug, (string) $request->input('slug'))) {
            throw ValidationException::withMessages(['slug' => 'Type the workspace address exactly to confirm.']);
        }

        foreach (User::with('integrations')->get() as $u) {
            $this->revokeTokens($u);
        }

        $name = $tenant->name;
        $id = $tenant->id;
        $provisioner->delete($tenant);
        DB::connection('central')->table('admin_audit')->insert(['admin_email' => $user->email, 'tenant_id' => $id, 'action' => 'workspace.self_delete', 'detail' => $name, 'ip' => $request->ip(), 'created_at' => now()]);

        return response()->json(['ok' => true]);
    }

    private function confirm(Request $request, User $user): void
    {
        $d = $request->validate(['password' => 'required|string', 'confirm' => 'required|string']);
        if (strtoupper(trim($d['confirm'])) !== 'DELETE') {
            throw ValidationException::withMessages(['confirm' => 'Type DELETE to confirm.']);
        }
        if (! Hash::check($d['password'], (string) $user->password)) {
            throw ValidationException::withMessages(['password' => 'That password is not correct.']);
        }
    }

    private function revokeTokens(User $user): void
    {
        foreach ($user->integrations as $i) {
            /** @var Integration $i */
            if ($i->provider === 'google') {
                app(GoogleCalendar::class)->revoke($i);
            }
            $i->delete();
        }
    }
}
