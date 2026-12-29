<?php

namespace App\Http\Controllers;

use App\Models\EventType;
use App\Models\RoutingForm;
use App\Models\RoutingSubmission;
use App\Support\FormSchema;
use App\Support\RoutingEngine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Admin: build routing forms (lead qualification) and see the leads they collected. */
class RoutingFormController extends Controller
{
    public function index(): JsonResponse
    {
        $forms = RoutingForm::withCount('submissions')->orderByDesc('created_at')->get()->map(fn ($f) => $this->present($f));

        $events = EventType::with('user:id,name,slug')->where('is_active', true)->orderBy('name')->get()
            ->map(fn ($e) => ['id' => $e->id, 'name' => $e->name.($e->isRoundRobin() ? ' (team)' : ' · '.$e->user->name)]);

        return response()->json(['forms' => $forms, 'event_types' => $events, 'operators' => RoutingEngine::OPERATORS]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? $data['name']);

        return response()->json(['form' => $this->present(RoutingForm::create($data)->loadCount('submissions'))], 201);
    }

    public function update(Request $request, RoutingForm $form): JsonResponse
    {
        $data = $this->validated($request);

        if (! empty($data['slug']) && $data['slug'] !== $form->slug) {
            $data['slug'] = $this->uniqueSlug($data['slug'], $form->id);
        } else {
            unset($data['slug']);
        }

        $form->update($data);

        return response()->json(['form' => $this->present($form->loadCount('submissions'))]);
    }

    public function destroy(RoutingForm $form): JsonResponse
    {
        $form->delete();

        return response()->json(['ok' => true]);
    }

    /** Leads: every submission, newest first (optionally for one form). */
    public function submissions(Request $request): JsonResponse
    {
        $rows = RoutingSubmission::with(['form:id,name', 'booking:id,starts_at,status'])
            ->when($request->query('form'), fn ($q, $id) => $q->where('routing_form_id', $id))
            ->orderByDesc('created_at')->limit(2000)->get()
            ->map(fn (RoutingSubmission $s) => [
                'id' => $s->id,
                'form' => $s->form?->name,
                'name' => $s->name,
                'email' => $s->email,
                'answers' => $s->answers,
                'outcome' => $s->outcome,
                'outcome_label' => $s->outcome_label,
                'qualified' => $s->qualified,
                'booked' => (bool) $s->booking_id,
                'booking_status' => $s->booking?->status,
                'created_at' => $s->created_at->toIso8601String(),
            ]);

        return response()->json(['submissions' => $rows]);
    }

