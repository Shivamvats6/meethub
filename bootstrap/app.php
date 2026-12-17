<?php

use App\Http\Middleware\EnsureAdmin;
use App\Http\Middleware\ResolveTenant;
use App\Http\Middleware\TenantSessionGuard;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // FIRST: pick the customer's database and session cookie before the session starts.
        $middleware->web(prepend: [ResolveTenant::class]);
        // AFTER the session: make sure a session never crosses into another workspace.
        $middleware->web(append: [TenantSessionGuard::class]);

        // Signed-out browsers go to the login page of the workspace (or the super admin) they were in.
        $middleware->redirectGuestsTo(fn (Request $r) => $r->is('super', 'super/*') ? url('/super/login') : url('/login'));

        $middleware->alias([
            'admin' => EnsureAdmin::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
