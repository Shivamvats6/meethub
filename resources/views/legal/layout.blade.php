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
        body{margin:0;font-family:Inter,system-ui,sans-serif;color:var(--ink);line-height:1.7;background:#f6f5f3;-webkit-font-smoothing:antialiased}
        a{color:var(--brand)}
        header.top{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.85);backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
        .bar{max-width:1080px;margin:0 auto;padding:12px 20px;display:flex;align-items:center;gap:14px}
        .brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font-weight:800;font-size:18px;letter-spacing:-.02em}
        .brand img{height:32px;max-width:160px;object-fit:contain}
        .mark{width:32px;height:32px;border-radius:10px;background:var(--brand);color:#fff;display:grid;place-items:center;font-size:16px}
        nav.sw{margin-left:auto;display:flex;gap:6px}
        nav.sw a{padding:7px 14px;border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;color:var(--soft)}
        nav.sw a.on{background:var(--brand);color:#fff}
        .heroband{position:relative;overflow:hidden;background:#0a0d16;color:#fff}
        .heroband:before{content:'';position:absolute;left:-140px;top:-160px;width:460px;height:460px;border-radius:50%;background:radial-gradient(circle,rgba(220,38,38,.55),transparent 65%);filter:blur(30px)}
        .heroband:after{content:'';position:absolute;right:-160px;bottom:-200px;width:460px;height:460px;border-radius:50%;background:radial-gradient(circle,rgba(212,175,55,.28),transparent 65%);filter:blur(30px)}
        .hero{position:relative;z-index:1;max-width:1080px;margin:0 auto;padding:52px 20px 64px}
        .pill{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#e9cf78;background:rgba(212,175,55,.12);border:1px solid rgba(212,175,55,.4);padding:5px 14px;border-radius:999px}
        h1{margin:18px 0 10px;font-size:clamp(30px,5.4vw,50px);letter-spacing:-.035em;line-height:1.08;color:#fff}
        .lead{margin:0;color:#cbd5e1;max-width:680px;font-size:16px}
        .meta{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
        .meta a,.meta button{font:inherit;display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);color:#fff;padding:8px 16px;border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;cursor:pointer}
        .meta a:hover,.meta button:hover{background:rgba(255,255,255,.16)}
        #bar{position:fixed;left:0;top:0;height:3px;width:0;background:linear-gradient(90deg,#d4af37,var(--brand));z-index:50}
        .cards{max-width:1080px;margin:-34px auto 0;padding:0 20px;position:relative;z-index:2;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
        .cards div{background:#fff;border:1px solid var(--line);border-radius:20px;padding:18px;box-shadow:0 22px 50px -30px rgba(15,23,42,.35)}
        .cards b{display:block;font-size:14px;margin-bottom:4px}.cards span{font-size:13px;color:var(--soft);line-height:1.55;display:block}
        .cards em{font-style:normal;display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:linear-gradient(135deg,var(--brand),#7f1d1d);color:#fff;margin-bottom:10px;font-size:16px}
        .callout{background:linear-gradient(135deg,#0a0d16,#1b0f14);color:#e2e8f0;border-radius:18px;padding:16px 18px;margin:14px 0;font-size:14.5px;border:1px solid rgba(212,175,55,.35)}
        .callout b{color:#e9cf78}
        h3{font-size:16px;margin:18px 0 4px;letter-spacing:-.01em}
        code{background:#f1f5f9;border:1px solid var(--line);padding:2px 8px;border-radius:8px;font-size:13px;word-break:break-all}
        aside.toc a.on{background:#fff1f2;color:var(--brand);font-weight:800}
        .contact{display:grid;gap:4px;background:#f8fafc;border:1px solid var(--line);border-radius:16px;padding:16px;margin-top:10px}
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
        @media print{header.top,aside.toc,.by,.meta,#bar,.cards{display:none}.heroband{background:#fff;color:#000}.heroband:before,.heroband:after{display:none}h1,.lead{color:#000}body{background:#fff}main.doc{border:0;box-shadow:none;padding:0}.wrap{display:block}}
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

<div id="bar"></div>
<div class="heroband"><div class="hero">
    <span class="pill">Effective {{ $updated }}</span>
    <h1>@yield('heading')</h1>
    <p class="lead">@yield('lead')</p>
    <div class="meta"><button type="button" onclick="window.print()">&#128424; Print / save as PDF</button><a href="mailto:{{ $email }}">&#9993; {{ $email }}</a></div>
</div></div>
@yield('cards')

<div class="wrap">
    <aside class="toc"><b>On this page</b>@yield('toc')</aside>
    <main class="doc">@yield('content')</main>
</div>

<footer class="foot">
    <span>&copy; {{ date('Y') }} {{ $brand }}. <a href="{{ $privacyUrl }}">Privacy</a> &middot; <a href="{{ $termsUrl }}">Terms</a> &middot; <a href="{{ $home }}">{{ $isTenant ? 'Sign in' : 'Home' }}</a></span>
    <a class="by" href="https://devobyte.com" target="_blank" rel="noopener">Made by <b>Devobyte</b></a>
</footer>
<script>
(function(){var bar=document.getElementById('bar');
function p(){var h=document.documentElement;bar.style.width=Math.min(100,(h.scrollTop/(h.scrollHeight-h.clientHeight||1))*100)+'%'}
addEventListener('scroll',p,{passive:true});p();
var links=[].slice.call(document.querySelectorAll('aside.toc a[href^="#"]')),secs=links.map(function(a){return document.querySelector(a.getAttribute('href'))});
if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){links.forEach(function(l){l.classList.toggle('on',l.getAttribute('href')==='#'+e.target.id)})}})},{rootMargin:'-20% 0px -70% 0px'});secs.forEach(function(s){s&&io.observe(s)})}})();
</script>
</body>
</html>
