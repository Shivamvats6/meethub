<?php

use App\Http\Controllers\AddonController;
use App\Http\Controllers\AiController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\AvailabilityController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\BusinessController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\ContractController;
use App\Http\Controllers\ContractPublicController;
use App\Http\Controllers\ContractTemplateController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\InvoicePublicController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\EventTypeController;
use App\Http\Controllers\GoogleLoginController;
use App\Http\Controllers\IntegrationController;
use App\Http\Controllers\LegalController;
use App\Http\Controllers\SiteController;
use App\Http\Controllers\SignupController;
use App\Http\Controllers\BillingWebhookController;
use App\Http\Controllers\WorkspaceBillingController;
use App\Http\Controllers\Super\PlanController;
use App\Http\Controllers\WorkspaceFinderController;
use App\Http\Controllers\Super\SiteAdminController;
use App\Http\Controllers\PublicBookingController;
use App\Http\Controllers\RoutingFormController;
use App\Http\Controllers\RoutingPublicController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WorkflowController;
use App\Http\Controllers\ImpersonateController;
use App\Http\Controllers\OAuthBounceController;
use App\Http\Controllers\Super\PlatformSettingsController;
use App\Http\Controllers\Super\SuperAuthController;
use App\Http\Controllers\Super\SuperDashboardController;
use App\Http\Controllers\Super\TenantAdminController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Central (platform) routes: landing page, OAuth return bounce, super admin
|--------------------------------------------------------------------------
*/
Route::get('/', [SiteController::class, 'home']);
Route::post('/contact', [SiteController::class, 'lead'])->middleware('throttle:5,10');
Route::get('/login', [SiteController::class, 'login']);
Route::get('/signup', [SignupController::class, 'page']);
Route::post('/signup/code', [SignupController::class, 'code'])->middleware('throttle:5,1');
Route::post('/signup', [SignupController::class, 'store'])->middleware('throttle:4,60');
Route::post('/webhooks/billing/stripe', [BillingWebhookController::class, 'stripe'])
    ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class]);
Route::post('/webhooks/billing/razorpay', [BillingWebhookController::class, 'razorpay'])
    ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class]);
Route::post('/find-workspace', [WorkspaceFinderController::class, 'find'])->middleware('throttle:8,1');
Route::get('/privacy-policy', [LegalController::class, 'privacy']);
Route::get('/terms-and-conditions', [LegalController::class, 'terms']);
Route::get('/privacy', [LegalController::class, 'privacy']);
Route::get('/terms', [LegalController::class, 'terms']);
Route::get('/terms-conditions', [LegalController::class, 'terms']);

// ONE redirect URI per provider (registered once by the platform owner). Bounces to the workspace named in `state`.
Route::get('/oauth/{provider}/callback', [OAuthBounceController::class, 'handle'])
    ->whereIn('provider', ['google', 'zoom', 'microsoft', 'webex'])
    ->middleware('throttle:60,1');

