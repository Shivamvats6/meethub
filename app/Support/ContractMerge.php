<?php

namespace App\Support;

/** Fills {{tags}} in contract text. Unknown tags are left as they are so the author notices them. */
class ContractMerge
{
    public const TAGS = ['client_name', 'client_email', 'client_company', 'client_company_suffix', 'date', 'business_name', 'host_name'];

    /** @param array<string, string> $vars */
    public static function render(string $text, array $vars): string
    {
        return preg_replace_callback('/\{\{\s*([a-z_]+)\s*\}\}/', function ($m) use ($vars) {
            return array_key_exists($m[1], $vars) ? (string) $vars[$m[1]] : $m[0];
        }, $text) ?? $text;
    }

    /** True when the text still contains a tag that was not filled in. */
    public static function hasUnfilled(string $text): bool
    {
        return (bool) preg_match('/\{\{\s*[a-z_]+\s*\}\}/', $text);
    }

    /** Accepts only a PNG data URL of sane size (about 200 KB decoded). */
    public static function validSignatureImage(?string $dataUrl): bool
    {
        if ($dataUrl === null || $dataUrl === '') {
            return true;
        }

        if (strlen($dataUrl) > 280000 || ! preg_match('~^data:image/png;base64,[A-Za-z0-9+/]+={0,2}$~', $dataUrl)) {
            return false;
        }

        $bin = base64_decode(substr($dataUrl, 22), true);

        return $bin !== false && str_starts_with($bin, "\x89PNG");
    }
}
