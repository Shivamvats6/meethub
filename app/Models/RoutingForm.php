<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RoutingForm extends Model
{
    protected $fillable = ['name', 'slug', 'description', 'fields', 'rules', 'fallback', 'is_active'];

    protected $casts = ['fields' => 'array', 'rules' => 'array', 'fallback' => 'array', 'is_active' => 'boolean'];

    public function submissions(): HasMany
    {
        return $this->hasMany(RoutingSubmission::class);
    }
}
