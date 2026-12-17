<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WorkflowLog extends Model
{
    protected $fillable = ['workflow_id', 'booking_id', 'audience', 'run_key', 'status', 'error'];
}
