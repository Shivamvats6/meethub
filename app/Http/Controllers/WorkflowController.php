<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Workflow;
use App\Services\WorkflowRunner;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Admin: manage the automated emails (confirmations, reminders, follow-ups, no-show). */
class WorkflowController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'workflows' => Workflow::orderBy('trigger')->orderBy('offset_minutes')->get(),
            'triggers' => Workflow::TRIGGERS,
            'merge_tags' => WorkflowRunner::MERGE_TAGS,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        return response()->json(['workflow' => Workflow::create($this->validated($request))], 201);
    }

    public function update(Request $request, Workflow $workflow): JsonResponse
    {
        $workflow->update($this->validated($request));

        return response()->json(['workflow' => $workflow]);
    }

    public function destroy(Workflow $workflow): JsonResponse
    {
        $workflow->delete();

        return response()->json(['ok' => true]);
    }

    /** Sends the template to the logged-in admin using the next upcoming (or latest) booking as sample data. */
    public function test(Request $request, Workflow $workflow, WorkflowRunner $runner): JsonResponse
    {
        $booking = Booking::with(['eventType', 'host'])->orderByRaw("status = 'confirmed' desc")->orderByDesc('starts_at')->first();

        if (! $booking) {
            return response()->json(['message' => 'Create at least one booking first, so the test email has real data to show.'], 422);
        }

        if ($workflow->channel === 'sms') {
            $phone = (string) $request->input('phone', '');
            if ($phone === '') {
                return response()->json(['message' => 'Enter a phone number to send the test SMS to.'], 422);
            }
            try {
                app(\App\Services\Addons\SmsService::class)->send($phone, \App\Services\WorkflowRunner::render($workflow->body, \App\Services\WorkflowRunner::mergeData($booking, 'invitee')));
            } catch (\Throwable $e) {
                return response()->json(['message' => $e->getMessage()], 422);
            }

            return response()->json(['message' => 'Test SMS sent.']);
        }

        try {
            \App\Models\Setting::applyMailConfig();
            $runner->deliver($workflow, $booking, $request->user()->email);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json(['message' => 'Test email sent to '.$request->user()->email.'.']);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'channel' => ['nullable', Rule::in(['email', 'sms'])],
            'trigger' => ['required', Rule::in(Workflow::TRIGGERS)],
            'offset_minutes' => 'nullable|integer|min:0|max:43200',
            'audience' => ['required', Rule::in(['invitee', 'host'])],
            'event_type_id' => 'nullable|exists:event_types,id',
            'subject' => 'nullable|string|max:200',
            'body' => 'required|string|max:10000',
            'is_active' => 'boolean',
        ]);

        $data['channel'] = $data['channel'] ?? 'email';

        if ($data['channel'] === 'sms') {
            $data['audience'] = 'invitee';
            $data['body'] = mb_substr($data['body'], 0, 600);
            $data['subject'] = $data['subject'] ?: $data['name'];
        } elseif (empty($data['subject'])) {
            throw \Illuminate\Validation\ValidationException::withMessages(['subject' => 'Subject is required for emails.']);
        }

        $data['offset_minutes'] = in_array($data['trigger'], Workflow::TIMED, true) ? (int) ($data['offset_minutes'] ?? 60) : 0;

        return $data;
    }
}
