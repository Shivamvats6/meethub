<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Who did what in the platform console. */
class AdminAudit extends Model
{
    protected $connection = 'central';
    protected $table = 'admin_audit';
    public $timestamps = false;
    protected $fillable = ['admin_id', 'admin_email', 'tenant_id', 'action', 'detail', 'ip', 'created_at'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime'];
    }

    public static function record(string $action, ?int $tenantId = null, ?string $detail = null): void
    {
        try {
            $a = request()->user('super');
            self::create([
                'admin_id' => $a?->id, 'admin_email' => $a?->email, 'tenant_id' => $tenantId, 'action' => $action,
                'detail' => $detail !== null ? mb_substr($detail, 0, 250) : null, 'ip' => request()->ip(), 'created_at' => now(),
            ]);
        } catch (\Throwable $e) {
            report($e); // an audit failure must never block the action itself
        }
    }
}
