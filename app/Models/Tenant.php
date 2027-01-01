<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Crypt;

/** A customer workspace. Its data lives in its own database. */
class Tenant extends Model
{
    public const ACTIVE = 'active';
    public const SUSPENDED = 'suspended';
    public const PROVISIONING = 'provisioning';

    protected $connection = 'central';

    protected $fillable = [
        'slug', 'name', 'status', 'valid_until', 'db_name', 'db_managed', 'db_host', 'db_port', 'db_username', 'db_password',
        'contact_name', 'contact_email', 'contact_phone', 'notes', 'provisioned_at',
        'plan_id', 'billing_period', 'is_trial',
    ];

    protected $hidden = ['db_password'];

    protected function casts(): array
    {
        return ['valid_until' => 'date', 'db_managed' => 'boolean', 'provisioned_at' => 'datetime', 'is_trial' => 'boolean'];
    }

    public function plan(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(TenantPayment::class)->orderByDesc('paid_on')->orderByDesc('id');
    }

    public function setDbPasswordAttribute(?string $value): void
    {
        $this->attributes['db_password'] = ($value === null || $value === '') ? null : Crypt::encryptString($value);
    }

    public function plainDbPassword(): ?string
    {
        $v = $this->attributes['db_password'] ?? null;

        return $v ? Crypt::decryptString($v) : null;
    }

    /** Days after "valid until" during which the workspace still works. */
    public function graceDays(): int
    {
        return max(0, (int) PlatformSetting::get('grace_days', 0));
    }

    public function isExpired(): bool
    {
        return $this->blockedReason() === 'expired';
    }

    /** Workspace can be used by its people and by guests booking meetings. */
    public function isUsable(): bool
    {
        return $this->blockedReason() === null;
    }

    /** Why the workspace is blocked ('suspended' | 'expired'), or null when usable. */
    public function blockedReason(): ?string
    {
        return \App\Support\TenantRules::blockedReason(
            (string) $this->status,
            $this->valid_until?->format('Y-m-d'),
            now()->format('Y-m-d'),
            $this->graceDays(),
        );
    }
}
