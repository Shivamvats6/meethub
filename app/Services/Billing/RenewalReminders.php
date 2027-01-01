<?php

namespace App\Services\Billing;

use App\Mail\NoticeMail;
use App\Models\PlatformSetting;
use App\Models\Tenant;
use App\Models\User;
use App\Support\BillingRules;
use App\Support\Platform;
use App\Support\PlatformMailer;
use App\Support\Tenancy;
use Illuminate\Support\Facades\DB;

/** Emails customers before and after their subscription / trial ends. Each reminder is sent once per end date. */
class RenewalReminders
{
    public static function enabled(): bool
    {
        return PlatformSetting::get('reminders_enabled', '1') !== '0';
    }

    /** Daily job. @return int emails sent */
    public function run(): int
    {
        if (! self::enabled() || ! PlatformMailer::configured()) {
            return 0;
        }
        $today = now()->startOfDay();
        $sent = 0;

        foreach (Tenant::whereNotNull('valid_until')->where('status', '!=', Tenant::PROVISIONING)->where('status', '!=', 'suspended')->get() as $t) {
            $days = (int) $today->diffInDays($t->valid_until->copy()->startOfDay(), false);
            $kind = BillingRules::reminderKind($days);
            if ($kind && $this->send($t, $kind)) {
                $sent++;
            }
        }

        return $sent;
    }

    /** Sends one reminder now (also used by the "Send reminder" button). Returns false when it was already sent or cannot be. */
    public function send(Tenant $t, string $kind): bool
    {
        $email = $this->recipient($t);
        if (! $email) {
            return false;
        }
        $key = ['tenant_id' => $t->id, 'kind' => $kind, 'valid_until' => $kind === 'manual' ? now()->format('Y-m-d H:i:s') : $t->valid_until?->format('Y-m-d')];
        if ($kind !== 'manual' && DB::connection('central')->table('billing_reminders')->where($key)->exists()) {
            return false;
        }

        [$subject, $heading, $lines] = $this->copy($t, $kind);
        $live = SubscriptionBilling::live();
        $url = $live ? Platform::baseUrl().'/'.$t->slug.'/billing' : Platform::baseUrl().'/'.$t->slug;
        $ok = PlatformMailer::send($email, new NoticeMail($subject, $heading, $lines, $live ? 'Renew now' : 'Open my workspace', $url, Platform::name()), Platform::name());

        DB::connection('central')->table('billing_reminders')->insertOrIgnore($key + ['email' => $email, 'sent' => $ok, 'created_at' => now()]);

        return $ok;
    }

    private function recipient(Tenant $t): ?string
    {
        if (filter_var($t->contact_email, FILTER_VALIDATE_EMAIL)) {
            return $t->contact_email;
        }
        try {
            return Tenancy::run($t, fn () => User::where('role', User::ROLE_ADMIN)->orderBy('id')->value('email'));
        } catch (\Throwable) {
            return null;
        }
    }

    /** @return array{0: string, 1: string, 2: list<string>} */
    private function copy(Tenant $t, string $kind): array
    {
        $what = $t->is_trial ? 'free trial' : 'subscription';
        $name = $t->name;
        $until = $t->valid_until?->format('j M Y') ?? '';
        $hi = 'Hi '.($t->contact_name ?: 'there').',';

        return match ($kind) {
            'd7' => ["Your $what ends in 7 days", "Your $what ends in 7 days", [$hi, "$name's $what ends on $until. Renew now so your booking pages, calendar sync and reminders keep working without a break."]],
            'd3' => ["Only 3 days left on your $what", "3 days left", [$hi, "$name's $what ends on $until. After that your team and your clients will not be able to use the workspace."]],
            'd1' => ["Your $what ends tomorrow", 'Ends tomorrow', [$hi, "$name's $what ends tomorrow ($until). Renew today to avoid any interruption."]],
            'x1' => ["Your workspace has been paused", 'Your workspace is paused', [$hi, "$name's $what ended on $until, so the workspace is paused. Nothing has been deleted. Renew and everything comes back instantly."]],
            'x7' => ["We are holding your workspace for you", 'Still want your workspace?', [$hi, "$name's $what ended a week ago. Your data is safe, and you can reopen the workspace any time by renewing."]],
            default => ["A note about your $what", "About your $what", [$hi, $t->valid_until ? "$name's $what runs until $until." : "$name's workspace is active."]],
        };
    }
}