Route::prefix('super')->group(function () {
    Route::prefix('api')->group(function () {
        Route::post('/login', [SuperAuthController::class, 'login'])->middleware('throttle:6,1');
        Route::post('/password/forgot', [SuperAuthController::class, 'forgot'])->middleware('throttle:5,1');
        Route::post('/password/reset', [SuperAuthController::class, 'reset'])->middleware('throttle:8,1');
        Route::post('/login/code', [SuperAuthController::class, 'loginCode'])->middleware('throttle:5,1');
        Route::post('/login/verify', [SuperAuthController::class, 'loginVerify'])->middleware('throttle:8,1');
        Route::get('/branding', [PlatformSettingsController::class, 'branding']);

        Route::middleware('auth:super')->group(function () {
            Route::post('/logout', [SuperAuthController::class, 'logout']);
            Route::get('/me', [SuperAuthController::class, 'me']);
            Route::put('/password', [SuperAuthController::class, 'password'])->middleware('throttle:6,1');

            Route::get('/dashboard', [SuperDashboardController::class, 'index']);

            Route::get('/plans', [PlanController::class, 'index']);
            Route::post('/plans', [PlanController::class, 'store']);
            Route::put('/plans/{plan}', [PlanController::class, 'update']);
            Route::delete('/plans/{plan}', [PlanController::class, 'destroy']);
            Route::get('/billing/orders', [PlanController::class, 'orders']);
            Route::get('/coupons', [\App\Http\Controllers\Super\CouponController::class, 'index']);
            Route::post('/coupons', [\App\Http\Controllers\Super\CouponController::class, 'store']);
            Route::put('/coupons/{coupon}', [\App\Http\Controllers\Super\CouponController::class, 'update']);
            Route::delete('/coupons/{coupon}', [\App\Http\Controllers\Super\CouponController::class, 'destroy']);
            Route::get('/audit', [\App\Http\Controllers\Super\AuditController::class, 'index']);
            Route::get('/reminders', [\App\Http\Controllers\Super\AuditController::class, 'reminders']);
            Route::post('/tenants/{tenant}/plan', [TenantAdminController::class, 'changePlan']);
            Route::post('/tenants/{tenant}/extend', [TenantAdminController::class, 'extend']);
            Route::post('/tenants/{tenant}/remind', [TenantAdminController::class, 'remind'])->middleware('throttle:10,1');
            Route::get('/tenants', [TenantAdminController::class, 'index']);
            Route::post('/tenants', [TenantAdminController::class, 'store'])->middleware('throttle:20,1');
            Route::get('/tenants/{tenant}', [TenantAdminController::class, 'show']);
            Route::put('/tenants/{tenant}', [TenantAdminController::class, 'update']);
            Route::post('/tenants/{tenant}/status', [TenantAdminController::class, 'status']);
            Route::post('/tenants/{tenant}/timezone', [TenantAdminController::class, 'timezone']);
            Route::post('/tenants/{tenant}/payments', [TenantAdminController::class, 'addPayment']);
            Route::post('/tenants/{tenant}/reset-admin', [TenantAdminController::class, 'resetAdmin']);
            Route::post('/tenants/{tenant}/migrate', [TenantAdminController::class, 'migrate']);
            Route::post('/tenants/{tenant}/impersonate', [TenantAdminController::class, 'impersonate'])->middleware('throttle:20,1');
            Route::delete('/tenants/{tenant}', [TenantAdminController::class, 'destroy']);

            Route::get('/platform', [PlatformSettingsController::class, 'show']);
            Route::put('/platform', [PlatformSettingsController::class, 'update']);
            Route::get('/site', [SiteAdminController::class, 'show']);
            Route::put('/site', [SiteAdminController::class, 'update']);
            Route::post('/site/reset', [SiteAdminController::class, 'reset']);
            Route::post('/site/image', [SiteAdminController::class, 'image']);
            Route::get('/site/leads', [SiteAdminController::class, 'leads']);
            Route::put('/site/leads/{lead}/read', [SiteAdminController::class, 'markRead']);
            Route::delete('/site/leads/{lead}', [SiteAdminController::class, 'destroyLead']);
            Route::put('/platform/branding', [PlatformSettingsController::class, 'updateBranding']);
            Route::post('/platform/logo', [PlatformSettingsController::class, 'uploadLogo']);
            Route::delete('/platform/logo', [PlatformSettingsController::class, 'removeLogo']);
            Route::post('/platform/favicon', [PlatformSettingsController::class, 'uploadFavicon']);
            Route::delete('/platform/favicon', [PlatformSettingsController::class, 'removeFavicon']);
            Route::post('/platform/pwa-icon', [PlatformSettingsController::class, 'uploadPwaIcon']);
            Route::delete('/platform/pwa-icon', [PlatformSettingsController::class, 'removePwaIcon']);
        });
    });

    Route::get('/auth/google', [\App\Http\Controllers\Super\SuperGoogleController::class, 'redirect'])->middleware('throttle:20,1');
    Route::get('/auth/google/callback', [\App\Http\Controllers\Super\SuperGoogleController::class, 'callback'])->middleware('throttle:20,1');

    Route::get('/{any?}', fn () => view('app', ['sp' => ['mode' => 'super', 'slug' => null, 'base' => '/super']]))->where('any', '^(?!api(/|$)|auth/google(/|$)).*$');
});

