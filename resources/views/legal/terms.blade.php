@extends('legal.layout')
@section('title', 'Terms & Conditions')
@section('heading', 'Terms & Conditions')
@section('lead', 'The rules for using '.$brand.'. Please read them before you create an account or book a meeting.')
@section('toc')
    <a href="#accept">1. Acceptance</a><a href="#service">2. The service</a><a href="#accounts">3. Accounts</a>
    <a href="#use">4. Acceptable use</a><a href="#bookings">5. Bookings and payments</a><a href="#integrations">6. Integrations</a>
    <a href="#plans">7. Subscription</a><a href="#content">8. Your content</a><a href="#ip">9. Ownership</a>
    <a href="#disclaimer">10. Warranty</a><a href="#liability">11. Liability</a><a href="#end">12. Termination</a>
    <a href="#law">13. Governing law</a><a href="#contact">14. Contact</a>
@endsection
@section('content')
<section id="accept"><h2><i>01</i> Acceptance</h2>
    <p>By creating an account, signing in, or booking a meeting through {{ $brand }}, you agree to these Terms and to our <a href="{{ $privacyUrl }}">Privacy Policy</a>. If you use the service for an organisation, you confirm you may bind it. If you do not agree, please do not use the service.</p>
</section>
<section id="service"><h2><i>02</i> The service</h2>
    <p>{{ $brand }} provides online scheduling, a contact CRM, workflows and reminders, forms, contracts with e-signature, and invoicing. The software is provided by <a href="https://devobyte.com" target="_blank" rel="noopener">Devobyte Innovators</a>. Features may change, and some depend on third-party services outside our control.</p>
</section>
<section id="accounts"><h2><i>03</i> Accounts</h2>
    <ul>
        <li>Keep your password secret; you are responsible for activity under your account.</li>
        <li>Give accurate information and tell us promptly about any unauthorised use.</li>
        <li>Workspace administrators decide who on their team has access and what they can do.</li>
    </ul>
</section>
<section id="use"><h2><i>04</i> Acceptable use</h2>
    <p>You agree not to:</p>
    <ul>
        <li>break the law, infringe others' rights, or send spam, scams or harmful content;</li>
        <li>try to gain unauthorised access, probe or disrupt the service, or access another workspace;</li>
        <li>upload malware, or use automated tools to overload or scrape the service;</li>
        <li>resell or white-label the service without written permission.</li>
    </ul>
</section>
<section id="bookings"><h2><i>05</i> Bookings, contracts and payments</h2>
    <p>A booking is an agreement between the person booking and the host. {{ $brand }} only provides the tooling and is not a party to meetings, contracts or invoices created with it. Online payments, where enabled, are processed by the workspace's own payment provider under its terms; refunds and disputes are handled between the payer and the workspace owner. Electronic signatures collected through the service are intended to be legally effective, but you are responsible for checking that a document suits your jurisdiction.</p>
</section>
<section id="integrations"><h2><i>06</i> Third-party integrations</h2>
    <p>Connecting Google, Zoom, Microsoft, Webex, email, SMS, payment or AI providers is optional and subject to those providers' own terms. You can disconnect at any time. We are not responsible for outages or changes made by third parties.</p>
</section>
<section id="plans"><h2><i>07</i> Subscription and suspension</h2>
    <p>Workspaces are provided for the period agreed with the service provider. When a period ends and any grace period has passed, or when an account breaches these Terms, a workspace may be suspended. Data is retained for a reasonable time so access can be restored once the account is brought back in good standing.</p>
</section>
<section id="content"><h2><i>08</i> Your content</h2>
    <p>You keep ownership of the information you put into the service. You give us a limited licence to host, process and transmit it only to run the service for you. You are responsible for having the right to use it and for complying with privacy law when you collect information from your own customers.</p>
</section>
<section id="ip"><h2><i>09</i> Our ownership</h2>
    <p>The software, design and branding of the service belong to Devobyte Innovators and its licensors. These Terms do not transfer any ownership to you.</p>
</section>
<section id="disclaimer"><h2><i>10</i> No warranty</h2>
    <div class="note">The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. We do not promise it will be uninterrupted or error-free, and we do not give legal, tax or financial advice.</div>
</section>
<section id="liability"><h2><i>11</i> Limitation of liability</h2>
    <p>To the maximum extent permitted by law, we are not liable for indirect, incidental or consequential loss (including lost profits, missed meetings or lost data), and our total liability for any claim is limited to the amount paid for the service in the three months before the claim arose. Nothing here limits liability that cannot be limited by law.</p>
</section>
<section id="end"><h2><i>12</i> Termination</h2>
    <p>You may stop using the service at any time. We may suspend or end access for breach of these Terms, non-payment or security reasons. On request, a workspace owner can export or delete its data, subject to legal retention duties.</p>
</section>
<section id="law"><h2><i>13</i> Governing law and changes</h2>
    <p>These Terms are governed by the laws of India, and the courts at Greater Noida, Uttar Pradesh have jurisdiction, unless local consumer law says otherwise. We may update these Terms; continued use after a change means you accept the new version.</p>
</section>
<section id="contact"><h2><i>14</i> Contact</h2>
    <p>Questions about these Terms: <a href="mailto:{{ $email }}">{{ $email }}</a>. Software by <a href="https://devobyte.com" target="_blank" rel="noopener">Devobyte Innovators</a>, Greater Noida, India.</p>
</section>
@endsection
