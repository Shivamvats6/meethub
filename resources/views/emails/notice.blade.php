<!doctype html>
<html>
<body style="margin:0;background:#0b0f19;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0F172A">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#ffffff;border-radius:22px;overflow:hidden">
        <tr><td style="background:linear-gradient(135deg,#7f1d1d,#dc2626);padding:26px 32px;color:#fff;font-size:19px;font-weight:800">{{ $appName }}</td></tr>
        <tr><td style="padding:34px 32px 8px">
          <h1 style="margin:0 0 14px;font-size:24px;letter-spacing:-.02em">{{ $heading }}</h1>
          @foreach($lines as $l)<p style="margin:0 0 12px;color:#475569;font-size:15px;line-height:1.65">{{ $l }}</p>@endforeach
        </td></tr>
        @if($ctaUrl)<tr><td style="padding:8px 32px 30px"><a href="{{ $ctaUrl }}" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 26px;border-radius:14px">{{ $ctaLabel }}</a></td></tr>@endif
        <tr><td style="padding:0 32px 28px;color:#94a3b8;font-size:12px">Sent by {{ $appName }}. Reply to this email if you need help.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
