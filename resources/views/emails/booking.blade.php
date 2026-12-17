<!doctype html>
<html>
<body style="margin:0;background:#F8FAFC;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0F172A;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
      <tr><td style="background:{{ $color }};color:#fff;padding:18px 24px;font-size:18px;font-weight:800;">{{ $appName }}</td></tr>
      <tr><td style="padding:24px;">
        <h2 style="margin:0 0 6px;font-size:20px;">
          @if ($type === 'cancelled') This meeting was cancelled
          @elseif ($audience === 'host') New meeting booked
          @else Your meeting is confirmed
          @endif
        </h2>
        <p style="margin:0 0 18px;color:#64748B;font-size:14px;">
          @if ($audience === 'invitee') Hi {{ $booking->invitee_name }}, here are the details. @else Here are the details for your calendar. @endif
        </p>

        <table cellpadding="0" cellspacing="0" style="width:100%;font-size:14px;border-top:1px solid #F1F5F9;">
          <tr><td style="padding:10px 0;color:#64748B;width:110px;">Event</td><td style="padding:10px 0;font-weight:600;">{{ $booking->eventType->name }} ({{ $booking->eventType->duration_minutes }} min)</td></tr>
          <tr><td style="padding:10px 0;color:#64748B;">When</td><td style="padding:10px 0;font-weight:600;">{{ $when }}</td></tr>
          <tr><td style="padding:10px 0;color:#64748B;">{{ $audience === 'invitee' ? 'Host' : 'Invitee' }}</td>
              <td style="padding:10px 0;font-weight:600;">{{ $audience === 'invitee' ? $booking->host->name : $booking->invitee_name.' ('.$booking->invitee_email.')' }}</td></tr>
          @if ($type !== 'cancelled')
            <tr><td style="padding:10px 0;color:#64748B;">Where</td>
              <td style="padding:10px 0;font-weight:600;">
                @if ($booking->meeting_url)
                  @if (filter_var($booking->meeting_url, FILTER_VALIDATE_URL))
                    <a href="{{ $booking->meeting_url }}" style="color:{{ $color }};">{{ $booking->meeting_url }}</a>
                  @else
                    {{ $booking->meeting_url }}
                  @endif
                @else
                  Meeting link will be shared separately.
                @endif
              </td></tr>
          @endif
          @if ($booking->notes)
            <tr><td style="padding:10px 0;color:#64748B;">Notes</td><td style="padding:10px 0;">{{ $booking->notes }}</td></tr>
          @endif
        </table>

        @if ($type !== 'cancelled' && $audience === 'invitee')
          <p style="margin:22px 0 0;"><a href="{{ $manageUrl }}" style="display:inline-block;background:{{ $color }};color:#fff;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:10px;">View or cancel booking</a></p>
        @endif
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
