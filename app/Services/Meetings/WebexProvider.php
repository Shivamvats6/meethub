<?php

namespace App\Services\Meetings;

use App\Services\CalendarSync;
use App\Services\OAuth\OAuthClient;
use App\Services\OAuth\WebexClient;

class WebexProvider extends PlatformMeetingProvider
{
    public function __construct(CalendarSync $sync, private WebexClient $webex)
    {
        parent::__construct($sync);
    }

    protected function client(): OAuthClient
    {
        return $this->webex;
    }

    protected function label(): string
    {
        return 'Webex';
    }
}
