<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\EventType;
use App\Models\Integration;
use App\Support\Platform;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Minimal Google OAuth + Calendar API client (no SDK needed, works on shared hosting).
 * Google OAuth credentials are platform-level.
 */
class GoogleCalendar
{
    private const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';
    private const API = 'https://www.googleapis.com/calendar/v3';

    private const SCOPES = [
        'openid',
        'email',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar.freebusy',
    ];

    public static function redirectUri(): string
    {
        return Platform::redirectUri('google');
    }

    public static function isConfigured(): bool
    {
        return Platform::isConfigured('google');
    }

    public function authUrl(string $state): string
    {
        return self::AUTH_URL.'?'.http_build_query([
            'client_id' => Platform::clientId('google'),
            'redirect_uri' => self::redirectUri(),
            'response_type' => 'code',
            'scope' => implode(' ', self::SCOPES),
            'access_type' => 'offline',
            'prompt' => 'consent', // always return a refresh token
            'include_granted_scopes' => 'true',
            'state' => $state,
        ]);
    }

    /** Exchange the OAuth code and store the connection for the user. */
    public function connect(User $user, string $code): Integration
    {
        $res = Http::asForm()->post(self::TOKEN_URL, [
            'code' => $code,
            'client_id' => Platform::clientId('google'),
            'client_secret' => Platform::clientSecret('google'),
            'redirect_uri' => self::redirectUri(),
            'grant_type' => 'authorization_code',
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not connect to Google.'));
        }

        $tokens = $res->json();
        $existing = $user->integration('google');

        return Integration::updateOrCreate(
            ['user_id' => $user->id, 'provider' => 'google'],
            [
                'access_token' => $tokens['access_token'],
                // Google only sends a refresh token on first consent; keep the old one otherwise.
                'refresh_token' => $tokens['refresh_token'] ?? $existing?->refresh_token,
                'expires_at' => now()->addSeconds(((int) ($tokens['expires_in'] ?? 3600)) - 30),
                'account_email' => $this->emailFromIdToken($tokens['id_token'] ?? null),
                'scopes' => $tokens['scope'] ?? null,
            ]
        );
    }

    public function accessToken(Integration $integration): string
    {
        if ($integration->expires_at && $integration->expires_at->gt(now()->addMinute())) {
            return $integration->access_token;
        }

        if (! $integration->refresh_token) {
            throw new RuntimeException('Google connection expired. Please reconnect Google Calendar.');
        }

        $res = Http::asForm()->post(self::TOKEN_URL, [
            'client_id' => Platform::clientId('google'),
            'client_secret' => Platform::clientSecret('google'),
            'refresh_token' => $integration->refresh_token,
            'grant_type' => 'refresh_token',
        ]);

        if ($res->failed()) {
            throw new RuntimeException('Google connection expired. Please reconnect Google Calendar. ('.$this->error($res, 'refresh failed').')');
        }

        $integration->update([
            'access_token' => $res->json('access_token'),
            'expires_at' => now()->addSeconds(((int) $res->json('expires_in', 3600)) - 30),
        ]);

        return $integration->access_token;
    }

    /**
     * Busy periods on the user's primary calendar.
     *
     * @return array<int, array{0:int,1:int}>
     */
    public function freeBusy(Integration $integration, int $fromTs, int $toTs): array
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()->post(self::API.'/freeBusy', [
            'timeMin' => gmdate('c', $fromTs),
            'timeMax' => gmdate('c', $toTs),
            'items' => [['id' => 'primary']],
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Google free/busy lookup failed.'));
        }

        $busy = [];
        foreach ($res->json('calendars.primary.busy', []) as $b) {
            $busy[] = [strtotime($b['start']), strtotime($b['end'])];
        }

        return $busy;
    }

    /**
     * Create the event in the host's calendar (invitee gets a Google invitation).
     *
     * @return array{id:string, meet_url:?string}
     */
    public function createEvent(Integration $integration, Booking $booking, EventType $eventType, bool $withMeet, ?string $location = null, bool $invite = true): array
    {
        $body = [
            'summary' => $eventType->name.': '.$booking->invitee_name,
            'description' => trim("Booked via ".\App\Support\Platform::name().".\n\n".($booking->notes ?? '')),
            'start' => ['dateTime' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'), 'timeZone' => 'UTC'],
            'end' => ['dateTime' => $booking->ends_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'), 'timeZone' => 'UTC'],
            'guestsCanModify' => false,
        ];

        if ($invite) {
            $body['attendees'] = [['email' => $booking->invitee_email, 'displayName' => $booking->invitee_name]];
            foreach ($booking->guests ?? [] as $g) {
                $body['attendees'][] = array_filter(['email' => $g['email'], 'displayName' => $g['name'] ?? null]);
            }
        }

        if ($location) {
            $body['location'] = $location;
        }

        if ($withMeet) {
            $body['conferenceData'] = [
                'createRequest' => [
                    'requestId' => (string) Str::uuid(),
                    'conferenceSolutionKey' => ['type' => 'hangoutsMeet'],
                ],
            ];
        }

        $res = Http::withToken($this->accessToken($integration))->acceptJson()
            ->post(self::API.'/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all', $body);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not create the Google Calendar event.'));
        }

        $id = $res->json('id');
        $meet = $res->json('hangoutLink');

        // Meet links are sometimes attached a moment after creation.
        for ($i = 0; $withMeet && ! $meet && $i < 3; $i++) {
            sleep(1);
            $meet = Http::withToken($this->accessToken($integration))->acceptJson()
                ->get(self::API.'/calendars/primary/events/'.$id)->json('hangoutLink');
        }

        return ['id' => $id, 'meet_url' => $meet];
    }

    public function updateEvent(Integration $integration, string $eventId, Booking $booking): void
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()
            ->patch(self::API.'/calendars/primary/events/'.$eventId.'?sendUpdates=all', [
                'start' => ['dateTime' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'), 'timeZone' => 'UTC'],
                'end' => ['dateTime' => $booking->ends_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'), 'timeZone' => 'UTC'],
            ]);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not update the Google Calendar event.'));
        }
    }

    public function deleteEvent(Integration $integration, string $eventId): void
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()
            ->delete(self::API.'/calendars/primary/events/'.$eventId.'?sendUpdates=all');

        // 404/410 = already gone, which is fine.
        if ($res->failed() && ! in_array($res->status(), [404, 410], true)) {
            throw new RuntimeException($this->error($res, 'Could not delete the Google Calendar event.'));
        }
    }

    public function revoke(Integration $integration): void
    {
        try {
            Http::asForm()->post('https://oauth2.googleapis.com/revoke', [
                'token' => $integration->refresh_token ?: $integration->access_token,
            ]);
        } catch (\Throwable $e) {
            // best effort
        }
    }

    private function emailFromIdToken(?string $idToken): ?string
    {
        if (! $idToken) {
            return null;
        }

        $parts = explode('.', $idToken);
        if (count($parts) < 2) {
            return null;
        }

        $payload = json_decode(base64_decode(strtr($parts[1], '-_', '+/')), true);

        return $payload['email'] ?? null;
    }

    private function error($res, string $fallback): string
    {
        $msg = $res->json('error.message') ?? $res->json('error_description') ?? $res->json('error');

        return is_string($msg) && $msg !== '' ? $msg : $fallback;
    }
}
