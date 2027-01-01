<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>{{ $headline }}</title>
</head>
<body style="margin:0;padding:0;background:#F4F1EC;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1C1917;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">{{ $preheader }}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1EC;padding:28px 12px;">
<tr><td align="center">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
    <tr><td style="padding:0 6px 14px;">
      @if ($logoUrl)
        <img src="{{ $logoUrl }}" alt="{{ $appName }}" height="34" style="display:block;height:34px;border:0;">
      @else
        <span style="font-size:17px;font-weight:800;letter-spacing:.2px;color:#1C1917;">{{ $appName }}</span>
      @endif
    </td></tr>
    <tr><td style="background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E7E2D9;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="height:5px;background:{{ $color }};font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:32px 32px 8px;">
          <h1 style="margin:0;font-size:23px;line-height:1.3;font-weight:800;letter-spacing:-.2px;color:#1C1917;">{{ $headline }}</h1>
        </td></tr>
        <tr><td style="padding:10px 32px 30px;font-size:15px;line-height:1.65;color:#44403C;">
          @if ($parsed['greeting'])
            <p style="margin:0 0 14px;font-weight:600;color:#1C1917;">{{ $parsed['greeting'] }}</p>
          @endif

          @foreach ($parsed['blocks'] as $block)
            @if ($block['type'] === 'p')
              <p style="margin:0 0 14px;">{!! \App\Support\MailFormat::linkify($block['text'], $color) !!}</p>
            @else
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;background:#FAF8F4;border:1px solid #EDE7DC;border-radius:12px;">
                @foreach ($parsed['details'] as $i => $row)
                  <tr>
                    <td style="padding:12px 16px;width:104px;font-size:12px;letter-spacing:.6px;text-transform:uppercase;color:#78716C;vertical-align:top;{{ $i ? 'border-top:1px solid #EDE7DC;' : '' }}">{{ $row['label'] }}</td>
                    <td style="padding:12px 16px 12px 0;font-size:14.5px;font-weight:600;color:#1C1917;vertical-align:top;{{ $i ? 'border-top:1px solid #EDE7DC;' : '' }}">
                      @if ($row['url'])
                        <a href="{{ $row['url'] }}" style="color:{{ $color }};text-decoration:underline;word-break:break-all;">{{ $row['url'] }}</a>
                      @else
                        {!! \App\Support\MailFormat::linkify($row['value'], $color) !!}
                      @endif
                    </td>
                  </tr>
                @endforeach
              </table>
            @endif
          @endforeach

          @if ($parsed['actions'])
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 6px;">
              <tr>
              @foreach ($parsed['actions'] as $i => $a)
                @php $danger = (bool) preg_match('/cancel/i', $a['label']); @endphp
                <td style="padding:0 10px 10px 0;">
                  @if ($i === 0 && ! $danger)
                    <a href="{{ $a['url'] }}" style="display:inline-block;background:{{ $color }};color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14.5px;padding:13px 22px;border-radius:11px;">{{ $a['label'] }}</a>
                  @else
                    <a href="{{ $a['url'] }}" style="display:inline-block;background:#FFFFFF;color:{{ $danger ? '#78716C' : $color }};text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:11px;border:1px solid #D6D0C4;">{{ $a['label'] }}</a>
                  @endif
                </td>
              @endforeach
              </tr>
            </table>
          @endif
        </td></tr>
        <tr><td style="padding:18px 32px;background:#FAF8F4;border-top:1px solid #EDE7DC;font-size:12.5px;line-height:1.6;color:#78716C;">
          Sent by <strong style="color:#44403C;">{{ $senderName }}</strong>. You can reply to this email and it will reach them directly.
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" style="padding:16px 10px 0;font-size:12px;line-height:1.6;color:#A8A29E;">
      Delivered securely by {{ $platform }} &middot; <a href="{{ $privacyUrl }}" style="color:#A8A29E;">Privacy</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
