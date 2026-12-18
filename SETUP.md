# SchedulePro - Backend Phase 0 (Laravel overlay)

This folder is an **overlay**: copy it on top of a fresh Laravel 12 project.
It adds the web installer, settings system (branding + SMTP), auth, roles, team management and
wires the React frontend (Vite) into Laravel.

## 1. Create the Laravel project and apply the overlay

```bash
composer create-project laravel/laravel schedulepro "^12.0"
cd schedulepro

# copy this overlay over the project (overwrites bootstrap/app.php, routes/*, User model, etc.)
cp -R /path/to/schedulepro-overlay/. .

# these skeleton files are replaced and no longer needed
rm -f vite.config.js.bak resources/js/app.js resources/js/bootstrap.js

npm install
npm run build
```

Files that get **overwritten** from the default skeleton:
`bootstrap/app.php`, `routes/web.php`, `routes/console.php`, `app/Models/User.php`,
`app/Providers/AppServiceProvider.php`, `package.json`, `vite.config.js`, `tsconfig.json`,
`resources/css/app.css`.

## 2. Run the installer

For local testing:

```bash
cp .env.example .env     # leave APP_KEY empty - the installer handles it
php artisan serve
```

Open `http://127.0.0.1:8000` - you are redirected to `/install`:
requirements -> database -> admin account -> SMTP (optional) -> install.
At the end it shows the cron line. After install `/install` returns 404 (lock file:
`storage/installed.lock`).

## 3. Packaging for customers (shared hosting friendly)

```bash
composer install --no-dev --optimize-autoloader
npm run build                       # public/build must be included (customers do not need Node)
rm -f .env storage/installed.lock storage/framework/install.key database/database.sqlite
rm -rf storage/logs/* storage/framework/{sessions,cache/data}/*
zip -r schedulepro.zip . -x "node_modules/*" ".git/*"
```

Customer steps: upload + unzip, point the domain to `public/`, create an empty MySQL database,
open the site, follow the installer, add the one cron job.

## API (JSON, session + CSRF)

| Method | URL | Access |
|---|---|---|
| GET | `/api/branding` | public |
| POST | `/api/login` | public (10 tries/min) |
| POST | `/api/logout`, GET `/api/me` | signed in |
| GET | `/api/settings` | admin |
| PUT | `/api/settings/branding`, POST/DELETE `/api/settings/logo` | admin |
| PUT | `/api/settings/smtp`, POST `/api/settings/smtp/test` | admin |
| GET/POST | `/api/users`, PUT/DELETE `/api/users/{id}` | admin |

## Notes

- Queue + scheduler: `routes/console.php` runs `queue:work --stop-when-empty` every minute, so only
  one cron entry is needed (no Supervisor).
- Secrets (SMTP password, later OAuth client secrets) are encrypted with `APP_KEY`.
  **If APP_KEY is lost, those secrets cannot be recovered.** Back it up.
- Logo upload is saved to `public/uploads/` (no `storage:link` needed). SVG is blocked on purpose.
- Before install the app uses file sessions/cache and a temporary key; after install it switches to
  database drivers and writes the same key to `.env`.

---

# Phase 1 additions (scheduling core + Google Meet)

## Upgrading an existing Phase 0 install

Copy the overlay again, then:

```bash
php artisan migrate        # adds slug, event_types, availability, bookings, integrations
npm run build
```

The migration gives every existing user a booking-page slug and default Mon-Fri 9:00-17:00 hours.

## What was added

- **Event types** (`/event-types`): name, duration, colour, multiple meeting locations (Google Meet,
  custom link, phone, in person), buffers, minimum notice, days ahead, daily/weekly limits, start interval.
  Zoom / Teams / Webex show as "Soon" (Phase 2) - add a class implementing `MeetingProvider` and register it in
  `MeetingProviderFactory`.
- **Availability** (`/availability`): weekly hours (several ranges per day), host timezone, date-specific
  overrides (day off or custom hours).
