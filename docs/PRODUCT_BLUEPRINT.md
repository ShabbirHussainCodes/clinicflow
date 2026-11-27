# ClinicFlow: product and system architecture

Status: describes the current clinic-only starter (November 2026). See [START_HERE.md](START_HERE.md) for what is built.

## 1. Deployment model

**One clinic, one independent repository and deployment.** Each clinic has its own Supabase project with the single-clinic schema in `supabase/migrations`. Do not add tenant selection or cross-client dashboards.

```mermaid
flowchart TD
    S[ClinicFlow starter release] --> A[Fresh client A repository]
    S --> B[Fresh client B repository]
    A --> AW[Client A website and staff area]
    B --> BW[Client B website and staff area]
    AW --> AD[Client A Supabase project]
    BW --> BD[Client B Supabase project]
```

Each client has its own domain, secrets, staff accounts, backups and optional notification destination. The starter contains fictional fixtures only. A client repository contains only that client's approved public content and assets; patient appointments remain in its database.

This model fits the current code, reduces accidental cross-client access, and makes client ownership and handover clear. Its trade-off is maintaining several deployments. Address that through versioned starter releases and small reviewed upgrades, not by building a SaaS platform prematurely.

## 2. Three environments with clear ownership

| Environment | Purpose | Data | Owner/action |
| --- | --- | --- | --- |
| Starter development/test | Improve shared product; run regression suites | Fictional fixtures | Developer; safe disposable DB identified explicitly |
| Client preview | Review branding, content and flows | Approved public clinic content + fictional appointments | Developer and client reviewer; isolated from live bookings |
| Client production | Accept real bookings | Client records | Clinic-owned accounts where practical; access agreed during handover |

No automatic preview deployment may inherit production database credentials. A preview must not queue messages to real patients. Never run demo seeding or reset commands on a client's active database.

## 3. Runtime architecture: preserve what works

```mermaid
flowchart LR
    P[Patient browser] --> N[Next.js pages and Server Actions]
    T[Staff browser] --> N
    N --> V[Validation and authorization]
    V --> R[Supabase RPCs and queries]
    R --> D[PostgreSQL booking rules and RLS]
    D --> O[Transactional event outbox]
    O --> W[Optional signed webhook dispatcher]
```

| Layer | Owns | Must not own |
| --- | --- | --- |
| Public components | Presentation, keyboard behavior, transient form state | Authoritative slot rules, credentials, direct table writes |
| Server pages/actions | Input parsing, public rate limits, staff authorization, typed responses | A second independent availability algorithm |
| Data access modules | Typed RPC/query calls and result validation | Branding decisions or UI state |
| PostgreSQL functions | Availability, booking cap, overlap prevention, transitions, audit events | Client-specific marketing text |
| Client configuration | Approved copy, appearance and media; initial setup input | Secrets, real appointments, arbitrary executable HTML |
| Optional notifications | Delivery of eligible events and retries | Whether a booking succeeds |

Use public/anonymous credentials on the server for public RPCs; the authenticated staff JWT for staff operations; the service role only for narrowly scoped provisioning/automation operations. Keep explicit server authorization even when a page is protected by routing.

## 4. Data ownership and lifecycle

The database keeps these tables: `clinics`, `doctors`, `services`, `doctor_services`, weekly availability/breaks/blocked dates, appointments/history, admin profiles and automation events.

- **Operational source of truth:** database. The staff schedule screen owns working hours after initialization. Booking availability always comes from the database engine.
- **Editorial source of truth for v1:** validated files shipped with the client project. Updating them requires a reviewed deployment.
- **Initial configuration files:** an import source for a brand-new database, not a periodic overwrite of live operational data.
- **Secrets:** environment/host secret settings only. Never add them to a client manifest or starter release.
- **Patient information:** only the fields required for appointments. No medical document upload, diagnoses, consultation notes or patient account in this release.

Stable slugs join services, doctors and local image assets. Generate database IDs on import and resolve relationships through validated slugs. Do not reuse another client's UUIDs or patient identifiers.

## 5. Booking contract

The appointment journey remains service → doctor → date/time → contact details → review → saved reference. Valid deep links can skip answered steps, but must recheck availability.

1. Load service/doctor options and clinic timezone.
2. Fetch offered dates and times from the existing slot RPCs.
3. Validate name, normalized phone, optional contact fields and contact consent.
4. Validate again on the server. A booking attempt ID makes an uncertain response safe to retry (below).
5. Inside the transaction, enforce limits, current availability and no overlaps, then write appointment/history/outbox together.
6. Return the existing reference. Pending means reserved for staff confirmation; it does not mean a call/email was delivered.

