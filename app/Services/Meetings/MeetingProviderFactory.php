<?php

namespace App\Services\Meetings;

use InvalidArgumentException;

class MeetingProviderFactory
{
    public function for(string $provider): MeetingProvider
    {
        return match ($provider) {
            'google_meet' => app(GoogleMeetProvider::class),
            'zoom' => app(ZoomProvider::class),
            'teams' => app(TeamsProvider::class),
            'webex' => app(WebexProvider::class),
            'custom', 'phone', 'in_person' => app(StaticLocationProvider::class),
            default => throw new InvalidArgumentException("Unsupported meeting provider: {$provider}"),
        };
    }
}
