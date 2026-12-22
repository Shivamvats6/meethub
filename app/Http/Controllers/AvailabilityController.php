<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AvailabilityController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        $weekly = array_fill(0, 7, []);
        foreach ($user->availabilityRules()->orderBy('day_of_week')->orderBy('start_time')->get() as $r) {
            $weekly[(int) $r->day_of_week][] = ['start' => $r->start_time, 'end' => $r->end_time];
        }

        $today = now($user->timezone ?: 'UTC')->toDateString();

        $overrides = $user->dateOverrides()->where('date', '>=', $today)->orderBy('date')->get()
            ->map(fn ($o) => [
                'date' => substr((string) $o->date, 0, 10),
                'is_unavailable' => $o->is_unavailable,
                'start' => $o->start_time,
                'end' => $o->end_time,
            ])->values();

        return response()->json([
            'timezone' => $user->timezone ?: 'UTC',
            'weekly' => $weekly,
            'overrides' => $overrides,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        \App\Support\Tz::fix($request);
        $data = $request->validate([
            'timezone' => ['required', 'string', new \App\Rules\AnyTimezone],
            'weekly' => 'required|array',
            'weekly.*' => 'nullable|array',
            'weekly.*.*.start' => 'required|date_format:H:i',
            'weekly.*.*.end' => 'required|date_format:H:i',
            'overrides' => 'nullable|array|max:366',
            'overrides.*.date' => 'required|date_format:Y-m-d',
            'overrides.*.is_unavailable' => 'required|boolean',
            'overrides.*.start' => 'nullable|date_format:H:i',
            'overrides.*.end' => 'nullable|date_format:H:i',
        ]);

        $rows = [];

        foreach ($data['weekly'] as $day => $intervals) {
            $day = (int) $day;
            if ($day < 0 || $day > 6) {
                throw ValidationException::withMessages(['weekly' => 'Invalid day of week.']);
            }

            $intervals = array_values($intervals ?? []);
            usort($intervals, fn ($a, $b) => strcmp($a['start'], $b['start']));

            $previousEnd = null;
            foreach ($intervals as $i) {
                if ($i['end'] <= $i['start']) {
                    throw ValidationException::withMessages(['weekly' => 'End time must be after start time.']);
                }
                if ($previousEnd !== null && $i['start'] < $previousEnd) {
                    throw ValidationException::withMessages(['weekly' => 'Time ranges on the same day cannot overlap.']);
                }
                $previousEnd = $i['end'];
                $rows[] = ['day_of_week' => $day, 'start_time' => $i['start'], 'end_time' => $i['end']];
            }
        }

        $overrideRows = [];
        foreach ($data['overrides'] ?? [] as $o) {
            if (! $o['is_unavailable']) {
                if (empty($o['start']) || empty($o['end']) || $o['end'] <= $o['start']) {
                    throw ValidationException::withMessages(['overrides' => 'Custom hours need a valid start and end time.']);
                }
            }
            $overrideRows[] = [
                'date' => $o['date'],
                'is_unavailable' => (bool) $o['is_unavailable'],
                'start_time' => $o['is_unavailable'] ? null : $o['start'],
                'end_time' => $o['is_unavailable'] ? null : $o['end'],
            ];
        }

        $user = $request->user();

        DB::transaction(function () use ($user, $data, $rows, $overrideRows) {
            $user->update(['timezone' => $data['timezone']]);

            $user->availabilityRules()->delete();
            foreach ($rows as $row) {
                $user->availabilityRules()->create($row);
            }

            // Replace overrides from today onwards; past ones are kept as history.
            $today = now($data['timezone'])->toDateString();
            $user->dateOverrides()->where('date', '>=', $today)->delete();
            foreach ($overrideRows as $row) {
                if ($row['date'] >= $today) {
                    $user->dateOverrides()->create($row);
                }
            }
        });

        return $this->show($request);
    }
}
