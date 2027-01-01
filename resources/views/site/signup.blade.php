@php
    $name = $brand['name'];
    $favicon = $brand['favicon_url'] ?: \App\Support\Platform::pwaIcon('favicon-32.png');
    $sym = fn ($c) => ['INR' => '₹', 'USD' => '$', 'EUR' => '€', 'GBP' => '£'][$c] ?? ($c.' ');
@endphp
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>Start your free trial · {{ $name }}</title>
<link rel="icon" href="{{ $favicon }}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--red:#dc2626;--red-d:#b91c1c;--red-l:#fff1f2;--red-m:#fecdd3;--ink:#0f172a;--soft:#475569;--line:#e2e8f0}
*{box-sizing:border-box;margin:0}body{font-family:Inter,system-ui,sans-serif;color:var(--ink);background:linear-gradient(180deg,#fff1f2,#fff 360px);line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:var(--red);font-weight:600}.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
header{padding:22px 0}header a.logo{display:inline-flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:800;font-size:20px}header img{height:36px}
h1{font-size:clamp(28px,5vw,44px);letter-spacing:-.03em;font-weight:800;text-align:center;margin-top:18px}.sub{text-align:center;color:var(--soft);margin:10px auto 0;max-width:560px}
.tog{display:flex;justify-content:center;gap:4px;margin:26px auto 22px;background:#fff;border:1px solid var(--line);border-radius:999px;padding:4px;width:max-content;max-width:100%}
.tog button{border:0;background:none;padding:9px 18px;border-radius:999px;font:inherit;font-weight:700;font-size:14px;color:var(--soft);cursor:pointer}.tog button.on{background:var(--red);color:#fff}
.plans{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr))}
.plan{background:#fff;border:2px solid var(--line);border-radius:22px;padding:24px;cursor:pointer;text-align:left;font:inherit;position:relative;transition:.2s}
.plan:hover{transform:translateY(-3px);box-shadow:0 18px 40px -24px rgba(15,23,42,.4)}.plan.on{border-color:var(--red);box-shadow:0 0 0 4px var(--red-l)}
.plan .pop{position:absolute;top:-11px;right:18px;background:var(--red);color:#fff;font-size:11px;font-weight:800;padding:3px 10px;border-radius:99px}
.plan b{font-size:18px}.plan .pr{font-size:32px;font-weight:800;letter-spacing:-.03em;margin:8px 0 2px}.plan .pr small{font-size:14px;color:var(--soft);font-weight:600}
.plan p{color:var(--soft);font-size:14px}.plan ul{list-style:none;padding:0;margin:14px 0 0;font-size:14px}.plan li{padding:3px 0 3px 22px;position:relative}.plan li:before{content:"✓";position:absolute;left:0;color:var(--red);font-weight:800}
form{background:#fff;border:1px solid var(--line);border-radius:24px;padding:28px;margin:30px auto 60px;max-width:560px;box-shadow:0 24px 60px -36px rgba(15,23,42,.45)}
label{display:block;font-size:13.5px;font-weight:700;margin-bottom:14px}label span.h{font-weight:500;color:var(--soft)}
input{width:100%;margin-top:6px;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font:inherit;font-size:16px;background:#fff}input:focus{outline:2px solid var(--red-m);border-color:var(--red)}
.slug{display:flex;align-items:center;border:1px solid var(--line);border-radius:12px;margin-top:6px;overflow:hidden}.slug i{font-style:normal;padding:0 0 0 14px;color:var(--soft);font-size:14px;white-space:nowrap}.slug input{border:0;margin:0;border-radius:0;padding-left:2px}.slug input:focus{outline:0}
.go{width:100%;border:0;background:var(--red);color:#fff;font:inherit;font-weight:800;padding:14px;border-radius:14px;cursor:pointer;font-size:16px;box-shadow:0 10px 24px -8px rgba(220,38,38,.55)}.go:disabled{opacity:.6}
.err{background:#fef2f2;color:#991b1b;border-radius:12px;padding:10px 14px;font-size:14px;margin-bottom:14px;display:none}.hp{position:absolute;left:-9999px}
.soon{max-width:520px;margin:50px auto;background:#fff;border:1px solid var(--line);border-radius:24px;padding:40px;text-align:center}
.otp{display:flex;justify-content:center;gap:8px;margin:18px 0 6px}.otp input{width:46px;height:56px;margin:0;text-align:center;font-size:24px;font-weight:800;padding:0;border-radius:14px;background:#f8fafc}.otp input.f{border-color:var(--red);background:#fff}
.back,.rs{display:block;margin:14px auto 0;background:none;border:0;font:inherit;font-weight:700;font-size:14px;color:var(--soft);cursor:pointer}.rs{color:var(--red)}.rs:disabled{color:#94a3b8;cursor:default}
.ok{background:#ecfdf5;color:#065f46;border-radius:12px;padding:10px 14px;font-size:14px;margin-bottom:6px;text-align:center}.gold{height:3px;border-radius:3px;background:linear-gradient(90deg,#7f1d1d,#dc2626,#d4af37);margin:-28px -28px 24px;border-radius:24px 24px 0 0}
@media(max-width:520px){.otp input{width:42px;height:52px}}
@media(max-width:520px){form{padding:20px;border-radius:20px}.plan{padding:20px}}
</style>
</head>
<body>
<header><div class="wrap"><a class="logo" href="{{ url('/') }}">@if($brand['logo_url'])<img src="{{ $brand['logo_url'] }}" alt="{{ $name }}">@else{{ $name }}@endif</a></div></header>
<main class="wrap">
@if(! $live)
    <div class="soon"><h1 style="margin:0;font-size:28px">Sign-ups open soon</h1><p class="sub">We are getting ready to welcome new teams. Please check back shortly.</p><p style="margin-top:22px"><a href="{{ url('/') }}">← Back to home</a></p></div>
@else
    <h1>Start your {{ $trialDays }}-day free trial</h1>
    <p class="sub">No payment today. Pick a plan, create your workspace and start booking. Pay only when your trial ends.</p>
    <div class="tog" id="tog"></div>
    <div class="plans" id="plans"></div>
    <form id="f" autocomplete="on">
        <div class="gold"></div>
        <div class="err" id="err"></div>
        <div id="s1">
        <input class="hp" name="website" tabindex="-1" autocomplete="off">
        <label>Company / team name<input name="company" required maxlength="120" autocomplete="organization"></label>
        <label>Your workspace address <span class="h">(optional)</span><span class="slug"><i>{{ parse_url(url('/'), PHP_URL_HOST) }}/</i><input name="slug" maxlength="40" placeholder="your-company" autocapitalize="none"></span></label>
        <label>Your name<input name="name" required maxlength="120" autocomplete="name"></label>
        <label>Work email<input name="email" type="email" required autocomplete="email"></label>
        <label>Password <span class="h">(min 8 characters)</span><input name="password" type="password" required minlength="8" autocomplete="new-password"></label>
        <p style="font-size:13px;color:var(--soft);text-align:center;margin:0 0 14px">By continuing you agree to our <a href="{{ url('/terms-and-conditions') }}" target="_blank" rel="noopener">Terms and Conditions</a> and <a href="{{ url('/privacy-policy') }}" target="_blank" rel="noopener">Privacy Policy</a>.</p>
        <button class="go" id="go">Continue</button>
        <p style="text-align:center;margin-top:14px;font-size:14px;color:var(--soft)">Already have a workspace? <a href="{{ url('/') }}">Sign in</a></p>
        </div>
        <div id="s2" style="display:none">
            <h2 style="font-size:22px;letter-spacing:-.02em;text-align:center">Verify your email</h2>
            <p style="text-align:center;color:var(--soft);font-size:14px;margin:6px 0 14px">We sent a 6-digit code to <b id="em"></b></p>
            <div class="ok" id="sent">Code sent. It is valid for 10 minutes.</div>
            <div class="otp" id="otp"></div>
            <button class="go" id="go2" style="margin-top:14px" disabled>Create my workspace</button>
            <button type="button" class="rs" id="rs" disabled>Resend code</button>
            <button type="button" class="back" id="bk">← Change email</button>
        </div>
    </form>
<script>
const PLANS=@json($plans),SYM={INR:'₹',USD:'$',EUR:'€',GBP:'£'};
const LBL={monthly:'Monthly',yearly:'Yearly',lifetime:'One-time'},PER={monthly:'/month',yearly:'/year',lifetime:' once'};
const periods=['monthly','yearly','lifetime'].filter(p=>PLANS.some(x=>x.prices[p]));
let period=periods[0],sel=(PLANS.find(x=>x.is_popular)||PLANS[0]).id;
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function draw(){
 $('tog').innerHTML=periods.length>1?periods.map(p=>`<button type="button" data-p="${p}" class="${p===period?'on':''}">${LBL[p]}</button>`).join(''):'';
 $('tog').style.display=periods.length>1?'flex':'none';
 const list=PLANS.filter(x=>x.prices[period]);
 if(!list.find(x=>x.id===sel))sel=list[0]?.id;
 $('plans').innerHTML=list.map(x=>`<button type="button" class="plan ${x.id===sel?'on':''}" data-id="${x.id}">${x.is_popular?'<span class="pop">Most popular</span>':''}<b>${esc(x.name)}</b><div class="pr">${SYM[x.currency]||x.currency+' '}${Number(x.prices[period]).toLocaleString()}<small>${PER[period]}</small></div><p>${esc(x.description||'')}</p><ul><li>${x.max_users??'Unlimited'} team members</li><li>${x.max_event_types??'Unlimited'} event types</li>${x.features.map(f=>'<li>'+esc(f)+'</li>').join('')}</ul></button>`).join('');
}
$('tog').onclick=e=>{const b=e.target.closest('button');if(b){period=b.dataset.p;draw()}};
$('plans').onclick=e=>{const b=e.target.closest('.plan');if(b){sel=+b.dataset.id;draw()}};
draw();
const CSRF=()=>document.querySelector('meta[name=csrf-token]').content;
const api=async(u,b)=>{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','X-CSRF-TOKEN':CSRF()},body:JSON.stringify(b)});const j=await r.json().catch(()=>({}));
 if(!r.ok)throw Object.assign(new Error(j.errors?Object.values(j.errors)[0][0]:(j.message||'Something went wrong. Please try again.')),{field:j.errors?Object.keys(j.errors)[0]:null});return j};
const err=$('err'),show=m=>{err.textContent=m;err.style.display='block'},hide=()=>{err.style.display='none'};
let code='',timer=null;
const boxes=[...Array(6)].map((_,i)=>{const e=document.createElement('input');e.inputMode='numeric';e.maxLength=6;e.autocomplete=i?'off':'one-time-code';e.setAttribute('aria-label','Digit '+(i+1));$('otp').appendChild(e);return e});
const sync=()=>{code=boxes.map(b=>b.value).join('');boxes.forEach(b=>b.classList.toggle('f',!!b.value));$('go2').disabled=code.length!==6};
const fill=d=>{d=d.replace(/\D/g,'').slice(0,6);boxes.forEach((b,i)=>b.value=d[i]||'');sync();boxes[Math.min(d.length,5)].focus();if(d.length===6)create()};
boxes.forEach((b,i)=>{b.oninput=()=>{const d=b.value.replace(/\D/g,'');if(d.length>1)return fill(d);b.value=d;sync();if(d&&i<5)boxes[i+1].focus();if(code.length===6)create()};
 b.onkeydown=e=>{if(e.key==='Backspace'&&!b.value&&i>0){boxes[i-1].value='';boxes[i-1].focus();sync()}};b.onpaste=e=>{e.preventDefault();fill(e.clipboardData.getData('text'))};b.onfocus=()=>b.select()});
const cool=s=>{clearInterval(timer);const rs=$('rs');rs.disabled=true;const t=()=>{rs.textContent=s>0?'Resend code in '+s+'s':'Resend code';if(s<=0){rs.disabled=false;clearInterval(timer)}s--};t();timer=setInterval(t,1000)};
async function sendCode(){await api('{{ url('/signup/code') }}',{email:document.querySelector('[name=email]').value});cool(45)}
$('f').onsubmit=async e=>{e.preventDefault();hide();if($('s2').style.display==='none'){const go=$('go');go.disabled=true;go.textContent='Sending code…';
  try{await sendCode();$('em').textContent=document.querySelector('[name=email]').value;$('s1').style.display='none';$('s2').style.display='block';boxes[0].focus()}catch(x){show(x.message)}finally{go.disabled=false;go.textContent='Continue'}}else create()};
$('rs').onclick=async()=>{hide();try{await sendCode();$('sent').textContent='A new code is on its way.'}catch(x){show(x.message)}};
$('bk').onclick=()=>{hide();$('s2').style.display='none';$('s1').style.display='block';fill('')};
async function create(){if(code.length!==6||$('go2').dataset.busy)return;const go=$('go2');go.dataset.busy=1;go.disabled=true;go.textContent='Creating your workspace…';hide();
 const d=Object.fromEntries(new FormData($('f')));d.plan_id=sel;d.code=code;d.timezone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 try{const j=await api('{{ url('/signup') }}',d);location.href=j.url||j.redirect}
 catch(x){show(x.message);delete go.dataset.busy;go.textContent='Create my workspace';if(x.field&&x.field!=='code'){$('s2').style.display='none';$('s1').style.display='block'}else fill('');}}
</script>
@endif
</main>
<footer style="text-align:center;padding:0 20px 36px;font-size:13px;color:#94a3b8">&copy; {{ date('Y') }} {{ $name }} &middot; <a href="{{ url('/privacy-policy') }}">Privacy Policy</a> &middot; <a href="{{ url('/terms-and-conditions') }}">Terms &amp; Conditions</a></footer>
</body></html>
