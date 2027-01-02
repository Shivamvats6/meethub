<?php

namespace App\Services;

use App\Jobs\ProcessCancelledBooking;
use App\Jobs\ProcessNewBooking;
use App\Jobs\ProcessRescheduledBooking;
use App\Models\Booking;
use App\Models\EventType;
use App\Models\RoutingSubmission;
use App\Models\User;
use App\Models\WorkflowLog;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BookingService
{
    public function __construct(private AvailabilityService $availability)
    {
    }

    /**
     * @param  array<string, mixed>  $data  start (ISO), name, email, timezone, location, notes, answers, routing_submission_id, utm_*
     *
     * @throws SlotUnavailableException
     */
    public function create(EventType $eventType, array $data): Booking
    {
        $start = Carbon::parse($data['start'])->utc();
        $end = $start->copy()->addMinutes($eventType->duration_minutes);

        $booking = DB::transaction(function () use ($eventType, $data, $start, $end) {
            /** @var Collection<int, User> $hosts */
            $hosts = $eventType->isRoundRobin() ? $eventType->hosts()->get() : collect([$eventType->user]);

            // Serialize bookings per host (always in id order, so two requests cannot deadlock).
            User::whereIn('id', $hosts->pluck('id'))->orderBy('id')->lockForUpdate()->get();

            $free = $hosts->filter(fn (User $h) => $this->availability->isAvailable(
                $this->availability->forHost($eventType, $h), $start->timestamp, fresh: true
            ));

            if ($free->isEmpty()) {
                throw new SlotUnavailableException('Sorry, that time was just booked. Please pick another time.');
            }

            $host = $this->pickHost($free, $eventType);

            return Booking::create([
                'uuid' => (string) Str::uuid(),
                'event_type_id' => $eventType->id,
                'host_id' => $host->id,
                'starts_at' => $start,
                'ends_at' => $end,
                'invitee_name' => $data['name'],
                'invitee_email' => $data['email'],
                'invitee_phone' => $data['phone'] ?? null,
                'invitee_company' => $data['company'] ?? null,
                'invitee_website' => $data['website'] ?? null,
                'guests' => ($g = GuestNotifier::clean($data['guests'] ?? null, [$data['email'], $host->email])) ? $g : null,
                'invitee_timezone' => $data['timezone'] ?? 'UTC',
                'notes' => $data['notes'] ?? null,
                'answers' => ! empty($data['answers']) ? $data['answers'] : null,
                'status' => 'confirmed',
                'meeting_provider' => $data['location'],
                'cancel_token' => Str::random(40),
                'utm_source' => $data['utm_source'] ?? null,
                'utm_medium' => $data['utm_medium'] ?? null,
                'utm_campaign' => $data['utm_campaign'] ?? null,
            ]);
        });

        // CRM: the guest becomes (or updates) a contact.
        app(ContactService::class)->fromBooking($booking);

        // Link the lead (routing form submission) to the booking it produced.
        if (! empty($data['routing_submission_id'])) {
            RoutingSubmission::whereKey($data['routing_submission_id'])->whereNull('booking_id')->update(['booking_id' => $booking->id]);
        }

        \App\Services\Notify::bookingCreated($booking);

        // Runs right after the response is sent (no cron / worker needed for this).
        AvailabilityService::bustBusy($booking->host_id);
        ProcessNewBooking::dispatchAfterResponse($booking->id);

        return $booking;
    }

    /**
     * Round-robin: the free member with the fewest upcoming bookings gets it; ties go to whoever was
     * assigned least recently. One-on-one events just have a single host.
     *
     * @param  Collection<int, User>  $candidates
     */
    public function pickHost(Collection $candidates, EventType $eventType): User
    {
        if ($candidates->count() === 1) {
            return $candidates->first();
        }

        $ids = $candidates->pluck('id');

        $upcoming = Booking::whereIn('host_id', $ids)->where('status', 'confirmed')->where('starts_at', '>=', now())
            ->selectRaw('host_id, count(*) as c')->groupBy('host_id')->pluck('c', 'host_id');

        $lastAssigned = Booking::whereIn('host_id', $ids)->where('event_type_id', $eventType->id)
            ->selectRaw('host_id, max(created_at) as last_at')->groupBy('host_id')->pluck('last_at', 'host_id');

        return $candidates->sort(function (User $a, User $b) use ($upcoming, $lastAssigned) {
            return [$upcoming[$a->id] ?? 0, (string) ($lastAssigned[$a->id] ?? ''), $a->id]
                <=> [$upcoming[$b->id] ?? 0, (string) ($lastAssigned[$b->id] ?? ''), $b->id];
        })->first();
    }

    /**
     * Move a confirmed booking to a new start time (same event type, host and meeting platform).
     *
     * @throws SlotUnavailableException
     */
    public function reschedule(Booking $booking, string $newStart): Booking
    {
        $eventType = $booking->eventType->loadMissing('user');
        $eventType->setRelation('user', $booking->host); // keep the assigned host (round-robin too)
        $start = Carbon::parse($newStart)->utc();
        $end = $start->copy()->addMinutes($eventType->duration_minutes);

        DB::transaction(function () use ($booking, $eventType, $start, $end) {
            User::whereKey($booking->host_id)->lockForUpdate()->first();

            if (! $this->availability->isAvailable($eventType, $start->timestamp, fresh: true, ignoreBookingId: $booking->id)) {
                throw new SlotUnavailableException('Sorry, that time is no longer available. Please pick another time.');
            }

            $booking->update([
                'starts_at' => $start,
                'ends_at' => $end,
                'reschedule_count' => $booking->reschedule_count + 1,
            ]);

            // Reminders / follow-ups must fire again for the new time.
            WorkflowLog::where('booking_id', $booking->id)->where('run_key', 'like', 't%')->delete();
        });

        AvailabilityService::bustBusy($booking->host_id);
        ProcessRescheduledBooking::dispatchAfterResponse($booking->id);

        $booking = $booking->fresh(['eventType', 'host']);
        \App\Services\Notify::bookingRescheduled($booking);

        return $booking;
    }

    /** Host marks a past meeting as a no-show (triggers the "no-show" workflows). */
    public function markNoShow(Booking $booking): void
    {
        $booking->update(['status' => 'no_show']);

        $id = $booking->id;
        dispatch(fn () => app(WorkflowRunner::class)->fire('no_show', Booking::findOrFail($id)))->afterResponse();
    }

    public function cancel(Booking $booking, string $by, ?string $reason = null): void
    {
        $booking->update([
            'status' => 'cancelled',
            'cancelled_by' => $by,
            'cancel_reason' => $reason,
        ]);

        AvailabilityService::bustBusy($booking->host_id);
        \App\Services\Notify::bookingCancelled($booking, $by);
        ProcessCancelledBooking::dispatchAfterResponse($booking->id);
    }
}