- **Slot engine**: `app/Support/SlotEngine.php` is pure PHP (DST safe). Check it any time with
  `php tests/slot_engine_check.php` (23 checks).
- **Public booking**: `/book/{host}` (list), `/book/{host}/{event}` (date -> time -> details), `/booking/{uuid}?token=`
  (view / cancel). The guest picks the meeting platform only when the event allows more than one.
  Double bookings are prevented by re-checking the slot inside a DB transaction with a lock on the host row.
- **Bookings** (`/bookings`): upcoming / past / cancelled, host can cancel. Admins see everyone's bookings.
- **Google Calendar + Meet**: each user connects under Integrations. Busy times block slots, bookings are added
  to the calendar (guest gets a Google invitation) and a Meet link is generated. Cancelling deletes the event.
- **Emails**: confirmation / cancellation to guest and host through the SMTP configured in Settings. The meeting
  and emails are processed right after the HTTP response (no cron needed for this part).

## Google setup (customer does this once, Settings -> Google)

1. Google Cloud Console -> new project -> enable **Google Calendar API**.
2. OAuth consent screen: fill app name + email, set publishing status to **In production**
   (in "Testing" the refresh token expires after 7 days). Unverified-app warning is normal for own use.
3. Credentials -> OAuth client ID -> **Web application** -> add the redirect URI shown in Settings ->
   `https://YOUR-DOMAIN/integrations/google/callback`.
4. Paste Client ID + secret into Settings -> Google. Each user then clicks **Connect Google**.

## New API routes

| Method | URL | Access |
|---|---|---|
| GET/POST | `/api/event-types`, PUT/DELETE `/api/event-types/{id}` | signed in (own) |
| GET/PUT | `/api/availability` | signed in (own) |
| GET | `/api/bookings?filter=upcoming|past|cancelled`, POST `/api/bookings/{id}/cancel` | signed in |
| GET | `/api/integrations`, `/api/integrations/google/connect`, DELETE `/api/integrations/google` | signed in |
| PUT | `/api/settings/google` | admin |
| GET | `/api/public/u/{host}`, `/u/{host}/{event}`, `/u/{host}/{event}/slots?from&to&timezone` | public |
| POST | `/api/public/u/{host}/{event}/book` | public (20/min) |
| GET/POST | `/api/public/b/{uuid}`, `/b/{uuid}/cancel` (token required) | public |

## Not in Phase 1 (planned)

Reminder / follow-up emails and editable templates, reschedule, Zoom / Teams / Webex, Outlook calendar,
custom booking forms and routing, real dashboard + calendar data (they still show demo numbers), CRM, contracts.

---

# Phase 2 - Zoom, Teams, Webex, Outlook, workflows, reschedule

## Upgrading an existing install (Phase 1 -> Phase 2)

```bash
cp -R /path/to/new/overlay/. .
rm -f app/Mail/BookingNotification.php resources/views/emails/booking.blade.php   # replaced by workflow emails
php artisan migrate --force        # adds workflows, workflow_logs, bookings.calendar_refs / reschedule_count (+ default email templates)
npm run build
php artisan optimize:clear
```

The cron entry does not change: `* * * * * cd /path && php artisan schedule:run >> /dev/null 2>&1`.
It now also runs `workflows:run` every minute (reminders and follow-ups).

## Connecting the platforms (Settings -> Meeting apps, admin only)

Each customer creates their own free developer apps. The redirect URIs are shown in Settings:

| Platform | Redirect URI | Notes |
|---|---|---|
| Zoom | `https://DOMAIN/integrations/zoom/callback` | General (user-managed OAuth) app, scopes `meeting:write`, `user:read` |
| Microsoft | `https://DOMAIN/integrations/microsoft/callback` | Delegated Graph permissions `User.Read`, `Calendars.ReadWrite`, `offline_access`. Teams links need a work/school account |
| Webex | `https://DOMAIN/integrations/webex/callback` | Integration app, scopes `spark:all`, `meeting:schedules_read`, `meeting:schedules_write` |

