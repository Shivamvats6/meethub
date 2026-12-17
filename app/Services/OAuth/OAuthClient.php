<?php

namespace App\Services\OAuth;

use App\Models\Integration;
use App\Support\Platform;
use App\Models\User;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Shared OAuth2 authorization-code flow for Zoom, Microsoft and Webex.
 * App credentials are platform-level (set once by the super admin).
 */
abstract class OAuthClient
{
    abstract public function key(): string;

    abstract protected function authorizeUrl(): string;

    abstract protected function tokenUrl(): string;

    /** Space separated scopes ('' when scopes are configured in the provider's app console). */
    abstract protected function scopes(): string;

    /** Looks up the connected account's email after the token exchange. */
    abstract protected function accountEmail(string $accessToken, array $tokens): ?string;

    /** @return array<string, string> */
    protected function extraAuthParams(): array
    {
        return [];
    }

    public function redirectUri(): string
    {
        return Platform::redirectUri($this->key());
    }

    public function clientId(): ?string
    {
        return Platform::clientId($this->key());
    }

    protected function clientSecret(): ?string
    {
        return Platform::clientSecret($this->key());
    }

    public function isConfigured(): bool
    {
        return (bool) ($this->clientId() && $this->clientSecret());
    }

    public function authUrl(string $state): string
    {
        $params = [
            'client_id' => $this->clientId(),
            'redirect_uri' => $this->redirectUri(),
            'response_type' => 'code',
            'state' => $state,
        ] + $this->extraAuthParams();

        if ($this->scopes() !== '') {
            $params['scope'] = $this->scopes();
        }

        return $this->authorizeUrl().'?'.http_build_query($params);
    }

    /** Token endpoint call. Zoom overrides this (HTTP Basic auth). */
    protected function tokenRequest(array $params): Response
    {
        return Http::asForm()->acceptJson()->post($this->tokenUrl(), $params + [
            'client_id' => $this->clientId(),
            'client_secret' => $this->clientSecret(),
        ]);
    }

    public function connect(User $user, string $code): Integration
    {
        $res = $this->tokenRequest([
            'grant_type' => 'authorization_code',
            'code' => $code,
            'redirect_uri' => $this->redirectUri(),
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->error($res, 'Could not connect to '.ucfirst($this->key()).'.'));
        }

        $t = $res->json();
        $existing = $user->integration($this->key());

        return Integration::updateOrCreate(
            ['user_id' => $user->id, 'provider' => $this->key()],
            [
                'access_token' => $t['access_token'],
                'refresh_token' => $t['refresh_token'] ?? $existing?->refresh_token,
                'expires_at' => now()->addSeconds(((int) ($t['expires_in'] ?? 3600)) - 30),
                'account_email' => $this->accountEmail($t['access_token'], $t),
                'scopes' => $t['scope'] ?? null,
            ]
        );
    }

    public function accessToken(Integration $integration): string
    {
        if ($integration->expires_at && $integration->expires_at->gt(now()->addMinute())) {
            return $integration->access_token;
        }

        if (! $integration->refresh_token) {
            throw new RuntimeException(ucfirst($this->key()).' connection expired. Please reconnect it under Integrations.');
        }

        $res = $this->tokenRequest([
            'grant_type' => 'refresh_token',
            'refresh_token' => $integration->refresh_token,
        ]);

        if ($res->failed()) {
            throw new RuntimeException(ucfirst($this->key()).' connection expired. Please reconnect it under Integrations. ('.$this->error($res, 'refresh failed').')');
        }

        // Zoom and Microsoft rotate refresh tokens: always keep the newest one.
        $integration->update([
            'access_token' => $res->json('access_token'),
            'refresh_token' => $res->json('refresh_token') ?: $integration->refresh_token,
            'expires_at' => now()->addSeconds(((int) $res->json('expires_in', 3600)) - 30),
        ]);

        return $integration->access_token;
    }

    public function revoke(Integration $integration): void
    {
        // Best effort only; the local connection is removed either way.
    }

    protected function error(Response $res, string $fallback): string
    {
        $msg = $res->json('error.message') ?? $res->json('error_description') ?? $res->json('message') ?? $res->json('reason') ?? $res->json('error');

        return is_string($msg) && $msg !== '' ? $msg : $fallback;
    }
}
