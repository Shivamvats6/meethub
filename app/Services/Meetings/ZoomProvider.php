<?php

namespace App\Services\Meetings;

use App\Services\CalendarSync;
use App\Services\OAuth\OAuthClient;
use App\Services\OAuth\ZoomClient;

class ZoomProvider extends PlatformMeetingProvider
{
    public function __construct(CalendarSync $sync, private ZoomClient $zoom)
    {
        parent::__construct($sync);
    }

    protected function client(): OAuthClient
    {
        return $this->zoom;
    }

    protected function label(): string
    {
        return 'Zoom';
    }
}
