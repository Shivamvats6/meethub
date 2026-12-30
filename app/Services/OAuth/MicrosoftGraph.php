<?php

namespace App\Services\OAuth;

use App\Models\Booking;
use App\Models\EventType;
use App\Models\Integration;
use App\Models\PlatformSetting;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * One Microsoft app covers both Outlook Calendar (sync + free/busy) and Microsoft Teams links
 * (a Teams meeting is created as an Outlook event with an online meeting; needs a work/school account).
 */
class MicrosoftGraph extends OAuthClient
{
    private const API = 'https://graph.microsoft.com/v1.0';

    public function key(): string
    {
        return 'microsoft';
    }

    private function tenant(): string
    {
        return trim((string) PlatformSetting::get('microsoft_tenant')) ?: 'common';
    }

    protected function authorizeUrl(): string
    {
        return 'https://login.microsoftonline.com/'.$this->tenant().'/oauth2/v2.0/authorize';
    }

    protected function tokenUrl(): string
    {
        return 'https://login.microsoftonline.com/'.$this->tenant().'/oauth2/v2.0/token';
    }

    protected function scopes(): string
    {
        return 'offline_access User.Read Calendars.ReadWrite';
    }

    protected function extraAuthParams(): array
    {
        return ['response_mode' => 'query', 'prompt' => 'select_account'];
    }

    protected function accountEmail(string $accessToken, array $tokens): ?string
    {
        $me = Http::withToken($accessToken)->acceptJson()->get(self::API.'/me');

        return $me->json('mail') ?: $me->json('userPrincipalName');
    }

    /** @return array{id:string, join_url:?string} */
    public function createEvent(Integration $integration, Booking $booking, EventType $eventType, bool $withTeams, ?string $location = null, bool $invite = true): array
    {
        $body = [
            'subject' => $eventType->name.': '.$booking->invitee_name,
            'body' => ['contentType' => 'text', 'content' => trim('Booked via '.\App\Support\Platform::name().".\n\n".($booking->notes ?? ''))],
            'start' => ['dateTime' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s'), 'timeZone' => 'UTC'],
            'end' => ['dateTime' => $booking->ends_at->copy()->utc()->format('Y-m-d\TH:i:s'), 'timeZone' => 'UTC'],
        ];

        if ($invite) {
            $body['attendees'] = [['emailAddress' => ['address' => $booking->invitee_email, 'name' => $booking->invitee_name], 'type' => 'required']];
        }

        if ($location) {
            $body['location'] = ['displayName' => $location];
        }

        if ($withTeams) {
            $body['isOnlineMeeting'] = true;
            $body['onlineMeetingProvider'] = 'teamsForBusiness';
        }

        $res = Http::withToken($this->accessToken($integration))->acceptJson()->post(self::API.'/me/events', $body);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not create the Outlook calendar event.'));
        }

        $join = $res->json('onlineMeeting.joinUrl');

        if ($withTeams && ! $join) {
            throw new RuntimeException('Microsoft Teams did not return a meeting link. Teams meetings need a work or school Microsoft account.');
        }

        return ['id' => $res->json('id'), 'join_url' => $join];
    }

    public function updateEvent(Integration $integration, string $eventId, Booking $booking): void
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()->patch(self::API.'/me/events/'.$eventId, [
            'start' => ['dateTime' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s'), 'timeZone' => 'UTC'],
            'end' => ['dateTime' => $booking->ends_at->copy()->utc()->format('Y-m-d\TH:i:s'), 'timeZone' => 'UTC'],
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not update the Outlook calendar event.'));
        }
    }

    public function deleteEvent(Integration $integration, string $eventId): void
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()->delete(self::API.'/me/events/'.$eventId);

        if ($res->failed() && $res->status() !== 404) {
            throw new RuntimeException($this->error($res, 'Could not delete the Outlook calendar event.'));
        }
    }

    /**
     * Busy periods from the user's Outlook calendar.
     *
     * @return array<int, array{0:int,1:int}>
     */
    public function freeBusy(Integration $integration, int $fromTs, int $toTs): array
    {
        $token = $this->accessToken($integration);
        $url = self::API.'/me/calendarView?'.http_build_query([
            'startDateTime' => gmdate('Y-m-d\TH:i:s\Z', $fromTs),
            'endDateTime' => gmdate('Y-m-d\TH:i:s\Z', $toTs),
            '$select' => 'start,end,showAs,isCancelled',
            '$top' => 200,
        ]);

        $busy = [];

        for ($page = 0; $url && $page < 5; $page++) {
            $res = Http::withToken($token)->acceptJson()->withHeaders(['Prefer' => 'outlook.timezone="UTC"'])->get($url);

            if ($res->failed()) {
                throw new RuntimeException($this->error($res, 'Outlook free/busy lookup failed.'));
            }

            foreach ($res->json('value', []) as $e) {
                if (! empty($e['isCancelled']) || ! in_array($e['showAs'] ?? 'busy', ['busy', 'oof', 'tentative'], true)) {
                    continue;
                }
                // Graph returns UTC wall time without a zone suffix.
                $busy[] = [strtotime(substr($e['start']['dateTime'], 0, 19).' UTC'), strtotime(substr($e['end']['dateTime'], 0, 19).' UTC')];
            }

            $url = $res->json('@odata.nextLink');
        }

        return $busy;
    }
}
