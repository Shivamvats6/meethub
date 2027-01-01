@extends('legal.layout')
@section('title', $page === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions')
@section('heading', $page === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions')
@section('lead', $page === 'privacy'
    ? 'How '.$brand.' collects, uses, protects and deletes information, including exactly how we use Google account data.'
    : 'The agreement between you and '.$brand.' for using our scheduling, CRM, contracts and invoicing platform.')
@section('toc')
    @foreach($sections as $s)<a href="#{{ $s['id'] }}">{{ $s['title'] }}</a>@endforeach
@endsection
@section('cards')
<div class="cards">
@if($page === 'privacy')
    <div><em>&#128274;</em><b>What we access from Google</b><span>Your name, email and photo to sign you in, and calendar availability and events to prevent double-booking and create Google Meet links. Only with your permission.</span></div>
    <div><em>&#128683;</em><b>What we never do</b><span>We never sell Google data, use it for ads or to train AI models, and we cannot read your inbox or browse your emails.</span></div>
    <div><em>&#128268;</em><b>Disconnect any time</b><span>Integrations &rarr; Disconnect. Access is revoked at Google and our stored tokens are deleted immediately.</span></div>
    <div><em>&#128465;</em><b>Delete your data</b><span>Settings &rarr; Account &amp; data, or email {{ $email }}. Eligible data is deleted within 30 days.</span></div>
@else
    <div><em>&#9989;</em><b>Free and paid plans</b><span>Try free, upgrade when you are ready. Prices and limits are shown before you pay.</span></div>
    <div><em>&#8617;</em><b>7-day refund window</b><span>Ask within seven days of payment at {{ $email }}.</span></div>
    <div><em>&#9888;</em><b>Fair use</b><span>No spam, phishing or misuse of Google APIs. Your data stays yours.</span></div>
    <div><em>&#9878;</em><b>Indian law</b><span>Governed by the laws of India, courts in Delhi.</span></div>
@endif
</div>
@endsection
@section('content')
@foreach($sections as $s)
<section id="{{ $s['id'] }}"><h2><i>{{ $s['n'] }}</i> {{ $s['title'] }}</h2>{!! $s['html'] !!}</section>
@endforeach
@if($page === 'privacy')
<section><div class="callout"><b>Google API Services User Data Policy.</b> BookMe21's use and transfer of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener" style="color:#e9cf78">Google API Services User Data Policy</a>, including the Limited Use requirements.</div></section>
@endif
@endsection
