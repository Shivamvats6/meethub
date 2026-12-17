<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Tenancy;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/** Opens a workspace as its admin for support. Only reachable through a 60-second signed URL made by the super admin. */
class ImpersonateController extends Controller
{
    public function start(Request $request): RedirectResponse
    {
        $user = User::where('role', User::ROLE_ADMIN)->find((int) $request->query('user'));
        abort_unless($user, 404);

        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $request->session()->put('tenant_id', Tenancy::current()?->id);
        $request->session()->put('impersonated', true);

        return redirect(url('/'));
    }
}
