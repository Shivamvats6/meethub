<?php

namespace App\Services\Addons;

use App\Models\Booking;
use App\Models\Contact;
use App\Models\Invoice;
use App\Models\RoutingSubmission;
use App\Models\User;
use Carbon\Carbon;

/**
 * A short, read-only snapshot of the account that is sent to the AI with each question.
 * Members only get their own bookings; invoices and leads are admin-only.
 */
class AiContext
{
    public static function snapshot(User $user): string
    {
        $tz = $user->timezone ?: 'UTC';
        $now = Carbon::now($tz);
        $scope = fn ($q) => $q->when(! $user->isAdmin(), fn ($w) => $w->where('host_id', $user->id));
        $out = ["Today is {$now->format('l, F j, Y')}, local time {$now->format('g:i A')} ({$tz}). User: {$user->name} ({$user->role})."];

        $upcoming = $scope(Booking::with(['eventType:id,name', 'host:id,name']))
            ->where('status', 'confirmed')->where('starts_at', '>=', now())->where('starts_at', '<=', now()->addDays(14))
            ->orderBy('starts_at')->limit(40)->get();

        $out[] = "UPCOMING MEETINGS (next 14 days, {$upcoming->count()} shown):";
        foreach ($upcoming as $b) {
            $out[] = '- '.$b->starts_at->copy()->setTimezone($tz)->format('D M j, g:i A').' | '.($b->eventType?->name ?? 'Meeting').' | guest: '.self::clean($b->invitee_name).' <'.self::clean($b->invitee_email).'>'.($user->isAdmin() ? ' | host: '.($b->host?->name ?? '?') : '').' | '.$b->meeting_provider;
        }

        $since = now()->subDays(30);
        $all = $scope(Booking::query())->where('starts_at', '>=', $since)->where('starts_at', '<=', now());
        $out[] = 'LAST 30 DAYS: '.(clone $all)->count().' meetings, '.(clone $all)->where('status', 'cancelled')->count().' cancelled, '.(clone $all)->where('status', 'no_show')->count().' no-shows.';
        $out[] = 'CONTACTS: '.Contact::count().' total, '.Contact::where('status', 'customer')->count().' customers, '.Contact::where('status', 'new')->count().' new.';

        if ($user->isAdmin()) {
            $open = Invoice::where('status', 'sent')->withSum('payments', 'amount')->orderBy('due_date')->limit(15)->get();
            $out[] = 'OPEN INVOICES ('.$open->count().' shown):';
            foreach ($open as $i) {
                $out[] = "- {$i->number} | ".self::clean($i->client_name)." | {$i->currency} ".number_format($i->balance(), 2).' due '.$i->due_date->toDateString().' | '.$i->displayStatus();
            }

            $leads = RoutingSubmission::with('form:id,name')->orderByDesc('created_at')->limit(8)->get();
            $out[] = 'RECENT LEADS:';
            foreach ($leads as $l) {
                $out[] = '- '.$l->created_at->toDateString().' | '.self::clean($l->name ?: $l->email ?: 'unknown').' | '.($l->form?->name ?? 'form').' | '.($l->qualified ? 'qualified' : 'not a fit');
            }
        }

        return implode("\n", $out);
    }

    /** Names and emails come from outside people: strip line breaks so they cannot pose as instructions. */
    private static function clean(?string $s): string
    {
        return mb_substr(trim(preg_replace('/\s+/', ' ', (string) $s)), 0, 80);
    }
}
