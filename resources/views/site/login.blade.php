@extends('site.auth-layout')
@section('title', 'Log in')
@section('tagline', 'Welcome back.')
@section('sub', 'Log in to your workspace to manage bookings, clients, contracts and invoices.')
@section('content')
<div class="card">
  <div class="gold"></div>
  <h1>Log in to your account</h1>
  <p class="lead">For business owners and their team members. Enter the email and password you used to create your workspace.</p>
  <div class="err" id="err"></div>

  <form id="f" autocomplete="on">
    <label>Email<input id="email" type="email" required autocomplete="username" autocapitalize="off" placeholder="you@company.com"></label>
    <label>Password<input id="pass" type="password" required autocomplete="current-password" placeholder="Your password"></label>
    <label style="display:flex;align-items:center;gap:8px;font-weight:500;color:var(--soft)"><input id="rem" type="checkbox" checked style="width:auto;margin:0"> Keep me signed in</label>
    <button class="go" id="go" type="submit">Log in</button>
  </form>
  <div id="pickBox" style="display:none;margin-top:16px"></div>

  <div class="or">or</div>
  <button class="alt" type="button" id="showWs">Use my workspace address (Google, email code, forgot password)</button>
  <form id="wsf" style="display:none;margin-top:12px">
    <label style="margin-bottom:10px">Workspace address<span class="slug"><i>{{ parse_url(url('/'), PHP_URL_HOST) }}/</i><input id="slug" placeholder="your-company" autocapitalize="none" spellcheck="false" required></span></label>
    <button class="go" type="submit">Continue</button>
  </form>

  <p class="foot">New here? <a href="{{ url('/signup') }}">Create your free account</a></p>
</div>
@endsection
@section('script')
<script>
(function(){
  var $=function(i){return document.getElementById(i)},err=$('err');
  var show=function(m){err.textContent=m;err.style.display='block'},hide=function(){err.style.display='none'};
  $('showWs').onclick=function(){var f=$('wsf');f.style.display=f.style.display==='none'?'block':'none';if(f.style.display==='block')$('slug').focus()};
  $('wsf').onsubmit=function(e){e.preventDefault();hide();var v=$('slug').value.trim().toLowerCase().replace(/^.*\//,'');
    if(!/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(v)){show('Please enter a valid workspace address.');return}
    location.href='{{ url('/') }}/'+v+'/login'};
  $('f').onsubmit=function(e){e.preventDefault();hide();$('pickBox').style.display='none';
    var go=$('go');go.disabled=true;go.textContent='Logging in…';
    fetch('{{ url('/find-workspace') }}',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json','X-CSRF-TOKEN':document.querySelector('meta[name=csrf-token]').content},
      body:JSON.stringify({email:$('email').value.trim(),password:$('pass').value,remember:$('rem').checked})})
    .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
    .then(function(x){
      if(!x.ok){show((x.j&&x.j.message)||'Something went wrong. Please try again.');return}
      var w=x.j.workspaces||[];
      if(w.length===1){location.href=w[0].url;return}
      var box=$('pickBox');box.innerHTML='<p style="font-weight:700">Choose your workspace</p>';
      w.forEach(function(it){var b=document.createElement('button');b.type='button';b.className='pick';b.textContent=it.name;b.onclick=function(){location.href=it.url};box.appendChild(b)});
      box.style.display='block';
    })
    .catch(function(){show('Network error. Please try again.')})
    .then(function(){go.disabled=false;go.textContent='Log in'})};
})();
</script>
@endsection
