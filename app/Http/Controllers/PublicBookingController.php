<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\EventType;
use App\Models\User;
use App\Services\AvailabilityService;
use App\Services\BookingService;
use App\Services\SlotUnavailableException;
use App\Support\FormSchema;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Everything the public booking pages need. No login required. */
class PublicBookingController extends Controller
{
    private const LOCATION_LABELS = [
        'google_meet' => 'Google Meet',
        'zoom' => 'Zoom',
        'teams' => 'Microsoft Teams',
        'webex' => 'Webex',
        'custom' => 'Online meeting',
        'phone' => 'Phone call',
        'in_person' => 'In person',
    ];

    /** Host profile + their active event types. */
    public function host(string $hostSlug): JsonResponse
    {
        $host = User::where('slug', $hostSlug)->firstOrFail();

        $events = $host->eventTypes()->where('is_active', true)->orderBy('created_at')->get()
            ->map(fn (EventType $e) => $this->presentEvent($e, $host));

        return response()->json(['host' => $this->presentHost($host), 'event_types' => $events]);
    }

    public function event(string $hostSlug, string $eventSlug): JsonResponse
    {
        [$host, $event] = $this->resolve($hostSlug, $eventSlug);

        return response()->json(['host' => $this->presentHost($host), 'event_type' => $this->presentEvent($event, $host)]);
    }

    public function slots(Request $request, string $hostSlug, string $eventSlug, AvailabilityService $availability): JsonResponse
    {
        [, $event] = $this->resolve($hostSlug, $eventSlug);

        \App\Support\Tz::fix($request);
        $data = $request->validate([
            'from' => 'required|date_format:Y-m-d',
            'to' => 'required|date_format:Y-m-d|after_or_equal:from',
            'timezone' => ['required', 'string', new \App\Rules\AnyTimezone],
        ]);

        $from = Carbon::parse($data['from'].' 00:00:00', $data['timezone']);
        $to = Carbon::parse($data['to'].' 23:59:59', $data['timezone']);

        // Keep requests small: at most ~2 months at a time.
        if ($to->diffInDays($from, true) > 62) {
            $to = $from->copy()->addDays(62);
        }

        $slots = $availability->eventSlots($event, $from->timestamp, $to->timestamp);

        return response()->json([
            'slots' => array_map(fn ($ts) => gmdate('Y-m-d\TH:i:s\Z', $ts), $slots),
        ]);
    }

    public function book(Request $request, string $hostSlug, string $eventSlug, BookingService $service): JsonResponse
    {
        [, $event] = $this->resolve($hostSlug, $eventSlug);

        \App\Support\Tz::fix($request);
        $data = $request->validate([
            'start' => 'required|date',
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:190',
            'company' => 'nullable|string|max:150',
            'website' => 'nullable|string|max:190',
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+()\\-\\s.]{6,30}$/'],
            'timezone' => ['required', 'string', new \App\Rules\AnyTimezone],
            'location' => ['required', Rule::in($event->locations)],
            'notes' => 'nullable|string|max:2000',
            'guests' => 'nullable|array|max:10',
            'guests.*' => 'nullable|email|max:190',
            'answers' => 'nullable|array',
            'routing_submission_id' => 'nullable|integer',
            'utm_source' => 'nullable|string|max:190',
            'utm_medium' => 'nullable|string|max:190',
            'utm_campaign' => 'nullable|string|max:190',
        ]);

        [$answers, $errors] = FormSchema::validateAnswers($event->questions ?? [], (array) ($data['answers'] ?? []));
        if ($errors) {
            throw \Illuminate\Validation\ValidationException::withMessages(['answers' => array_values($errors)]);
        }
        $data['answers'] = $answers;

