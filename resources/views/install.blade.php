@php
    $name = \App\Models\Setting::get('app_name', \App\Support\Platform::name());
    $color = \App\Models\Setting::get('primary_color', '#DC2626');
    $logoPath = \App\Models\Setting::get('logo_path');
    $icon = \App\Support\Platform::pwaIcon('icon-512.png');
    $home = url('/');
    $link = url('/install');
@endphp
<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Install {{ $name }}</title>
<meta name="description" content="Install {{ $name }} on your phone: one tap, no app store.">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#7F1D1D">
<link rel="manifest" href="{{ url('/manifest.webmanifest') }}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="{{ $name }}">
<link rel="apple-touch-icon" href="{{ \App\Support\Platform::pwaIcon('apple-touch-icon.png') }}">
<link rel="icon" href="{{ \App\Support\Platform::pwaIcon('favicon-32.png') }}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--b:{{ $color }};--b2:#991B1B}
*{box-sizing:border-box;margin:0}
html,body{min-height:100%}
body{font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:#fff;background:#12060a;overflow-x:hidden;-webkit-font-smoothing:antialiased}
.bg{position:fixed;inset:0;z-index:0;background:radial-gradient(900px 600px at 80% -10%,#b91c1c55,transparent 60%),radial-gradient(700px 500px at -10% 40%,#7c3aed40,transparent 60%),radial-gradient(800px 600px at 50% 120%,#f9731640,transparent 60%),#12060a}
.bg:after{content:"";position:absolute;inset:0;background-image:radial-gradient(#ffffff14 1px,transparent 1px);background-size:26px 26px;mask-image:linear-gradient(#000,transparent 85%)}
.wrap{position:relative;z-index:1;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:max(28px,env(safe-area-inset-top)) 20px max(28px,env(safe-area-inset-bottom))}
.card{width:100%;max-width:440px;text-align:center}
.iconwrap{position:relative;width:132px;height:132px;margin:0 auto 26px}
.iconwrap:before{content:"";position:absolute;inset:-26px;background:radial-gradient(circle,#ef444488,transparent 65%);filter:blur(14px);animation:pulse 3.2s ease-in-out infinite}
.iconwrap img{position:relative;width:132px;height:132px;border-radius:30px;box-shadow:0 24px 60px -12px #000a,0 0 0 1px #ffffff22;animation:float 5s ease-in-out infinite}
@keyframes float{50%{transform:translateY(-7px)}}
@keyframes pulse{50%{opacity:.55;transform:scale(1.08)}}
.pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#fecaca;background:#ffffff12;border:1px solid #ffffff22;padding:6px 12px;border-radius:99px;margin-bottom:14px;backdrop-filter:blur(6px)}
h1{font-size:34px;line-height:1.1;font-weight:800;letter-spacing:-.02em}
h1 span{background:linear-gradient(90deg,#fca5a5,#fdba74);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{margin:12px auto 0;max-width:340px;color:#e7c7cb;font-size:15px;line-height:1.55}
.feats{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:22px 0 28px}
.feats span{font-size:12.5px;font-weight:600;color:#fde2e2;background:#ffffff10;border:1px solid #ffffff1c;padding:7px 12px;border-radius:99px}
.btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;border:0;cursor:pointer;font:inherit;font-size:17px;font-weight:700;color:#fff;padding:17px 22px;border-radius:18px;background:linear-gradient(135deg,#ef4444,#b91c1c);box-shadow:0 14px 34px -10px #ef4444cc,inset 0 1px 0 #ffffff40;text-decoration:none;transition:transform .15s,box-shadow .15s}
.btn:active{transform:scale(.98)}
.btn svg{flex:none}
.ghost{background:#ffffff12;box-shadow:inset 0 0 0 1px #ffffff26;font-size:14.5px;padding:13px 18px;margin-top:10px}
.panel{margin-top:18px;text-align:left;background:#ffffff0d;border:1px solid #ffffff1f;border-radius:20px;padding:18px;backdrop-filter:blur(10px)}
.panel h3{font-size:14px;font-weight:800;margin-bottom:12px;color:#fecaca}
.step{display:flex;gap:12px;align-items:flex-start;margin-bottom:12px;font-size:14.5px;line-height:1.45;color:#f3dede}
.step:last-child{margin-bottom:0}
.n{flex:none;width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#ef4444,#b91c1c);display:grid;place-items:center;font-size:13px;font-weight:800}
.step b{color:#fff}
.ico{display:inline-block;vertical-align:-4px;margin:0 2px;color:#fff}
.hide{display:none!important}
.qr{display:flex;flex-direction:column;align-items:center;gap:10px}
.qr .box{background:#fff;border-radius:18px;padding:12px;width:176px;height:176px;display:grid;place-items:center}
.qr .box svg{width:100%;height:100%}
.qr p{font-size:13px;color:#e7c7cb;text-align:center}
.ok{display:flex;gap:10px;align-items:center;justify-content:center;margin-bottom:12px;color:#bbf7d0;font-weight:700}
.foot{margin-top:26px;font-size:12px;color:#b89aa0;text-align:center}
.foot a{color:#fecaca;text-decoration:none}
.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,30px);opacity:0;background:#fff;color:#111;font-weight:700;font-size:13px;padding:10px 16px;border-radius:12px;transition:.25s;z-index:5}
.toast.on{opacity:1;transform:translate(-50%,0)}
@media(min-width:700px){h1{font-size:40px}.card{max-width:480px}}
</style>
</head>
<body>
<div class="bg"></div>
<main class="wrap"><div class="card">
  <div class="iconwrap"><img src="{{ $icon }}" alt="{{ $name }} app icon" width="132" height="132"></div>
  <span class="pill">Free · No app store needed</span>
  <h1>Get the <span>{{ $name }}</span> app</h1>
  <p class="sub">Install it on your phone in one tap. It opens full screen like a real app, with its own icon on your home screen.</p>
  <div class="feats"><span>⚡ Opens instantly</span><span>🔔 Always up to date</span><span>📱 Full-screen</span></div>

  <div id="installed" class="hide">
    <div class="ok"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/></svg> App is installed</div>
    <a class="btn" href="{{ $home }}">Open {{ $name }}</a>
  </div>

  <div id="main">
    <button id="go" class="btn" type="button">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/></svg>
      <span id="golabel">Install app</span>
    </button>

    <div id="ios" class="panel hide">
      <h3>Install on iPhone / iPad</h3>
      <div class="step"><span class="n">1</span><span>Open this page in <b>Safari</b> (Chrome or in-app browsers can't install on iPhone).</span></div>
      <div class="step"><span class="n">2</span><span>Tap the <b>Share</b> button <svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/></svg> at the bottom of the screen.</span></div>
      <div class="step"><span class="n">3</span><span>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</span></div>
    </div>

    <div id="android" class="panel hide">
      <h3>Install on Android</h3>
      <div class="step"><span class="n">1</span><span>Open this page in <b>Chrome</b>.</span></div>
      <div class="step"><span class="n">2</span><span>Tap the <b>⋮</b> menu at the top right.</span></div>
      <div class="step"><span class="n">3</span><span>Tap <b>Install app</b> (or <b>Add to Home screen</b>), then confirm.</span></div>
    </div>

    <div id="desk" class="panel hide">
      <div class="qr">
        <div class="box" id="qrbox"></div>
        <p><b style="color:#fff">On a computer?</b> Scan this QR code with your phone's camera to install the app there.</p>
      </div>
    </div>

    <button id="copy" class="btn ghost" type="button">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy install link to share
    </button>
  </div>

  <p class="foot">Already using it in a browser? <a href="{{ $home }}">Continue in browser</a></p>
</div></main>
<div class="toast" id="toast">Link copied</div>

<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js" async></script>
<script>
(function(){
  var LINK = @json($link), HOME = @json($home);
  var $ = function(i){return document.getElementById(i)};
  var ua = navigator.userAgent;
  var ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  var android = /android/i.test(ua);
  var mobile = ios || android;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var deferred = null;

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});

  function show(id,on){ $(id).classList.toggle('hide',!on) }
  function refresh(){
    if (standalone){ show('installed',true); show('main',false); return }
    show('ios', ios);
    if (!mobile) $('golabel').textContent = deferred ? 'Install on this computer' : 'Install app';
  }
  refresh();

  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); deferred = e; refresh() });
  window.addEventListener('appinstalled', function(){ standalone = true; refresh() });

  $('go').addEventListener('click', function(){
    if (deferred){
      deferred.prompt();
      deferred.userChoice.then(function(){ deferred = null; refresh() });
      return;
    }
    // No one-tap install available (iPhone, some browsers): show the manual steps.
    if (ios){ show('ios',true); $('ios').scrollIntoView({behavior:'smooth',block:'center'}); return }
    if (android){ show('android',true); $('android').scrollIntoView({behavior:'smooth',block:'center'}); return }
    toast('Use your browser menu (⋮) → Install app, or scan the QR with your phone');
  });

  function toast(m){ var t=$('toast'); t.textContent=m; t.classList.add('on'); setTimeout(function(){t.classList.remove('on')},2600) }
  $('copy').addEventListener('click', function(){
    var done = function(){ toast('Link copied') };
    if (navigator.share && mobile){ navigator.share({title:document.title,url:LINK}).catch(function(){}); return }
    if (navigator.clipboard) navigator.clipboard.writeText(LINK).then(done).catch(function(){ prompt('Copy this link', LINK) });
    else prompt('Copy this link', LINK);
  });

  // QR code (desktop only)
  var tries = 0;
  (function qr(){
    if (mobile) return;
    if (window.qrcode){
      try { var q = qrcode(0,'M'); q.addData(LINK); q.make(); $('qrbox').innerHTML = q.createSvgTag({cellSize:4,margin:0,scalable:true}); show('desk',!standalone); } catch(e){}
    } else if (tries++ < 30) setTimeout(qr,200);
  })();
})();
</script>
</body>
</html>
