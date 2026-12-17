<?php

namespace App\Services\Meetings;

final class MeetingResult
{
    public function __construct(
        /** Join link, phone number or address shown to the invitee. */
        public readonly ?string $url,
        /** Provider-side meeting id (Zoom / Webex) used for updates and cancellation. */
        public readonly ?string $externalId = null,
        /** Calendar event ids per calendar: ['google' => id, 'microsoft' => id]. */
        public readonly array $calendarRefs = [],
    ) {
    }
}