Then every user clicks **Connect** under Integrations. A platform appears on the public booking page only when the host has connected it.

- Microsoft covers two things with one connection: Outlook Calendar (busy times block slots, bookings are added as events) and Microsoft Teams links.
- If a guest books a platform whose link cannot be created, the booking is kept, the host sees the error on the Bookings page, and the confirmation email says the link will be shared separately.
- When both Google and Outlook are connected, only the first calendar sends the guest an invitation (no duplicate invites).

## Workflows (admin, sidebar -> Workflows)

Triggers: booking confirmed, rescheduled, cancelled, before meeting (reminder), after meeting (follow-up), no-show. Each workflow has an audience (guest or host), optional event type, subject and message with merge tags such as `{{invitee_name}}`, `{{datetime}}`, `{{location}}`, `{{reschedule_link}}`. Defaults are created by the migration (confirmation, reschedule, cancellation, 24h and 1h reminders on; follow-up and no-show off). Use the paper-plane icon to send a test email to yourself.

- A reminder is skipped when the booking was made after the reminder time had passed (no late "24 hours before" email).
- After a reschedule, reminders and follow-ups fire again for the new time.
- No-show: Bookings -> Past -> "No-show" (host or admin), only after the meeting ended.

## Reschedule

Guests open the link in their email (`Reschedule`) or the booking page, pick a new slot, and the meeting/calendar entries move automatically (Zoom/Webex meeting is updated, Google/Outlook event is patched, link stays the same).
Own calendar events of the booking being moved are not counted as busy in Google/Outlook for the new time only if the new time does not overlap the old one (small known limit).

## New API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/integrations` | state for google, zoom, microsoft, webex |
| GET / DELETE | `/api/integrations/{provider}/connect` / `/api/integrations/{provider}` | connect URL / disconnect |
| PUT | `/api/settings/oauth/{zoom\|microsoft\|webex}` | admin: client id / secret (/ tenant) |
| GET POST PUT DELETE | `/api/workflows`, `/api/workflows/{id}` | admin |
| POST | `/api/workflows/{id}/test` | admin: sends test email to yourself |
| POST | `/api/bookings/{id}/no-show` | host/admin |
| GET | `/api/public/b/{uuid}/slots?token&from&to&timezone` | slots for rescheduling |
| POST | `/api/public/b/{uuid}/reschedule` | `{token, start}` |

## Not tested in the sandbox

Laravel itself, MySQL, and every real call to Zoom, Microsoft Graph, Webex and Google could not run here (no Packagist / vendor API access). PHP syntax, template merge logic, slot engine and the TypeScript build are checked. Webex's "update meeting" call (needs title + password again) and Teams' `isOnlineMeeting` response are written from the API docs and need a first live test.

---

# Phase 3 - Booking questions, routing forms (lead qualification), round-robin teams

## Upgrading from Phase 2

```bash
cp -R /path/to/new/overlay/. .
php artisan migrate --force      # event_types.kind/questions, event_type_hosts, routing_forms, routing_submissions
npm run build
php artisan optimize:clear
```

## Booking questions
Event Types -> edit -> **Questions for your guest**. Types: short text, long text, email, phone, number, dropdown, single choice, multiple choice; each can be required. Answers appear on the Bookings page and in emails through the `{{answers}}` merge tag (the host confirmation template gets it automatically).

