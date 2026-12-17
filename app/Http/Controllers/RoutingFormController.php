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
            ->orderByDesc('created_at')->limit(300)->get()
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
