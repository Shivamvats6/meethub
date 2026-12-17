<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AvailabilityRule extends Model
{
    protected $fillable = ['user_id', 'day_of_week', 'start_time', 'end_time'];
}
