<?php

namespace App\Http\Middleware;

use App\Support\Tenancy;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Defence in depth: each workspace has its own session cookie AND its own sessions table, but a session
 * is also stamped with the workspace id at login and thrown away if it ever shows up in another workspace.
 */
class TenantSessionGuard
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = Tenancy::current();

        if ($tenant && $request->hasSession()) {
            $stamped = $request->session()->get('tenant_id');

            if ($stamped !== null && (int) $stamped !== $tenant->id) {
                Auth::guard('web')->logout();
                $request->session()->flush();
            }
        }

        return $next($request);
    }
}
