<?php

namespace App\Support;

use App\Models\PlatformSetting;

/**
 * Content of the public marketing website (the page at "/"). Everything the visitor reads comes from here:
 * built-in defaults, overridden by whatever the platform owner saved in Super admin -> Website.
 */
class Site
{
    public const ICONS = [
        'calendar', 'clock', 'video', 'users', 'contract', 'invoice', 'zap', 'globe', 'shield', 'lock',
        'database', 'bell', 'card', 'message', 'sparkles', 'phone', 'plug', 'chart', 'check', 'star',
    ];

    /** @return array<string, mixed> */
    public static function defaults(): array
    {
        return [
            'sections' => ['stats' => true, 'showcase' => true, 'steps' => true, 'integrations' => true, 'security' => true, 'faq' => true, 'contact' => true],
            'seo' => [
                'title' => 'BookMe21.com: online scheduling, CRM and contracts in one place',
                'description' => 'BookMe21.com lets you share a booking link, sync your calendar, create Google Meet, Zoom or Teams links automatically, follow up with clients, and send contracts and invoices from one simple workspace.',
                'image' => 'images/login-hero.jpg',
            ],
            'hero' => [
                'badge' => 'Scheduling, CRM and contracts, together',
                'title' => 'Book more meetings.',
                'highlight' => 'Close more deals.',
                'subtitle' => 'Share one link and let clients pick a time. BookMe21.com checks your calendar, creates the video call, sends reminders, and keeps every contact, contract and invoice in one place.',
                'primary_label' => 'Get started',
                'primary_link' => '#contact',
                'secondary_label' => 'See how it works',
                'secondary_link' => '#showcase',
                'image' => 'images/login-hero.webp',
                'chips' => ['No double-booking', 'Google Meet, Zoom, Teams', 'Works on any phone'],
            ],
            'stats' => [
                ['value' => '60 sec', 'label' => 'to share your first booking link'],
                ['value' => '4', 'label' => 'video apps connected automatically'],
                ['value' => '24/7', 'label' => 'automatic reminders and follow-ups'],
                ['value' => '100%', 'label' => 'separate database for every customer'],
            ],
            'features' => [
                'title' => 'Everything you need after "let\'s meet"',
                'subtitle' => 'Stop juggling a calendar, a spreadsheet, a PDF editor and an invoicing tool. BookMe21.com brings them together.',
                'items' => [
                    ['icon' => 'calendar', 'title' => 'Smart booking pages', 'text' => 'Beautiful links for every kind of meeting, with buffers, limits, custom questions and your own branding.'],
                    ['icon' => 'clock', 'title' => 'Calendar sync, no clashes', 'text' => 'Connect Google or Outlook. Busy times are blocked automatically so you are never double-booked.'],
                    ['icon' => 'video', 'title' => 'Video links, created for you', 'text' => 'Google Meet, Zoom, Microsoft Teams or Webex links are generated and added to every invite.'],
                    ['icon' => 'zap', 'title' => 'Workflows and reminders', 'text' => 'Confirmations, reminders and thank-you notes by email or SMS, sent at exactly the right time.'],
                    ['icon' => 'users', 'title' => 'Built-in CRM', 'text' => 'Every booking becomes a contact with notes, tags and history, so you always know who you are talking to.'],
                    ['icon' => 'contract', 'title' => 'Contracts with e-signature', 'text' => 'Send a contract from a template, get it signed online and keep a clear audit trail.'],
                    ['icon' => 'invoice', 'title' => 'Invoices and payments', 'text' => 'Create tax-ready invoices, share a link, and record or collect payments without leaving the app.'],
                    ['icon' => 'sparkles', 'title' => 'AI assistant', 'text' => 'Draft contracts, summaries and follow-up messages in seconds with your own AI key.'],
                    ['icon' => 'phone', 'title' => 'Made for mobile', 'text' => 'Install it on your phone like an app. Manage bookings, contacts and invoices on the go.'],
                ],
            ],
            'showcase' => [
                'title' => 'See BookMe21.com in action',
                'subtitle' => 'A clean, fast workspace your whole team will actually enjoy using.',
                'items' => [
                    ['title' => 'Dashboard', 'text' => 'Today\'s meetings, bookings trend and key numbers the moment you sign in.', 'image' => 'site/shots/dashboard.jpg'],
                    ['title' => 'Event types', 'text' => 'Create booking links with duration, location, questions and availability in a few clicks.', 'image' => 'site/shots/events.jpg'],
                    ['title' => 'Booking page', 'text' => 'Your clients pick a time on any device. Time zones are handled for them.', 'image' => 'site/shots/booking.jpg'],
                    ['title' => 'Bookings', 'text' => 'Upcoming, past and cancelled meetings with join links, reschedule and notes.', 'image' => 'site/shots/bookings.jpg'],
                    ['title' => 'Contacts CRM', 'text' => 'Every client in one list with status, tags, notes and full meeting history.', 'image' => 'site/shots/crm.jpg'],
                    ['title' => 'Workflows', 'text' => 'Automatic email and SMS before and after every meeting.', 'image' => 'site/shots/workflows.jpg'],
                    ['title' => 'Contracts', 'text' => 'Templates, online signing and status tracking for every agreement.', 'image' => 'site/shots/contracts.jpg'],
                    ['title' => 'Integrations', 'text' => 'Connect your calendar and video apps once, then forget about them.', 'image' => 'site/shots/integrations.jpg'],
                ],
            ],
            'steps' => [
                'title' => 'Up and running in three steps',
                'items' => [
                    ['title' => 'Connect your calendar', 'text' => 'Sign in, link Google or Outlook and set the hours you are available.'],
                    ['title' => 'Share your link', 'text' => 'Send your booking page by email, WhatsApp or put it on your website.'],
                    ['title' => 'Meet and follow up', 'text' => 'Clients book, you get the video link, and reminders, contracts and invoices follow automatically.'],
                ],
            ],
            'integrations' => [
                'title' => 'Works with the tools you already use',
                'subtitle' => 'Google Calendar, Google Meet, Zoom, Microsoft Teams, Outlook and Webex.',
            ],
            'security' => [
                'title' => 'Private and secure by design',
                'subtitle' => 'Your clients\' details are yours. We built BookMe21.com so they stay that way.',
                'items' => [
                    ['icon' => 'database', 'title' => 'Your own database', 'text' => 'Every customer\'s data lives in a completely separate database.'],
                    ['icon' => 'lock', 'title' => 'Encrypted secrets', 'text' => 'Passwords are hashed and integration keys are stored encrypted.'],
                    ['icon' => 'shield', 'title' => 'Safe connections', 'text' => 'HTTPS everywhere, rate-limited sign-in and signed webhooks.'],
                    ['icon' => 'check', 'title' => 'You stay in control', 'text' => 'Disconnect any app at any time. Export or delete your data on request.'],
                ],
            ],
            'google' => [
                'title' => 'How BookMe21.com uses your Google data',
                'text' => 'If you choose to connect Google, BookMe21.com reads your free/busy times and creates, updates or deletes only the calendar events for meetings booked through BookMe21.com. We never sell Google data, never use it for advertising, and never use it to train AI models. You can disconnect at any time. BookMe21.com\'s use of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.',
            ],
            'faq' => [
                'title' => 'Frequently asked questions',
                'items' => [
                    ['q' => 'What is BookMe21.com?', 'a' => 'BookMe21.com is an online scheduling platform with a built-in CRM, contracts with e-signature, and invoicing. Share a link, let people book, and manage everything that follows in one place.'],
                    ['q' => 'Do my clients need an account to book?', 'a' => 'No. They open your link, choose a time and enter their details. They get a confirmation with the video link and options to reschedule or cancel.'],
                    ['q' => 'Which calendars and video apps are supported?', 'a' => 'Google Calendar and Outlook for availability, and Google Meet, Zoom, Microsoft Teams and Webex for meeting links.'],
                    ['q' => 'Is my data safe?', 'a' => 'Yes. Each customer has a separate database, secrets are encrypted, and all traffic is over HTTPS. Read our Privacy Policy for details.'],
                    ['q' => 'How do I get a workspace?', 'a' => 'Send us a message using the form below. We will set up your workspace and share your sign-in link, usually the same day.'],
                    ['q' => 'Can my team use it too?', 'a' => 'Yes. Add team members, give them their own booking pages, and manage everyone\'s availability from one place.'],
                ],
            ],
            'contact' => [
                'title' => 'Let\'s get you set up',
                'subtitle' => 'Tell us a little about your business and we will create your BookMe21.com workspace.',
                'email' => '',
                'phone' => '',
                'whatsapp' => '',
                'address' => 'Greater Noida, Uttar Pradesh, India',
                'button_label' => 'Send message',
            ],
            'footer' => [
                'tagline' => 'Scheduling, CRM and contracts for growing businesses.',
            ],
        ];
    }

