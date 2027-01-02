<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Contact;
use App\Models\Invoice;
use App\Models\InvoicePayment;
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
    public static function rows(User $user, Carbon $from, Carbon $to, array $filters = []): array
    {
        return Booking::query()
            ->when(! $user->isAdmin(), fn ($q) => $q->where('host_id', $user->id))
            ->when(! empty($filters['event_type_id']), fn ($q) => $q->where('event_type_id', (int) $filters['event_type_id']))
            ->when(! empty($filters['host_id']) && $user->isAdmin(), fn ($q) => $q->where('host_id', (int) $filters['host_id']))
            ->when(! empty($filters['provider']), fn ($q) => $q->where('meeting_provider', (string) $filters['provider']))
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
        [$from, $to, $days, $ahead] = $this->range($request, $tz);
        $filters = $request->only(['event_type_id', 'host_id', 'provider']);
        $now = time();

        $prevTo = $from->copy()->subSecond();
        $prevFrom = $from->copy()->subDays($days);

        $rows = self::rows($user, $from, $to, $filters);
        $prev = Stats::summarize(self::rows($user, $prevFrom, $prevTo, $filters), $now);
        $cur = Stats::summarize($rows, $now);
        // The % change compares like with like: only the past part of the window against the period before it.
        $endToday = Carbon::now($tz)->endOfDay()->timestamp;
        $curPast = Stats::summarize(array_values(array_filter($rows, fn ($r) => $r['starts'] <= $endToday)), $now);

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
            'ahead' => $ahead,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'summary' => $cur,
            'previous' => $prev,
            'change' => [
                'total' => Stats::pctChange($curPast['total'], $prev['total']),
                'completed' => Stats::pctChange($curPast['completed'], $prev['completed']),
            ],
            'series' => Stats::dailySeries($rows, $tz, $from->toDateString(), $days + $ahead),
            'busiest' => $this->busiest($rows, $tz),
            'by_event_type' => $byEvent,
            'by_host' => $byHost,
            'by_provider' => $byProvider,
            'by_source' => $bySource,
            'leads' => $leads,
            'contacts' => [
                'total' => Contact::count(),
                'new' => Contact::where('created_at', '>=', $from->copy()->utc())->where('created_at', '<=', $to->copy()->utc())->count(),
                'by_status' => Contact::selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status'),
                'by_source' => Contact::selectRaw('source, count(*) as c')->groupBy('source')->orderByDesc('c')->pluck('c', 'source'),
            ],
            'revenue' => $user->isAdmin() ? $this->revenue($from, $to) : null,
            'filter_options' => [
                'events' => EventType::orderBy('name')->get(['id', 'name'])->map(fn ($e) => ['value' => (string) $e->id, 'label' => $e->name])->values(),
                'hosts' => $user->isAdmin() ? User::orderBy('name')->get(['id', 'name'])->map(fn ($u) => ['value' => (string) $u->id, 'label' => $u->name])->values() : [],
            ],
        ]);
    }

    /** Bookings in the chosen range as a CSV (same filters as the page). */
    public function export(Request $request): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $user = $request->user();
        $tz = $user->timezone ?: 'UTC';
        [$from, $to] = $this->range($request, $tz);
        $filters = $request->only(['event_type_id', 'host_id', 'provider']);
        $events = EventType::pluck('name', 'id');
        $hosts = User::pluck('name', 'id');

        return response()->streamDownload(function () use ($user, $from, $to, $filters, $events, $hosts, $tz) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Date', 'Start', 'End', 'Timezone', 'Event', 'Host', 'Invitee', 'Email', 'Status', 'Meeting app', 'Source', 'Guests']);

            Booking::query()
                ->when(! $user->isAdmin(), fn ($q) => $q->where('host_id', $user->id))
                ->when(! empty($filters['event_type_id']), fn ($q) => $q->where('event_type_id', (int) $filters['event_type_id']))
                ->when(! empty($filters['host_id']) && $user->isAdmin(), fn ($q) => $q->where('host_id', (int) $filters['host_id']))
                ->when(! empty($filters['provider']), fn ($q) => $q->where('meeting_provider', (string) $filters['provider']))
                ->where('starts_at', '>=', $from->copy()->utc())->where('starts_at', '<=', $to->copy()->utc())
                ->orderBy('starts_at')->chunk(200, function ($rows) use ($out, $events, $hosts, $tz) {
                    foreach ($rows as $b) {
                        $st = $b->starts_at->copy()->setTimezone($tz);
                        $en = $b->ends_at->copy()->setTimezone($tz);
                        fputcsv($out, array_map(fn ($v) => is_string($v) && $v !== '' && in_array($v[0], ['=', '+', '-', '@'], true) ? "'".$v : $v, [
                            $st->toDateString(), $st->format('H:i'), $en->format('H:i'), $tz, $events[$b->event_type_id] ?? '', $hosts[$b->host_id] ?? '',
                            $b->invitee_name, $b->invitee_email, $b->status, $b->meeting_provider, $b->utm_source ?: 'direct', implode('; ', $b->guests ?? []),
                        ]));
                    }
                });

            fclose($out);
        }, 'bookings-report-'.date('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }

    /** @return array{0: Carbon, 1: Carbon, 2: int, 3: int} from, to, number of past days, extra upcoming days */
    private function range(Request $request, string $tz): array
    {
        $f = $request->query('from');
        $t = $request->query('to');

        if ($f && $t && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $f) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $t)) {
            $from = Carbon::parse($f, $tz)->startOfDay();
            $to = Carbon::parse($t, $tz)->endOfDay();

            if ($to->lt($from)) {
                [$from, $to] = [$to->copy()->startOfDay(), $from->copy()->endOfDay()];
            }
            // Cap at 2 years so a stray date can't make the page crawl.
            if ($from->diffInDays($to) > 730) {
                $from = $to->copy()->subDays(730)->startOfDay();
            }

            return [$from, $to, max(1, (int) $from->diffInDays($to) + 1), 0];
        }

        $days = max(1, min(730, (int) $request->query('days', 30)));

        // "Last N days" also includes the next 30 days, so meetings that are booked but still upcoming are counted.
        return [Carbon::now($tz)->subDays($days - 1)->startOfDay(), Carbon::now($tz)->addDays(30)->endOfDay(), $days, 30];
    }

    /** Money report per currency: invoiced in range, collected in range, outstanding now, GST collected. @return array<string, mixed> */
    private function revenue(Carbon $from, Carbon $to): array
    {
        $inv = Invoice::query()->where('status', '!=', 'void')->where('status', '!=', 'draft')
            ->whereDate('issue_date', '>=', $from->toDateString())->whereDate('issue_date', '<=', $to->toDateString())
            ->withSum('payments', 'amount')->get();

        $cur = [];
        foreach ($inv as $i) {
            $c = &$cur[$i->currency];
            $c ??= ['currency' => $i->currency, 'invoiced' => 0.0, 'collected' => 0.0, 'outstanding' => 0.0, 'tax' => 0.0, 'count' => 0];
            $c['invoiced'] += $i->total;
            $c['outstanding'] += $i->balance();
            $c['tax'] += $i->tax_amount;
            $c['count']++;
            unset($c);
        }

        $paid = InvoicePayment::join('invoices', 'invoices.id', '=', 'invoice_payments.invoice_id')->where('invoices.status', '!=', 'void')
            ->where('invoice_payments.paid_on', '>=', $from->toDateString())->where('invoice_payments.paid_on', '<=', $to->toDateString())
            ->selectRaw('invoices.currency as currency, sum(invoice_payments.amount) as total')->groupBy('invoices.currency')->pluck('total', 'currency');

        foreach ($paid as $k => $v) {
            $cur[$k] ??= ['currency' => $k, 'invoiced' => 0.0, 'collected' => 0.0, 'outstanding' => 0.0, 'tax' => 0.0, 'count' => 0];
            $cur[$k]['collected'] = (float) $v;
        }

        $top = $inv->groupBy('client_name')->map(fn ($g, $name) => ['label' => $name, 'value' => round($g->sum('total'), 2), 'currency' => $g->first()->currency])
            ->sortByDesc('value')->values()->take(6);

        $status = Invoice::query()->whereDate('issue_date', '>=', $from->toDateString())->whereDate('issue_date', '<=', $to->toDateString())
            ->selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status');

        return [
            'currencies' => array_map(fn ($c) => array_map(fn ($v) => is_float($v) ? round($v, 2) : $v, $c), array_values($cur)),
            'top_clients' => $top,
            'by_status' => $status,
            'contracts_signed' => \App\Models\Contract::where('status', 'signed')->where('signed_at', '>=', $from->copy()->utc())->where('signed_at', '<=', $to->copy()->utc())->count(),
        ];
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
