<?php

namespace App\Support;

/**
 * Turns the plain-text body of a workflow / invoice / contract mail into structured blocks for the premium layout:
 * greeting, paragraphs, a details card ("When: ...", "Where: ..."), and action buttons ("Reschedule: https://...").
 * Pure PHP (no framework), so it is testable on its own and works for every existing template without a data change.
 */
class MailFormat
{
    /** URL-valued labels that are information, not buttons. */
    private const INFO_LABELS = ['where', 'location', 'meeting link', 'link', 'url', 'address', 'phone'];

    /** @return array{greeting: ?string, blocks: array<int, array{type: string, ...}>, actions: array<int, array{label: string, url: string}>, details: array<int, array{label: string, value: string, url: ?string}>} */
    public static function parse(string $text, ?string $ctaLabel = null): array
    {
        $text = str_replace(["\r\n", "\r"], "\n", trim($text));
        $lines = explode("\n", $text);

        $greeting = null;
        if ($lines && preg_match('/^(hi|hello|dear)\b[^\n]{0,80}[,!]?$/i', trim($lines[0])) && mb_strlen(trim($lines[0])) <= 90) {
            $greeting = rtrim(trim(array_shift($lines)));
        }

        $blocks = [];
        $details = [];
        $actions = [];
        $para = [];
        $detailsPlaced = false;

        $flush = function () use (&$para, &$blocks) {
            if ($para) {
                $blocks[] = ['type' => 'p', 'text' => implode("\n", $para)];
                $para = [];
            }
        };

        foreach ($lines as $line) {
            $line = rtrim($line);

            if (trim($line) === '') {
                $flush();

                continue;
            }

            // A bare URL on its own line is the main button.
            if (preg_match('~^\s*(https?://\S+)\s*$~i', $line, $m)) {
                // A short lead-in such as "View and print it here:" is replaced by the button itself.
                if ($para && str_ends_with(end($para), ':') && mb_strlen(end($para)) <= 40) {
                    array_pop($para);
                }
                $flush();
                $actions[] = ['label' => $ctaLabel ?: 'Open', 'url' => $m[1]];
                $ctaLabel = null;

                continue;
            }

            // "Label: value" rows.
            if (preg_match('/^([A-Z][A-Za-z0-9 ()\/&\'\-]{1,28}):\s+(\S.*)$/u', $line, $m) && ! str_contains($m[1], '.')) {
                $label = trim($m[1]);
                $value = trim($m[2]);
                $isUrl = (bool) preg_match('~^https?://\S+$~i', $value);

                if ($isUrl && ! in_array(mb_strtolower($label), self::INFO_LABELS, true)) {
                    $flush();
                    $actions[] = ['label' => $label, 'url' => $value];

                    continue;
                }

                $flush();
                $details[] = ['label' => $label, 'value' => $value, 'url' => $isUrl ? $value : null];
                // One card for all rows, placed where the first row appeared.
                if (! $detailsPlaced) {
                    $blocks[] = ['type' => 'details'];
                    $detailsPlaced = true;
                }

                continue;
            }

            $para[] = $line;
        }
        $flush();

        // A trailing one-line sign-off ("BookMe21", "Thanks!") is dropped: the footer already names the sender.
        $last = $blocks ? end($blocks) : null;
        if ($last && $last['type'] === 'p' && ! str_contains($last['text'], "\n") && mb_strlen($last['text']) <= 40 && ! preg_match('/[.?:]$/', $last['text']) && count($blocks) > 1) {
            array_pop($blocks);
        }

        return ['greeting' => $greeting, 'blocks' => $blocks, 'actions' => $actions, 'details' => $details];
    }

    /** Escapes text and turns bare URLs into links. */
    public static function linkify(string $text, string $color): string
    {
        $html = htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

        return nl2br(preg_replace('~(https?://[^\s<]+)~i', '<a href="$1" style="color:'.$color.';font-weight:600;text-decoration:underline">$1</a>', $html), false);
    }

    /** Readable plain-text version (also a spam-score win: every mail carries a real text part). */
    public static function plain(string $text, string $footer): string
    {
        return trim($text)."\n\n--\n".$footer;
    }

    /** Only a real hex colour ever reaches inline CSS. */
    public static function color(?string $c, string $fallback = '#DC2626'): string
    {
        return $c && preg_match('/^#[0-9a-fA-F]{6}$/', $c) ? $c : $fallback;
    }

    /** A safe display name for the From header: no control characters, quotes or angle brackets, limited length. */
    public static function displayName(string $name): string
    {
        $name = preg_replace('/[\x00-\x1F\x7F"<>@\\\\]+/u', ' ', $name) ?? '';

        return mb_substr(trim(preg_replace('/\s+/u', ' ', $name) ?? ''), 0, 60);
    }

    /** "Priya Sharma via BookMe21" (never "BookMe21 via BookMe21"). */
    public static function viaName(string $sender, string $platform): string
    {
        $sender = self::displayName($sender);
        $platform = self::displayName($platform) ?: 'BookMe21';

        if ($sender === '' || strcasecmp($sender, $platform) === 0) {
            return $platform;
        }

        return mb_substr($sender, 0, 60 - mb_strlen($platform) - 5).' via '.$platform;
    }
}