The slot, per-phone cap and consent rules must hold for direct RPC callers as well as the website. Keep phone-before-doctor locks consistent across booking paths; keep the exclusion constraint as the last overlap guard.

### Lost-response recovery (implemented)

Implemented in `supabase/migrations/20261127130000_booking_attempts.sql`, `src/lib/booking-attempt.ts` and the booking wizard; staff booking reuses the same mechanism. The contract:

- Generate a high-entropy attempt ID for a finalized booking submission. Retain the attempt ID for retry in the current browser session; do not persist patient details in browser storage.
- Bind the ID to the canonical normalized request. Compute the fingerprint in trusted code; never trust a fingerprint supplied by the browser.
- Store the request mapping and resulting reference transactionally in a private database table. Do not expose this table through the public API.
- Same ID and same request returns the same result/reference without creating another appointment. Same ID with different details fails explicitly. Serialize concurrent requests for that ID before checking/creating the booking; document a consistent attempt → phone → doctor lock order.
- Replaying a completed attempt must work even if its slot is now occupied by that very appointment. Check the replay result before treating occupancy as a conflict.
- A response lost after commit can be retried with the same ID. An uncertain attempt must not silently generate a new ID just because the patient clicked again.
- Changing details starts a new attempt only when the previous outcome is known or the patient has explicitly resolved the uncertainty. A reload that loses form details must offer a safe check/recovery path, not claim failure.
- Treat the ID as a short-lived secret; keep it out of URLs, logs and analytics. Define expiry (initial design: 24 hours) and clear expired state. Expiry does not prove the booking failed.
- Retain public abuse limits and the database phone cap; distinguish replay/recovery from creation so retries cannot create unlimited bookings or permanently hide a successful result.

Specify an explicit RPC migration strategy: avoid ambiguous overloaded functions in PostgREST. Preserve existing callers with a deliberate wrapper or update all callers and tests in one migration/release. Review privileges on every new function.

## 6. Staff flow and authorization

Login → today/upcoming appointments → detail → confirm/reschedule/cancel/complete/no-show. Schedule changes affect the same public availability engine. Rescheduling preserves the reference and records the old/new time.

**Staff booking (phone / walk-in).** `/admin/appointments/new` calls `admin_create_appointment`, which requires an active administrator, uses the same slot function as online booking, takes an attempt ID (a double click or retry returns the same appointment), stores `source = phone | walk_in`, starts in the status the staff member chose (`pending` or `confirmed`) and records the staff member in the history. The per-phone cap applies to the public form only.

**Open WhatsApp.** The appointment page builds a `wa.me` link with a message for the appointment's real status (reserved, confirmed, moved, cancelled). Staff review and send it in WhatsApp themselves; opening it changes nothing in ClinicFlow. It never includes the reason for visit, notes or anything medical.

The current product has one active-admin role. Do not imply that receptionist and doctor permissions differ until role-specific authorization exists. Create individual staff accounts; never distribute one shared developer login. Staff content editing and uploads are later features, not a prerequisite for the first client.

## 7. Notifications and operational truth

Booking works when notifications are disabled. Contact copy must describe the configured behavior. An optional email field is not a promise of an email.

Keep at-least-once event delivery, stable event IDs and consumer deduplication. Stale reminders are discarded and rechecked before sending. The consumer must reconcile cancellation/rescheduling events because a request already in flight cannot be recalled.

The dispatcher is bounded (batch of 10, 8-second send timeout, 45-second budget with a reserve, 120-second claim lease with claim tokens), so one run fits the route timeout. Do not promise exactly-once delivery.

## 8. Client variations and explicit boundaries

Normal configuration per clinic: name, logo, palette, photos, doctors, qualifications, services, schedules, contact details, section visibility, approved wording and the confirmation note. Keep pending-confirmation as the default for online bookings.

Separate feature scopes (not a name change): instant confirmation of online bookings, walk-in queue, multiple branches, deposits/payments, insurance, patient accounts, clinical records, billing, multilingual content, OTP verification and calendar synchronisation. Never implement these with `if (clinicName === ...)` checks.

## 9. Maintaining the starter

Release the starter with a version/tag, migration list, tests and a changelog. A fresh client repository records its starter version and commit in a provenance file. Do not run a scaffolder over an existing client project.

When fixing a shared bug, reproduce it in the starter with fictional data, add the regression and publish a small core change. Apply that change to each client through a reviewed branch. Preserve their content, secrets and local extension modules. Run the migration dry run and client smoke checks before promotion.

Do not copy a client database back into the starter. Do not pull another client's branding into a shared fix. Client delivery tracking should record version/upgrade status and environment owners, not credentials.
