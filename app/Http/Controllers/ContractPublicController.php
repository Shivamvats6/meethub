<?php

namespace App\Http\Controllers;

use App\Mail\WorkflowMail;
use App\Models\Contract;
use App\Models\Contact;
use App\Support\ContractMerge;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/** What the signer sees at /c/{token}: read, sign or decline. No login. */
class ContractPublicController extends Controller
{
    public function show(string $token): JsonResponse
    {
        $c = $this->find($token);

        if ($c->status === 'sent') {
            $c->forceFill(['status' => 'viewed', 'viewed_at' => now()])->save();
        } elseif ($c->viewed_at === null && $c->status !== 'signed') {
            $c->forceFill(['viewed_at' => now()])->save();
        }

        return response()->json([
            'contract' => [
                'number' => $c->number(),
                'title' => $c->title,
                'body' => $c->body,
                'status' => $c->isExpired() ? 'expired' : $c->status,
                'signer_name' => $c->signer_name,
                'signed_at' => $c->signed_at?->toIso8601String(),
                'signature_name' => $c->signature_name,
                'signature_image' => $c->signature_image,
                'content_hash' => $c->status === 'signed' ? $c->content_hash : null,
                'declined_at' => $c->declined_at?->toIso8601String(),
            ],
            'business' => BusinessController::publicInfo(),
        ]);
    }

    public function sign(Request $request, string $token): JsonResponse
    {
        $data = $request->validate([
            'full_name' => 'required|string|min:2|max:150',
            'agree' => 'accepted',
            'signature_image' => 'nullable|string',
        ]);

        if (! ContractMerge::validSignatureImage($data['signature_image'] ?? null)) {
            return response()->json(['message' => 'The drawn signature was not valid. Clear it and try again, or just type your name.'], 422);
        }

        $c = DB::transaction(function () use ($token, $data, $request) {
            $c = Contract::where('token', $token)->lockForUpdate()->firstOrFail();

            if (! $c->isOpenForSigning()) {
                abort(422, $c->status === 'signed' ? 'This contract has already been signed.' : 'This contract is no longer open for signing.');
            }

            // The text must still be exactly what was sent.
            if ($c->content_hash && $c->content_hash !== $c->hash()) {
                abort(422, 'This contract was changed after it was sent. Please ask for a new link.');
            }

            $c->forceFill([
                'status' => 'signed',
                'signed_at' => now(),
                'signature_name' => trim($data['full_name']),
                'signature_image' => $data['signature_image'] ?: null,
                'signed_ip' => $request->ip(),
                'signed_user_agent' => mb_substr((string) $request->userAgent(), 0, 255),
            ])->save();

            return $c;
        });

        if ($c->contact_id) {
            Contact::whereKey($c->contact_id)->update(['last_activity_at' => now()]);
        }

        $this->notifySigned($c);
        \App\Services\Notify::contractSigned($c);

        return response()->json(['ok' => true]);
    }

    public function decline(Request $request, string $token): JsonResponse
    {
        $data = $request->validate(['reason' => 'nullable|string|max:500']);

        $c = $this->find($token);

        if (! $c->isOpenForSigning()) {
            return response()->json(['message' => 'This contract is no longer open.'], 422);
        }

        $c->forceFill(['status' => 'declined', 'declined_at' => now(), 'decline_reason' => $data['reason'] ?? null])->save();

        if ($email = $c->creator?->email) {
            $this->mail($email, "Declined: {$c->title}", "{$c->signer_name} declined \"{$c->title}\".\n".($c->decline_reason ? "Reason: {$c->decline_reason}\n" : ''));
        }

        return response()->json(['ok' => true]);
    }

    private function find(string $token): Contract
    {
        $c = Contract::where('token', $token)->first();

        abort_if(! $c || $c->status === 'draft', 404, 'Contract not found.');
        abort_if($c->status === 'void', 410, 'This contract is no longer available.');

        return $c;
    }

    private function notifySigned(Contract $c): void
    {
        $when = $c->signed_at->format('M j, Y g:i A').' UTC';
        $this->mail($c->signer_email, "Signed: {$c->title}", "Thank you, {$c->signature_name}. You signed \"{$c->title}\" on {$when}.\n\nYou can view and print your copy any time:\n{$c->url()}");

        if ($email = $c->creator?->email) {
            $this->mail($email, "Signed: {$c->title}", "{$c->signer_name} signed \"{$c->title}\" on {$when}.\n\n{$c->url()}");
        }
    }

    private function mail(string $to, string $subject, string $text): void
    {
        try {
            Mail::to($to)->send(WorkflowMail::business($subject, $text, 'View signed copy', $subject));
        } catch (\Throwable $e) {
            report($e); // never block the signature because of an email problem
        }
    }
}
