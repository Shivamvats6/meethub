<!doctype html>
<html>
<body style="margin:0;background:#0b0f19;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0F172A">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
    <tr><td align="center">
      <table width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#ffffff;border-radius:22px;overflow:hidden">
        <tr><td style="background:linear-gradient(135deg,#7f1d1d,#dc2626);padding:26px 32px;color:#fff;font-size:19px;font-weight:800;letter-spacing:-.01em">{{ $appName }}</td></tr>
        <tr><td style="padding:34px 32px 10px">
          <h1 style="margin:0 0 8px;font-size:24px;letter-spacing:-.02em">{{ $headline }}</h1>
          <p style="margin:0;color:#475569;font-size:15px;line-height:1.6">Use this code to continue. It works for {{ $minutes }} minutes and only once.</p>
        </td></tr>
        <tr><td align="center" style="padding:20px 32px 6px">
          <div style="display:inline-block;background:#fff1f2;border:1px solid #fecdd3;border-radius:16px;padding:16px 26px;font-size:38px;font-weight:800;letter-spacing:10px;color:#b91c1c;font-family:ui-monospace,Menlo,Consolas,monospace">{{ $code }}</div>
        </td></tr>
        <tr><td style="padding:18px 32px 32px;color:#64748B;font-size:13px;line-height:1.6">Never share this code with anyone. {{ $appName }} will never ask for it. If you did not ask for it, you can safely ignore this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
