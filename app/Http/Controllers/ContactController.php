<?php

namespace App\Http\Controllers;

use App\Models\Contact;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Contact management (CRM). Everyone on the team can see and edit contacts; only admins delete. */
class ContactController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $contacts = Contact::query()
            ->withCount('bookings')
            ->when($request->query('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('name', 'like', "%{$s}%")->orWhere('email', 'like', "%{$s}%")->orWhere('company', 'like', "%{$s}%")->orWhere('phone', 'like', "%{$s}%")->orWhere('website', 'like', "%{$s}%")))
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('tag'), fn ($q, $t) => $q->where('tags', 'like', '%"'.str_replace(['%', '"'], '', $t).'"%'))
            ->orderByDesc('last_activity_at')->orderByDesc('id')
            ->limit(3000)->get()
            ->map(fn (Contact $c) => $this->present($c));

        $counts = Contact::selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status');

        return response()->json(['contacts' => $contacts, 'statuses' => Contact::STATUSES, 'counts' => $counts]);
    }

    public function show(Contact $contact): JsonResponse
    {
        $bookings = $contact->bookings()->with(['eventType:id,name,color', 'host:id,name'])->orderByDesc('starts_at')->limit(50)->get()
            ->map(fn ($b) => [
                'id' => $b->id,
                'event' => $b->eventType?->name,
                'host' => $b->host?->name,
                'status' => $b->status,
                'provider' => $b->meeting_provider,
                'starts_at' => $b->starts_at->toIso8601String(),
                'answers' => $b->answers ?? [],
            ]);

        $leads = $contact->submissions()->with('form:id,name')->orderByDesc('created_at')->limit(20)->get()
            ->map(fn ($s) => [
                'id' => $s->id,
                'form' => $s->form?->name,
                'outcome' => $s->outcome,
                'outcome_label' => $s->outcome_label,
                'qualified' => $s->qualified,
                'answers' => $s->answers,
                'created_at' => $s->created_at->toIso8601String(),
            ]);

        $contracts = $contact->contracts()->orderByDesc('id')->limit(20)->get()
            ->map(fn ($c) => ['id' => $c->id, 'number' => $c->number(), 'title' => $c->title, 'status' => $c->status]);

        $invoices = $contact->invoices()->withSum('payments', 'amount')->orderByDesc('id')->limit(20)->get()
            ->map(fn ($i) => ['id' => $i->id, 'number' => $i->number, 'status' => $i->displayStatus(), 'total' => $i->total, 'currency' => $i->currency]);

        return response()->json(['contact' => $this->present($contact->loadCount('bookings')), 'bookings' => $bookings, 'leads' => $leads, 'contracts' => $contracts, 'invoices' => $invoices]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $data['email'] = mb_strtolower(trim($data['email']));

        if (Contact::where('email', $data['email'])->exists()) {
            return response()->json(['message' => 'A contact with this email already exists.'], 422);
        }

        $contact = Contact::create($data + ['source' => 'manual', 'last_activity_at' => now()]);

        return response()->json(['contact' => $this->present($contact)], 201);
    }

    public function update(Request $request, Contact $contact): JsonResponse
    {
        $data = $this->validated($request, $contact);
        $data['email'] = mb_strtolower(trim($data['email']));

        if (Contact::where('email', $data['email'])->where('id', '!=', $contact->id)->exists()) {
            return response()->json(['message' => 'Another contact already uses this email.'], 422);
        }

        $contact->update($data);

        return response()->json(['contact' => $this->present($contact->loadCount('bookings'))]);
    }

    public function destroy(Request $request, Contact $contact): JsonResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only administrators can delete contacts.');

        $contact->delete();

        return response()->json(['ok' => true]);
    }

    /**
     * CSV import. The browser parses the file and sends rows, so the same endpoint serves any column layout.
     * mode=skip leaves existing emails alone; mode=update fills in their blank fields and overwrites the rest.
     */
    public function import(Request $request): JsonResponse
    {
        $req = $request->validate([
            'rows' => 'required|array|min:1|max:3000',
            'rows.*' => 'array',
            'mode' => 'required|in:skip,update',
            'status' => ['nullable', Rule::in(Contact::STATUSES)],
            'tag' => 'nullable|string|max:40',
        ]);

        $created = $updated = $skipped = 0;
        $errors = [];
        $seen = [];

        foreach ($req['rows'] as $n => $row) {
            $line = $n + 2; // header is line 1
            $email = mb_strtolower(trim((string) ($row['email'] ?? '')));
            $name = trim((string) ($row['name'] ?? ''));

            if (! filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 190) {
                $errors[] = ['line' => $line, 'message' => 'Missing or invalid email'.($name ? " ({$name})" : '')];

                continue;
            }
            if (isset($seen[$email])) {
                $skipped++;

                continue;
            }
            $seen[$email] = true;

            $status = mb_strtolower(trim((string) ($row['status'] ?? '')));
            $status = in_array($status, Contact::STATUSES, true) ? $status : ($req['status'] ?? 'new');
            $tags = collect(preg_split('/[;,|]/', (string) ($row['tags'] ?? '')) ?: [])
                ->map(fn ($t) => trim(str_replace('"', '', (string) $t)))->filter()->when(! empty($req['tag']), fn ($c) => $c->push(trim(str_replace('"', '', $req['tag']))))
                ->unique()->take(20)->values()->all();

            $fields = [
                'name' => mb_substr($name !== '' ? $name : strstr($email, '@', true), 0, 150),
                'phone' => ($v = trim((string) ($row['phone'] ?? ''))) !== '' ? mb_substr($v, 0, 50) : null,
                'company' => ($v = trim((string) ($row['company'] ?? ''))) !== '' ? mb_substr($v, 0, 150) : null,
                'website' => ($v = trim((string) ($row['website'] ?? ''))) !== '' ? mb_substr($v, 0, 190) : null,
                'notes' => ($v = trim((string) ($row['notes'] ?? ''))) !== '' ? mb_substr($v, 0, 5000) : null,
            ];

            $existing = Contact::where('email', $email)->first();

            if ($existing) {
                if ($req['mode'] === 'skip') {
                    $skipped++;

                    continue;
                }
                $existing->update(array_filter($fields, fn ($v) => $v !== null) + [
                    'status' => ! empty($row['status']) ? $status : $existing->status,
                    'tags' => array_values(array_unique(array_merge($existing->tags ?? [], $tags))),
                ]);
                $updated++;

                continue;
            }

            Contact::create($fields + ['email' => $email, 'status' => $status, 'tags' => $tags, 'source' => 'import', 'last_activity_at' => now()]);
            $created++;
        }

        return response()->json(['created' => $created, 'updated' => $updated, 'skipped' => $skipped, 'errors' => array_slice($errors, 0, 50), 'error_count' => count($errors)]);
    }

    /** Change status / add a tag / delete for several contacts at once. */
    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => 'required|array|min:1|max:500',
            'ids.*' => 'integer',
            'action' => 'required|in:status,tag,delete',
            'value' => 'nullable|string|max:40',
        ]);

        $q = Contact::whereIn('id', $data['ids']);

        if ($data['action'] === 'delete') {
            abort_unless($request->user()->isAdmin(), 403, 'Only administrators can delete contacts.');

            return response()->json(['affected' => $q->delete()]);
        }

        abort_if(empty($data['value']), 422, 'Choose a value first.');

        if ($data['action'] === 'status') {
            abort_unless(in_array($data['value'], Contact::STATUSES, true), 422, 'Unknown status.');

            return response()->json(['affected' => $q->update(['status' => $data['value']])]);
        }

        $tag = trim(str_replace('"', '', $data['value']));
        $n = 0;
        foreach ($q->get() as $c) {
            $c->update(['tags' => array_values(array_unique(array_merge($c->tags ?? [], [$tag])))]);
            $n++;
        }

        return response()->json(['affected' => $n]);
    }

    public function export(): StreamedResponse
    {
        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Name', 'Email', 'Phone', 'Company', 'Website', 'Status', 'Tags', 'Source', 'Bookings', 'Last activity', 'Created']);

            Contact::withCount('bookings')->orderBy('id')->chunk(200, function ($rows) use ($out) {
                foreach ($rows as $c) {
                    fputcsv($out, array_map([$this, 'csvSafe'], [
                        $c->name, $c->email, $c->phone, $c->company, $c->website, $c->status, implode('; ', $c->tags ?? []), $c->source,
                        $c->bookings_count, $c->last_activity_at?->toDateTimeString(), $c->created_at->toDateTimeString(),
                    ]));
                }
            });

            fclose($out);
        }, 'contacts-'.date('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }

    /** Stops spreadsheet formula injection (=, +, -, @ at the start of a cell). */
    private function csvSafe($v)
    {
        return is_string($v) && $v !== '' && in_array($v[0], ['=', '+', '-', '@'], true) ? "'".$v : $v;
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Contact $contact = null): array
    {
        $data = $request->validate([
            'name' => 'required|string|max:150',
            'email' => 'required|email|max:190',
            'phone' => 'nullable|string|max:50',
            'company' => 'nullable|string|max:150',
            'website' => 'nullable|string|max:190',
            'status' => ['required', Rule::in(Contact::STATUSES)],
            'tags' => 'nullable|array|max:20',
            'tags.*' => 'string|max:40',
            'notes' => 'nullable|string|max:5000',
        ]);

        $data['tags'] = array_values(array_unique(array_filter(array_map(fn ($t) => trim(str_replace('"', '', $t)), $data['tags'] ?? []))));

        return $data;
    }

    /** @return array<string, mixed> */
    private function present(Contact $c): array
    {
        return [
            'id' => $c->id,
            'name' => $c->name,
            'email' => $c->email,
            'phone' => $c->phone,
            'company' => $c->company,
            'website' => $c->website,
            'status' => $c->status,
            'tags' => $c->tags ?? [],
            'notes' => $c->notes,
            'source' => $c->source,
            'bookings_count' => $c->bookings_count ?? 0,
            'last_activity_at' => $c->last_activity_at?->toIso8601String(),
            'created_at' => $c->created_at->toIso8601String(),
        ];
    }
}
