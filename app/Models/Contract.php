<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Contract extends Model
{
    public const STATUSES = ['draft', 'sent', 'viewed', 'signed', 'declined', 'void'];

    protected $fillable = [
        'token', 'contact_id', 'created_by', 'title', 'body', 'signer_name', 'signer_email', 'status', 'content_hash',
        'sent_at', 'viewed_at', 'signed_at', 'declined_at', 'decline_reason', 'expires_at',
        'signature_name', 'signature_image', 'signed_ip', 'signed_user_agent',
    ];

    protected $casts = [
        'sent_at' => 'datetime', 'viewed_at' => 'datetime', 'signed_at' => 'datetime',
        'declined_at' => 'datetime', 'expires_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::creating(function (Contract $c) {
            $c->token ??= Str::random(48);
        });
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function number(): string
    {
        return 'CT-'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function url(): string
    {
        return url('/c/'.$this->token);
    }

    public function isOpenForSigning(): bool
    {
        return in_array($this->status, ['sent', 'viewed'], true) && ! $this->isExpired();
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast() && $this->status !== 'signed';
    }

    public function hash(): string
    {
        return hash('sha256', $this->title."\n".$this->body);
    }
}
