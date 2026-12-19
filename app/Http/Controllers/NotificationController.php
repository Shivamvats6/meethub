<?php

namespace App\Http\Controllers;

use App\Models\AppNotification;
use App\Services\Notify;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    private function payload(Request $request): array
    {
        $u = $request->user();
        $items = AppNotification::where('user_id', $u->id)->orderByDesc('id')->limit(40)->get()
            ->map(fn ($n) => [
                'id' => $n->id, 'type' => $n->type, 'title' => $n->title, 'body' => $n->body, 'url' => $n->url,
                'read' => $n->read_at !== null, 'at' => $n->created_at->toIso8601String(),
            ])->all();

        return [
            'items' => $items,
            'unread' => AppNotification::where('user_id', $u->id)->whereNull('read_at')->count(),
            'settings' => [
                'sound' => (bool) $u->notif_sound,
                'tone' => in_array($u->notif_tone, Notify::TONES, true) ? $u->notif_tone : 'meethub',
                'volume' => (int) $u->notif_volume,
                'lead' => (int) $u->notif_lead,
            ],
            'leads' => Notify::LEADS,
        ];
    }

    /** Polled by the app every ~30 s; also creates this user's "starting soon" reminders on the fly. */
    public function index(Request $request): JsonResponse
    {
        Notify::reminders($request->user());

        return response()->json($this->payload($request));
    }

    public function read(Request $request): JsonResponse
    {
        $q = AppNotification::where('user_id', $request->user()->id)->whereNull('read_at');
        if (is_array($request->input('ids'))) {
            $q->whereIn('id', array_map('intval', $request->input('ids')));
        }
        $q->update(['read_at' => now()]);

        return response()->json($this->payload($request));
    }

    public function clear(Request $request): JsonResponse
    {
        AppNotification::where('user_id', $request->user()->id)->delete();

        return response()->json($this->payload($request));
    }

    public function settings(Request $request): JsonResponse
    {
        $d = $request->validate([
            'sound' => 'required|boolean',
            'tone' => 'required|in:'.implode(',', Notify::TONES),
            'volume' => 'required|integer|min:0|max:100',
            'lead' => 'required|in:'.implode(',', Notify::LEADS),
        ]);
        $request->user()->update(['notif_sound' => $d['sound'], 'notif_tone' => $d['tone'], 'notif_volume' => $d['volume'], 'notif_lead' => $d['lead']]);

        return response()->json($this->payload($request->setUserResolver(fn () => $request->user()->fresh())));
    }
}
