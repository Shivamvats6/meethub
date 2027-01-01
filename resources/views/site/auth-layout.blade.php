@php
    $name = $brand['name'];
    $favicon = $brand['favicon_url'] ?: \App\Support\Platform::pwaIcon('favicon-32.png');
@endphp
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>@yield('title') · {{ $name }}</title>
<link rel="icon" href="{{ $favicon }}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--red:#dc2626;--red-d:#b91c1c;--red-l:#fff1f2;--red-m:#fecdd3;--ink:#0f172a;--soft:#475569;--line:#e2e8f0}
*{box-sizing:border-box;margin:0}body{font-family:Inter,system-ui,sans-serif;color:var(--ink);background:#fbf7f6;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:var(--red);font-weight:600}
.auth{display:grid;grid-template-columns:1.05fr 1fr;min-height:100vh}
.hero{position:sticky;top:0;height:100vh;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;padding:44px 52px}
.hero{background:#fdf2f1}.hero picture{position:absolute;left:0;top:0;width:100%;height:64%}.hero img.bg{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 25%}
.hero:after{content:"";position:absolute;left:0;right:0;top:calc(64% - 110px);height:110px;background:linear-gradient(to bottom,transparent,#fdf2f1)}
.hero>*{position:relative;z-index:1}
.chip{display:inline-flex;align-items:center;gap:10px;width:fit-content;background:rgba(255,255,255,.9);border-radius:18px;padding:9px 16px;box-shadow:0 10px 30px -14px rgba(15,23,42,.35);backdrop-filter:blur(8px);color:var(--ink);text-decoration:none;font-weight:800;font-size:19px}
.chip img{height:36px;max-width:220px;object-fit:contain}
.pill{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--red-d);background:rgba(255,255,255,.85);border:1px solid var(--red-m);border-radius:99px;padding:5px 13px}
.hero h2{font-size:clamp(28px,3vw,40px);line-height:1.12;letter-spacing:-.03em;font-weight:800;margin-top:14px}
.hero p.s{margin-top:8px;color:var(--soft);font-weight:500;font-size:14.5px;max-width:470px}
.perks{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px;max-width:520px;list-style:none;padding:0}
.perks li{display:flex;gap:10px;background:rgba(255,255,255,.82);border:1px solid #fff;border-radius:16px;padding:11px 12px;box-shadow:0 10px 26px -18px rgba(15,23,42,.4);backdrop-filter:blur(8px)}
.perks i{flex:none;width:32px;height:32px;border-radius:10px;background:var(--red-l);color:var(--red-d);display:grid;place-items:center;font-style:normal;font-weight:800}
.perks b{display:block;font-size:13px;line-height:1.25}.perks span{display:block;font-size:12px;line-height:1.35;color:var(--soft)}
.main{display:flex;flex-direction:column;min-width:0}
.banner{display:none;position:relative;height:150px;overflow:hidden}
.banner picture,.banner img.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.banner:after{content:"";position:absolute;inset:auto 0 0;height:60%;background:linear-gradient(to top,#fbf7f6,transparent)}.banner .chip{position:relative;z-index:1;margin:18px}
.pane{flex:1;display:flex;align-items:center;justify-content:center;padding:36px 28px}
.box{width:100%;max-width:@yield('boxw','440px')}
.card{background:#fff;border:1px solid #fff;border-radius:28px;padding:34px;box-shadow:0 30px 80px -30px rgba(15,23,42,.35),0 0 0 1px rgba(15,23,42,.04)}
.card .gold{height:3px;border-radius:3px;background:linear-gradient(90deg,#7f1d1d,#dc2626,#d4af37);margin:-34px -34px 26px;border-radius:28px 28px 0 0}
h1{font-size:28px;letter-spacing:-.03em;font-weight:800;line-height:1.15}.lead{color:var(--soft);font-size:14.5px;margin:8px 0 22px}
label{display:block;font-size:13.5px;font-weight:700;margin-bottom:14px}label span.h{font-weight:500;color:var(--soft)}
input{width:100%;margin-top:6px;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font:inherit;font-size:16px;background:#fff}input:focus{outline:2px solid var(--red-m);border-color:var(--red)}
.slug{display:flex;align-items:center;border:1px solid var(--line);border-radius:12px;margin-top:6px;overflow:hidden}.slug i{font-style:normal;padding:0 0 0 14px;color:var(--soft);font-size:14px;white-space:nowrap}.slug input{border:0;margin:0;border-radius:0;padding-left:2px}.slug input:focus{outline:0}
.go{width:100%;border:0;background:var(--red);color:#fff;font:inherit;font-weight:800;padding:14px;border-radius:14px;cursor:pointer;font-size:16px;box-shadow:0 10px 24px -8px rgba(220,38,38,.55)}.go:hover{background:var(--red-d)}.go:disabled{opacity:.6}
.alt{display:block;width:100%;margin-top:10px;border:1px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-weight:700;font-size:14.5px;padding:12px;border-radius:14px;cursor:pointer;text-align:center;text-decoration:none}.alt:hover{border-color:var(--red-m);color:var(--red)}
.err{background:#fef2f2;color:#991b1b;border-radius:12px;padding:10px 14px;font-size:14px;margin-bottom:14px;display:none}.hp{position:absolute;left:-9999px}
.or{display:flex;align-items:center;gap:12px;margin:18px 0 2px;color:#94a3b8;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.1em}.or:before,.or:after{content:"";flex:1;height:1px;background:var(--line)}
.foot{text-align:center;font-size:14px;color:var(--soft);margin-top:18px}
.legal{text-align:center;font-size:12.5px;color:#94a3b8;margin-top:22px}.legal a{color:#94a3b8;font-weight:500}
.pick{display:block;width:100%;text-align:left;margin-top:8px;border:1px solid var(--line);background:#fff;border-radius:12px;padding:12px 14px;font:inherit;font-weight:700;cursor:pointer}.pick:hover{border-color:var(--red);color:var(--red)}
@media(max-width:960px){.auth{grid-template-columns:1fr}.hero{display:none}.banner{display:block}.pane{align-items:flex-start;padding:0 16px 32px;margin-top:-34px;position:relative;z-index:1}.card{padding:26px 22px;border-radius:24px}.card .gold{margin:-26px -22px 22px;border-radius:24px 24px 0 0}}
@yield('css')
</style>
</head>
<body>
<div class="auth">
  <aside class="hero">
    <picture><source srcset="{{ asset('images/login-hero.webp') }}" type="image/webp"><img class="bg" src="{{ asset('images/login-hero.jpg') }}" alt=""></picture>
    <a class="chip" href="{{ url('/') }}">@if($brand['logo_url'])<img src="{{ $brand['logo_url'] }}" alt="{{ $name }}">@else{{ $name }}@endif</a>
    <div>
      <span class="pill">Premium scheduling</span>
      <h2>@yield('tagline','Your time, beautifully booked.')</h2>
      <p class="s">@yield('sub','Booking pages, calendar sync, reminders, contracts and invoices, all in one place.')</p>
      <ul class="perks">
        <li><i>📅</i><div><b>Booking pages that convert</b><span>Share one link. Clients pick a time.</span></div></li>
        <li><i>🎥</i><div><b>Meet, Zoom &amp; Teams</b><span>Calendar sync and video links.</span></div></li>
        <li><i>✍️</i><div><b>Contracts &amp; invoices</b><span>From first call to signed and paid.</span></div></li>
        <li><i>🔒</i><div><b>Private by design</b><span>Your own isolated workspace.</span></div></li>
      </ul>
    </div>
  </aside>
  <main class="main">
    <div class="banner"><picture><source srcset="{{ asset('images/login-hero.webp') }}" type="image/webp"><img class="bg" src="{{ asset('images/login-hero.jpg') }}" alt=""></picture><a class="chip" href="{{ url('/') }}">@if($brand['logo_url'])<img src="{{ $brand['logo_url'] }}" alt="{{ $name }}" style="height:30px">@else{{ $name }}@endif</a></div>
    <div class="pane"><div class="box">
      @yield('content')
      <p class="legal"><a href="{{ url('/privacy-policy') }}">Privacy Policy</a> &middot; <a href="{{ url('/terms-and-conditions') }}">Terms &amp; Conditions</a></p>
    </div></div>
  </main>
</div>
@yield('script')
</body></html>
