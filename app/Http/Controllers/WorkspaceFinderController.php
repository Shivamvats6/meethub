<?php

namespace App\Http\Controllers;

use App\Models\Tenant;
use App\Models\User;
use App\Support\Platform;
use App\Support\Tenancy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\URL;

/**
 * Central sign-in: the person types only email + password. We look for that email in every usable workspace,
 * check the password there, and hand back a 60-second signed link that signs them straight into THEIR workspace.
 * The link is only produced after the password matched, so this cannot be used to discover which companies exist.
 */
class WorkspaceFinderController extends Controller
{
    public function find(Request $request): JsonResponse
    {
        $d = $request->validate([
            'email' => 'required|email|max:190',
            'password' => 'required|string|max:200',
            'remember' => 'nullable|boolean',
        ]);

        $email = strtolower(trim($d['email']));
        $matches = [];

        foreach (Tenant::where('status', '!=', Tenant::PROVISIONING)->orderBy('name')->get() as $tenant) {
            if (! $tenant->isUsable()) {
                continue;
            }

            try {
                $userId = Tenancy::run($tenant, function () use ($email, $d) {
                    $u = User::whereRaw('LOWER(email) = ?', [$email])->first();

                    return $u && Hash::check($d['password'], $u->password) ? $u->id : null;
                });
            } catch (\Throwable $e) {
                continue; // one broken workspace database must not block everyone else
            }

            if ($userId) {
                URL::forceRootUrl(Platform::baseUrl());
                $url = URL::temporarySignedRoute('tenant.sso', now()->addSeconds(60), [
                    'tenant' => $tenant->slug, 'user' => $userId, 'remember' => $request->boolean('remember') ? 1 : 0,
                ]);
                URL::forceRootUrl(null);
                $matches[] = ['name' => $tenant->name, 'slug' => $tenant->slug, 'url' => $url];
            }
        }

        if (! $matches) {
            return response()->json(['message' => 'Email or password is incorrect.', 'errors' => ['email' => ['Email or password is incorrect.']]], 422);
        }

        return response()->json(['workspaces' => $matches]);
    }
}