        try {
            $booking = $service->create($event, $data);
        } catch (SlotUnavailableException $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => 'slot_unavailable'], 409);
        }

        return response()->json([
            'booking' => $this->presentBooking($booking->load(['eventType', 'host'])),
            'manage_url' => url('/booking/'.$booking->uuid.'?token='.$booking->cancel_token),
            'token' => $booking->cancel_token,
            'emails' => \App\Models\Setting::mailReady() || (bool) $booking->host->integration('google'),
        ], 201);
    }

    public function showBooking(Request $request, string $uuid): JsonResponse
    {
        $booking = $this->bookingFromToken($request, $uuid);

        return response()->json(['booking' => $this->presentBooking($booking)]);
    }

    public function cancelBooking(Request $request, string $uuid, BookingService $service): JsonResponse
    {
        $booking = $this->bookingFromToken($request, $uuid);

        if ($booking->isCancelled()) {
            return response()->json(['message' => 'This booking is already cancelled.'], 422);
        }

        if ($booking->starts_at->isPast()) {
            return response()->json(['message' => 'This meeting has already taken place.'], 422);
        }

        $service->cancel($booking, 'invitee', $request->input('reason'));

        return response()->json(['booking' => $this->presentBooking($booking->fresh(['eventType', 'host']))]);
    }

    /** Free slots for moving an existing booking (its own current slot does not block it). */
    public function bookingSlots(Request $request, string $uuid, AvailabilityService $availability): JsonResponse
    {
        $booking = $this->bookingFromToken($request, $uuid);
        abort_if($booking->isCancelled(), 422, 'This booking was cancelled.');

        \App\Support\Tz::fix($request);
        $data = $request->validate([
            'from' => 'required|date_format:Y-m-d',
            'to' => 'required|date_format:Y-m-d|after_or_equal:from',
            'timezone' => ['required', 'string', new \App\Rules\AnyTimezone],
        ]);

        $event = $booking->eventType;
        $event->setRelation('user', $booking->host);

        $from = Carbon::parse($data['from'].' 00:00:00', $data['timezone']);
        $to = Carbon::parse($data['to'].' 23:59:59', $data['timezone']);
        if ($to->diffInDays($from, true) > 62) {
            $to = $from->copy()->addDays(62);
        }

        $slots = $availability->slots($event, $from->timestamp, $to->timestamp, false, $booking->id);

        return response()->json(['slots' => array_map(fn ($ts) => gmdate('Y-m-d\TH:i:s\Z', $ts), $slots)]);
    }

    public function rescheduleBooking(Request $request, string $uuid, BookingService $service): JsonResponse
    {
        $booking = $this->bookingFromToken($request, $uuid);

        $data = $request->validate(['start' => 'required|date']);

        if ($booking->isCancelled()) {
            return response()->json(['message' => 'This booking was cancelled.'], 422);
        }

        if ($booking->starts_at->isPast()) {
            return response()->json(['message' => 'This meeting has already taken place.'], 422);
        }

        $booking->eventType->setRelation('user', $booking->host);

        try {
            $booking = $service->reschedule($booking, $data['start']);
        } catch (SlotUnavailableException $e) {
            return response()->json(['message' => $e->getMessage(), 'code' => 'slot_unavailable'], 409);
        }

        return response()->json(['booking' => $this->presentBooking($booking)]);
    }

    /** @return array{0: User, 1: EventType} */
    private function resolve(string $hostSlug, string $eventSlug): array
    {
        $host = User::where('slug', $hostSlug)->firstOrFail();
        $event = $host->eventTypes()->where('slug', $eventSlug)->where('is_active', true)->firstOrFail();
        $event->setRelation('user', $host);

        return [$host, $event];
    }

    private function bookingFromToken(Request $request, string $uuid): Booking
    {
        $booking = Booking::with(['eventType', 'host'])->where('uuid', $uuid)->firstOrFail();

        abort_unless(hash_equals($booking->cancel_token, (string) $request->input('token', $request->query('token', ''))), 403, 'Invalid or missing booking link.');

        return $booking;
    }

    /** @return array<string, mixed> */
    private function presentHost(User $host): array
    {
        return [
            'name' => $host->name,
            'slug' => $host->slug,
            'job_title' => $host->job_title,
            'timezone' => $host->timezone,
        ];
    }

    /** @return array<string, mixed> */
    private function presentEvent(EventType $e, User $host): array
    {
        // Offer a platform only if the host has connected it (custom / phone / in-person always work).
        $needs = ['google_meet' => 'google', 'zoom' => 'zoom', 'teams' => 'microsoft', 'webex' => 'webex'];
        // Round-robin: a platform is offered only if every team member has it connected.
        $team = $e->isRoundRobin() ? $e->hosts : collect([$host]);
        $connected = $team->isEmpty() ? [] : array_values(array_intersect(...$team->map(fn ($m) => $m->integrations()->pluck('provider')->all())->all()));
        $usable = array_values(array_filter($e->locations, fn ($l) => ! isset($needs[$l]) || in_array($needs[$l], $connected, true)));
        $locations = $usable ?: $e->locations;

        return [
            'name' => $e->name,
            'slug' => $e->slug,
            'description' => $e->description,
            'duration_minutes' => $e->duration_minutes,
            'color' => $e->color,
            'locations' => collect($locations)->map(fn ($l) => ['value' => $l, 'label' => self::LOCATION_LABELS[$l] ?? $l])->values(),
            'max_days_ahead' => $e->max_days_ahead,
            'kind' => $e->kind,
            'questions' => $e->questions ?? [],
            'collect_phone' => \App\Support\Addons::enabled('sms') && \App\Support\Addons::get('sms', 'collect_phone') === '1',
        ];
    }

    /** @return array<string, mixed> */
    private function presentBooking(Booking $b): array
    {
        return [
            'uuid' => $b->uuid,
            'event_name' => $b->eventType->name,
            'duration_minutes' => $b->eventType->duration_minutes,
            'host_name' => $b->host->name,
            'invitee_name' => $b->invitee_name,
            'invitee_email' => $b->invitee_email,
            'invitee_timezone' => $b->invitee_timezone,
            'starts_at' => $b->starts_at->toIso8601String(),
            'ends_at' => $b->ends_at->toIso8601String(),
            'status' => $b->status,
            'meeting_provider' => $b->meeting_provider,
            'meeting_provider_label' => self::LOCATION_LABELS[$b->meeting_provider] ?? $b->meeting_provider,
            'meeting_url' => $b->meeting_url,
            'reschedule_count' => $b->reschedule_count,
            'event_slug' => $b->eventType->slug,
            'host_slug' => $b->host->slug,
            'host_timezone' => $b->host->timezone,
            'guests' => \App\Services\GuestNotifier::emails($b),
        ];
    }
}
