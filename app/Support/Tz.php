<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Browsers still report legacy timezone names (Asia/Calcutta). Newer Linux images ship those only in
 * the optional "tzdata-legacy" package, so PHP can fail to load them. Map them to the canonical names.
 */
class Tz
{
    private const ALIASES = [
        'Asia/Calcutta' => 'Asia/Kolkata',
        'Asia/Katmandu' => 'Asia/Kathmandu',
        'Asia/Rangoon' => 'Asia/Yangon',
        'Asia/Saigon' => 'Asia/Ho_Chi_Minh',
        'Asia/Dacca' => 'Asia/Dhaka',
        'Asia/Thimbu' => 'Asia/Thimphu',
        'Asia/Ulan_Bator' => 'Asia/Ulaanbaatar',
        'Asia/Macao' => 'Asia/Macau',
        'Asia/Istanbul' => 'Europe/Istanbul',
        'Asia/Ujung_Pandang' => 'Asia/Makassar',
        'Europe/Kiev' => 'Europe/Kyiv',
        'Atlantic/Faeroe' => 'Atlantic/Faroe',
        'Pacific/Truk' => 'Pacific/Chuuk',
        'Pacific/Ponape' => 'Pacific/Pohnpei',
        'America/Buenos_Aires' => 'America/Argentina/Buenos_Aires',
        'America/Indianapolis' => 'America/Indiana/Indianapolis',
        'America/Louisville' => 'America/Kentucky/Louisville',
        'Australia/Canberra' => 'Australia/Sydney',
        'US/Eastern' => 'America/New_York',
        'US/Central' => 'America/Chicago',
        'US/Mountain' => 'America/Denver',
        'US/Pacific' => 'America/Los_Angeles',
        'US/Hawaii' => 'Pacific/Honolulu',
        'US/Alaska' => 'America/Anchorage',
    ];

    public static function normalize(mixed $name): mixed
    {
        if (! is_string($name)) {
            return $name;
        }

        return self::ALIASES[trim($name)] ?? trim($name);
    }

    /** Rewrites request("timezone") to its canonical name before validation. */
    public static function fix(Request $request): void
    {
        if ($request->has('timezone')) {
            $request->merge(['timezone' => self::normalize($request->input('timezone'))]);
        }
    }
}
