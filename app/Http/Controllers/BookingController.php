<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Services\BookingService;
use App\Services\GuestNotifier;
use App\Services\SlotUnavailableException;
use Illuminate\Validation\Rule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Host-side booking list (admins see everyone's bookings, members see their own). */
class BookingController extends Controller
{
    /** A host schedules a meeting for someone (e.g. from the dashboard calendar). Uses the same rules as public booking. */
    public function store(Request $request, BookingService $service): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'event_type_id' => 'required|integer',
            'start' => 'required|date',
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:190',
            'company' => 'nullable|string|max:150',
            'website' => 'nullable|string|max:190',
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+()\-\s.]{6,30}$/'],
            'location' => 'required|string',
            'notes' => 'nullable|string|max:2000',
            'guests' => 'nullable|array|max:10',
            'guests.*' => 'nullable|email|max:190',
        ]);

        $event = $user->eventTypes()->where('is_active', true)->findOrFail($data['event_type_id']);
        $event->setRelation('user', $user);

        if (! in_array($data['location'], $event->locations, true)) {
            return response()->json(['message' => 'That location is not available for this event type.'], 422);
        }

        try {
            $booking = $service->create($event, [
                'start' => $data['start'],
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'company' => $data['company'] ?? null,
                'website' => $data['website'] ?? null,
                'timezone' => $user->timezone ?: 'UTC',
                'location' => $data['location'],
                'notes' => $data['notes'] ?? null,
                'guests' => $data['guests'] ?? [],
                'utm_source' => 'dashboard',
            ]);
        } catch (SlotUnavailableException $e) {
            return response()->json(['message' => $e->getMessage()], 409);
        }

        return response()->json(['id' => $booking->id, 'uuid' => $booking->uuid], 201);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $filter = $request->query('filter', 'upcoming');

        $query = Booking::with(['eventType:id,name,color,duration_minutes', 'host:id,name']);

        if (! $user->isAdmin()) {
            $query->where('host_id', $user->id);
        }

        match ($filter) {
            'past' => $query->whereIn('status', ['confirmed', 'no_show'])->where('starts_at', '<', now())->orderByDesc('starts_at'),
            'cancelled' => $query->where('status', 'cancelled')->orderByDesc('starts_at'),
            default => $query->where('status', 'confirmed')->where('ends_at', '>=', now())->orderBy('starts_at'),
        };

        $bookings = $query->limit(500)->get()->map(fn (Booking $b) => $this->present($b));

        return response()->json(['bookings' => $bookings]);
    }

    private function present(Booking $b): array
    {
        return [
            'id' => $b->id,
            'invitee_name' => $b->invitee_name,
            'invitee_email' => $b->invitee_email,
            'invitee_timezone' => $b->invitee_timezone,
            'invitee_phone' => $b->invitee_phone,
            'invitee_company' => $b->invitee_company,
            'invitee_website' => $b->invitee_website,
            'notes' => $b->notes,
            'starts_at' => $b->starts_at->toIso8601String(),
            'ends_at' => $b->ends_at->toIso8601String(),
            'status' => $b->status,
            'meeting_provider' => $b->meeting_provider,
            'meeting_url' => $b->meeting_url,
            'meeting_error' => $b->meeting_error,
            'reschedule_count' => $b->reschedule_count,
            'answers' => $b->answers ?? [],
            'event_type' => $b->eventType?->name,
            'event_type_id' => $b->event_type_id,
            'event_color' => $b->eventType?->color,
            'host_name' => $b->host?->name,
            'host_id' => $b->host_id,
            'guests' => $b->guests ?? [],
        ];
    }

    /** Everything about one meeting for the calendar popup: booking, event type, host, contact and how to manage it. */
    public function show(Request $request, Booking $booking): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || $booking->host_id === $user->id, 403);

        $booking->loadMissing(['eventType', 'host:id,name,email,job_title']);
        $et = $booking->eventType;
        $contact = $booking->contact_id ? \App\Models\Contact::find($booking->contact_id) : null;

        return response()->json(['booking' => $this->present($booking) + [
            'uuid' => $booking->uuid,
            'cancel_reason' => $booking->cancel_reason,
            'cancelled_by' => $booking->cancelled_by,
            'created_at' => $booking->created_at?->toIso8601String(),
            'utm_source' => $booking->utm_source,
            'manage_url' => $booking->manageUrl(),
            'host_email' => $booking->host?->email,
            'host_title' => $booking->host?->job_title,
            'event' => $et ? [
                'name' => $et->name,
                'description' => $et->description,
                'duration_minutes' => $et->duration_minutes,
                'color' => $et->color,
                'locations' => $et->locations,
            ] : null,
            'contact' => $contact ? ['id' => $contact->id, 'status' => $contact->status, 'company' => $contact->company, 'website' => $contact->website, 'phone' => $contact->phone] : null,
        ]]);
    }

    /** Host adds one more view-only guest to an existing booking; they are emailed the invitation. */
    public function addGuest(Request $request, Booking $booking): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || $booking->host_id === $user->id, 403);

        $data = $request->validate(['email' => 'required|email|max:190', 'name' => 'nullable|string|max:120']);

        if ($booking->isCancelled() || $booking->ends_at->isPast()) {
            return response()->json(['message' => 'You can only add guests to upcoming meetings.'], 422);
        }

        $booking->loadMissing('host');
        $existing = $booking->guests ?? [];
        $merged = GuestNotifier::clean(array_merge($existing, [['email' => $data['email'], 'name' => $data['name'] ?? null]]), [$booking->invitee_email, $booking->host->email]);

        if (count($merged) === count($existing)) {
            return response()->json(['message' => 'That email is already on this meeting (or is the booker or host).'], 422);
        }

        $booking->update(['guests' => $merged]);
        app(GuestNotifier::class)->invite($booking->fresh(['eventType', 'host']), [strtolower($data['email'])]);

        return response()->json(['guests' => $merged]);
    }

    public function removeGuest(Request $request, Booking $booking): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || $booking->host_id === $user->id, 403);

        $email = strtolower((string) $request->input('email'));
        $left = array_values(array_filter($booking->guests ?? [], fn ($g) => strtolower($g['email']) !== $email));
        $booking->update(['guests' => $left ?: null]);

        return response()->json(['guests' => $left]);
    }

    public function noShow(Request $request, Booking $booking, BookingService $service): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || $booking->host_id === $user->id, 403);

        if ($booking->status !== 'confirmed' || $booking->ends_at->isFuture()) {
            return response()->json(['message' => 'Only finished, confirmed meetings can be marked as no-show.'], 422);
        }

        $service->markNoShow($booking);

        return response()->json(['ok' => true]);
    }

    public function cancel(Request $request, Booking $booking, BookingService $service): JsonResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || $booking->host_id === $user->id, 403);

        if ($booking->isCancelled()) {
            return response()->json(['message' => 'This booking is already cancelled.'], 422);
        }

        $service->cancel($booking, 'host', $request->input('reason'));

        return response()->json(['ok' => true]);
    }
}
