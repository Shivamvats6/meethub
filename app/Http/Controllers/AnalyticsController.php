<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Contact;
use App\Models\EventType;
use App\Models\RoutingSubmission;
use App\Models\User;
use App\Support\Stats;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Analytics page: admins see the whole team, members see their own bookings. */
class AnalyticsController extends Controller
{
    /**
     * Bookings starting inside [from, to] as plain rows for Stats.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function rows(User $user, Carbon $from, Carbon $to): array
    {
        return Booking::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('host_id', $user->id))
            ->where('starts_at', '>=', $from->copy()->utc())
            ->where('starts_at', '<=', $to->copy()->utc())
            ->limit(50000)
            ->get(['id', 'starts_at', 'ends_at', 'status', 'event_type_id', 'host_id', 'meeting_provider', 'utm_source'])
            ->map(fn (Booking $b) => [
                'status' => $b->status,
                'starts' => $b->starts_at->timestamp,
                'ends' => $b->ends_at->timestamp,
                'event_type_id' => $b->event_type_id,
                'host_id' => $b->host_id,
                'provider' => $b->meeting_provider,
                'source' => $b->utm_source,
            ])->all();
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $tz = $user->timezone ?: 'UTC';
        $days = max(7, min(365, (int) $request->query('days', 30)));
        $now = time();

        $to = Carbon::now($tz)->endOfDay();
        $from = Carbon::now($tz)->subDays($days - 1)->startOfDay();
        $prevTo = $from->copy()->subSecond();
        $prevFrom = $from->copy()->subDays($days);

        $rows = self::rows($user, $from, $to);
        $prev = Stats::summarize(self::rows($user, $prevFrom, $prevTo), $now);
        $cur = Stats::summarize($rows, $now);

        $active = array_values(array_filter($rows, fn ($r) => $r['status'] !== 'cancelled'));

        $count = function (callable $key) use ($active) {
            $out = [];
            foreach ($active as $r) {
                $k = $key($r);
                $out[$k] = ($out[$k] ?? 0) + 1;
            }
            arsort($out);

            return $out;
        };

        $eventNames = EventType::pluck('name', 'id');
        $hostNames = User::pluck('name', 'id');

        $byEvent = collect($count(fn ($r) => $r['event_type_id']))->map(fn ($n, $id) => ['label' => $eventNames[$id] ?? 'Deleted event', 'value' => $n])->values();
        $byHost = $user->isAdmin() ? collect($count(fn ($r) => $r['host_id']))->map(fn ($n, $id) => ['label' => $hostNames[$id] ?? 'Unknown', 'value' => $n])->values() : collect();
        $byProvider = collect($count(fn ($r) => $r['provider']))->map(fn ($n, $p) => ['label' => $p, 'value' => $n])->values();
        $bySource = collect($count(fn ($r) => $r['source'] ?: 'direct'))->map(fn ($n, $s) => ['label' => $s, 'value' => $n])->values()->take(8);

        $leads = null;
        if ($user->isAdmin()) {
            $subs = RoutingSubmission::with('form:id,name')->where('created_at', '>=', $from->copy()->utc())->where('created_at', '<=', $to->copy()->utc())->get();
            $perForm = $subs->groupBy('routing_form_id')->map(fn ($g) => [
                'form' => $g->first()->form?->name ?? 'Deleted form',
                'total' => $g->count(),
                'qualified' => $g->where('qualified', true)->count(),
                'booked' => $g->whereNotNull('booking_id')->count(),
            ])->values();

            $leads = [
                'total' => $subs->count(),
                'qualified' => $subs->where('qualified', true)->count(),
                'booked' => $subs->whereNotNull('booking_id')->count(),
                'per_form' => $perForm,
            ];
        }

        return response()->json([
            'days' => $days,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'summary' => $cur,
            'previous' => $prev,
            'change' => [
                'total' => Stats::pctChange($cur['total'], $prev['total']),
                'completed' => Stats::pctChange($cur['completed'], $prev['completed']),
            ],
            'series' => Stats::dailySeries($rows, $tz, $from->toDateString(), $days),
            'busiest' => $this->busiest($rows, $tz),
            'by_event_type' => $byEvent,
            'by_host' => $byHost,
            'by_provider' => $byProvider,
            'by_source' => $bySource,
            'leads' => $leads,
            'contacts' => [
                'total' => Contact::count(),
                'new' => Contact::where('created_at', '>=', $from->copy()->utc())->count(),
                'by_status' => Contact::selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status'),
            ],
        ]);
    }

    /** @return array{weekday: ?string, hour: ?int, by_weekday: array<int,int>, by_hour: array<int,int>} */
    private function busiest(array $rows, string $tz): array
    {
        $b = Stats::busiest($rows, $tz);
        $names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        return [
            'weekday' => max($b['weekday']) > 0 ? $names[array_search(max($b['weekday']), $b['weekday'], true)] : null,
            'hour' => max($b['hour']) > 0 ? array_search(max($b['hour']), $b['hour'], true) : null,
            'by_weekday' => $b['weekday'],
            'by_hour' => $b['hour'],
        ];
    }
}
