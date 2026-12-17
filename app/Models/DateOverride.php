<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DateOverride extends Model
{
    protected $fillable = ['user_id', 'date', 'is_unavailable', 'start_time', 'end_time'];

    // `date` is kept as a plain "Y-m-d" string on purpose (a host-local calendar date, not an instant).
    protected $casts = [
        'is_unavailable' => 'boolean',
    ];
}
