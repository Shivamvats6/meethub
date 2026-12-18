<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** An enquiry from the public website's contact form (central database). */
class SiteLead extends Model
{
    protected $connection = 'central';

    protected $fillable = ['name', 'email', 'phone', 'company', 'message', 'ip', 'read_at'];

    protected function casts(): array
    {
        return ['read_at' => 'datetime'];
    }
}
