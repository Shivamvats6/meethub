<?php

namespace App\Http\Controllers;

use App\Mail\WorkflowMail;
use App\Models\Contact;
use App\Models\Contract;
use App\Models\ContractTemplate;
use App\Support\ContractMerge;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

/** Team side of contracts: draft, send, track, void. Signing itself is ContractPublicController. */
class ContractController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $rows = Contract::query()
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('q'), fn ($q, $s) => $q->where(fn ($w) => $w->where('title', 'like', "%{$s}%")->orWhere('signer_name', 'like', "%{$s}%")->orWhere('signer_email', 'like', "%{$s}%")))
            ->when($request->query('contact_id'), fn ($q, $id) => $q->where('contact_id', $id))
            ->orderByDesc('id')->limit(500)->get();

        return response()->json([
            'contracts' => $rows->map(fn (Contract $c) => $this->present($c)),
            'counts' => Contract::selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status'),
        ]);
    }

    public function show(Contract $contract): JsonResponse
    {
        return response()->json(['contract' => $this->present($contract, true)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request, true);
        $body = $data['body'] ?? null;

        if (($body === null || trim($body) === '') && ! empty($data['template_id'])) {
            $body = ContractTemplate::find($data['template_id'])?->body;
        }

        if ($body === null || trim($body) === '') {
            return response()->json(['message' => 'Write the contract text or pick a template.'], 422);
        }

        $contract = new Contract([
            'contact_id' => $data['contact_id'] ?? null,
            'created_by' => $request->user()->id,
            'title' => $data['title'],
            'signer_name' => $data['signer_name'],
            'signer_email' => mb_strtolower($data['signer_email']),
            'status' => 'draft',
        ]);
        $contract->body = ContractMerge::render($body, $this->vars($contract, $request));
        $contract->save();

        return response()->json(['contract' => $this->present($contract, true)], 201);
    }

    public function update(Request $request, Contract $contract): JsonResponse
    {
        if ($contract->status !== 'draft') {
            return response()->json(['message' => 'Only drafts can be edited. Void this contract and create a new one instead.'], 422);
        }

        $data = $this->validated($request, false);
        $contract->fill([
            'contact_id' => $data['contact_id'] ?? null,
            'title' => $data['title'],
            'signer_name' => $data['signer_name'],
            'signer_email' => mb_strtolower($data['signer_email']),
        ]);
        $contract->body = ContractMerge::render($data['body'], $this->vars($contract, $request));
        $contract->save();

        return response()->json(['contract' => $this->present($contract, true)]);
    }

    public function send(Request $request, Contract $contract): JsonResponse
    {
        if (! in_array($contract->status, ['draft', 'sent', 'viewed'], true)) {
            return response()->json(['message' => 'This contract can no longer be sent.'], 422);
        }

        if (ContractMerge::hasUnfilled($contract->title."\n".$contract->body)) {
            return response()->json(['message' => 'The text still contains a {{tag}} that was not filled in. Replace it before sending.'], 422);
        }

        $days = max(1, min(180, (int) $request->input('expires_days', 30)));
        $wasDraft = $contract->status === 'draft';

        // The signer signs exactly this text: fix its fingerprint now (only the first time).
        if ($wasDraft) {
            $contract->content_hash = $contract->hash();
        }

        $skipEmail = $request->boolean('skip_email');

        if (! $skipEmail) {
            if (! \App\Models\Setting::mailReady()) {
                return response()->json(['message' => \App\Models\Setting::MAIL_NOT_READY, 'code' => 'mail_not_ready'], 422);
            }

            $biz = BusinessController::info();
            $text = "Hi {$contract->signer_name},\n\n{$biz['business_name']} has sent you \"{$contract->title}\" to review and sign online:\n\n{$contract->url()}\n\nThe link is valid until ".now()->addDays($days)->format('M j, Y').". If you have questions, just reply to this email.";

            try {
                Mail::to($contract->signer_email)->send(WorkflowMail::business("Please sign: {$contract->title}", $text, 'Review & sign', "Please review and sign"));
            } catch (\Throwable $e) {
                report($e);

                return response()->json(['message' => 'Could not send the email. Check Settings → Email (SMTP). '.$e->getMessage(), 'code' => 'mail_failed'], 422);
            }
        }

        $contract->forceFill(['status' => $contract->status === 'viewed' ? 'viewed' : 'sent', 'sent_at' => now(), 'expires_at' => now()->addDays($days)])->save();
        $this->touchContact($contract);

        return response()->json(['contract' => $this->present($contract, true)]);
    }

    public function void(Contract $contract): JsonResponse
    {
        if (in_array($contract->status, ['signed', 'void'], true)) {
            return response()->json(['message' => $contract->status === 'signed' ? 'A signed contract cannot be voided; it is a legal record.' : 'Already void.'], 422);
        }

        $contract->update(['status' => 'void']);

        return response()->json(['contract' => $this->present($contract, true)]);
    }

    public function destroy(Contract $contract): JsonResponse
    {
        if ($contract->status === 'signed') {
            return response()->json(['message' => 'Signed contracts cannot be deleted.'], 422);
        }

        $contract->delete();

        return response()->json(['ok' => true]);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, bool $creating): array
    {
        return $request->validate([
            'title' => 'required|string|max:190',
            'body' => ($creating ? 'nullable' : 'required').'|string|max:60000',
            'template_id' => 'nullable|integer|exists:contract_templates,id',
            'contact_id' => 'nullable|integer|exists:contacts,id',
            'signer_name' => 'required|string|max:150',
            'signer_email' => 'required|email|max:190',
        ]);
    }

    /** @return array<string, string> */
    private function vars(Contract $c, Request $request): array
    {
        $company = $c->contact_id ? (string) Contact::whereKey($c->contact_id)->value('company') : '';
        $biz = BusinessController::info();

        return [
            'client_name' => $c->signer_name,
            'client_email' => $c->signer_email,
            'client_company' => $company,
            'client_company_suffix' => $company !== '' ? " of {$company}" : '',
            'date' => now($request->user()->timezone ?: 'UTC')->format('F j, Y'),
            'business_name' => $biz['business_name'],
            'host_name' => $request->user()->name,
        ];
    }

    private function touchContact(Contract $c): void
    {
        if ($c->contact_id) {
            Contact::whereKey($c->contact_id)->update(['last_activity_at' => now()]);
        }
    }

    /** @return array<string, mixed> */
    private function present(Contract $c, bool $full = false): array
    {
        $out = [
            'id' => $c->id,
            'number' => $c->number(),
            'title' => $c->title,
            'status' => $c->isExpired() && in_array($c->status, ['sent', 'viewed'], true) ? 'expired' : $c->status,
            'contact_id' => $c->contact_id,
            'signer_name' => $c->signer_name,
            'signer_email' => $c->signer_email,
            'sent_at' => $c->sent_at?->toIso8601String(),
            'viewed_at' => $c->viewed_at?->toIso8601String(),
            'signed_at' => $c->signed_at?->toIso8601String(),
            'expires_at' => $c->expires_at?->toIso8601String(),
            'created_at' => $c->created_at->toIso8601String(),
            'link' => $c->status === 'draft' ? null : $c->url(),
        ];

        if ($full) {
            $out += [
                'body' => $c->body,
                'declined_at' => $c->declined_at?->toIso8601String(),
                'decline_reason' => $c->decline_reason,
                'content_hash' => $c->content_hash,
                'signature_name' => $c->signature_name,
                'signature_image' => $c->signature_image,
                'signed_ip' => $c->signed_ip,
                'created_by' => $c->creator?->name,
            ];
        }

        return $out;
    }
}
