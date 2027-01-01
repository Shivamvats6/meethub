<?php

namespace App\Http\Controllers;

use App\Models\EventType;
use App\Models\User;
use App\Services\AvailabilityService;
use Carbon\Carbon;
use App\Support\FormSchema;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class EventTypeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $items = $request->user()->eventTypes()->with('user')->orderBy('created_at')->get()
            ->map(fn (EventType $e) => $this->present($e));

        return response()->json(['event_types' => $items]);
    }

    /** Free slots of one of the user's own event types (used when scheduling a meeting from the dashboard). */
    public function slots(Request $request, EventType $eventType, AvailabilityService $availability): JsonResponse
    {
        abort_unless($eventType->user_id === $request->user()->id && $eventType->is_active, 404);

        \App\Support\Tz::fix($request);
        $data = $request->validate([
            'from' => 'required|date_format:Y-m-d',
            'to' => 'required|date_format:Y-m-d|after_or_equal:from',
            'timezone' => ['required', 'string', new \App\Rules\AnyTimezone],
        ]);

        $eventType->setRelation('user', $request->user());
        $from = Carbon::parse($data['from'].' 00:00:00', $data['timezone']);
        $to = Carbon::parse($data['to'].' 23:59:59', $data['timezone']);
        if ($to->diffInDays($from, true) > 31) {
            $to = $from->copy()->addDays(31);
        }

        return response()->json(['slots' => array_map(fn ($ts) => gmdate('Y-m-d\TH:i:s\Z', $ts), $availability->eventSlots($eventType, $from->timestamp, $to->timestamp))]);
    }

    /** Team members that can be added to a round-robin event. */
    public function members(): JsonResponse
    {
        return response()->json(['members' => User::orderBy('name')->get(['id', 'name'])]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($blocked = \App\Support\PlanLimits::guard('event_types', \App\Models\EventType::count())) {
            return $blocked;
        }

        $data = $this->validated($request);
        $data['slug'] = $this->uniqueSlug($request, $data['slug'] ?? $data['name']);
        $hostIds = $data['host_ids'];
        unset($data['host_ids']);

        $eventType = $request->user()->eventTypes()->create($data);
        $eventType->hosts()->sync($hostIds);

        return response()->json(['event_type' => $this->present($eventType->load('user'))], 201);
    }

    public function update(Request $request, EventType $eventType): JsonResponse
    {
        $this->authorizeOwner($request, $eventType);

        $data = $this->validated($request, $eventType);

        if (! empty($data['slug']) && $data['slug'] !== $eventType->slug) {
            $data['slug'] = $this->uniqueSlug($request, $data['slug'], $eventType->id);
        } else {
            unset($data['slug']);
        }

        $hostIds = $data['host_ids'];
        unset($data['host_ids']);

        $eventType->update($data);
        $eventType->hosts()->sync($hostIds);

        return response()->json(['event_type' => $this->present($eventType->fresh('user'))]);
    }

    public function destroy(Request $request, EventType $eventType): JsonResponse
    {
        $this->authorizeOwner($request, $eventType);

        $eventType->delete();

        return response()->json(['ok' => true]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?EventType $eventType = null): array
    {
        $locations = (array) $request->input('locations', []);

        $data = $request->validate([
            'name' => 'required|string|max:120',
            'slug' => ['nullable', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'max:80'],
            'description' => 'nullable|string|max:2000',
            'duration_minutes' => 'required|integer|min:5|max:480',
            'color' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'locations' => 'required|array|min:1',
            'locations.*' => ['required', Rule::in(EventType::LOCATIONS)],
            'location_details' => 'nullable|array',
            'location_details.custom_url' => [Rule::requiredIf(in_array('custom', $locations, true)), 'nullable', 'url', 'max:500'],
            'location_details.phone' => [Rule::requiredIf(in_array('phone', $locations, true)), 'nullable', 'string', 'max:50'],
            'location_details.address' => [Rule::requiredIf(in_array('in_person', $locations, true)), 'nullable', 'string', 'max:300'],
            'buffer_before' => 'required|integer|min:0|max:240',
            'buffer_after' => 'required|integer|min:0|max:240',
            'min_notice_minutes' => 'required|integer|min:0|max:43200',
            'max_days_ahead' => 'required|integer|min:1|max:365',
            'slot_interval' => ['nullable', Rule::in([5, 10, 15, 20, 30, 60])],
            'daily_limit' => 'nullable|integer|min:1|max:100',
            'weekly_limit' => 'nullable|integer|min:1|max:500',
            'is_active' => 'boolean',
            'kind' => ['nullable', Rule::in(['one_on_one', 'round_robin'])],
            'host_ids' => 'nullable|array',
            'host_ids.*' => 'integer|exists:users,id',
            'questions' => 'nullable|array|max:20',
            'custom_availability' => 'nullable|array',
            'custom_availability.weekly' => 'nullable|array',
            'custom_availability.weekly.*' => 'nullable|array|max:6',
            'custom_availability.weekly.*.*.start' => 'required|date_format:H:i',
            'custom_availability.weekly.*.*.end' => 'required|date_format:H:i',
            'custom_availability.overrides' => 'nullable|array|max:200',
            'custom_availability.overrides.*.date' => 'required|date_format:Y-m-d',
            'custom_availability.overrides.*.is_unavailable' => 'required|boolean',
            'custom_availability.overrides.*.start' => 'nullable|date_format:H:i',
            'custom_availability.overrides.*.end' => 'nullable|date_format:H:i',
        ]);

        $data['custom_availability'] = $this->cleanAvailability($data['custom_availability'] ?? null);
        $data['kind'] = $data['kind'] ?? 'one_on_one';
        $data['questions'] = FormSchema::normalize($data['questions'] ?? []);

        if ($data['kind'] === 'round_robin') {
            abort_unless($request->user()->isAdmin(), 403, 'Only administrators can create round-robin team events.');
            $data['host_ids'] = array_values(array_unique(array_map('intval', $data['host_ids'] ?? [])));
            if (count($data['host_ids']) < 2) {
                throw \Illuminate\Validation\ValidationException::withMessages(['host_ids' => 'Pick at least two team members for a round-robin event.']);
            }
        } else {
            $data['host_ids'] = [];
        }

        $data['locations'] = array_values(array_unique($data['locations']));

        // Keep only details for locations that are actually enabled.
        $details = $data['location_details'] ?? [];
        $data['location_details'] = array_filter([
            'custom_url' => in_array('custom', $data['locations'], true) ? ($details['custom_url'] ?? null) : null,
            'phone' => in_array('phone', $data['locations'], true) ? ($details['phone'] ?? null) : null,
            'address' => in_array('in_person', $data['locations'], true) ? ($details['address'] ?? null) : null,
        ]);

        return $data;
    }

    /** @return array<string, mixed>|null  null = use the host's own availability */
    private function cleanAvailability(?array $in): ?array
    {
        if (! $in || empty($in['weekly'])) {
            return null;
        }

        $weekly = [];
        foreach ($in['weekly'] as $day => $intervals) {
            $day = (int) $day;
            $list = array_values(array_filter((array) $intervals));
            if ($day < 0 || $day > 6 || ! $list) {
                continue;
            }
            usort($list, fn ($a, $b) => strcmp($a['start'], $b['start']));
            $prevEnd = null;
            foreach ($list as $i) {
                if ($i['end'] <= $i['start']) {
                    throw \Illuminate\Validation\ValidationException::withMessages(['custom_availability' => 'End time must be after start time.']);
                }
                if ($prevEnd !== null && $i['start'] < $prevEnd) {
                    throw \Illuminate\Validation\ValidationException::withMessages(['custom_availability' => 'Time ranges on the same day cannot overlap.']);
                }
                $prevEnd = $i['end'];
            }
            $weekly[$day] = array_map(fn ($i) => ['start' => $i['start'], 'end' => $i['end']], $list);
        }

        if (! $weekly) {
            throw \Illuminate\Validation\ValidationException::withMessages(['custom_availability' => 'Add at least one available time, or switch back to your default availability.']);
        }

        $overrides = [];
        foreach ($in['overrides'] ?? [] as $o) {
            if (empty($o['is_unavailable']) && (empty($o['start']) || empty($o['end']) || $o['end'] <= $o['start'])) {
                throw \Illuminate\Validation\ValidationException::withMessages(['custom_availability' => 'Custom hours need a valid start and end time.']);
            }
            $overrides[] = [
                'date' => $o['date'], 'is_unavailable' => (bool) $o['is_unavailable'],
                'start' => empty($o['is_unavailable']) ? $o['start'] : null, 'end' => empty($o['is_unavailable']) ? $o['end'] : null,
            ];
        }

        return ['weekly' => $weekly, 'overrides' => $overrides];
    }

    private function uniqueSlug(Request $request, string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug($source) ?: 'meeting';
        $slug = $base;
        $i = 2;

        while ($request->user()->eventTypes()->where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }

    private function authorizeOwner(Request $request, EventType $eventType): void
    {
        abort_unless($eventType->user_id === $request->user()->id, 403, 'This event type belongs to another user.');
    }

    /** @return array<string, mixed> */
    private function present(EventType $e): array
    {
        return [
            'id' => $e->id,
            'name' => $e->name,
            'slug' => $e->slug,
            'description' => $e->description,
            'duration_minutes' => $e->duration_minutes,
            'color' => $e->color,
            'locations' => $e->locations,
            'location_details' => $e->location_details ?? [],
            'buffer_before' => $e->buffer_before,
            'buffer_after' => $e->buffer_after,
            'min_notice_minutes' => $e->min_notice_minutes,
            'max_days_ahead' => $e->max_days_ahead,
            'slot_interval' => $e->slot_interval,
            'daily_limit' => $e->daily_limit,
            'weekly_limit' => $e->weekly_limit,
            'is_active' => $e->is_active,
            'kind' => $e->kind,
            'host_ids' => $e->isRoundRobin() ? $e->hosts()->pluck('users.id')->all() : [],
            'questions' => $e->questions ?? [],
            'custom_availability' => $e->custom_availability,
            'booking_url' => $e->bookingUrl(),
        ];
    }
}
