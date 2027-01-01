<?php

namespace App\Mail;

use App\Models\Setting;
use Illuminate\Mail\Mailable;

/** One branded email built from a workflow template (already merged with booking data). */
class WorkflowMail extends Mailable
{
    public function __construct(public string $subjectLine, public string $bodyText)
    {
        $this->subject($subjectLine);
    }

    public function build(): static
    {
        // Escape first, then turn bare URLs into links and line breaks into <br>.
        $html = e($this->bodyText);
        $html = preg_replace('~(https?://[^\s<]+)~i', '<a href="$1" style="color:#DC2626;font-weight:600">$1</a>', $html);

        // Platform mail server: the visible sender is the platform address, so replies must go to the customer.
        $reply = (string) Setting::get('mail_from_address');
        if (! Setting::usesOwnSmtp() && filter_var($reply, FILTER_VALIDATE_EMAIL)) {
            $this->replyTo($reply, Setting::get('app_name', \App\Support\Platform::name()));
        }

        return $this->view('emails.workflow', [
            'bodyHtml' => nl2br($html, false),
            'appName' => Setting::get('app_name', \App\Support\Platform::name()),
            'color' => Setting::get('primary_color', '#DC2626'),
        ]);
    }
}
