<?php

namespace App\Http\Controllers;

use App\Models\Integration;
use App\Services\GoogleCalendar;
use App\Services\OAuth\MicrosoftGraph;
use App\Services\OAuth\WebexClient;
use App\Services\OAuth\ZoomClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Connect / disconnect Google, Zoom, Microsoft (Outlook + Teams) and Webex for the logged-in user. */
class IntegrationController extends Controller
{
    /** @return GoogleCalendar|ZoomClient|MicrosoftGraph|WebexClient */
    private function client(string $provider)
    {
        abort_unless(in_array($provider, Integration::PROVIDERS, true), 404);

        return match ($provider) {
            'google' => app(GoogleCalendar::class),
            'zoom' => app(ZoomClient::class),
            'microsoft' => app(MicrosoftGraph::class),
            'webex' => app(WebexClient::class),
        };
    }

    public function index(Request $request): JsonResponse
    {
        $out = [];

        foreach (Integration::PROVIDERS as $provider) {
            $client = $this->client($provider);
            $connected = $request->user()->integration($provider);

            $out[$provider] = [
                'configured' => $client->isConfigured(),
                'connected' => (bool) $connected,
                'account_email' => $connected?->account_email,
            ];
        }

        return response()->json($out);
    }

    /** Returns the provider's consent URL; the React app redirects the browser to it. */
    public function connect(Request $request, string $provider): JsonResponse
    {
        $client = $this->client($provider);

        if (! $client->isConfigured()) {
            return response()->json(['message' => ucfirst($provider).' is not available on this platform yet. Please contact support.'], 422);
        }

        // state = slug~purpose~nonce so the central /oauth callback can route back to this workspace.
        $state = \App\Support\TenantRules::makeState((string) \App\Support\Tenancy::current()?->slug, 'cal', Str::random(40));
        $request->session()->put('oauth_state_'.$provider, $state);

        return response()->json(['url' => $client->authUrl($state)]);
    }

    /** Browser redirect target from the provider (a normal web route, not JSON). */
    public function callback(Request $request, string $provider): RedirectResponse
    {
        $client = $this->client($provider);
        $expected = $request->session()->pull('oauth_state_'.$provider);
        $back = fn (string $status, ?string $message = null) => redirect('/integrations?provider='.$provider.'&status='.$status.($message ? '&message='.urlencode($message) : ''));

        if ($request->query('error')) {
            return $back('error', (string) ($request->query('error_description') ?: $request->query('error')));
        }

        if (! $expected || ! hash_equals($expected, (string) $request->query('state'))) {
            return $back('error', 'Invalid state. Please try again.');
        }

        try {
            $client->connect($request->user(), (string) $request->query('code'));
        } catch (\Throwable $e) {
            return $back('error', $e->getMessage());
        }

        return $back('connected');
    }

    public function disconnect(Request $request, string $provider): JsonResponse
    {
        $client = $this->client($provider);
        $integration = $request->user()->integration($provider);

        if ($integration) {
            $client->revoke($integration);
            $integration->delete();
        }

        return response()->json(['ok' => true]);
    }
}
