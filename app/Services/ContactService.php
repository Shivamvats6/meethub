<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Contact;
use App\Models\RoutingSubmission;

/** Keeps the CRM in sync: every guest and every routing-form lead with an email becomes (or updates) a contact. */
class ContactService
{
    public function fromBooking(Booking $booking): ?Contact
    {
        try {
            $contact = $this->upsert($booking->invitee_email, $booking->invitee_name, 'booking');
            $booking->update(['contact_id' => $contact->id]);

            return $contact;
        } catch (\Throwable $e) {
            report($e); // never block a booking because of the CRM

            return null;
        }
    }

    public function fromSubmission(RoutingSubmission $submission): ?Contact
    {
        if (! $submission->email) {
            return null;
        }

        try {
            $contact = $this->upsert($submission->email, $submission->name, 'lead');

            // A qualified lead moves a brand-new contact to "qualified"; existing progress is never overwritten.
            if ($submission->qualified && $contact->status === 'new') {
                $contact->update(['status' => 'qualified']);
            }

            $submission->update(['contact_id' => $contact->id]);

            return $contact;
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    private function upsert(string $email, ?string $name, string $source): Contact
    {
        $email = mb_strtolower(trim($email));
        $contact = Contact::where('email', $email)->first();

        if (! $contact) {
            return Contact::create([
                'email' => $email,
                'name' => $name ?: strstr($email, '@', true),
                'status' => 'new',
                'source' => $source,
                'last_activity_at' => now(),
            ]);
        }

        $contact->update(array_filter([
            'name' => $contact->name === '' || $contact->name === strstr($email, '@', true) ? $name : null,
            'last_activity_at' => now(),
        ], fn ($v) => $v !== null && $v !== ''));

        return $contact;
    }
}
