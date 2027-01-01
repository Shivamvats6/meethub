@php
    $img = fn ($p) => \App\Support\Site::img($p);
    $ico = fn ($n, $s = 24) => \App\Support\SiteIcons::svg($n, $s);
    $sec = $c['sections'];
    $name = $brand['name'];
    $logoH = max(28, min(48, (int) $brand['logo_size']));
    $favicon = $brand['favicon_url'] ?: \App\Support\Platform::pwaIcon('favicon-32.png');
    $seoImg = $img($c['seo']['image']);
    $wa = preg_replace('/\D+/', '', (string) $c['contact']['whatsapp']);
    $ld = [
        '@context' => 'https://schema.org', '@type' => 'SoftwareApplication', 'name' => $name,
        'applicationCategory' => 'BusinessApplication', 'operatingSystem' => 'Web',
        'description' => $c['seo']['description'], 'url' => url('/'),
        'publisher' => ['@type' => 'Organization', 'name' => 'Devobyte Innovators', 'url' => 'https://devobyte.com'],
    ];
    $providers = [['Google Calendar', 'google-calendar'], ['Google Meet', 'google-meet'], ['Zoom', 'zoom'], ['Microsoft Teams', 'teams'], ['Outlook', 'outlook'], ['Webex', 'webex']];
