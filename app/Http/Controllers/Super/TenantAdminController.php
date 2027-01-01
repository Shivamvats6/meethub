<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Contact;
use App\Models\EventType;
use App\Models\Tenant;
use App\Models\TenantPayment;
use App\Models\User;
use App\Services\TenantProvisioner;
use App\Support\Platform;
use App\Support\Tenancy;
use App\Support\TenantRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\ValidationException;

/** Super admin: create customers, record offline payments, activate / suspend, support tools. */
class TenantAdminController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $filter = (string) $request->query('status', '');
        $today = now()->startOfDay();

        $rows = Tenant::query()
            ->when($q !== '', fn ($b) => $b->where(fn ($w) => $w->where('name', 'like', '%'.$q.'%')
                ->orWhere('slug', 'like', '%'.$q.'%')->orWhere('contact_email', 'like', '%'.$q.'%')->orWhere('contact_name', 'like', '%'.$q.'%')))
            ->orderByDesc('id')->limit(500)->get()
            ->map(fn (Tenant $t) => $this->present($t))
            ->filter(function (array $t) use ($filter, $today) {
                return match ($filter) {
                    'active', 'suspended', 'expired', 'provisioning' => $t['state'] === $filter,
                    'expiring' => $t['state'] === 'active' && $t['days_left'] !== null && $t['days_left'] <= 14,
                    default => true,
                };
            })->values();

        return response()->json(['tenants' => $rows, 'base_url' => Platform::baseUrl()]);
    }

    public function store(Request $request, TenantProvisioner $provisioner): JsonResponse
    {
        \App\Support\Tz::fix($request);
        $d = $request->validate([
            'name' => 'required|string|max:120',
            'slug' => 'nullable|string|max:40',
            'admin_name' => 'required|string|max:120',
            'admin_email' => 'required|email|max:190',
            'admin_password' => 'required|string|min:8|max:100',
            'timezone' => 'required|timezone:all_with_bc',
            'months' => 'nullable|integer|min:0|max:60',
            'valid_until' => 'nullable|date',
            'contact_name' => 'nullable|string|max:120',
            'contact_email' => 'nullable|email|max:190',
            'contact_phone' => 'nullable|string|max:40',
            'notes' => 'nullable|string|max:4000',
            'db_name' => 'nullable|string|max:64',
            'db_host' => 'nullable|string|max:190',
            'db_port' => 'nullable|integer|min:1|max:65535',
            'db_username' => 'nullable|string|max:120',
            'db_password' => 'nullable|string|max:200',
        ]);

        $d['slug'] = trim((string) ($d['slug'] ?? '')) ?: TenantRules::suggestSlug($d['name']);

        if (! empty($d['months']) && empty($d['valid_until'])) {
            $d['valid_until'] = TenantRules::extendValidUntil(null, now()->format('Y-m-d'), (int) $d['months']);
        }

        $tenant = $provisioner->create($d);

        return response()->json(['tenant' => $this->present($tenant), 'url' => $this->workspaceUrl($tenant)], 201);
    }

    public function show(Tenant $tenant): JsonResponse
    {
        $usage = null;

        try {
            $usage = Tenancy::run($tenant, fn () => [
                'timezone' => \App\Models\Setting::get('timezone', 'UTC'),
                'users' => User::count(),
                'event_types' => EventType::count(),
                'bookings' => Booking::count(),
                'bookings_30d' => Booking::where('created_at', '>=', now()->subDays(30))->count(),
                'contacts' => Contact::count(),
            ]);
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json([
            'tenant' => $this->present($tenant) + [
                'notes' => $tenant->notes, 'db_name' => $tenant->db_name, 'db_managed' => $tenant->db_managed,
                'provisioned_at' => $tenant->provisioned_at?->toDateTimeString(),
            ],
            'url' => $this->workspaceUrl($tenant),
            'usage' => $usage,
            'orders' => \App\Models\BillingOrder::with('plan:id,name')->where('tenant_id', $tenant->id)->orderByDesc('id')->limit(20)->get()->map(fn ($o) => [
                'id' => $o->id, 'plan' => $o->plan?->name, 'period' => $o->period, 'amount' => (float) $o->amount, 'discount' => (float) $o->discount,
                'currency' => $o->currency, 'gateway' => $o->gateway, 'status' => $o->status, 'at' => ($o->paid_at ?? $o->created_at)?->toDateTimeString(),
            ]),
            'activity' => \App\Models\AdminAudit::where('tenant_id', $tenant->id)->orderByDesc('id')->limit(15)->get()->map(fn ($a) => ['id' => $a->id, 'action' => $a->action, 'detail' => $a->detail, 'admin' => $a->admin_email, 'at' => $a->created_at?->toDateTimeString()]),
            'reminders' => \Illuminate\Support\Facades\DB::connection('central')->table('billing_reminders')->where('tenant_id', $tenant->id)->orderByDesc('id')->limit(8)->get(['kind', 'email', 'sent', 'created_at']),
            'plans' => \App\Models\Plan::orderBy('sort')->get(['id', 'name']),
            'payments' => $tenant->payments->map(fn (TenantPayment $p) => [
                'id' => $p->id, 'amount' => $p->amount, 'currency' => $p->currency, 'paid_on' => $p->paid_on?->format('Y-m-d'),
                'method' => $p->method, 'reference' => $p->reference, 'months_added' => $p->months_added,
                'valid_until_after' => $p->valid_until_after?->format('Y-m-d'), 'note' => $p->note,
            ]),
        ]);
    }

    public function update(Request $request, Tenant $tenant): JsonResponse
    {
        $d = $request->validate([
            'name' => 'required|string|max:120',
            'contact_name' => 'nullable|string|max:120',
            'contact_email' => 'nullable|email|max:190',
            'contact_phone' => 'nullable|string|max:40',
            'notes' => 'nullable|string|max:4000',
            'valid_until' => 'nullable|date',
        ]);

        $tenant->update($d);
        \App\Models\AdminAudit::record('customer.update', $tenant->id, 'details saved'.(isset($d['valid_until']) ? ', end date '.$d['valid_until'] : ''));

        return response()->json(['tenant' => $this->present($tenant->fresh())]);
    }

    /** One timezone for the whole workspace: default for new users, and (optionally) applied to every existing user. */
    public function timezone(Request $request, Tenant $tenant): JsonResponse
    {
        \App\Support\Tz::fix($request);
        $d = $request->validate(['timezone' => 'required|timezone:all_with_bc', 'apply_to_users' => 'sometimes|boolean']);

        $count = Tenancy::run($tenant, function () use ($d) {
            \App\Models\Setting::put('timezone', $d['timezone']);

            return ($d['apply_to_users'] ?? false) ? User::query()->update(['timezone' => $d['timezone']]) : 0;
        });

        return response()->json(['ok' => true, 'timezone' => $d['timezone'], 'users_updated' => $count]);
    }

    public function status(Request $request, Tenant $tenant): JsonResponse
    {
        $d = $request->validate(['status' => 'required|in:active,suspended']);

        if ($tenant->status === Tenant::PROVISIONING) {
            throw ValidationException::withMessages(['status' => 'This workspace is not fully set up yet.']);
        }

        $tenant->update(['status' => $d['status']]);
        \App\Models\AdminAudit::record('customer.'.$d['status'], $tenant->id, $tenant->name);

        return response()->json(['tenant' => $this->present($tenant->fresh())]);
    }

    /** Offline payment received: extends the valid-until date and (re)activates the workspace. */
    public function addPayment(Request $request, Tenant $tenant): JsonResponse
    {
        $d = $request->validate([
            'amount' => 'required|numeric|min:0|max:100000000',
            'currency' => 'required|string|size:3|alpha',
            'paid_on' => 'required|date',
            'months' => 'required|integer|min:1|max:60',
            'method' => 'nullable|string|max:60',
            'reference' => 'nullable|string|max:120',
            'note' => 'nullable|string|max:1000',
        ]);

        if ($tenant->status === Tenant::PROVISIONING) {
            throw ValidationException::withMessages(['amount' => 'This workspace is not fully set up yet.']);
        }

        $until = TenantRules::extendValidUntil($tenant->valid_until?->format('Y-m-d'), now()->format('Y-m-d'), (int) $d['months']);

        TenantPayment::create([
            'tenant_id' => $tenant->id, 'amount' => $d['amount'], 'currency' => strtoupper($d['currency']), 'paid_on' => $d['paid_on'],
            'method' => $d['method'] ?? null, 'reference' => $d['reference'] ?? null, 'months_added' => $d['months'],
            'valid_until_after' => $until, 'note' => $d['note'] ?? null,
        ]);

        $tenant->update(['valid_until' => $until, 'status' => Tenant::ACTIVE]);
        \App\Models\AdminAudit::record('payment.add', $tenant->id, strtoupper($d['currency']).' '.$d['amount'].', +'.$d['months'].' mo');

        return response()->json(['tenant' => $this->present($tenant->fresh()), 'valid_until' => $until]);
    }

    public function resetAdmin(Request $request, Tenant $tenant): JsonResponse
    {
        $d = $request->validate(['password' => 'required|string|min:8|max:100', 'user_id' => 'nullable|integer']);

        $email = Tenancy::run($tenant, function () use ($d) {
            $u = User::where('role', User::ROLE_ADMIN)->when(! empty($d['user_id']), fn ($q) => $q->where('id', $d['user_id']))->orderBy('id')->first();
            abort_unless($u, 404, 'No admin user found.');
            $u->update(['password' => $d['password']]);
            \DB::table('sessions')->where('user_id', $u->id)->delete();

            return $u->email;
        });

        \App\Models\AdminAudit::record('admin.password_reset', $tenant->id, $email);

        return response()->json(['ok' => true, 'email' => $email]);
    }

    /** Move a customer to another plan / period by hand (no payment taken). */
    public function changePlan(Request $request, Tenant $tenant): JsonResponse
    {
        $d = $request->validate(['plan_id' => 'required|integer|exists:central.plans,id', 'period' => 'nullable|in:monthly,yearly,lifetime', 'is_trial' => 'sometimes|boolean']);
        $tenant->update(['plan_id' => $d['plan_id'], 'billing_period' => $d['period'] ?? $tenant->billing_period, 'is_trial' => $d['is_trial'] ?? $tenant->is_trial]);
        \App\Models\AdminAudit::record('plan.change', $tenant->id, 'plan #'.$d['plan_id'].($d['period'] ?? '' ? ', '.$d['period'] : ''));

        return response()->json(['tenant' => $this->present($tenant->fresh())]);
    }

    /** Give extra days (trial extension or goodwill) and re-open an expired workspace. */
    public function extend(Request $request, Tenant $tenant): JsonResponse
    {
        $d = $request->validate(['days' => 'required|integer|min:1|max:365']);
        $from = $tenant->valid_until && $tenant->valid_until->gte(now()->startOfDay()) ? $tenant->valid_until->copy() : now()->startOfDay();
        $until = $from->addDays((int) $d['days'])->format('Y-m-d');
        $tenant->update(['valid_until' => $until, 'status' => $tenant->status === 'suspended' ? 'suspended' : Tenant::ACTIVE]);
        \App\Models\AdminAudit::record('days.extend', $tenant->id, '+'.$d['days'].' days, until '.$until);

        return response()->json(['tenant' => $this->present($tenant->fresh())]);
    }

    /** Send the renewal email right now. */
    public function remind(Tenant $tenant): JsonResponse
    {
        if (! \App\Support\PlatformMailer::configured()) {
            throw ValidationException::withMessages(['email' => 'Set up the email server in Platform settings first.']);
        }
        $ok = app(\App\Services\Billing\RenewalReminders::class)->send($tenant, 'manual');
        \App\Models\AdminAudit::record('reminder.send', $tenant->id, $ok ? 'sent' : 'failed');
        if (! $ok) {
            throw ValidationException::withMessages(['email' => 'The email could not be sent. Check the contact email and the email server.']);
        }

        return response()->json(['ok' => true]);
    }

    public function migrate(Tenant $tenant, TenantProvisioner $provisioner): JsonResponse
    {
        return response()->json(['ok' => true, 'output' => trim($provisioner->migrate($tenant))]);
    }

    /** One-time, 60-second link that signs you into the workspace as its first admin (support). */
    public function impersonate(Tenant $tenant): JsonResponse
    {
        abort_unless($tenant->status !== Tenant::PROVISIONING, 422, 'This workspace is not fully set up yet.');

        $adminId = Tenancy::run($tenant, fn () => User::where('role', User::ROLE_ADMIN)->orderBy('id')->value('id'));
        abort_unless($adminId, 404, 'No admin user found.');

        URL::forceRootUrl(Platform::baseUrl());
        $url = URL::temporarySignedRoute('tenant.impersonate', now()->addSeconds(60), ['tenant' => $tenant->slug, 'user' => $adminId]);
        URL::forceRootUrl(null);
        \App\Models\AdminAudit::record('impersonate', $tenant->id, 'opened as admin');

        return response()->json(['url' => $url]);
    }

    public function destroy(Request $request, Tenant $tenant, TenantProvisioner $provisioner): JsonResponse
    {
        $d = $request->validate(['confirm_slug' => 'required|string']);

        if (! hash_equals($tenant->slug, $d['confirm_slug'])) {
            throw ValidationException::withMessages(['confirm_slug' => 'Type the workspace address exactly to confirm.']);
        }
        if ($tenant->status === Tenant::ACTIVE && $tenant->isUsable()) {
            throw ValidationException::withMessages(['confirm_slug' => 'Suspend the workspace first, then delete it.']);
        }

        \App\Models\AdminAudit::record('customer.delete', $tenant->id, $tenant->name.' ('.$tenant->slug.')');
        $dropped = $provisioner->delete($tenant);

        return response()->json(['ok' => true, 'database_dropped' => $dropped]);
    }

    private function workspaceUrl(Tenant $t): string
    {
        return Platform::baseUrl().'/'.$t->slug;
    }

    /** @return array<string, mixed> */
    private function present(Tenant $t): array
    {
        $reason = $t->blockedReason();
        $state = $t->status === Tenant::PROVISIONING ? 'provisioning' : ($reason ?? 'active');
        $days = $t->valid_until ? (int) now()->startOfDay()->diffInDays($t->valid_until->copy()->startOfDay(), false) : null;

        return [
            'id' => $t->id, 'slug' => $t->slug, 'name' => $t->name, 'status' => $t->status, 'state' => $state,
            'valid_until' => $t->valid_until?->format('Y-m-d'), 'days_left' => $days,
            'contact_name' => $t->contact_name, 'contact_email' => $t->contact_email, 'contact_phone' => $t->contact_phone,
            'created_at' => $t->created_at?->toDateTimeString(),
            'plan' => $t->plan?->name, 'is_trial' => (bool) $t->is_trial, 'billing_period' => $t->billing_period,
        ];
    }
}
