<?php

namespace App\Services\Addons;

use App\Support\Addons;
use App\Support\GatewaySupport;
use Illuminate\Support\Facades\Http;

/** Sends text messages through Twilio or a custom HTTP gateway (for local providers such as MSG91 / Fast2SMS). */
class SmsService
{
    public static function enabled(): bool
    {
        return Addons::enabled('sms');
    }

    public static function normalize(?string $raw): ?string
    {
        return GatewaySupport::normalizePhone($raw, Addons::get('sms', 'default_country_code'));
    }

    /** @throws \RuntimeException when the gateway refuses or the number is invalid */
    public function send(string $to, string $text): void
    {
        $number = self::normalize($to);
        if (! $number) {
            throw new \RuntimeException('That does not look like a valid phone number.');
        }

        $text = mb_substr($text, 0, 640);

        if (Addons::get('sms', 'provider', 'twilio') === 'twilio') {
            $sid = (string) Addons::get('sms', 'twilio_sid');
            $from = (string) Addons::get('sms', 'twilio_from');
            $body = ['To' => $number, 'Body' => $text] + (str_starts_with($from, 'MG') ? ['MessagingServiceSid' => $from] : ['From' => $from]);

            $res = Http::withBasicAuth($sid, (string) Addons::get('sms', 'twilio_token'))->asForm()->timeout(20)
                ->post("https://api.twilio.com/2010-04-01/Accounts/{$sid}/Messages.json", $body);

            if (! $res->successful()) {
                throw new \RuntimeException($res->json('message') ?: 'Twilio refused the message ('.$res->status().').');
            }

            return;
        }

        $this->sendHttp($number, $text);
    }

    private function sendHttp(string $number, string $text): void
    {
        $method = Addons::get('sms', 'http_method', 'POST');
        $type = Addons::get('sms', 'http_content_type', 'form');
        $url = GatewaySupport::fillTemplate((string) Addons::get('sms', 'http_url'), $number, $text, 'url');

        if (! preg_match('#^https?://#i', $url)) {
            throw new \RuntimeException('The gateway URL must start with http:// or https://');
        }

        $headers = [];
        foreach (preg_split('/\R/', (string) Addons::get('sms', 'http_headers', '')) as $line) {
            if (str_contains($line, ':')) {
                [$k, $v] = array_map('trim', explode(':', $line, 2));
                if ($k !== '') {
                    $headers[$k] = $v;
                }
            }
        }

        $req = Http::withHeaders($headers)->timeout(20);

        if ($method === 'GET') {
            $res = $req->get($url);
        } else {
            $tpl = (string) Addons::get('sms', 'http_body', '');
            if ($type === 'json') {
                $res = $req->withBody(GatewaySupport::fillTemplate($tpl, $number, $text, 'json'), 'application/json')->post($url);
            } else {
                $res = $req->withBody(GatewaySupport::fillTemplate($tpl, $number, $text, 'url'), 'application/x-www-form-urlencoded')->post($url);
            }
        }

        if (! $res->successful()) {
            throw new \RuntimeException('The SMS gateway answered '.$res->status().': '.mb_substr($res->body(), 0, 200));
        }
    }
}