@endphp
<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>{{ $c['seo']['title'] }}</title>
    <meta name="description" content="{{ $c['seo']['description'] }}">
    <link rel="canonical" href="{{ url('/') }}">
    <meta name="theme-color" content="#DC2626">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="{{ $name }}">
    <meta property="og:title" content="{{ $c['seo']['title'] }}">
    <meta property="og:description" content="{{ $c['seo']['description'] }}">
    <meta property="og:url" content="{{ url('/') }}">
    @if($seoImg)<meta property="og:image" content="{{ $seoImg }}">@endif
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" href="{{ $favicon }}">
    <link rel="apple-touch-icon" href="{{ \App\Support\Platform::pwaIcon('apple-touch-icon.png') }}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <script type="application/ld+json">{!! json_encode($ld, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) !!}</script>
    <noscript><style>.rv{opacity:1!important;transform:none!important}</style></noscript>
    <style>
        :root{--red:#dc2626;--red-d:#b91c1c;--red-l:#fff1f2;--red-m:#fecdd3;--ink:#0f172a;--soft:#475569;--mute:#94a3b8;--line:#e2e8f0;--bg:#fafbfc}
        *{box-sizing:border-box;margin:0}html{scroll-behavior:smooth;scroll-padding-top:84px}
        body{font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);background:#fff;line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:hidden}
        img{max-width:100%;display:block}a{color:inherit}
        .wrap{max-width:1180px;margin:0 auto;padding:0 22px}
        .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:14px;padding:13px 22px;font-weight:700;font-size:15px;text-decoration:none;border:1px solid transparent;cursor:pointer;font-family:inherit;transition:transform .2s,box-shadow .2s,background .2s}
        .btn-red{background:var(--red);color:#fff;box-shadow:0 10px 24px -8px rgba(220,38,38,.55)}.btn-red:hover{background:var(--red-d);transform:translateY(-2px)}
        .btn-white{background:#fff;color:var(--ink);border-color:var(--line)}.btn-white:hover{border-color:var(--red-m);color:var(--red);transform:translateY(-2px)}
        .btn-sm{padding:9px 16px;font-size:14px;border-radius:12px}
        /* nav */
        header.nav{position:fixed;inset:0 0 auto 0;z-index:50;transition:background .25s,box-shadow .25s,border-color .25s;border-bottom:1px solid transparent}
        header.nav.sc{background:rgba(255,255,255,.86);backdrop-filter:blur(16px);border-color:var(--line);box-shadow:0 8px 30px -22px rgba(15,23,42,.35)}
        .nav .wrap{display:flex;align-items:center;gap:22px;height:72px}
        .logo{display:flex;align-items:center;gap:10px;text-decoration:none;font-weight:800;font-size:20px;letter-spacing:-.02em}
        .logo img{object-fit:contain;max-width:200px}
        .mark{width:38px;height:38px;border-radius:12px;background:var(--red);color:#fff;display:grid;place-items:center;box-shadow:0 8px 18px -8px rgba(220,38,38,.7)}
        .links{display:flex;gap:4px;margin-left:auto}
        .links a{padding:8px 14px;border-radius:999px;font-size:14px;font-weight:600;color:var(--soft);text-decoration:none}.links a:hover{background:var(--red-l);color:var(--red)}
        .nav-cta{display:flex;gap:10px;align-items:center}
        .burger{display:none;width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:#fff;cursor:pointer;place-items:center;margin-left:auto}
        .burger span,.burger span:before,.burger span:after{display:block;width:18px;height:2px;background:var(--ink);border-radius:2px;position:relative;content:''}
        .burger span:before{position:absolute;top:-6px}.burger span:after{position:absolute;top:6px}
        .drawer{display:none}
        /* hero */
        .hero{position:relative;padding:150px 0 90px;background:radial-gradient(900px 500px at 85% -5%,#fecdd3 0,transparent 60%),radial-gradient(700px 500px at -10% 30%,#ffe4e6 0,transparent 55%),#fff;overflow:hidden}
        .hero:before{content:'';position:absolute;inset:0;background-image:radial-gradient(#e2e8f0 1px,transparent 1px);background-size:26px 26px;mask-image:linear-gradient(180deg,#000,transparent 75%);-webkit-mask-image:linear-gradient(180deg,#000,transparent 75%);opacity:.55}
        .hero .wrap{position:relative;display:grid;grid-template-columns:1.05fr .95fr;gap:54px;align-items:center}
        .badge{display:inline-flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--red-m);color:var(--red-d);font-weight:700;font-size:13px;padding:6px 14px 6px 8px;border-radius:999px;box-shadow:0 6px 18px -10px rgba(220,38,38,.5)}
        .badge i{width:22px;height:22px;border-radius:50%;background:var(--red);color:#fff;display:grid;place-items:center}
        h1{font-size:clamp(38px,6vw,68px);line-height:1.04;letter-spacing:-.035em;font-weight:800;margin:20px 0 18px}
        .grad{background:linear-gradient(100deg,#dc2626,#f43f5e 60%,#fb7185);-webkit-background-clip:text;background-clip:text;color:transparent}
        .lead{font-size:clamp(16px,2vw,19px);color:var(--soft);max-width:560px}
        .cta{display:flex;flex-wrap:wrap;gap:12px;margin:30px 0 24px}
        .chips{display:flex;flex-wrap:wrap;gap:8px 16px;color:var(--soft);font-size:14px;font-weight:600}
        .chips span{display:inline-flex;align-items:center;gap:7px}.chips svg{color:var(--red)}
        .visual{position:relative}
        .frame{border-radius:30px;overflow:hidden;box-shadow:0 40px 80px -30px rgba(190,18,60,.45),0 0 0 1px rgba(254,205,211,.8);background:#fff;transform:rotate(1.2deg);transition:transform .5s}
        .visual:hover .frame{transform:rotate(0)}
        .frame img{width:100%;height:auto}
        .float{position:absolute;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border:1px solid var(--line);border-radius:16px;padding:10px 14px;font-size:13px;font-weight:700;box-shadow:0 18px 40px -18px rgba(15,23,42,.4);display:flex;align-items:center;gap:10px;animation:bob 6s ease-in-out infinite}
        .float b{display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:var(--red);color:#fff}
        .float small{display:block;color:var(--mute);font-weight:600;font-size:11px}
        .f1{left:-18px;bottom:16%}.f2{right:-12px;top:10%;animation-delay:-2.5s}
        @keyframes bob{50%{transform:translateY(-9px)}}
        /* stats */
        .stats{padding:0 0 30px}.stats .row{display:grid;grid-template-columns:repeat(4,1fr);background:#fff;border:1px solid var(--line);border-radius:26px;box-shadow:0 30px 60px -40px rgba(15,23,42,.35);margin-top:-28px;position:relative}
        .stat{padding:26px 22px;text-align:center;border-right:1px solid var(--line)}.stat:last-child{border:0}
        .stat b{display:block;font-size:clamp(26px,3.4vw,38px);font-weight:800;letter-spacing:-.03em;color:var(--red)}
        .stat span{font-size:13.5px;color:var(--soft);font-weight:500}
        /* sections */
        section.s{padding:96px 0}.s.alt{background:var(--bg)}
        .head{text-align:center;max-width:700px;margin:0 auto 52px}
        .eyebrow{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--red);background:var(--red-l);padding:5px 12px;border-radius:999px;margin-bottom:14px}
        h2{font-size:clamp(28px,4.2vw,44px);line-height:1.12;letter-spacing:-.03em;font-weight:800}
        .head p{margin-top:14px;color:var(--soft);font-size:17px}
        .grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
        .card{background:#fff;border:1px solid var(--line);border-radius:24px;padding:28px;transition:transform .25s,box-shadow .25s,border-color .25s}
        .card:hover{transform:translateY(-6px);border-color:var(--red-m);box-shadow:0 30px 50px -32px rgba(220,38,38,.45)}
        .ico{width:52px;height:52px;border-radius:16px;background:linear-gradient(135deg,#fff1f2,#ffe4e6);color:var(--red);display:grid;place-items:center;margin-bottom:18px;box-shadow:inset 0 0 0 1px var(--red-m)}
        .card h3{font-size:18px;letter-spacing:-.01em;margin-bottom:8px}.card p{color:var(--soft);font-size:15px}
        /* showcase */
        .show{display:grid;grid-template-columns:300px 1fr;gap:30px;align-items:start}
        .tabs{display:flex;flex-direction:column;gap:8px}
        .tab{text-align:left;border:1px solid var(--line);background:#fff;border-radius:18px;padding:14px 16px;cursor:pointer;font-family:inherit;transition:.2s}
        .tab b{display:block;font-size:15px}.tab span{display:none;font-size:13.5px;color:var(--soft);margin-top:4px;font-weight:500}
        .tab:hover{border-color:var(--red-m)}
        .tab.on{background:var(--red);border-color:var(--red);color:#fff;box-shadow:0 18px 34px -16px rgba(220,38,38,.7)}.tab.on span{display:block;color:#ffe4e6}
        .browser{background:#fff;border-radius:22px;border:1px solid var(--line);box-shadow:0 50px 90px -40px rgba(15,23,42,.45);overflow:hidden}
        .bar{display:flex;align-items:center;gap:7px;padding:12px 16px;background:#f1f5f9;border-bottom:1px solid var(--line)}
        .bar i{width:11px;height:11px;border-radius:50%;background:#cbd5e1}.bar i:nth-child(1){background:#f87171}.bar i:nth-child(2){background:#fbbf24}.bar i:nth-child(3){background:#4ade80}
        .bar em{margin-left:10px;flex:1;max-width:340px;background:#fff;border-radius:8px;padding:3px 12px;font-size:12px;color:var(--mute);font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .shot{position:relative;background:#fff}.shot img{width:100%;height:auto;transition:opacity .25s}
        .cap{display:none}
        /* steps */
        .steps{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;counter-reset:s}
        .step{position:relative;padding:30px 26px;border-radius:24px;background:#fff;border:1px solid var(--line)}
        .step:before{counter-increment:s;content:counter(s);display:grid;place-items:center;width:46px;height:46px;border-radius:15px;background:var(--red);color:#fff;font-weight:800;font-size:20px;margin-bottom:18px;box-shadow:0 12px 24px -10px rgba(220,38,38,.6)}
        .step h3{font-size:19px;margin-bottom:6px}.step p{color:var(--soft);font-size:15px}
        /* integrations */
        .logos{display:flex;flex-wrap:wrap;justify-content:center;gap:16px}
        .lg{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:14px 22px;font-weight:700;font-size:15px;transition:.25s}
        .lg:hover{transform:translateY(-4px);box-shadow:0 20px 36px -24px rgba(15,23,42,.4)}.lg img{width:30px;height:30px;object-fit:contain}
        /* security */
        .dark{background:#0f172a;color:#fff;position:relative;overflow:hidden}
        .dark:before{content:'';position:absolute;width:620px;height:620px;right:-180px;top:-260px;background:radial-gradient(circle,rgba(220,38,38,.55),transparent 65%)}
        .dark .head p{color:#94a3b8}.dark .eyebrow{background:rgba(220,38,38,.18);color:#fda4af}
        .grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;position:relative}
        .dark .card{background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.1);backdrop-filter:blur(6px)}.dark .card p{color:#94a3b8}
        .dark .card:hover{border-color:rgba(251,113,133,.5)}.dark .ico{background:rgba(220,38,38,.18);color:#fda4af;box-shadow:none}
        .gdata{position:relative;margin-top:34px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);border-radius:22px;padding:24px 26px}
        .gdata h3{font-size:17px;margin-bottom:8px}.gdata p{color:#cbd5e1;font-size:14.5px;line-height:1.7}.gdata a{color:#fda4af}
        /* faq */
        .faq{max-width:820px;margin:0 auto;display:grid;gap:12px}
        details{background:#fff;border:1px solid var(--line);border-radius:18px;padding:0 22px;transition:.2s}
        details[open]{border-color:var(--red-m);box-shadow:0 20px 40px -30px rgba(220,38,38,.5)}
        summary{cursor:pointer;padding:19px 0;font-weight:700;font-size:16.5px;list-style:none;display:flex;justify-content:space-between;gap:16px;align-items:center}
        summary::-webkit-details-marker{display:none}
        summary:after{content:'+';font-size:24px;color:var(--red);font-weight:500;transition:transform .2s;flex:none}
        details[open] summary:after{transform:rotate(45deg)}
        details p{padding:0 0 20px;color:var(--soft);font-size:15.5px}
        /* contact */
        .contact{display:grid;grid-template-columns:.9fr 1.1fr;gap:34px;align-items:start}
        .cinfo{background:linear-gradient(160deg,#dc2626,#9f1239);color:#fff;border-radius:30px;padding:38px;position:relative;overflow:hidden}
        .cinfo:after{content:'';position:absolute;width:300px;height:300px;border-radius:50%;right:-90px;bottom:-110px;background:rgba(255,255,255,.12)}
        .cinfo h2{color:#fff;font-size:clamp(26px,3.4vw,36px)}.cinfo p{color:#ffe4e6;margin:12px 0 26px}
        .ci{display:flex;gap:14px;align-items:flex-start;margin-top:16px;text-decoration:none;position:relative;z-index:1}
        .ci b{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:rgba(255,255,255,.18);flex:none}
        .ci small{display:block;color:#fecdd3;font-weight:600;font-size:12px}.ci span{font-weight:700;word-break:break-word}
        form.fm{background:#fff;border:1px solid var(--line);border-radius:30px;padding:34px;box-shadow:0 40px 70px -45px rgba(15,23,42,.4)}
        .two{display:grid;grid-template-columns:1fr 1fr;gap:14px}
        label.f{display:block;margin-bottom:14px;font-size:13.5px;font-weight:700}
        .in{width:100%;margin-top:6px;border:1px solid var(--line);border-radius:14px;padding:13px 15px;font:inherit;font-size:15px;background:#fff;transition:.2s}
        .in:focus{outline:0;border-color:var(--red);box-shadow:0 0 0 4px rgba(220,38,38,.12)}
        textarea.in{min-height:120px;resize:vertical}
        .hp{position:absolute;left:-9999px;opacity:0;height:0}
        .msg{margin-top:14px;border-radius:14px;padding:12px 16px;font-weight:600;font-size:14.5px;display:none}
        .msg.ok{display:block;background:#ecfdf5;color:#065f46}.msg.err{display:block;background:#fef2f2;color:#991b1b}
        /* footer */
        footer.ft{background:#0b1220;color:#cbd5e1;padding:64px 0 30px}
        .fg{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:34px}
        .ft .logo{color:#fff}.ft p{color:#94a3b8;font-size:14.5px;margin-top:14px;max-width:320px}
        .ft h4{color:#fff;font-size:14px;margin-bottom:14px}.ft ul{list-style:none;padding:0;display:grid;gap:10px}
        .ft ul a{color:#94a3b8;text-decoration:none;font-size:14.5px}.ft ul a:hover{color:#fff}
        .fb{margin-top:46px;padding-top:22px;border-top:1px solid rgba(255,255,255,.1);display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;font-size:13.5px;color:#94a3b8}
        .by{display:inline-flex;gap:6px;align-items:center;background:rgba(255,255,255,.07);border-radius:999px;padding:6px 14px;text-decoration:none;color:#cbd5e1;font-weight:600}.by b{color:#fb7185}
        /* modal */
        .modal{position:fixed;inset:0;z-index:80;background:rgba(15,23,42,.55);backdrop-filter:blur(6px);display:none;place-items:center;padding:18px}
        .modal.open{display:grid}.mc{background:#fff;border-radius:28px;max-width:440px;width:100%;padding:32px;box-shadow:0 50px 90px -30px rgba(0,0,0,.6);animation:pop .25s}
        @keyframes pop{from{transform:translateY(14px) scale(.97);opacity:0}}
        .wsin{display:block;width:100%;margin-top:6px;border:1px solid var(--line);border-radius:12px;padding:12px 13px;font:inherit;font-size:15px;outline:0;background:#fff}.wsin:focus{border-color:var(--red);box-shadow:0 0 0 4px rgba(220,38,38,.12)}
        .wspick{display:block;width:100%;text-align:left;border:1px solid var(--line);background:#fff;border-radius:12px;padding:12px 14px;margin-bottom:8px;font:inherit;font-weight:700;cursor:pointer}.wspick:hover{border-color:var(--red);background:#fef2f2}
        .mc h3{font-size:22px;margin-bottom:6px}.mc p{color:var(--soft);font-size:14.5px;margin-bottom:18px}
        .slug{display:flex;align-items:center;border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff}
        .slug:focus-within{border-color:var(--red);box-shadow:0 0 0 4px rgba(220,38,38,.12)}
        .slug em{font-style:normal;background:#f8fafc;padding:13px 12px;color:var(--mute);font-size:14px;border-right:1px solid var(--line);white-space:nowrap;max-width:50%;overflow:hidden;text-overflow:ellipsis}
        .slug input{flex:1;min-width:0;border:0;padding:13px;font:inherit;font-size:15px;outline:0}
        .rv{opacity:0;transform:translateY(22px);transition:opacity .7s cubic-bezier(.2,.7,.2,1),transform .7s cubic-bezier(.2,.7,.2,1)}.rv.vis{opacity:1;transform:none}
        @media(prefers-reduced-motion:reduce){.rv{opacity:1;transform:none;transition:none}.float{animation:none}html{scroll-behavior:auto}}
        @media(max-width:980px){
            .hero{padding:118px 0 70px}.hero .wrap{grid-template-columns:1fr;gap:44px}.visual{max-width:560px;margin:0 auto}
            .links,.nav-cta .btn-white{display:none}.burger{display:grid}.nav-cta{margin-left:auto}.nav-cta+.burger{margin-left:0}
            .drawer{position:fixed;inset:72px 0 auto 0;background:#fff;border-bottom:1px solid var(--line);padding:14px 22px 22px;box-shadow:0 30px 50px -30px rgba(15,23,42,.4);z-index:49}
            .drawer.open{display:grid;gap:4px}.drawer a{padding:13px 8px;font-weight:700;text-decoration:none;border-bottom:1px solid #f1f5f9}
            .grid3,.steps{grid-template-columns:1fr 1fr}.grid4{grid-template-columns:1fr 1fr}
            .show{grid-template-columns:1fr}.tabs{flex-direction:row;overflow-x:auto;gap:8px;padding-bottom:6px;scrollbar-width:none}.tab{flex:none;padding:11px 16px;border-radius:999px}.tab b{font-size:14px;white-space:nowrap}.tab span,.tab.on span{display:none}
            .cap{display:block;margin-top:14px;color:var(--soft);font-weight:500}
            .contact{grid-template-columns:1fr}.fg{grid-template-columns:1fr 1fr}
            .stats .row{grid-template-columns:1fr 1fr}.stat:nth-child(2){border-right:0}.stat:nth-child(-n+2){border-bottom:1px solid var(--line)}
        }
        @media(max-width:620px){
            .wrap{padding:0 18px}section.s{padding:68px 0}.head{margin-bottom:36px}
            .grid3,.steps,.grid4,.two{grid-template-columns:1fr}.fg{grid-template-columns:1fr}
            .hero{padding:104px 0 56px}.cta .btn{width:100%}.float{display:none}.frame{transform:none;border-radius:22px}
            .card{padding:22px}form.fm,.cinfo{padding:24px;border-radius:24px}.stat{padding:20px 10px}.nav-cta .btn-red{padding:9px 14px;font-size:13.5px}
        }
    </style>
</head>
<body>
<header class="nav" id="nav"><div class="wrap">
    <a class="logo" href="{{ url('/') }}" aria-label="{{ $name }}">
        @if($brand['logo_url'])<img src="{{ $brand['logo_url'] }}" alt="{{ $name }}" style="height:{{ $logoH }}px">
        @else<span class="mark">{!! $ico('calendar', 21) !!}</span>{{ $name }}@endif
    </a>
    <nav class="links" aria-label="Main">
        <a href="#features">Features</a>
        @if($sec['showcase'])<a href="#showcase">Screenshots</a>@endif
        @if($sec['steps'])<a href="#steps">How it works</a>@endif
        @if(!empty($billingLive))<a href="#pricing">Pricing</a>@endif
        @if($sec['faq'])<a href="#faq">FAQ</a>@endif
        @if($sec['contact'])<a href="#contact">Contact</a>@endif
    </nav>
    <div class="nav-cta">
        <button class="btn btn-white btn-sm" type="button" data-open="ws">Sign in</button>
        @if(!empty($billingLive))<a class="btn btn-red btn-sm" href="{{ url('/signup') }}">Start free trial</a>
        @elseif($sec['contact'])<a class="btn btn-red btn-sm" href="#contact">{{ $c['hero']['primary_label'] }}</a>@endif
    </div>
    <button class="burger" id="burger" type="button" aria-label="Menu"><span></span></button>
</div></header>
<div class="drawer" id="drawer">
    <a href="#features">Features</a>
    @if($sec['showcase'])<a href="#showcase">Screenshots</a>@endif
    @if($sec['steps'])<a href="#steps">How it works</a>@endif
    @if($sec['faq'])<a href="#faq">FAQ</a>@endif
    @if($sec['contact'])<a href="#contact">Contact</a>@endif
    <a href="#" data-open="ws">Sign in to your workspace</a>
</div>

<main>
<section class="hero"><div class="wrap">
    <div>
        <span class="badge rv"><i>{!! $ico('sparkles', 13) !!}</i>{{ $c['hero']['badge'] }}</span>
        <h1 class="rv">{{ $c['hero']['title'] }} <span class="grad">{{ $c['hero']['highlight'] }}</span></h1>
        <p class="lead rv">{{ $c['hero']['subtitle'] }}</p>
        <div class="cta rv">
            @if($c['hero']['primary_label'])<a class="btn btn-red" href="{{ $c['hero']['primary_link'] ?: '#contact' }}">{{ $c['hero']['primary_label'] }} {!! $ico('check', 18) !!}</a>@endif
            @if($c['hero']['secondary_label'])<a class="btn btn-white" href="{{ $c['hero']['secondary_link'] ?: '#showcase' }}">{{ $c['hero']['secondary_label'] }}</a>@endif
        </div>
        <div class="chips rv">@foreach($c['hero']['chips'] as $chip)<span>{!! $ico('check', 17) !!}{{ $chip }}</span>@endforeach</div>
    </div>
    <div class="visual rv">
        <div class="frame"><img src="{{ $img($c['hero']['image']) }}" alt="{{ $name }} scheduling dashboard illustration" fetchpriority="high" width="1122" height="1402"></div>
        <div class="float f1"><b>{!! $ico('check', 17) !!}</b><span>Meeting confirmed<small>Google Meet link added</small></span></div>
        <div class="float f2"><b>{!! $ico('bell', 16) !!}</b><span>Reminder sent<small>24 hours before</small></span></div>
    </div>
</div></section>

@if($sec['stats'] && count($c['stats']))
<section class="stats"><div class="wrap"><div class="row rv">
    @foreach($c['stats'] as $st)<div class="stat"><b>{{ $st['value'] }}</b><span>{{ $st['label'] }}</span></div>@endforeach
</div></div></section>
@endif

<section class="s" id="features"><div class="wrap">
    <div class="head rv"><span class="eyebrow">Features</span><h2>{{ $c['features']['title'] }}</h2><p>{{ $c['features']['subtitle'] }}</p></div>
    <div class="grid3">
        @foreach($c['features']['items'] as $f)
        <div class="card rv"><div class="ico">{!! $ico($f['icon'], 25) !!}</div><h3>{{ $f['title'] }}</h3><p>{{ $f['text'] }}</p></div>
        @endforeach
    </div>
</div></section>

@if($sec['showcase'] && count($c['showcase']['items']))
<section class="s alt" id="showcase"><div class="wrap">
    <div class="head rv"><span class="eyebrow">Screenshots</span><h2>{{ $c['showcase']['title'] }}</h2><p>{{ $c['showcase']['subtitle'] }}</p></div>
    <div class="show rv" id="show">
        <div class="tabs" role="tablist">
            @foreach($c['showcase']['items'] as $i => $it)
            <button type="button" class="tab {{ $i === 0 ? 'on' : '' }}" role="tab" data-img="{{ $img($it['image']) }}" data-text="{{ $it['text'] }}" data-title="{{ $it['title'] }}"><b>{{ $it['title'] }}</b><span>{{ $it['text'] }}</span></button>
            @endforeach
        </div>
        <div>
            <div class="browser">
                <div class="bar"><i></i><i></i><i></i><em id="shotUrl">{{ parse_url(url('/'), PHP_URL_HOST) }}/{{ \Illuminate\Support\Str::slug($c['showcase']['items'][0]['title']) }}</em></div>
                <div class="shot"><img id="shotImg" src="{{ $img($c['showcase']['items'][0]['image']) }}" alt="{{ $c['showcase']['items'][0]['title'] }} screen" loading="lazy"></div>
            </div>
            <p class="cap" id="shotCap">{{ $c['showcase']['items'][0]['text'] }}</p>
        </div>
    </div>
</div></section>
@endif

@if($sec['steps'] && count($c['steps']['items']))
<section class="s" id="steps"><div class="wrap">
    <div class="head rv"><span class="eyebrow">How it works</span><h2>{{ $c['steps']['title'] }}</h2></div>
    <div class="steps">@foreach($c['steps']['items'] as $s)<div class="step rv"><h3>{{ $s['title'] }}</h3><p>{{ $s['text'] }}</p></div>@endforeach</div>
</div></section>
@endif

@if($sec['integrations'])
<section class="s alt"><div class="wrap">
    <div class="head rv"><span class="eyebrow">Integrations</span><h2>{{ $c['integrations']['title'] }}</h2><p>{{ $c['integrations']['subtitle'] }}</p></div>
    <div class="logos">@foreach($providers as [$label, $file])<div class="lg rv"><img src="{{ asset('images/providers/'.$file.'.png') }}" alt="" loading="lazy">{{ $label }}</div>@endforeach</div>
</div></section>
@endif

@if($sec['security'])
<section class="s dark" id="security"><div class="wrap">
    <div class="head rv"><span class="eyebrow">Security and privacy</span><h2>{{ $c['security']['title'] }}</h2><p>{{ $c['security']['subtitle'] }}</p></div>
    <div class="grid4">@foreach($c['security']['items'] as $f)<div class="card rv"><div class="ico">{!! $ico($f['icon'], 25) !!}</div><h3>{{ $f['title'] }}</h3><p>{{ $f['text'] }}</p></div>@endforeach</div>
    @if($c['google']['title'])
    <div class="gdata rv"><h3>{{ $c['google']['title'] }}</h3><p>{{ $c['google']['text'] }} <a href="{{ url('/privacy-policy') }}">Read the Privacy Policy</a>.</p></div>
    @endif
</div></section>
@endif

@if(!empty($billingLive) && count($plans))
@php $sym = fn ($cur) => ['INR' => '₹', 'USD' => '$', 'EUR' => '€', 'GBP' => '£'][$cur] ?? ($cur.' '); @endphp
<section class="s" id="pricing"><div class="wrap">
    <div style="text-align:center;max-width:620px;margin:0 auto 34px"><h2 style="font-size:clamp(28px,4vw,40px);letter-spacing:-.03em;font-weight:800">Simple pricing</h2><p style="color:var(--soft);margin-top:8px">Try everything free for {{ $trialDays }} days. No payment needed to start.</p></div>
    <div style="display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">
    @foreach($plans as $pl)
        <div style="background:#fff;border:2px solid {{ $pl['is_popular'] ? 'var(--red)' : 'var(--line)' }};border-radius:22px;padding:26px;display:flex;flex-direction:column">
            @if($pl['is_popular'])<span style="align-self:flex-start;background:var(--red);color:#fff;font-size:11px;font-weight:800;padding:3px 10px;border-radius:99px;margin-bottom:8px">Most popular</span>@endif
            <b style="font-size:19px">{{ $pl['name'] }}</b>
            <p style="color:var(--soft);font-size:14px;margin-top:4px">{{ $pl['description'] }}</p>
            <div style="margin:14px 0 4px;display:grid;gap:3px">
            @foreach(['monthly' => '/month', 'yearly' => '/year', 'lifetime' => ' one-time'] as $k => $suffix)
                @if($pl['prices'][$k])<div><span style="font-size:{{ $loop->first || !$pl['prices']['monthly'] ? '32' : '18' }}px;font-weight:800;letter-spacing:-.03em">{{ $sym($pl['currency']) }}{{ number_format($pl['prices'][$k]) }}</span><span style="color:var(--soft);font-size:14px;font-weight:600">{{ $suffix }}</span></div>@endif
            @endforeach
            </div>
            <ul style="list-style:none;padding:0;margin:14px 0 20px;font-size:14px;flex:1">
                <li style="padding:3px 0">✓ {{ $pl['max_users'] ?? 'Unlimited' }} team members</li>
                <li style="padding:3px 0">✓ {{ $pl['max_event_types'] ?? 'Unlimited' }} event types</li>
                @foreach($pl['features'] as $f)<li style="padding:3px 0">✓ {{ $f }}</li>@endforeach
            </ul>
            <a class="btn {{ $pl['is_popular'] ? 'btn-red' : 'btn-white' }}" href="{{ url('/signup') }}">Start free trial</a>
        </div>
    @endforeach
    </div>
</div></section>
@endif
@if($sec['faq'] && count($c['faq']['items']))
<section class="s" id="faq"><div class="wrap">
    <div class="head rv"><span class="eyebrow">FAQ</span><h2>{{ $c['faq']['title'] }}</h2></div>
    <div class="faq">@foreach($c['faq']['items'] as $q)<details class="rv"><summary>{{ $q['q'] }}</summary><p>{{ $q['a'] }}</p></details>@endforeach</div>
</div></section>
@endif

@if($sec['contact'])
<section class="s alt" id="contact"><div class="wrap contact">
    <div class="cinfo rv">
        <h2>{{ $c['contact']['title'] }}</h2><p>{{ $c['contact']['subtitle'] }}</p>
        @if($c['contact']['email'])<a class="ci" href="mailto:{{ $c['contact']['email'] }}"><b>{!! $ico('message', 20) !!}</b><div><small>Email</small><span>{{ $c['contact']['email'] }}</span></div></a>@endif
        @if($c['contact']['phone'])<a class="ci" href="tel:{{ preg_replace('/[^0-9+]/', '', $c['contact']['phone']) }}"><b>{!! $ico('phone', 20) !!}</b><div><small>Phone</small><span>{{ $c['contact']['phone'] }}</span></div></a>@endif
        @if($wa)<a class="ci" href="https://wa.me/{{ $wa }}" target="_blank" rel="noopener"><b>{!! $ico('message', 20) !!}</b><div><small>WhatsApp</small><span>Chat with us</span></div></a>@endif
        @if($c['contact']['address'])<div class="ci"><b>{!! $ico('globe', 20) !!}</b><div><small>Office</small><span>{{ $c['contact']['address'] }}</span></div></div>@endif
    </div>
    <form class="fm rv" id="leadForm" novalidate>
        <div class="two">
            <label class="f">Your name<input class="in" name="name" required maxlength="120" autocomplete="name"></label>
            <label class="f">Work email<input class="in" type="email" name="email" required maxlength="190" autocomplete="email"></label>
        </div>
        <div class="two">
            <label class="f">Phone (optional)<input class="in" name="phone" maxlength="40" autocomplete="tel"></label>
            <label class="f">Company (optional)<input class="in" name="company" maxlength="160" autocomplete="organization"></label>
        </div>
        <label class="f">How can we help?<textarea class="in" name="message" required maxlength="3000"></textarea></label>
        <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn btn-red" style="width:100%" type="submit">{{ $c['contact']['button_label'] ?: 'Send message' }}</button>
        <div class="msg" id="leadMsg" role="status"></div>
    </form>
</div></section>
@endif
</main>

<footer class="ft"><div class="wrap">
    <div class="fg">
        <div>
            <a class="logo" href="{{ url('/') }}">@if($brand['logo_url'])<img src="{{ $brand['logo_url'] }}" alt="{{ $name }}" style="height:{{ $logoH }}px;background:#fff;border-radius:10px;padding:5px 8px">@else<span class="mark">{!! $ico('calendar', 21) !!}</span>{{ $name }}@endif</a>
            <p>{{ $c['footer']['tagline'] }}</p>
        </div>
        <div><h4>Product</h4><ul><li><a href="#features">Features</a></li>@if($sec['showcase'])<li><a href="#showcase">Screenshots</a></li>@endif @if($sec['faq'])<li><a href="#faq">FAQ</a></li>@endif</ul></div>
        <div><h4>Legal</h4><ul><li><a href="{{ url('/privacy-policy') }}">Privacy Policy</a></li><li><a href="{{ url('/terms-and-conditions') }}">Terms &amp; Conditions</a></li></ul></div>
        <div><h4>Get in touch</h4><ul>@if($sec['contact'])<li><a href="#contact">Contact us</a></li>@endif<li><a href="#" data-open="ws">Sign in</a></li></ul></div>
    </div>
    <div class="fb"><span>&copy; {{ date('Y') }} {{ $name }}. All rights reserved.</span><a class="by" href="https://devobyte.com" target="_blank" rel="noopener">Made by <b>Devobyte</b></a></div>
</div></footer>

<div class="modal" id="ws" role="dialog" aria-modal="true" aria-labelledby="wsT">
    <form class="mc" id="wsForm">
        <h3 id="wsT">Sign in</h3>
        <p>Use your work email and password. We will open your company workspace automatically.</p>
        <label class="f">Email<input class="wsin" id="wsEmail" type="email" required autocomplete="username" autocapitalize="off" placeholder="you@company.com"></label>
        <label class="f">Password<input class="wsin" id="wsPass" type="password" required autocomplete="current-password" placeholder="Your password"></label>
        <label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--soft)"><input id="wsRem" type="checkbox" checked style="flex:none;width:auto"> Keep me signed in</label>
        <div id="wsErr" style="color:#b91c1c;font-size:13.5px;font-weight:600;margin-top:12px;display:none"></div>
        <div id="wsPick" style="display:none;margin-top:14px"><p style="margin-bottom:8px;font-weight:700">Choose your workspace</p></div>
        <div style="display:flex;gap:10px;margin-top:18px"><button class="btn btn-red" id="wsGo" style="flex:1" type="submit">Sign in</button><button class="btn btn-white" type="button" data-close>Cancel</button></div>
    </form>
</div>


<script>
(function(){
  var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var nav=$('#nav');function sc(){nav.classList.toggle('sc',window.scrollY>12)}sc();window.addEventListener('scroll',sc,{passive:true});
  var dr=$('#drawer');$('#burger').addEventListener('click',function(){dr.classList.toggle('open')});
  $$('#drawer a').forEach(function(a){a.addEventListener('click',function(){dr.classList.remove('open')})});
  // scroll reveal
  var rv=$$('.rv');
  if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("vis");io.unobserve(e.target)}})},{threshold:.12});rv.forEach(function(el,i){el.style.transitionDelay=(i%3)*70+'ms';io.observe(el)})}else{rv.forEach(function(el){el.classList.add("vis")})}
  // screenshots
  var img=$('#shotImg');if(img){var cap=$('#shotCap'),url=$('#shotUrl'),host=location.host;
    $$('.tab').forEach(function(t){t.addEventListener('click',function(){
      $$('.tab').forEach(function(x){x.classList.remove('on')});t.classList.add('on');
      img.style.opacity=.15;var n=new Image();n.onload=function(){img.src=t.dataset.img;img.alt=t.dataset.title+' screen';img.style.opacity=1};n.onerror=function(){img.style.opacity=1};n.src=t.dataset.img;
      cap.textContent=t.dataset.text;url.textContent=host+'/'+t.dataset.title.toLowerCase().replace(/[^a-z0-9]+/g,'-');
      if(window.innerWidth<=980)t.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
    })})}
  // sign-in modal
  var m=$('#ws');function open(){m.classList.add('open');setTimeout(function(){$('#wsEmail').focus()},50)}function close(){m.classList.remove('open')}
  $$('[data-open="ws"]').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();dr.classList.remove('open');open()})});
  $$('[data-close]').forEach(function(b){b.addEventListener('click',close)});m.addEventListener('click',function(e){if(e.target===m)close()});document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
  $('#wsForm').addEventListener('submit',function(e){e.preventDefault();
    var err=$('#wsErr'),pick=$('#wsPick'),go=$('#wsGo');err.style.display='none';pick.style.display='none';
    go.disabled=true;go.textContent='Signing in...';
    fetch('/find-workspace',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','X-CSRF-TOKEN':$('meta[name=csrf-token]').content},body:JSON.stringify({email:$('#wsEmail').value.trim(),password:$('#wsPass').value,remember:$('#wsRem').checked})})
      .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
      .then(function(x){
        if(!x.ok){err.textContent=(x.j&&x.j.message)||'Something went wrong. Please try again.';err.style.display='block';return}
        var w=x.j.workspaces||[];
        if(w.length===1){location.href=w[0].url;return}
        pick.innerHTML='<p style="margin-bottom:8px;font-weight:700">Choose your workspace</p>';
        w.forEach(function(it){var b=document.createElement('button');b.type='button';b.className='wspick';b.textContent=it.name;b.addEventListener('click',function(){location.href=it.url});pick.appendChild(b)});
        pick.style.display='block';
      })
      .catch(function(){err.textContent='Network error. Please try again.';err.style.display='block'})
      .then(function(){go.disabled=false;go.textContent='Sign in'})});
  // contact form
  var f=$('#leadForm');if(f){var msg=$('#leadMsg');f.addEventListener('submit',function(e){e.preventDefault();
    if(!f.checkValidity()){f.reportValidity();return}
    var b=f.querySelector('button[type=submit]');b.disabled=true;msg.className='msg';
    var body={};new FormData(f).forEach(function(v,k){body[k]=v});
    fetch('/contact',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','X-CSRF-TOKEN':$('meta[name=csrf-token]').content},body:JSON.stringify(body)})
      .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
      .then(function(x){if(x.ok){f.reset();msg.textContent='Thank you! We have received your message and will reply soon.';msg.className='msg ok'}else{msg.textContent=(x.j&&x.j.message)||'Something went wrong. Please try again.';msg.className='msg err'}})
      .catch(function(){msg.textContent='Network error. Please try again.';msg.className='msg err'})
      .then(function(){b.disabled=false})})}
})();
</script>
</body>
</html>
