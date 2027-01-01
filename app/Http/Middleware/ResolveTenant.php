<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use App\Support\Tenancy;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Runs FIRST in the web group (before the session starts).
 *  - /super/...      → super admin area, central database, its own session cookie
 *  - /{workspace}/... → switch to that customer's database and give it its own session cookie (path-scoped)
 *  - anything else   → central pages (landing page, OAuth bounce)
 */
class ResolveTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->is('super') || $request->is('super/*')) {
            // Platform admins live in super_admins; without this the session handler would look in a (non-existent) central `users` table.
            config(['session.cookie' => 'sp_super_session', 'session.path' => '/super', 'auth.defaults.guard' => 'super']);

            return $next($request);
        }

        $route = $request->route();
        $slug = $route?->parameter('tenant');

        if (! is_string($slug)) {
            config(['auth.defaults.guard' => 'super']); // central pages (landing, OAuth bounce): no workspace users here

            return $next($request);
        }

        $route->forgetParameter('tenant'); // controllers never need to know about it

        try {
            $tenant = Tenant::where('slug', strtolower($slug))->first();
        } catch (\Throwable $e) {
            return $this->fail($request, 503, 'The platform database is not ready. Run: php artisan saas:install');
        }

        if (! $tenant) {
            return $this->fail($request, 404, 'This workspace does not exist.', true);
        }

        // Links in emails/pages are built from APP_URL, never from the (spoofable) Host header.
        Tenancy::activate($tenant);

        config([
            'session.cookie' => 'sp_'.str_replace('-', '_', $tenant->slug).'_session',
            'session.path' => '/'.$tenant->slug,
        ]);

        $reason = $tenant->blockedReason();

        // Suspended / expired: the app shell still loads (so it can explain), but the data API is closed.
        // Payment webhooks keep working so money already paid is never lost.
        if ($reason && $request->is('*/api/*') && ! $request->is('*/api/branding') && ! $request->is('*/api/billing/public*')) {
            return response()->json([
                'message' => $reason === 'expired' ? 'This workspace subscription has expired.' : 'This workspace is currently inactive.',
                'code' => 'tenant_inactive',
                'reason' => $reason,
            ], 403);
        }

        return $next($request);
    }

    private function fail(Request $request, int $status, string $message, bool $missing = false): Response
    {
        if ($request->expectsJson() || $request->is('*/api/*')) {
            return response()->json(['message' => $message], $status);
        }

        return response()->view('workspace-missing', ['message' => $message], $status);
    }
}
