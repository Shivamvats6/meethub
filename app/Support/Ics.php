<?php

namespace App\Support;

/** Minimal RFC 5545 calendar file so every booking mail carries an "Add to calendar" attachment. Pure PHP. */
class Ics
{
    /**
     * @param  array{uid: string, start: int, end: int, title: string, description?: string, location?: string, url?: string, organizer_name?: string, organizer_email?: string, sequence?: int}  $e
     */
    public static function build(array $e, string $method = 'PUBLISH', string $prodId = 'BookMe21'): string
    {
        $fmt = fn (int $t) => gmdate('Ymd\THis\Z', $t);
        $lines = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//'.self::text($prodId).'//Booking//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:'.$method,
            'BEGIN:VEVENT',
            'UID:'.$e['uid'],
            'DTSTAMP:'.$fmt(time()),
            'DTSTART:'.$fmt($e['start']),
            'DTEND:'.$fmt($e['end']),
            'SEQUENCE:'.(int) ($e['sequence'] ?? 0),
            'STATUS:'.($method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED'),
            'SUMMARY:'.self::text($e['title']),
        ];

        if (! empty($e['description'])) {
            $lines[] = 'DESCRIPTION:'.self::text($e['description']);
        }
        if (! empty($e['location'])) {
            $lines[] = 'LOCATION:'.self::text($e['location']);
        }
        if (! empty($e['url'])) {
            $lines[] = 'URL:'.self::text($e['url']);
        }
        if (! empty($e['organizer_email']) && filter_var($e['organizer_email'], FILTER_VALIDATE_EMAIL)) {
            $lines[] = 'ORGANIZER;CN='.self::param($e['organizer_name'] ?? '').':mailto:'.$e['organizer_email'];
        }

        $lines[] = 'END:VEVENT';
        $lines[] = 'END:VCALENDAR';

        return implode("\r\n", array_map([self::class, 'fold'], $lines))."\r\n";
    }

    /** Escape a TEXT value. */
    public static function text(string $v): string
    {
        $v = str_replace(["\r\n", "\r"], "\n", $v);

        return str_replace(['\\', ';', ',', "\n"], ['\\\\', '\;', '\,', '\n'], $v);
    }

    private static function param(string $v): string
    {
        return '"'.preg_replace('/[\x00-\x1F"]+/', ' ', $v).'"';
    }

    /** Lines longer than 75 octets are folded. */
    public static function fold(string $line): string
    {
        if (strlen($line) <= 75) {
            return $line;
        }
        $out = '';
        $cur = '';
        foreach (preg_split('//u', $line, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
            if (strlen($cur) + strlen($ch) > ($out === '' ? 75 : 74)) {
                $out .= ($out === '' ? '' : "\r\n ").$cur;
                $cur = '';
            }
            $cur .= $ch;
        }

        return $out.($cur === '' ? '' : ($out === '' ? '' : "\r\n ").$cur);
    }
}
