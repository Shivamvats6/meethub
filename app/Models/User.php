<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    public const ROLE_ADMIN = 'admin';
    public const ROLE_MEMBER = 'member';

    protected $fillable = [
        'name',
        'slug',
        'email',
        'password',
        'role',
        'timezone',
        'notif_sound',
        'notif_tone',
        'notif_volume',
        'notif_lead',
        'job_title',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'notif_sound' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (User $user) {
            if (empty($user->slug)) {
                $user->slug = static::uniqueSlug($user->name);
            }
        });

        // New users start with Monday-Friday 9:00-17:00 (editable under Availability).
        static::created(function (User $user) {
            foreach ([1, 2, 3, 4, 5] as $dow) {
                $user->availabilityRules()->create([
                    'day_of_week' => $dow,
                    'start_time' => '09:00',
                    'end_time' => '17:00',
                ]);
            }
        });
    }

    public static function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'user';
        $slug = $base;
        $i = 2;

        while (static::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function eventTypes(): HasMany
    {
        return $this->hasMany(EventType::class);
    }

    public function availabilityRules(): HasMany
    {
        return $this->hasMany(AvailabilityRule::class);
    }

    public function dateOverrides(): HasMany
    {
        return $this->hasMany(DateOverride::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class, 'host_id');
    }

    public function integrations(): HasMany
    {
        return $this->hasMany(Integration::class);
    }

    public function integration(string $provider): ?Integration
    {
        return $this->integrations()->where('provider', $provider)->first();
    }

    /** A stray space or an empty value in the stored timezone must never crash dashboards/slots. */
    protected function timezone(): \Illuminate\Database\Eloquent\Casts\Attribute
    {
        return \Illuminate\Database\Eloquent\Casts\Attribute::make(
            get: function ($v) {
                $v = trim((string) $v);

                return $v !== '' && in_array($v, \DateTimeZone::listIdentifiers(\DateTimeZone::ALL_WITH_BC), true) ? $v : 'UTC';
            },
            set: fn ($v) => is_string($v) ? trim($v) : $v,
        );
    }
}