## Round-robin team events (admin)
Event Types -> Type = **Round-robin team event** and tick two or more members. Guests see a time when at least one member is free (each member's own availability, Google/Outlook busy times, buffers and notice rules apply). The booking goes to the free member with the fewest upcoming meetings (ties: whoever was assigned least recently). The meeting link is created with that member's connected Zoom/Meet/Teams/Webex, and a platform is only offered to guests when every team member has it connected. Reschedules keep the assigned member. Daily/weekly limits count the whole team.

## Forms & Routing (admin)
Sidebar -> Forms & Routing. Build a form, add rules ("if Budget is any of 5k, 10k then book Sales call"), and a fallback (message, link, or a meeting). Share `https://DOMAIN/r/<slug>`. Rules run top to bottom, first match wins; operators: is, is not, contains, any of, greater/less than, is answered. Visitors sent to a meeting land on its booking page with name/email pre-filled, and the lead is marked **Booked** once they book. The **Leads** tab lists every submission with Qualified / Not a fit.

## New API
| Method | Path | Notes |
|---|---|---|
| GET | `/api/team-members` | id + name list for the host picker |
| GET POST PUT DELETE | `/api/routing-forms`, `/api/routing-forms/{id}` | admin |
| GET | `/api/leads?form=` | admin |
| GET POST | `/api/public/r/{slug}` | public form + submit (returns `event_type` / `message` / `redirect`) |

## Tests
`php tests/forms_check.php` (question validation + routing rules, 28 checks).
Round-robin host choice, migrations and the new endpoints have not been run against a real Laravel install yet.

## Phase 4 — Contacts (CRM), Analytics, real Dashboard/Calendar, provider icons

- **Contacts**: every guest who books and every routing-form lead with an email becomes a contact automatically (existing bookings are back-filled by the migration). Statuses: new / contacted / qualified / customer / lost, tags, notes, CSV export. Only admins can delete.
- **Analytics**: 7/30/90/365-day range, change vs previous period, bookings over time, by event type / team member / platform / source, busiest times, lead funnel (admin).
- **Dashboard + Calendar** now show real data (Day / Week / Month views, one column per team member in Day view).
- **Provider icons**: put 128x128 transparent PNGs in `public/images/providers/` named `google-meet.png zoom.png teams.png webex.png google-calendar.png outlook.png`. Missing files fall back to a coloured letter tile.

Upgrade from Phase 3:
```
xcopy /E /Y /I "<overlay>\*" .
php artisan migrate --force
npm install
npm run build
php artisan optimize:clear
```

## Phase 5 — Contracts, e-signature, Invoices

- **Contracts** (menu → Contracts): pick a template (3 are included: Service agreement, Mutual NDA, Consultation agreement; admins can edit/add), fill signer, save as draft, **Send for signature**. The signer gets an email link (`/c/<token>`), reads, types their name, optionally draws a signature, ticks the consent box and signs. Stored with time, IP, browser and a SHA-256 fingerprint of the exact text; the text is locked once sent. Signed contracts cannot be deleted or voided. Links expire after 30 days (changeable per send). Print / Save PDF button on the public page.
- **Invoices**: line items, discount, tax %, due date, multi-currency. **Send to client** emails a public link (`/i/<token>`, print-friendly). Record payments manually (partial payments supported); status moves sent → paid automatically; sent invoices past due show as **overdue**. Admins set business details, number prefix, default currency/tax, and "how to pay" text under Invoices → Business details. Number sequence continues even if drafts are deleted; sent invoices can only be voided, not deleted.
- Needs working email: Settings → Email (SMTP).
- No online payment gateway yet (skipped by design).

Upgrade from Phase 4: run `UPGRADE.bat` (or copy overlay, then `php artisan migrate --force`, `npm run build`, `php artisan optimize:clear`).

## Phase 6 — Dashboard upgrade + Add-ons (AI, online payments, SMS)

- **Dashboard**: premium Booking Overview (total, change vs previous period, average, busiest, gradient bars), always-visible calendar with dots on days that have meetings. Click a date to see that day's meetings or **Schedule a meeting** (same slots, confirmation email and meeting link as public booking). The same button exists on the Calendar page ("Add New"). Sidebar "Copy Booking Link" now shows "Link copied!" and has a fallback for browsers that block the clipboard.
- **Add-ons** (menu → Add-ons, admin only). Everything is OFF until you save keys and turn it on; secrets are encrypted and never shown again.
  - **AI assistant**: Anthropic (Claude), Google Gemini, or any OpenAI-compatible API (OpenAI, OpenRouter, local). Floating chat button on every page + "Draft with AI" in Contracts. Read-only: it answers from a summary of upcoming meetings, contacts count and open invoices (sent to your AI provider) and cannot change anything.
  - **Online payments**: Stripe Checkout or Razorpay Payment Links. The invoice page gets a "Pay online" button. **Webhook is required** for invoices to be marked paid: add `https://YOURDOMAIN/webhooks/stripe` (events `checkout.session.completed`, `checkout.session.async_payment_succeeded`) or `https://YOURDOMAIN/webhooks/razorpay` (event `payment_link.paid`) in the gateway dashboard and paste the signing secret in Add-ons. Webhooks cannot reach localhost.
  - **SMS**: Twilio, or a custom HTTP gateway (MSG91, Fast2SMS, ...) with `{to}` / `{message}` placeholders. Two SMS workflows (confirmation, 1-hour reminder) are created switched off; turn them on under Workflows. Tick "Ask guests for a phone number" to show the optional phone field on booking pages.
- Upgrade: run `UPGRADE.bat` (it runs the new migration `2026_12_18_100000_phase6_addons`).

## Phase 7 — Mobile app experience, installable PWA, Google sign-in

- **Phone**: bottom tab bar (Home, Calendar, big **+** to schedule a meeting, Bookings, More). "More" opens an app-style launcher with every other section, Copy booking link, Install app and Sign out. Forms and pop-ups open as bottom sheets; Contacts, Invoices and Contracts lists become tappable cards. Works with notches (safe areas) and stops iOS from zooming into inputs.
- **Tablet**: compact icon rail on the left (labels under icons), full layout on desktop.
- **Install as an app (PWA)**: needs **HTTPS** on your real domain (localhost also works for testing). Android/Chrome/Edge: menu → *Install app* (also under More → Install app). iPhone/iPad: Safari → Share → *Add to Home Screen*. The app opens full screen with its own icon; app name and colour follow Settings → Branding. Offline shows a friendly "You're offline" page. Private data (anything under /api) is never cached.
  - To use your own icon, replace the PNGs in `public/icons/` (192, 512, maskable 192/512, apple-touch-icon 180).
  - After a new release, users get the update on their next open; if an old version sticks, change `VERSION` in `public/sw.js`.
- **Sign in with Google**: Settings → Google → tick *Allow "Sign in with Google"* and save. In Google Cloud Console → your OAuth client, add the **second redirect URI** shown there (`https://YOURDOMAIN/auth/google/callback`) next to the Calendar one. Only people who already have an account (same email, verified by Google) can sign in; Google never creates accounts. Uses the same Client ID/secret as Google Calendar.
- No database migration in this phase. Upgrade: run `UPGRADE.bat`.

## Phase 8 — Integrations & Team redesign, motion

- **Integrations**: premium card grid (icons, status chip, connected account, Connect/Disconnect, "x of 4 connected"). Cards without credentials point to the right Settings tab.
- **Team**: stat tiles (members / admins / members), searchable member cards with avatar banner, one-tap Admin/Member switch, remove on hover (always visible on touch).
- **Motion**: thin red progress bar and a soft fade/slide on every page change, cards rise in one after another, hover-lift on cards, sidebar items slide on hover. Hover effects are disabled on touch screens; all motion is off for users with "reduce motion" enabled.
- No migration. Upgrade: run `UPGRADE.bat`.

## Phase 9 — Sidebar fix, card layouts, Add-ons & Settings redesign

- **Sidebar**: no more sideways scrolling (it came from the hover-slide effect), tighter spacing so every item fits on a laptop screen, and a compact "Your Booking Page" card.
- **Event Types** and **Bookings** are now card grids (colour strip, on/off switch, duration and platform chips, date tile, Join / Cancel buttons).
- **Add-ons**: each add-on is a hero card (status, what it does) with its settings and an on/off switch next to it.
- **Settings**: tab list on the left (swipeable pills on phones), live branding preview, copy buttons with "Copied" feedback, collapsible setup guides for Zoom / Microsoft / Webex, "Saved / Not set" status per app.
- No migration. Upgrade: run `UPGRADE.bat`.


---

# Phase 10 — SaaS (multi-tenant, one database per customer)

SchedulePro is now **SaaS-only**. You (the owner) run one installation; each customer gets a workspace at `https://yourdomain.com/<name>/...` with its **own MySQL database**. The old web installer is gone.

## Concepts
- **Central database** (`DB_DATABASE` in `.env`): super admins, customers (tenants), payment ledger, platform settings, job queue. Use a **new empty database**, e.g. `schedulepro_central` (not the old single-company database).
- **Customer databases**: created automatically as `sp_<name>` (needs a MySQL user with CREATE DATABASE; true for XAMPP root and most VPS setups). If your server cannot, tick "Use an existing empty database" when adding a customer.
- **Super admin panel**: `/super` — add customers, record offline payments (extends the end date and activates), suspend/activate, open a customer as admin (60-second signed link), reset an admin password, set platform-wide OAuth apps and default SMTP.
- **Customer app**: `/<name>/` (login at `/<name>/login`, booking pages at `/<name>/book/<user>`).
- No plan limits: an active customer can use everything. Billing is offline: when the end date passes (plus optional grace days) the workspace is blocked until you record a payment.

## Install (new)
1. `.env`: `DB_CONNECTION=mysql`, `DB_DATABASE=schedulepro_central` (create it empty), correct `DB_USERNAME/DB_PASSWORD`, and **`APP_URL=https://yourdomain.com`** (no trailing slash, no workspace name). Redirect URIs and e-mail links are built from APP_URL.
2. `php artisan saas:install` — creates the platform tables and asks for your super admin name, e-mail and password (min 10 chars).
3. `npm install && npm run build`
4. Open `/super`, sign in, **Platform** → paste Google / Zoom / Microsoft / Webex OAuth apps once and set the default SMTP.
5. **Customers → Add customer.**

Never run plain `php artisan migrate`. Use `saas:install` (platform) and `php artisan tenants:migrate` (all customer databases; `--tenant=<name>` for one). After every update that adds migrations, run `tenants:migrate`.

## Cron (required)
`* * * * * php /path/to/artisan schedule:run` — runs workflows for every customer and processes the shared queue. For local testing use `php artisan schedule:work`.

## OAuth redirect URIs (register once, platform-wide)
`APP_URL/oauth/google/callback`, `/oauth/zoom/callback`, `/oauth/microsoft/callback`, `/oauth/webex/callback`. These are shown (copyable) in `/super` → Platform. Google Calendar and "Sign in with Google" share the one Google URI. Google calendar scopes are sensitive: publish the consent screen "In production" and complete Google's verification once.

## What each customer configures themselves
Branding, SMTP (optional: falls back to the platform SMTP), AI assistant key, SMS provider and Payments (Stripe/Razorpay) keys, "Sign in with Google" on/off. Payment webhooks per customer: `APP_URL/<name>/webhooks/stripe` and `/razorpay` (shown in their Add-ons page).

## Commands
`saas:install`, `saas:reset-super {email}` (forgot super admin password), `tenants:migrate`.

## Env options
`TENANCY_DB_PREFIX=sp_` (prefix of customer databases), `TENANCY_AUTO_CREATE_DB=true`.

## Security notes
- Each workspace has its own database, its own session cookie (path-scoped) and its own sessions table; sessions are also stamped with the workspace id.
- Links in e-mails are built from APP_URL, never from the Host header.
- Secrets (OAuth, SMTP, API keys, customer DB passwords) are stored encrypted and never sent back to the browser.
- Path-based workspaces share one origin. If you later need stronger isolation, move to subdomains.
- Keep `APP_DEBUG=false` in production and serve over HTTPS.

## Not tested in the sandbox
Real MySQL (CREATE DATABASE, per-customer migrations), queue tenant switching, OAuth bounce and signed impersonation were written carefully and lint/unit tested, but not run against a live server. Test them locally first.
