<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Bookings inside a date range for the calendar views (admins see the whole team). */
class CalendarController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate(['from' => 'required|date', 'to' => 'required|date|after:from']);

        $from = Carbon::parse($data['from'])->utc();
        $to = Carbon::parse($data['to'])->utc();
        abort_if($to->diffInDays($from) > 45, 422, 'Range too large.');

        $events = Booking::with(['eventType:id,name,color,duration_minutes', 'host:id,name'])
            ->when(! $user->isAdmin(), fn ($q) => $q->where('host_id', $user->id))
            ->whereIn('status', ['confirmed', 'no_show'])
            ->where('starts_at', '<', $to)->where('ends_at', '>', $from)
            ->orderBy('starts_at')->limit(1500)->get()
            ->map(fn (Booking $b) => [
                'id' => $b->id,
                'host_id' => $b->host_id,
                'host_name' => $b->host?->name,
                'title' => ($b->eventType?->name ?? 'Meeting').' – '.$b->invitee_name,
                'invitee_name' => $b->invitee_name,
                'event' => $b->eventType?->name,
                'color' => $b->eventType?->color ?? '#DC2626',
                'provider' => $b->meeting_provider,
                'status' => $b->status,
                'starts_at' => $b->starts_at->toIso8601String(),
                'ends_at' => $b->ends_at->toIso8601String(),
            ]);

        $hosts = ($user->isAdmin() ? User::orderBy('name')->get() : collect([$user]))
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name, 'job_title' => $u->job_title]);

        return response()->json(['events' => $events, 'hosts' => $hosts]);
    }
}
