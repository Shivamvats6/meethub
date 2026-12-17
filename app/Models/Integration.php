<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Integration extends Model
{
    public const PROVIDERS = ['google', 'zoom', 'microsoft', 'webex'];

    protected $fillable = ['user_id', 'provider', 'access_token', 'refresh_token', 'expires_at', 'account_email', 'scopes'];

    protected $hidden = ['access_token', 'refresh_token'];

    protected $casts = [
        'access_token' => 'encrypted',
        'refresh_token' => 'encrypted',
        'expires_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
