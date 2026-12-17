<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

/** The owner of the SaaS. Lives in the central database. */
class SuperAdmin extends Authenticatable
{
    protected $connection = 'central';

    protected $fillable = ['name', 'email', 'password'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return ['password' => 'hashed'];
    }
}
