<?php

namespace App\Http\Controllers;

use App\Models\EventType;
use App\Models\RoutingForm;
use App\Models\RoutingSubmission;
use App\Support\FormSchema;
use App\Support\RoutingEngine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Public routing form: visitor answers questions and is sent to the right meeting (or told it is not a fit). */
class RoutingPublicController extends Controller
{
    public function show(string $slug): JsonResponse
    {
        $form = RoutingForm::where('slug', $slug)->where('is_active', true)->firstOrFail();

        return response()->json(['form' => [
            'name' => $form->name,
            'description' => $form->description,
            'fields' => $form->fields,
        ]]);
    }

    public function submit(Request $request, string $slug): JsonResponse
    {
        $form = RoutingForm::where('slug', $slug)->where('is_active', true)->firstOrFail();

        [$answers, $errors] = FormSchema::validateAnswers($form->fields, (array) $request->input('answers', []));
        if ($errors) {
            throw ValidationException::withMessages(['answers' => array_values($errors)]);
        }

        $byId = [];
        foreach ($answers as $a) {
            $byId[$a['id']] = $a['value'];
        }

        $result = RoutingEngine::evaluate($form->rules ?? [], $form->fallback ?? ['type' => 'message', 'message' => 'Thanks!'], $byId);
        $action = $result['action'];

        [$name, $email] = $this->contact($form->fields, $answers);

        $response = ['type' => 'message', 'message' => 'Thanks! We will be in touch.'];
        $label = null;

        if (($action['type'] ?? '') === 'event_type') {
            $event = EventType::with('user')->where('is_active', true)->find($action['event_type_id'] ?? 0);

            if ($event) {
                $label = $event->name;
                $response = ['type' => 'event_type', 'event_name' => $event->name, 'path' => '/book/'.$event->user->slug.'/'.$event->slug];
            } else {
                $action = ['type' => 'message', 'message' => 'Thanks! We will be in touch.']; // target no longer bookable
            }
        }

        if (($action['type'] ?? '') === 'redirect') {
            $label = $action['url'];
            $response = ['type' => 'redirect', 'url' => $action['url']];
        } elseif (($action['type'] ?? '') === 'message') {
            $label = mb_substr($action['message'] ?? '', 0, 250);
            $response = ['type' => 'message', 'message' => $action['message'] ?? 'Thanks!'];
        }

        $submission = RoutingSubmission::create([
            'routing_form_id' => $form->id,
            'name' => $name,
            'email' => $email,
            'answers' => $answers,
            'outcome' => $response['type'],
            'outcome_label' => $label,
            'qualified' => $response['type'] !== 'message',
        ]);

        app(\App\Services\ContactService::class)->fromSubmission($submission);
        \App\Services\Notify::lead($submission);

        if ($response['type'] === 'event_type') {
            $response['path'] .= '?'.http_build_query(array_filter(['name' => $name, 'email' => $email, 'sub' => $submission->id]));
        }

        return response()->json($response);
    }

    /**
     * @param  array<int, array<string,mixed>>  $fields
     * @param  array<int, array<string,mixed>>  $answers
     * @return array{0: ?string, 1: ?string}
     */
    private function contact(array $fields, array $answers): array
    {
        $byId = [];
        foreach ($answers as $a) {
            $byId[$a['id']] = $a['value'];
        }

        $name = $email = null;
        foreach ($fields as $f) {
            $v = $byId[$f['id']] ?? null;
            if (! is_string($v) || $v === '') {
                continue;
            }
            if ($f['type'] === 'email' && ! $email) {
                $email = $v;
            } elseif ($f['type'] === 'text' && ! $name && preg_match('/\bname\b/i', $f['label'])) {
                $name = $v;
            }
        }

        return [$name, $email];
    }
}
