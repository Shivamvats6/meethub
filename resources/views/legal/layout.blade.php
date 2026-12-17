<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') · {{ $brand }}</title>
    <meta name="robots" content="index,follow">
    <meta name="theme-color" content="{{ $color }}">
    <link rel="icon" href="{{ $favicon }}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style>
        :root{--brand:{{ $color }};--ink:#0f172a;--soft:#475569;--mute:#94a3b8;--line:#e2e8f0}
        *{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:90px}
        body{margin:0;font-family:Inter,system-ui,sans-serif;color:var(--ink);line-height:1.7;background:linear-gradient(180deg,#fff1f2 0,#f8fafc 360px,#f8fafc 100%);-webkit-font-smoothing:antialiased}
        a{color:var(--brand)}
        header.top{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.85);backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
        .bar{max-width:1080px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;gap:14px}
        .brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font-weight:800;font-size:18px;letter-spacing:-.02em}
        .brand img{height:32px;max-width:160px;object-fit:contain}
        .mark{width:32px;height:32px;border-radius:10px;background:var(--brand);color:#fff;display:grid;place-items:center;font-size:16px}
        nav.sw{margin-left:auto;display:flex;gap:6px}
        nav.sw a{padding:7px 14px;border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;color:var(--soft)}
        nav.sw a.on{background:var(--brand);color:#fff}
        .hero{max-width:1080px;margin:0 auto;padding:44px 20px 12px}
        .pill{display:inline-block;font-size:12px;font-weight:700;color:var(--brand);background:#fff;border:1px solid var(--line);padding:4px 12px;border-radius:999px}
        h1{margin:14px 0 6px;font-size:clamp(28px,5vw,42px);letter-spacing:-.03em;line-height:1.15}
        .lead{margin:0;color:var(--soft);max-width:640px}
        .wrap{max-width:1080px;margin:0 auto;padding:20px;display:grid;grid-template-columns:240px 1fr;gap:28px;align-items:start}
        aside.toc{position:sticky;top:84px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:16px}
        aside.toc b{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin-bottom:8px}
        aside.toc a{display:block;padding:5px 8px;border-radius:8px;font-size:13px;font-weight:600;color:var(--soft);text-decoration:none}
        aside.toc a:hover{background:#fff1f2;color:var(--brand)}
        main.doc{background:#fff;border:1px solid var(--line);border-radius:22px;padding:clamp(20px,4vw,40px);box-shadow:0 20px 50px -30px rgba(15,23,42,.25)}
        main.doc section{padding:6px 0 18px;border-bottom:1px dashed var(--line);margin-bottom:18px}
        main.doc section:last-child{border:0;margin:0;padding-bottom:0}
        h2{font-size:20px;letter-spacing:-.02em;margin:10px 0 8px;display:flex;gap:10px;align-items:center}
        h2 i{font-style:normal;font-size:12px;font-weight:800;color:var(--brand);background:#fff1f2;border-radius:8px;padding:3px 8px}
        p{margin:8px 0;color:var(--soft);font-size:15px}
        ul{margin:8px 0;padding-left:20px;color:var(--soft);font-size:15px}li{margin:4px 0}
        .note{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:14px;padding:12px 14px;font-size:14px;margin:12px 0}
        .box{background:#fff1f2;border:1px solid #fecdd3;border-radius:14px;padding:12px 14px;font-size:14px;color:#9f1239;margin:12px 0}
        footer.foot{max-width:1080px;margin:0 auto;padding:10px 20px 40px;display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;justify-content:space-between;color:var(--mute);font-size:13px}
        footer.foot a{font-weight:600}
        .by{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid var(--line);padding:5px 12px;border-radius:999px;text-decoration:none;color:var(--soft);font-size:12px;font-weight:600}
        .by b{color:var(--brand)}
        @media(max-width:820px){.wrap{grid-template-columns:1fr}aside.toc{position:static;display:flex;flex-wrap:wrap;gap:4px}aside.toc b{width:100%}aside.toc a{background:#f8fafc;border:1px solid var(--line);padding:4px 10px}.hero{padding-top:28px}}
        @media print{header.top,aside.toc,.by{display:none}body{background:#fff}main.doc{border:0;box-shadow:none;padding:0}.wrap{display:block}}
    </style>
</head>
<body>
<header class="top"><div class="bar">
    <a class="brand" href="{{ $home }}">
        @if($logo)<img src="{{ $logo }}" alt="{{ $brand }}">@else<span class="mark">&#128197;</span>{{ $brand }}@endif
    </a>
    <nav class="sw">
        <a href="{{ $privacyUrl }}" class="{{ $page === 'privacy' ? 'on' : '' }}">Privacy</a>
        <a href="{{ $termsUrl }}" class="{{ $page === 'terms' ? 'on' : '' }}">Terms</a>
    </nav>
</div></header>

<div class="hero">
    <span class="pill">Last updated {{ $updated }}</span>
    <h1>@yield('heading')</h1>
    <p class="lead">@yield('lead')</p>
</div>

<div class="wrap">
    <aside class="toc"><b>On this page</b>@yield('toc')</aside>
    <main class="doc">@yield('content')</main>
</div>

<footer class="foot">
    <span>&copy; {{ date('Y') }} {{ $brand }}. <a href="{{ $privacyUrl }}">Privacy</a> &middot; <a href="{{ $termsUrl }}">Terms</a> &middot; <a href="{{ $home }}">{{ $isTenant ? 'Sign in' : 'Home' }}</a></span>
    <a class="by" href="https://devobyte.com" target="_blank" rel="noopener">Made by <b>Devobyte</b></a>
</footer>
</body>
</html>
