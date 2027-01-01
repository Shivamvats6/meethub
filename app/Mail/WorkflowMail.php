<?php

namespace App\Mail;

use App\Models\Setting;
use App\Support\MailFormat;
use App\Support\Platform;
use Illuminate\Mail\Mailable;

/**
 * Every customer-facing email (booking confirmations, organizer alerts, reminders, invoices, contracts) goes through here:
 *  - premium layout built from the plain-text template (details card + action buttons),
 *  - a real plain-text part, Reply-To and a "Name via BookMe21" sender (spam-friendly, and the guest sees who it is from),
 *  - optional calendar (.ics) attachment.
 */
class WorkflowMail extends Mailable
{
    public function __construct(
        string $subject,
        public string $bodyText,
        public ?string $senderName = null,   // shown as "<senderName> via BookMe21" when mail leaves from the platform address
        public ?string $replyAddress = null,      // where a reply goes (host, business, invitee ...)
        public ?string $replyLabel = null,
        public ?string $ctaLabel = null,     // label for a bare URL line in the body
        public ?string $headline = null,
        public ?string $ics = null,
        public string $icsMethod = 'PUBLISH',
    ) {
        $this->subject($subject);
    }

    /** Invoice / contract mail: sent as the business, replies go to the business. */
    public static function business(string $subject, string $text, ?string $ctaLabel = null, ?string $headline = null): self
    {
        $biz = \App\Http\Controllers\BusinessController::info();
        $reply = filter_var($biz['business_email'], FILTER_VALIDATE_EMAIL) ? $biz['business_email'] : null;

        return new self($subject, $text, $biz['business_name'], $reply, $biz['business_name'], $ctaLabel, $headline);
    }

    public function build(): static
    {
        $platform = Platform::name();
        $appName = (string) Setting::get('app_name', $platform);
        $color = MailFormat::color(Setting::get('primary_color'));
        $own = Setting::usesOwnSmtp();

        // Sender: platform mail server -> "<person or business> via BookMe21" from the platform address (so SPF/DKIM pass).
        if (! $own) {
            $this->from((string) config('mail.from.address'), MailFormat::viaName($this->senderName ?: $appName, $platform));
        }

        $reply = $this->replyAddress ?: (string) Setting::get('mail_from_address');
        if (filter_var($reply, FILTER_VALIDATE_EMAIL) && strcasecmp($reply, (string) config('mail.from.address')) !== 0) {
            $this->replyTo($reply, MailFormat::displayName($this->replyLabel ?: $this->senderName ?: $appName));
        }

        if ($this->ics) {
            $this->attachData($this->ics, 'invite.ics', ['mime' => 'text/calendar; charset=UTF-8; method='.$this->icsMethod]);
        }

        $parsed = MailFormat::parse($this->bodyText, $this->ctaLabel);
        $logo = Setting::get('logo_path');
        $footer = 'Sent via '.$platform.($this->senderName ? ' on behalf of '.MailFormat::displayName($this->senderName) : '').'. '.url('/privacy-policy');

        return $this->view('emails.premium', [
            'parsed' => $parsed,
            'headline' => $this->headline ?: $this->subject,
            'appName' => $appName,
            'senderName' => $this->senderName ?: $appName,
            'platform' => $platform,
            'color' => $color,
            'logoUrl' => $logo ? asset($logo) : null,
            'preheader' => mb_substr(trim(preg_replace('/\s+/', ' ', strip_tags($this->bodyText))), 0, 110),
            'privacyUrl' => url('/privacy-policy'),
        ])->text('emails.plain', ['body' => MailFormat::plain($this->bodyText, $footer)]);
    }
}
