<?php

namespace App\Support;

/**
 * Builds the installable-app (PWA) icon set from ONE uploaded picture, using GD:
 * icon-192/512, maskable-192/512 (extra safe padding so Android can crop it), apple-touch 180, favicon 32.
 */
class PwaIcons
{
    public const FILES = [
        'icon-192.png' => [192, false], 'icon-512.png' => [512, false],
        'maskable-192.png' => [192, true], 'maskable-512.png' => [512, true],
        'apple-touch-icon.png' => [180, true], 'favicon-32.png' => [32, false],
    ];

    /** @return array<string,string> file name => written path */
    public static function build(string $source, string $dir): array
    {
        $info = @getimagesize($source);
        if (! $info) {
            throw new \RuntimeException('That file is not a readable image.');
        }
        $src = match ($info[2]) {
            IMAGETYPE_PNG => imagecreatefrompng($source),
            IMAGETYPE_JPEG => imagecreatefromjpeg($source),
            IMAGETYPE_WEBP => imagecreatefromwebp($source),
            default => throw new \RuntimeException('Use a PNG, JPG or WebP picture.'),
        };
        $src = self::trim($src);
        $bg = self::edgeColour($src);

        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $out = [];
        foreach (self::FILES as $name => [$size, $padded]) {
            $img = imagecreatetruecolor($size, $size);
            imagealphablending($img, false);
            imagesavealpha($img, true);

            if ($padded) {
                // Solid background in the icon's own colour + the picture at ~74% so nothing is cut by round masks.
                imagefill($img, 0, 0, imagecolorallocate($img, $bg[0], $bg[1], $bg[2]));
                imagealphablending($img, true);
                $inner = (int) round($size * ($name === 'apple-touch-icon.png' ? 0.9 : 0.74));
                $off = (int) round(($size - $inner) / 2);
                imagecopyresampled($img, $src, $off, $off, 0, 0, $inner, $inner, imagesx($src), imagesy($src));
            } else {
                imagefill($img, 0, 0, imagecolorallocatealpha($img, 0, 0, 0, 127));
                imagealphablending($img, true);
                imagecopyresampled($img, $src, 0, 0, 0, 0, $size, $size, imagesx($src), imagesy($src));
            }
            imagesavealpha($img, true);
            $path = rtrim($dir, '/').'/'.$name;
            imagepng($img, $path, 9);
            imagedestroy($img);
            $out[$name] = $path;
        }
        imagedestroy($src);

        return $out;
    }

    /** Crop away transparent / white margins and make the result square. */
    private static function trim(\GdImage $im): \GdImage
    {
        $w = imagesx($im);
        $h = imagesy($im);
        $x0 = $w; $y0 = $h; $x1 = 0; $y1 = 0;
        $step = max(1, (int) floor(max($w, $h) / 300));
        for ($y = 0; $y < $h; $y += $step) {
            for ($x = 0; $x < $w; $x += $step) {
                $c = imagecolorat($im, $x, $y);
                $a = ($c >> 24) & 0x7F;
                $r = ($c >> 16) & 255; $g = ($c >> 8) & 255; $b = $c & 255;
                if ($a > 100 || ($r > 240 && $g > 240 && $b > 240)) {
                    continue;
                }
                $x0 = min($x0, $x); $y0 = min($y0, $y); $x1 = max($x1, $x); $y1 = max($y1, $y);
            }
        }
        if ($x1 <= $x0 || $y1 <= $y0) {
            [$x0, $y0, $x1, $y1] = [0, 0, $w - 1, $h - 1];
        }
        $side = max($x1 - $x0, $y1 - $y0) + 1;
        $cx = (int) (($x0 + $x1) / 2);
        $cy = (int) (($y0 + $y1) / 2);
        $sx = max(0, min($w - $side, $cx - intdiv($side, 2)));
        $sy = max(0, min($h - $side, $cy - intdiv($side, 2)));
        $side = min($side, $w, $h);

        $out = imagecreatetruecolor($side, $side);
        imagealphablending($out, false);
        imagesavealpha($out, true);
        imagefill($out, 0, 0, imagecolorallocatealpha($out, 0, 0, 0, 127));
        imagecopy($out, $im, 0, 0, $sx, $sy, $side, $side);
        imagedestroy($im);

        return $out;
    }

    /** Average colour just inside the picture's edges (used as the padded-icon background). */
    private static function edgeColour(\GdImage $im): array
    {
        $w = imagesx($im);
        $h = imagesy($im);
        $pts = [[0.5, 0.06], [0.5, 0.94], [0.06, 0.5], [0.94, 0.5]];
        $r = $g = $b = 0;
        foreach ($pts as [$px, $py]) {
            $c = imagecolorat($im, (int) ($w * $px), (int) ($h * $py));
            $r += ($c >> 16) & 255; $g += ($c >> 8) & 255; $b += $c & 255;
        }

        return [(int) ($r / 4), (int) ($g / 4), (int) ($b / 4)];
    }
}
