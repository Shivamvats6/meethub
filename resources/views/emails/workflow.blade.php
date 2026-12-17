<!doctype html>
<html>
<body style="margin:0;background:#F1F5F9;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0F172A">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
        <tr><td style="background:{{ $color }};padding:18px 28px;color:#ffffff;font-size:18px;font-weight:800">{{ $appName }}</td></tr>
        <tr><td style="padding:28px;font-size:15px;line-height:1.6">{!! $bodyHtml !!}</td></tr>
      </table>
      <p style="font-size:12px;color:#64748B;margin:14px 0 0">Sent by {{ $appName }}</p>
    </td></tr>
  </table>
</body>
</html>
