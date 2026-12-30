@php
    $tenant = \App\Support\Tenancy::current();
    $sp = $sp ?? ['mode' => 'tenant', 'slug' => $tenant?->slug, 'base' => rtrim((string) parse_url(url('/'), PHP_URL_PATH), '/')];
    $isSuper = ($sp['mode'] ?? '') === 'super';
    $pb = $isSuper ? \App\Support\Platform::branding() : null;
    $appName = $isSuper ? ($pb['name'].' Admin') : \App\Models\Setting::get('app_name', \App\Support\Platform::name());
    $themeColor = $isSuper ? '#DC2626' : \App\Models\Setting::get('primary_color', '#DC2626');
@endphp
<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    {{-- viewport-fit=cover lets the app use the full screen on notched phones (safe-area insets handled in CSS) --}}
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>{{ $appName }}</title>

    <script>window.__SP__ = @json($sp);</script>

    {{-- PWA / installable app (workspace only; every workspace has its own manifest scope) --}}
    @unless ($isSuper)
    <link rel="manifest" href="{{ url('/manifest.webmanifest') }}">
    @endunless
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="{{ $themeColor }}">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="default">
    <meta name="apple-mobile-web-app-title" content="{{ $appName }}">
    <link rel="apple-touch-icon" href="{{ \App\Support\Platform::pwaIcon('apple-touch-icon.png') }}">
    @php($favUrl = $isSuper ? ($pb['favicon_url'] ?? null) : (($f = \App\Models\Setting::get('favicon_path')) ? asset($f) : null))
    <link rel="icon" href="{{ $favUrl ?: \App\Support\Platform::pwaIcon('favicon-32.png') }}">

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    @viteReactRefresh
    @vite(['resources/js/main.tsx'])
</head>
<body>
    <div id="root"></div>
</body>
</html>
