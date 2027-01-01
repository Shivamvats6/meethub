<?php

namespace App\Http\Controllers\Super;

use App\Http\Controllers\Controller;
use App\Models\AdminAudit;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AuditController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = AdminAudit::query()->orderByDesc('id')->limit(200);
        if ($request->filled('tenant')) {
            $q->where('tenant_id', (int) $request->query('tenant'));
        }
        $names = Tenant::pluck('name', 'id');

        return response()->json([
            'events' => $q->get()->map(fn (AdminAudit $a) => [
                'id' => $a->id, 'action' => $a->action, 'detail' => $a->detail, 'admin' => $a->admin_email,
                'tenant_id' => $a->tenant_id, 'tenant' => $a->tenant_id ? ($names[$a->tenant_id] ?? null) : null,
                'ip' => $a->ip, 'at' => $a->created_at?->toDateTimeString(),
            ]),
        ]);
    }

    /** Reminder emails that went out (or failed). */
    public function reminders(): JsonResponse
    {
        $names = Tenant::pluck('name', 'id');
        $rows = DB::connection('central')->table('billing_reminders')->orderByDesc('id')->limit(100)->get();

        return response()->json(['reminders' => $rows->map(fn ($r) => [
            'id' => $r->id, 'tenant_id' => $r->tenant_id, 'tenant' => $names[$r->tenant_id] ?? null, 'kind' => $r->kind,
            'email' => $r->email, 'sent' => (bool) $r->sent, 'at' => $r->created_at,
        ])]);
    }
}
