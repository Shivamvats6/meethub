@extends('legal.layout')
@section('title', 'Privacy Policy')
@section('heading', 'Privacy Policy')
@section('lead', 'How '.$brand.' collects, uses and protects information when you schedule meetings, manage contacts, send contracts and invoices, and connect your calendar.')
@section('toc')
    <a href="#who">1. Who we are</a><a href="#collect">2. Information we collect</a><a href="#use">3. How we use it</a>
    <a href="#google">4. Google user data</a><a href="#third">5. Third-party services</a><a href="#share">6. Sharing</a>
    <a href="#cookies">7. Cookies</a><a href="#retention">8. Retention</a><a href="#security">9. Security</a>
    <a href="#rights">10. Your rights</a><a href="#changes">11. Changes</a><a href="#contact">12. Contact</a>
@endsection
@section('content')
<section id="who"><h2><i>01</i> Who we are</h2>
    <p>{{ $brand }} is an online scheduling, CRM, contracts and invoicing service. The business that owns a workspace (your host, company or service provider) decides what information is collected from its customers and why, and is responsible for it. The software is built and operated by <a href="https://devobyte.com" target="_blank" rel="noopener">Devobyte Innovators</a>, Greater Noida, India, which processes information on the workspace owner's behalf.</p>
</section>
<section id="collect"><h2><i>02</i> Information we collect</h2>
    <ul>
        <li><b>Account details</b> &mdash; name, email address, job title, time zone and a securely hashed password for team members who sign in.</li>
        <li><b>Booking details</b> &mdash; the name, email address, phone number, notes and answers to booking-form questions entered by the person who books a meeting, plus the chosen date, time and meeting link.</li>
        <li><b>Business records</b> &mdash; contacts, contracts, signatures, invoices and payment status that a workspace creates inside the service.</li>
        <li><b>Calendar data</b> &mdash; if a user connects a calendar, availability and the events needed to avoid double-booking and to create meetings.</li>
        <li><b>Technical data</b> &mdash; IP address, browser type, device information and basic logs used for security, rate limiting and troubleshooting.</li>
    </ul>
</section>
<section id="use"><h2><i>03</i> How we use it</h2>
    <ul>
        <li>To show availability, confirm, reschedule and cancel bookings, and send confirmation and reminder emails or text messages.</li>
        <li>To create video meetings (Google Meet, Zoom, Microsoft Teams, Webex) and add events to connected calendars.</li>
        <li>To run contracts, e-signatures and invoices, and to record payments.</li>
        <li>To keep the service secure, prevent abuse, fix problems and improve reliability.</li>
        <li>To meet legal obligations. We do not sell personal information and we do not use it for advertising.</li>
    </ul>
</section>
<section id="google"><h2><i>04</i> Google user data</h2>
    <p>If you choose to connect Google, {{ $brand }} asks only for what the features need: your calendar events (to create and update meetings you book) and your free/busy times (to avoid double-booking), plus your basic profile and email address when you use &ldquo;Sign in with Google&rdquo;.</p>
    <ul>
        <li>Google data is used only to provide and improve these user-facing scheduling features.</li>
        <li>It is not sold, not used for advertising, and not used to train generalised AI or machine-learning models.</li>
        <li>Humans do not read it unless you give permission, it is needed for security or support you asked for, or the law requires it.</li>
        <li>Access tokens are stored encrypted. You can disconnect at any time from Integrations, or at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener">myaccount.google.com/permissions</a>.</li>
    </ul>
    <div class="box">{{ $brand }}'s use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener">Google API Services User Data Policy</a>, including the Limited Use requirements.</div>
</section>
<section id="third"><h2><i>05</i> Third-party services</h2>
    <p>Depending on what a workspace turns on, information is sent to these providers only as needed for the feature: Google (Calendar, Meet, Sign-in), Zoom, Microsoft (Outlook, Teams), Cisco Webex, an email (SMTP) provider, an SMS provider, a payment provider, and an AI provider for the optional AI assistant. Each has its own privacy policy. Card details are entered with the payment provider and are not stored by {{ $brand }}.</p>
</section>
<section id="share"><h2><i>06</i> Sharing</h2>
    <p>Information is shared with the workspace owner and its team members, with the providers above, with a person who receives a booking, contract or invoice link, and with authorities when required by law. If the business is ever transferred, information may move to the new operator under the same commitments.</p>
</section>
<section id="cookies"><h2><i>07</i> Cookies and local storage</h2>
    <p>We use a strictly necessary session cookie to keep you signed in, a security (CSRF) token, and a small cache so the installable app works offline. We do not use advertising or cross-site tracking cookies.</p>
</section>
<section id="retention"><h2><i>08</i> Retention</h2>
    <p>Records are kept while the workspace is active and then for a reasonable period afterwards so it can be restored or to meet legal and accounting duties. A workspace owner can ask us to delete its data, and individuals can ask the workspace owner to delete or correct theirs.</p>
</section>
<section id="security"><h2><i>09</i> Security</h2>
    <p>Each workspace's data is kept in its own separate database. Passwords are hashed, integration secrets are encrypted, connections use HTTPS, sign-in attempts are rate-limited and webhooks are signature-verified. No online service can be guaranteed 100% secure, so please use a strong, unique password.</p>
</section>
<section id="rights"><h2><i>10</i> Your rights</h2>
    <p>You can ask to access, correct, export or delete your personal information, to object to or restrict certain uses, and to withdraw consent you gave. If you booked a meeting, contact the business you booked with first; you can also write to us below and we will help route your request.</p>
</section>
<section id="changes"><h2><i>11</i> Changes</h2>
    <p>We may update this policy. The &ldquo;Last updated&rdquo; date at the top shows the latest version; material changes will be highlighted inside the app or by email.</p>
</section>
<section id="contact"><h2><i>12</i> Contact</h2>
    <p>Questions or requests: <a href="mailto:{{ $email }}">{{ $email }}</a>. Software by <a href="https://devobyte.com" target="_blank" rel="noopener">Devobyte Innovators</a>, Greater Noida, Uttar Pradesh, India.</p>
</section>
@endsection