    /** Defaults + saved overrides. */
    public static function content(): array
    {
        $stored = json_decode((string) PlatformSetting::get('site_content', ''), true);
        $c = self::merge(self::defaults(), is_array($stored) ? $stored : []);
        if (($c['contact']['email'] ?? '') === '') {
            $c['contact']['email'] = (string) (PlatformSetting::get('legal_email') ?: 'support@devobyte.in');
        }

        return $c;
    }

    /** Clean user input to exactly the shape of the defaults (unknown keys dropped, text clipped, links checked). */
    public static function sanitize(mixed $input): array
    {
        return self::clean($input, self::defaults(), '');
    }

    public static function save(array $content): void
    {
        PlatformSetting::put('site_content', json_encode($content, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    public static function reset(): void
    {
        PlatformSetting::put('site_content', null);
    }

    /** Public URL for an image path stored in the content. */
    public static function img(?string $path): string
    {
        $path = trim((string) $path);
        if ($path === '') {
            return '';
        }

        return preg_match('~^https?://~i', $path) ? $path : asset(ltrim($path, '/'));
    }

    /** @param array<string,mixed> $base @param array<string,mixed> $over */
    private static function merge(array $base, array $over): array
    {
        foreach ($base as $k => $v) {
            if (! array_key_exists($k, $over)) {
                continue;
            }
            $o = $over[$k];
            if (is_array($v) && ! array_is_list($v) && is_array($o)) {
                $base[$k] = self::merge($v, $o);
            } elseif (is_array($v) && array_is_list($v)) {
                $base[$k] = is_array($o) ? array_values($o) : $v; // lists are replaced as a whole
            } elseif (is_bool($v)) {
                $base[$k] = (bool) $o;
            } elseif (is_string($v) && is_scalar($o)) {
                $base[$k] = (string) $o;
            }
        }

        return $base;
    }

    private static function clean(mixed $in, mixed $def, string $key): mixed
    {
        if (is_bool($def)) {
            return filter_var($in, FILTER_VALIDATE_BOOLEAN);
        }

        if (is_string($def)) {
            $s = is_scalar($in) ? trim((string) $in) : '';
            $max = in_array($key, ['text', 'a', 'subtitle', 'description', 'tagline'], true) ? 1500 : 240;
            $s = mb_substr($s, 0, $max);
            if (preg_match('/(link|url)$/', $key)) {
                return preg_match('~^(https?://|/|#|mailto:|tel:)~i', $s) ? $s : '';
            }
            if ($key === 'image') {
                $ok = preg_match('~^https?://~i', $s) || (preg_match('~^[A-Za-z0-9_\-/.]+$~', $s) && ! str_contains($s, '..'));

                return $ok ? $s : '';
            }
            if ($key === 'icon') {
                return in_array($s, self::ICONS, true) ? $s : $def;
            }

            return $s;
        }

        if (is_array($def) && array_is_list($def)) {
            $tpl = $def[0] ?? '';
            $out = [];
            foreach (array_slice(is_array($in) ? array_values($in) : [], 0, 24) as $item) {
                $out[] = self::clean($item, $tpl, $key === 'chips' ? 'chip' : '');
            }

            return $out;
        }

        if (is_array($def)) {
            $out = [];
            foreach ($def as $k => $d) {
                $out[$k] = self::clean(is_array($in) ? ($in[$k] ?? null) : null, $d, (string) $k);
            }

            return $out;
        }

        return $def;
    }
}
