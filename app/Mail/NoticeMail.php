<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

/** A branded platform notice (renewal reminders etc.): heading, a few paragraphs, one button. */
class NoticeMail extends Mailable
{
    /** @param list<string> $lines */
    public function __construct(string $subjectLine, public string $heading, public array $lines, public ?string $ctaLabel, public ?string $ctaUrl, public string $appName)
    {
        $this->subject($subjectLine);
    }

    public function build(): static
    {
        return $this->view('emails.notice');
    }
}
