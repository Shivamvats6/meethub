<?php

namespace App\Services\OAuth;

use App\Models\Booking;
use App\Models\Integration;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Webex Integration (OAuth) + Meetings API. */
class WebexClient extends OAuthClient
{
    private const API = 'https://webexapis.com/v1';

    public function key(): string
    {
        return 'webex';
    }

    protected function authorizeUrl(): string
    {
        return self::API.'/authorize';
    }

    protected function tokenUrl(): string
    {
        return self::API.'/access_token';
    }

    protected function scopes(): string
    {
        return 'spark:all meeting:schedules_read meeting:schedules_write';
    }

    protected function accountEmail(string $accessToken, array $tokens): ?string
    {
        return Http::withToken($accessToken)->acceptJson()->get(self::API.'/people/me')->json('emails.0');
    }

    /** @return array{id:string, join_url:string} */
    public function createMeeting(Integration $integration, Booking $booking): array
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()->post(self::API.'/meetings', [
            'title' => $booking->eventType->name.': '.$booking->invitee_name,
            'agenda' => (string) $booking->notes,
            'start' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'),
            'end' => $booking->ends_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'),
            'timezone' => 'UTC',
            'sendEmail' => false, // we send our own branded emails
        ]);

        if ($res->failed() || ! $res->json('webLink')) {
            throw new RuntimeException($this->error($res, 'Could not create the Webex meeting.'));
        }

        return ['id' => (string) $res->json('id'), 'join_url' => $res->json('webLink')];
    }

    public function updateMeeting(Integration $integration, string $meetingId, Booking $booking): void
    {
        $token = $this->accessToken($integration);

        // Webex's update call needs the title and password again, so read them first.
        $current = Http::withToken($token)->acceptJson()->get(self::API.'/meetings/'.$meetingId);
        if ($current->failed()) {
            throw new RuntimeException($this->error($current, 'Could not read the Webex meeting.'));
        }

        $res = Http::withToken($token)->acceptJson()->put(self::API.'/meetings/'.$meetingId, array_filter([
            'title' => $current->json('title'),
            'password' => $current->json('password'),
            'start' => $booking->starts_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'),
            'end' => $booking->ends_at->copy()->utc()->format('Y-m-d\TH:i:s\Z'),
            'timezone' => 'UTC',
            'sendEmail' => false,
        ], fn ($v) => $v !== null));

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not update the Webex meeting.'));
        }
    }

    public function deleteMeeting(Integration $integration, string $meetingId): void
    {
        $res = Http::withToken($this->accessToken($integration))->acceptJson()
            ->delete(self::API.'/meetings/'.$meetingId, ['sendEmail' => false]);

        if ($res->failed() && $res->status() !== 404) {
            throw new RuntimeException($this->error($res, 'Could not delete the Webex meeting.'));
        }
    }
}
