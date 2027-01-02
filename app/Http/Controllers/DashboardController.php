<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\RoutingSubmission;
use App\Support\Stats;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Real numbers for the home screen. */
class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $tz = $user->timezone ?: 'UTC';
        $now = time();
        $range = in_array($request->query('range'), ['week', 'month', 'year'], true) ? $request->query('range') : 'week';

        // Stat cards: last 7 days vs the 7 days before, with a 7-point sparkline.
        $to = Carbon::now($tz)->endOfDay();
        $from = Carbon::now($tz)->subDays(6)->startOfDay();
        $curRows = AnalyticsController::rows($user, $from, $to);
        $prevRows = AnalyticsController::rows($user, $from->copy()->subDays(7), $from->copy()->subSecond());
        $cur = Stats::summarize($curRows, $now);
        $prev = Stats::summarize($prevRows, $now);
        $spark = array_column(Stats::dailySeries($curRows, $tz, $from->toDateString(), 7), 'count');

        $stats = [
            ['label' => 'Total Bookings', 'value' => (string) $cur['total'], 'delta' => Stats::pctChange($cur['total'], $prev['total']), 'good_when' => 'up', 'spark' => $spark],
            ['label' => 'Completed Meetings', 'value' => (string) $cur['completed'], 'delta' => Stats::pctChange($cur['completed'], $prev['completed']), 'good_when' => 'up', 'spark' => $spark],
            ['label' => 'Cancellation Rate', 'value' => $cur['cancel_rate'].'%', 'delta' => round($cur['cancel_rate'] - $prev['cancel_rate'], 1), 'good_when' => 'down', 'spark' => $spark],
            ['label' => 'Completion Rate', 'value' => $cur['completion_rate'].'%', 'delta' => round($cur['completion_rate'] - $prev['completion_rate'], 1), 'good_when' => 'up', 'spark' => $spark],
        ];

        // Bar chart for the selected range.
        $nowLocal = Carbon::now($tz);
        if ($range === 'week') {
            $start = $nowLocal->copy()->startOfWeek(Carbon::MONDAY)->startOfDay();
            $end = $start->copy()->addDays(6)->endOfDay();
            $series = Stats::dailySeries(AnalyticsController::rows($user, $start, $end), $tz, $start->toDateString(), 7);
            $chart = array_map(fn ($d) => ['label' => Carbon::parse($d['date'])->format('D'), 'sub' => Carbon::parse($d['date'])->format('M j'), 'n' => $d['count']], $series);
            $rangeLabel = $start->format('M j, Y').' – '.$end->format('M j, Y');
            [$prevStart, $prevEnd] = [$start->copy()->subWeek(), $start->copy()->subSecond()];
        } elseif ($range === 'month') {
            $start = $nowLocal->copy()->startOfMonth();
            $end = $nowLocal->copy()->endOfMonth();
            $series = Stats::dailySeries(AnalyticsController::rows($user, $start, $end), $tz, $start->toDateString(), $start->daysInMonth);
            $chart = array_map(fn ($d) => ['label' => Carbon::parse($d['date'])->format('j'), 'sub' => Carbon::parse($d['date'])->format('M j'), 'n' => $d['count']], $series);
            $rangeLabel = $start->format('F Y');
            [$prevStart, $prevEnd] = [$start->copy()->subMonthNoOverflow(), $start->copy()->subSecond()];
        } else {
            $start = $nowLocal->copy()->startOfYear();
            $end = $nowLocal->copy()->endOfYear();
            $rows = AnalyticsController::rows($user, $start, $end);
            $months = array_fill(1, 12, 0);
            foreach ($rows as $r) {
                if ($r['status'] !== 'cancelled') {
                    $months[(int) Carbon::createFromTimestamp($r['starts'], $tz)->format('n')]++;
                }
            }
            $chart = [];
            foreach ($months as $m => $n) {
                $chart[] = ['label' => Carbon::create(2000, $m, 1)->format('M'), 'sub' => Carbon::create(2000, $m, 1)->format('F').' '.$start->year, 'n' => $n];
            }
            $rangeLabel = (string) $start->year;
            [$prevStart, $prevEnd] = [$start->copy()->subYear(), $start->copy()->subSecond()];
        }

        $chartTotal = array_sum(array_column($chart, 'n'));
        $prevTotal = count(array_filter(AnalyticsController::rows($user, $prevStart, $prevEnd), fn ($r) => $r['status'] !== 'cancelled'));

        // Today's meetings in the user's timezone.
        $dayStart = Carbon::now($tz)->startOfDay()->utc();
        $dayEnd = Carbon::now($tz)->endOfDay()->utc();
        $today = Booking::with(['eventType:id,name,duration_minutes', 'host:id,name'])
            ->when(! $user->isAdmin(), fn ($q) => $q->where('host_id', $user->id))
            ->where('status', 'confirmed')->whereBetween('starts_at', [$dayStart, $dayEnd])->orderBy('starts_at')->get()
            ->map(fn (Booking $b) => [
                'id' => $b->id,
                'starts_at' => $b->starts_at->toIso8601String(),
                'ends_at' => $b->ends_at->toIso8601String(),
                'invitee_name' => $b->invitee_name,
                'event' => $b->eventType?->name,
                'duration' => $b->eventType?->duration_minutes,
                'provider' => $b->meeting_provider,
                'host' => $b->host?->name,
            ]);

        return response()->json([
            'range' => $range,
            'range_label' => $rangeLabel,
            'stats' => $stats,
            'chart' => $chart,
            'chart_total' => $chartTotal,
            'chart_prev_total' => $prevTotal,
            'today' => $today,
            'activity' => $this->activity($user),
            'connected' => $user->integrations()->pluck('provider')->all(),
        ]);
    }

    /** @return array<int, array{title:string,sub:string,at:string,kind:string}> */
    private function activity($user): array
    {
        $scope = fn ($q) => $q->when(! $user->isAdmin(), fn ($w) => $w->where('host_id', $user->id));
        $items = [];

        $scope(Booking::with(['eventType:id,name']))->orderByDesc('created_at')->limit(8)->get()->each(function (Booking $b) use (&$items) {
            $items[] = ['title' => 'New booking received', 'sub' => $b->invitee_name.' booked '.($b->eventType?->name ?? 'a meeting'), 'at' => $b->created_at, 'kind' => 'booking', 'booking' => $b->id];
        });

        $scope(Booking::with(['eventType:id,name']))->where('status', 'cancelled')->orderByDesc('updated_at')->limit(5)->get()->each(function (Booking $b) use (&$items) {
            $items[] = ['title' => 'Meeting cancelled', 'sub' => $b->invitee_name.' – '.($b->eventType?->name ?? 'meeting'), 'at' => $b->updated_at, 'kind' => 'cancel', 'booking' => $b->id];
        });

        $scope(Booking::with(['eventType:id,name']))->where('reschedule_count', '>', 0)->orderByDesc('updated_at')->limit(5)->get()->each(function (Booking $b) use (&$items) {
            $items[] = ['title' => 'Meeting rescheduled', 'sub' => $b->invitee_name.' moved '.($b->eventType?->name ?? 'a meeting'), 'at' => $b->updated_at, 'kind' => 'resched', 'booking' => $b->id];
        });

        if ($user->isAdmin()) {
            RoutingSubmission::with('form:id,name')->orderByDesc('created_at')->limit(5)->get()->each(function ($s) use (&$items) {
                $items[] = ['title' => $s->qualified ? 'Qualified lead' : 'Lead not a fit', 'sub' => ($s->name ?: $s->email ?: 'Someone').' via '.($s->form?->name ?? 'a form'), 'at' => $s->created_at, 'kind' => 'lead'];
            });
        }

        \App\Models\Contract::where('status', 'signed')->orderByDesc('signed_at')->limit(5)->get()->each(function ($c) use (&$items) {
            $items[] = ['title' => 'Contract signed', 'sub' => $c->title.' signed by '.$c->signature_name, 'at' => $c->signed_at, 'kind' => 'contract'];
        });

        \App\Models\Invoice::orderByDesc('created_at')->limit(5)->get()->each(function ($i) use (&$items) {
            $items[] = ['title' => $i->status === 'paid' ? 'Invoice paid' : 'Invoice created', 'sub' => $i->number.' for '.$i->client_name, 'at' => $i->status === 'paid' && $i->paid_at ? $i->paid_at : $i->created_at, 'kind' => 'invoice'];
        });

        $rank = ['resched' => 3, 'cancel' => 2, 'booking' => 1];
        usort($items, fn ($a, $b) => ($b['at'] <=> $a['at']) ?: (($rank[$b['kind']] ?? 0) <=> ($rank[$a['kind']] ?? 0)));

        // One line per meeting: a booking that was later rescheduled or cancelled shows only that latest event,
        // not "New booking" and "Rescheduled" side by side for the same meeting.
        $seen = [];
        $items = array_values(array_filter($items, function ($i) use (&$seen) {
            if (! isset($i['booking'])) {
                return true;
            }

            return ! isset($seen[$i['booking']]) && ($seen[$i['booking']] = true);
        }));

        return array_map(fn ($i) => ['title' => $i['title'], 'sub' => $i['sub'], 'at' => $i['at']->toIso8601String(), 'kind' => $i['kind']], array_slice($items, 0, 8));
    }
}
