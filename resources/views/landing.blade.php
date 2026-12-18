<!doctype html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    @php($pb = \App\Support\Platform::branding())
    <title>{{ $pb['name'] }}</title>
    <link rel="icon" href="{{ $pb['favicon_url'] ?: asset('icons/favicon-32.png') }}">
    <style>
        *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font-family:Inter,system-ui,sans-serif;background:linear-gradient(160deg,#fff1f2,#f8fafc 60%);color:#0f172a}
        .card{width:100%;max-width:440px;background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:32px;box-shadow:0 20px 50px -20px rgba(220,38,38,.25)}
        h1{margin:0 0 6px;font-size:24px}p{margin:0 0 22px;color:#64748b;font-size:14px}
        .row{display:flex;align-items:center;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden}
        .row:focus-within{border-color:#dc2626;box-shadow:0 0 0 3px rgba(220,38,38,.15)}
        .row span{padding:0 0 0 12px;color:#94a3b8;font-size:14px;white-space:nowrap}
        input{flex:1;min-width:0;border:0;outline:0;padding:13px 12px 13px 2px;font-size:16px;background:transparent}
        button{margin-top:14px;width:100%;border:0;border-radius:12px;background:#dc2626;color:#fff;font-weight:600;font-size:15px;padding:13px;cursor:pointer}
        button:hover{background:#b91c1c}.err{color:#b91c1c;font-size:13px;margin-top:10px;min-height:18px}
    </style>
</head>
<body>
<form class="card" id="f">
    <h1>Sign in to your workspace</h1>
    <p>Enter your workspace name (the part after the site address in your link).</p>
    <div class="row"><span>{{ parse_url(config('app.url'), PHP_URL_HOST) ?: request()->getHost() }}/</span>
        <input id="slug" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="your-company" required></div>
    <button type="submit">Continue</button>
    <div class="err" id="err"></div>
</form>
<script>
document.getElementById('f').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = document.getElementById('slug').value.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(v)) { document.getElementById('err').textContent = 'Please enter a valid workspace name.'; return; }
    location.href = '{{ rtrim((string) parse_url(url('/'), PHP_URL_PATH), '/') }}/' + v + '/login';
});
</script>
</body>
</html>
