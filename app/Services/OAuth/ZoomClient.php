<?php

namespace App\Services\OAuth;

use App\Models\Booking;
use App\Models\Integration;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Zoom OAuth app (user-managed) + Meetings API. Scopes are set in the Zoom Marketplace app: meeting:write, user:read. */
class ZoomClient extends OAuthClient
{
    private const API = 'https://api.zoom.us/v2';

    public function key(): string
    {
        return 'zoom';
    }

    protected function authorizeUrl(): string
    {
        return 'https://zoom.us/oauth/authorize';
    }

    protected function tokenUrl(): string
    {
        return 'https://zoom.us/oauth/token';
    }

    protected function scopes(): string
    {
        return '';
    }

    protected function tokenRequest(array $params): Response
    {
        return Http::asForm()->acceptJson()->withBasicAuth((string) $this->clientId(), (string) $this->clientSecret())
            ->post($this->tokenUrl(), $params);
    }

    protected function accountEmail(string $accessToken, array $tokens): ?string
    {
        return Http::withToken($accessToken)->acceptJson()->get(self::API.'/users/me')->json('email');
    }

    /** @return array{id:string, join_url:string} */
    public function createMeeting(Integration $integration, Booking $booking): array
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()->post(self::API.'/users/me/meetings', [
            'topic' => $booking->eventType->name.': '.$booking->invitee_name,
            'type' => 2, // scheduled
            'start_time' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'),
            'duration' => $booking->eventType->duration_minutes,
            'timezone' => 'UTC',
            'agenda' => (string) $booking->notes,
            'settings' => ['join_before_host' => true, 'waiting_room' => false],
        ]);

        if ($res->failed() || ! $res->json('join_url')) {
            throw new RuntimeException($this->error($res, 'Could not create the Zoom meeting.'));
        }

        return ['id' => (string) $res->json('id'), 'join_url' => $res->json('join_url')];
    }

    public function updateMeeting(Integration $integration, string $meetingId, Booking $booking): void
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()->patch(self::API.'/meetings/'.$meetingId, [
            'start_time' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'),
            'duration' => $booking->eventType->duration_minutes,
            'timezone' => 'UTC',
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not update the Zoom meeting.'));
        }
    }

    public function deleteMeeting(Integration $integration, string $meetingId): void
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()->delete(self::API.'/meetings/'.$meetingId);

        if ($res->failed() && ! in_array($res->status(), [404, 3001], true)) {
            throw new RuntimeException($this->error($res, 'Could not delete the Zoom meeting.'));
        }
    }

    public function revoke(Integration $integration): void
    {
        try {
            Http::withBasicAuth((string) $this->clientId(), (string) $this->clientSecret())->asForm()
                ->post('https://zoom.us/oauth/revoke', ['token' => $integration->access_token]);
        } catch (\Throwable $e) {
            // best effort
        }
    }
}
