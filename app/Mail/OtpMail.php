<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;

class OtpMail extends Mailable
{
    public function __construct(public string $code, public string $purpose, public string $appName)
    {
        $this->subject($code.' is your '.$appName.' verification code');
    }

    public function build(): static
    {
        return $this->view('emails.otp', [
            'code' => $this->code, 'appName' => $this->appName,
            'headline' => ['signup' => 'Verify your email', 'reset' => 'Reset your password', 'login' => 'Your sign-in code'][$this->purpose] ?? 'Your code',
            'minutes' => \App\Support\Otp::TTL_MIN,
        ]);
    }
}