    /** CSV of leads (optionally one form / a date range). */
    public function exportLeads(Request $request): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        return response()->streamDownload(function () use ($request) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Date', 'Form', 'Name', 'Email', 'Result', 'Booked', 'Outcome', 'Answers']);

            RoutingSubmission::with('form:id,name')
                ->when($request->query('form'), fn ($q, $id) => $q->where('routing_form_id', $id))
                ->when($request->query('from'), fn ($q, $d) => $q->whereDate('created_at', '>=', $d))
                ->when($request->query('to'), fn ($q, $d) => $q->whereDate('created_at', '<=', $d))
                ->orderBy('id')->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $s) {
                        $answers = collect($s->answers ?? [])->map(fn ($a) => ($a['label'] ?? '').': '.(is_array($a['value'] ?? null) ? implode(', ', $a['value']) : ($a['value'] ?? '')))->implode('; ');
                        fputcsv($out, array_map(fn ($v) => is_string($v) && $v !== '' && in_array($v[0], ['=', '+', '-', '@'], true) ? "'".$v : $v, [
                            $s->created_at->toDateTimeString(), $s->form?->name, $s->name, $s->email, $s->qualified ? 'Qualified' : 'Not a fit',
                            $s->booking_id ? 'Yes' : 'No', $s->outcome_label, $answers,
                        ]));
                    }
                });

            fclose($out);
        }, 'leads-'.date('Y-m-d').'.csv', ['Content-Type' => 'text/csv']);
    }

    /**
     * Import leads from a CSV (rows parsed in the browser) into one form. The "answers" column may hold
     * "Question: answer; Question: answer"; those become the lead's answers. Every lead with an email also becomes a contact.
     */
    public function importLeads(Request $request): JsonResponse
    {
        $req = $request->validate([
            'form_id' => 'required|integer|exists:routing_forms,id',
            'rows' => 'required|array|min:1|max:3000',
            'rows.*' => 'array',
            'mode' => 'required|in:skip,update',
        ]);

        $created = $skipped = $updated = 0;
        $errors = [];
        $seen = [];

        foreach ($req['rows'] as $n => $row) {
            $line = $n + 2;
            $email = mb_strtolower(trim((string) ($row['email'] ?? '')));
            $name = trim((string) ($row['name'] ?? ''));

            if ($email === '' && $name === '') {
                $errors[] = ['line' => $line, 'message' => 'Needs at least a name or an email'];

                continue;
            }
            if ($email !== '' && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = ['line' => $line, 'message' => "Invalid email ({$email})"];

                continue;
            }

            $key = $email ?: mb_strtolower($name);
            if (isset($seen[$key])) {
                $skipped++;

                continue;
            }
            $seen[$key] = true;

            $answers = [];
            foreach (preg_split('/\s*;\s*/', (string) ($row['answers'] ?? '')) ?: [] as $i => $chunk) {
                if (trim($chunk) === '') {
                    continue;
                }
                [$label, $value] = array_pad(explode(':', $chunk, 2), 2, '');
                $answers[] = ['id' => 'imp'.$i, 'label' => mb_substr(trim($label), 0, 120) ?: 'Note', 'value' => trim($value) !== '' ? trim($value) : trim($label)];
            }

            $q = mb_strtolower(trim((string) ($row['qualified'] ?? '')));
            $qualified = in_array($q, ['1', 'yes', 'y', 'true', 'qualified'], true);
            $existing = $email !== '' ? RoutingSubmission::where('routing_form_id', $req['form_id'])->where('email', $email)->first() : null;

            $fields = [
                'name' => $name !== '' ? mb_substr($name, 0, 190) : null, 'email' => $email ?: null, 'answers' => $answers,
                'outcome' => 'message', 'outcome_label' => ($v = trim((string) ($row['result'] ?? ''))) !== '' ? mb_substr($v, 0, 190) : 'Imported', 'qualified' => $qualified,
            ];

            if ($existing) {
                if ($req['mode'] === 'skip') {
                    $skipped++;

                    continue;
                }
                $existing->update($fields);
                $updated++;

                continue;
            }

            $sub = RoutingSubmission::create($fields + ['routing_form_id' => $req['form_id']]);
            if (! empty($row['date']) && ($t = strtotime((string) $row['date']))) {
                $sub->forceFill(['created_at' => date('Y-m-d H:i:s', $t)])->save();
            }
            if ($email !== '') {
                app(\App\Services\ContactService::class)->fromSubmission($sub);
            }
            $created++;
        }

        return response()->json(['created' => $created, 'updated' => $updated, 'skipped' => $skipped, 'errors' => array_slice($errors, 0, 50), 'error_count' => count($errors)]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'slug' => ['nullable', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'max:80'],
            'description' => 'nullable|string|max:1000',
            'fields' => 'required|array|min:1|max:20',
            'rules' => 'nullable|array|max:30',
            'fallback' => 'nullable|array',
            'is_active' => 'boolean',
        ]);

        $fields = FormSchema::normalize($data['fields']);
        abort_if(count($fields) === 0, 422, 'Add at least one question with a label.');
        $ids = array_column($fields, 'id');

        $rules = [];
        foreach ($data['rules'] ?? [] as $r) {
            $action = $this->action($r['action'] ?? null);
            if (! is_array($r) || ! $action || ! in_array($r['field_id'] ?? '', $ids, true) || ! in_array($r['operator'] ?? '', RoutingEngine::OPERATORS, true)) {
                continue;
            }
            $rules[] = ['field_id' => $r['field_id'], 'operator' => $r['operator'], 'value' => (string) ($r['value'] ?? ''), 'action' => $action];
        }

        $data['fields'] = $fields;
        $data['rules'] = $rules;
        $data['fallback'] = $this->action($data['fallback'] ?? null) ?: ['type' => 'message', 'message' => 'Thanks! We will be in touch.'];

        return $data;
    }

    /** @return array<string, mixed>|null */
    private function action($a): ?array
    {
        if (! is_array($a)) {
            return null;
        }

        return match ($a['type'] ?? '') {
            'event_type' => isset($a['event_type_id']) && EventType::whereKey($a['event_type_id'])->exists()
                ? ['type' => 'event_type', 'event_type_id' => (int) $a['event_type_id']] : null,
            'message' => ['type' => 'message', 'message' => mb_substr(trim((string) ($a['message'] ?? '')) ?: 'Thanks for your interest.', 0, 1000)],
            'redirect' => preg_match('#^https?://#i', (string) ($a['url'] ?? '')) ? ['type' => 'redirect', 'url' => mb_substr($a['url'], 0, 500)] : null,
            default => null,
        };
    }

    private function uniqueSlug(string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug($source) ?: 'form';
        $slug = $base;
        $i = 2;

        while (RoutingForm::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }

    /** @return array<string, mixed> */
    private function present(RoutingForm $f): array
    {
        return [
            'id' => $f->id,
            'name' => $f->name,
            'slug' => $f->slug,
            'description' => $f->description,
            'fields' => $f->fields,
            'rules' => $f->rules ?? [],
            'fallback' => $f->fallback,
            'is_active' => $f->is_active,
            'submissions_count' => $f->submissions_count ?? 0,
            'public_url' => url('/r/'.$f->slug),
        ];
    }
}