/*
|--------------------------------------------------------------------------
| Workspace routes: everything lives under /{workspace-slug}
| (ResolveTenant middleware reads {tenant}, switches to that workspace's database and removes the parameter)
|--------------------------------------------------------------------------
*/
Route::prefix('{tenant}')
    ->where(['tenant' => '[a-z0-9][a-z0-9-]{1,30}[a-z0-9]'])
    ->group(function () {
    /*
    |--------------------------------------------------------------------------
    | JSON API used by the React app (session + CSRF, same domain)
    |--------------------------------------------------------------------------
    */
    Route::prefix('api')->group(function () {
        Route::get('/branding', [SettingsController::class, 'branding']);
        // an expired workspace must still be able to see the plans and pay (it has no usable session)
        Route::get('/billing/public', [WorkspaceBillingController::class, 'publicPlans'])->middleware('throttle:30,1');
        Route::post('/billing/public/coupon', [WorkspaceBillingController::class, 'coupon'])->middleware('throttle:20,1');
        Route::post('/billing/public/checkout', [WorkspaceBillingController::class, 'publicCheckout'])->middleware('throttle:10,1');

        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
        Route::post('/password/forgot', [AuthController::class, 'forgot'])->middleware('throttle:5,1');
        Route::post('/password/reset', [AuthController::class, 'reset'])->middleware('throttle:8,1');
        Route::post('/login/code', [AuthController::class, 'loginCode'])->middleware('throttle:5,1');
        Route::post('/login/verify', [AuthController::class, 'loginVerify'])->middleware('throttle:8,1');

        // Public booking pages (no login). Prefixes u/ and b/ avoid clashes between host slugs and booking ids.
        Route::prefix('public')->group(function () {
            Route::get('/u/{host}', [PublicBookingController::class, 'host']);
            Route::get('/u/{host}/{event}', [PublicBookingController::class, 'event']);
            Route::get('/u/{host}/{event}/slots', [PublicBookingController::class, 'slots'])->middleware('throttle:60,1');
            Route::post('/u/{host}/{event}/book', [PublicBookingController::class, 'book'])->middleware('throttle:20,1');
            Route::get('/r/{slug}', [RoutingPublicController::class, 'show']);
            Route::post('/r/{slug}', [RoutingPublicController::class, 'submit'])->middleware('throttle:20,1');
            Route::get('/c/{token}', [ContractPublicController::class, 'show']);
            Route::post('/c/{token}/sign', [ContractPublicController::class, 'sign'])->middleware('throttle:10,1');
            Route::post('/c/{token}/decline', [ContractPublicController::class, 'decline'])->middleware('throttle:10,1');
            Route::get('/i/{token}', [InvoicePublicController::class, 'show'])->middleware('throttle:60,1');
            Route::post('/i/{token}/pay', [PaymentController::class, 'pay'])->middleware('throttle:10,1');
            Route::get('/b/{uuid}', [PublicBookingController::class, 'showBooking']);
            Route::post('/b/{uuid}/cancel', [PublicBookingController::class, 'cancelBooking'])->middleware('throttle:20,1');
            Route::get('/b/{uuid}/slots', [PublicBookingController::class, 'bookingSlots'])->middleware('throttle:60,1');
            Route::post('/b/{uuid}/reschedule', [PublicBookingController::class, 'rescheduleBooking'])->middleware('throttle:20,1');
        });

        Route::middleware('auth')->group(function () {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::get('/me', [AuthController::class, 'me']);
            Route::get('/notifications', [\App\Http\Controllers\NotificationController::class, 'index']);
            Route::post('/notifications/read', [\App\Http\Controllers\NotificationController::class, 'read']);
            Route::delete('/notifications', [\App\Http\Controllers\NotificationController::class, 'clear']);
            Route::put('/notification-settings', [\App\Http\Controllers\NotificationController::class, 'settings']);

            // Each user manages their own scheduling setup
            Route::get('/dashboard', [DashboardController::class, 'index']);
            Route::get('/analytics/export', [AnalyticsController::class, 'export']);
            Route::get('/analytics', [AnalyticsController::class, 'index']);
            Route::get('/calendar', [CalendarController::class, 'index']);

            Route::get('/contacts/export', [ContactController::class, 'export']);
            Route::post('/contacts/import', [ContactController::class, 'import'])->middleware('throttle:10,1');
            Route::post('/contacts/bulk', [ContactController::class, 'bulk']);
            Route::get('/contacts', [ContactController::class, 'index']);
            Route::post('/contacts', [ContactController::class, 'store']);
            Route::get('/contacts/{contact}', [ContactController::class, 'show']);
            Route::put('/contacts/{contact}', [ContactController::class, 'update']);
            Route::delete('/contacts/{contact}', [ContactController::class, 'destroy']);

            Route::get('/business', [BusinessController::class, 'show']);
            Route::get('/addons/status', [AddonController::class, 'status']);
            Route::post('/ai/chat', [AiController::class, 'chat'])->middleware('throttle:20,1');
            Route::post('/ai/draft-contract', [AiController::class, 'draftContract'])->middleware('throttle:10,1');

            Route::get('/contract-templates', [ContractTemplateController::class, 'index']);
            Route::get('/contracts', [ContractController::class, 'index']);
            Route::post('/contracts', [ContractController::class, 'store']);
            Route::get('/contracts/{contract}', [ContractController::class, 'show']);
            Route::put('/contracts/{contract}', [ContractController::class, 'update']);
            Route::post('/contracts/{contract}/send', [ContractController::class, 'send']);
            Route::post('/contracts/{contract}/void', [ContractController::class, 'void']);
            Route::delete('/contracts/{contract}', [ContractController::class, 'destroy']);

            Route::get('/invoices/export', [InvoiceController::class, 'export']);
            Route::get('/invoices', [InvoiceController::class, 'index']);
            Route::post('/invoices', [InvoiceController::class, 'store']);
            Route::get('/invoices/{invoice}', [InvoiceController::class, 'show']);
            Route::put('/invoices/{invoice}', [InvoiceController::class, 'update']);
            Route::post('/invoices/{invoice}/send', [InvoiceController::class, 'send']);
            Route::post('/invoices/{invoice}/payments', [InvoiceController::class, 'addPayment']);
            Route::delete('/invoices/{invoice}/payments/{payment}', [InvoiceController::class, 'deletePayment']);
            Route::post('/invoices/{invoice}/void', [InvoiceController::class, 'void']);
            Route::delete('/invoices/{invoice}', [InvoiceController::class, 'destroy']);

            Route::get('/team-members', [EventTypeController::class, 'members']);
            Route::get('/event-types', [EventTypeController::class, 'index']);
            Route::post('/event-types', [EventTypeController::class, 'store']);
            Route::put('/event-types/{eventType}', [EventTypeController::class, 'update']);
            Route::delete('/event-types/{eventType}', [EventTypeController::class, 'destroy']);

            Route::get('/availability', [AvailabilityController::class, 'show']);
            Route::put('/availability', [AvailabilityController::class, 'update']);

            Route::get('/bookings', [BookingController::class, 'index']);
            Route::post('/bookings', [BookingController::class, 'store']);
            Route::get('/bookings/{booking}', [BookingController::class, 'show'])->whereNumber('booking');
            Route::get('/event-types/{eventType}/slots', [EventTypeController::class, 'slots']);
            Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel']);
            Route::post('/bookings/{booking}/no-show', [BookingController::class, 'noShow']);
            Route::post('/bookings/{booking}/guests', [BookingController::class, 'addGuest']);
            Route::delete('/bookings/{booking}/guests', [BookingController::class, 'removeGuest']);

            Route::get('/integrations', [IntegrationController::class, 'index']);
            Route::get('/integrations/{provider}/connect', [IntegrationController::class, 'connect']);
            Route::delete('/integrations/{provider}', [IntegrationController::class, 'disconnect']);
            Route::delete('/account', [\App\Http\Controllers\AccountController::class, 'destroyMe'])->middleware('throttle:5,1');
            Route::delete('/workspace', [\App\Http\Controllers\AccountController::class, 'destroyWorkspace'])->middleware(['admin', 'throttle:3,1']);

            Route::middleware('admin')->group(function () {
                Route::get('/billing', [WorkspaceBillingController::class, 'show']);
                Route::post('/billing/coupon', [WorkspaceBillingController::class, 'coupon'])->middleware('throttle:20,1');
            Route::post('/billing/checkout', [WorkspaceBillingController::class, 'checkout'])->middleware('throttle:10,1');
                Route::get('/settings', [SettingsController::class, 'show']);
                Route::put('/settings/branding', [SettingsController::class, 'updateBranding']);
                Route::post('/settings/logo', [SettingsController::class, 'uploadLogo']);
                Route::delete('/settings/logo', [SettingsController::class, 'removeLogo']);
                Route::post('/settings/favicon', [SettingsController::class, 'uploadFavicon']);
                Route::delete('/settings/favicon', [SettingsController::class, 'removeFavicon']);
                Route::put('/settings/google', [SettingsController::class, 'updateGoogle']);

                Route::get('/routing-forms', [RoutingFormController::class, 'index']);
                Route::post('/routing-forms', [RoutingFormController::class, 'store']);
                Route::put('/routing-forms/{form}', [RoutingFormController::class, 'update']);
                Route::delete('/routing-forms/{form}', [RoutingFormController::class, 'destroy']);
                Route::get('/leads/export', [RoutingFormController::class, 'exportLeads']);
                Route::post('/leads/import', [RoutingFormController::class, 'importLeads'])->middleware('throttle:10,1');
                Route::get('/leads', [RoutingFormController::class, 'submissions']);

                Route::put('/business', [BusinessController::class, 'update']);
                Route::get('/addons', [AddonController::class, 'show']);
                Route::put('/addons/{addon}', [AddonController::class, 'update']);
                Route::post('/addons/{addon}/test', [AddonController::class, 'test'])->middleware('throttle:10,1');
                Route::post('/contract-templates', [ContractTemplateController::class, 'store']);
                Route::put('/contract-templates/{template}', [ContractTemplateController::class, 'update']);
                Route::delete('/contract-templates/{template}', [ContractTemplateController::class, 'destroy']);

                Route::get('/workflows', [WorkflowController::class, 'index']);
                Route::post('/workflows', [WorkflowController::class, 'store']);
                Route::put('/workflows/{workflow}', [WorkflowController::class, 'update']);
                Route::delete('/workflows/{workflow}', [WorkflowController::class, 'destroy']);
                Route::post('/workflows/{workflow}/test', [WorkflowController::class, 'test']);
                Route::put('/settings/smtp', [SettingsController::class, 'updateSmtp']);
                Route::post('/settings/smtp/test', [SettingsController::class, 'testSmtp']);

                Route::get('/users', [UserController::class, 'index']);
                Route::post('/users', [UserController::class, 'store']);
                Route::put('/users/{user}', [UserController::class, 'update']);
                Route::delete('/users/{user}', [UserController::class, 'destroy']);
            });
        });
    });

    /*
    |--------------------------------------------------------------------------
    | Payment gateway webhooks (called by Stripe / Razorpay servers: no cookies, no CSRF; signature is verified instead)
    |--------------------------------------------------------------------------
    */
    Route::post('/webhooks/stripe', [PaymentController::class, 'stripeWebhook'])
        ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class]);
    Route::post('/webhooks/razorpay', [PaymentController::class, 'razorpayWebhook'])
        ->withoutMiddleware([\Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class]);

    /*
    |--------------------------------------------------------------------------
    | Google OAuth return URL (browser redirect, so it lives outside /api)
    |--------------------------------------------------------------------------
    */
    Route::get('/login', fn () => view('app'));
    Route::get('/privacy', [LegalController::class, 'privacy']);
    Route::get('/terms', [LegalController::class, 'terms']);

    Route::get('/manifest.webmanifest', [SettingsController::class, 'manifest']);
    Route::get('/install', fn () => view('install'));

    Route::get('/auth/google', [GoogleLoginController::class, 'redirect'])->middleware('throttle:20,1');
    Route::get('/auth/google/callback', [GoogleLoginController::class, 'callback'])->middleware('throttle:20,1');

    Route::get('/integrations/{provider}/callback', [IntegrationController::class, 'callback'])
        ->whereIn('provider', ['google', 'zoom', 'microsoft', 'webex'])
        ->middleware('auth');

    Route::get('/impersonate', [ImpersonateController::class, 'start'])->middleware('signed')->name('tenant.impersonate');
    Route::get('/sso', [ImpersonateController::class, 'sso'])->middleware('signed')->name('tenant.sso');

    /* React single-page app for this workspace */
    Route::get('/{any?}', fn () => view('app'))->where('any', '^(?!api(/|$)|webhooks(/|$)|auth/google(/|$)).*$');
    });
