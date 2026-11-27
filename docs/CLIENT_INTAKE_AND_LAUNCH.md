# Client intake and launch worksheet

Copy this worksheet into the fresh client's project. It is a record of approved public requirements, not a place for passwords, patient information or private identity documents.

## 1. Any new client: business requirements first

No client, city or industry is preselected. Unknown fields stay `[TO CONFIRM]`; do not use the fictional Pune clinic or another client as a substitute. Healthcare-specific sections below are conditional and should be marked not applicable for other businesses.

| Item | Client response / approval |
| --- | --- |
| Public business name and preferred spelling | [TO CONFIRM] |
| Business type and speciality / sector | [TO CONFIRM] |
| Primary visitor action | [TO CONFIRM: book / call / enquire / browse services / other] |
| Required pages and workflows | [TO CONFIRM; identify reusable modules and new development] |
| City, region and operating timezone | [TO CONFIRM] |
| One location or multiple branches | [TO CONFIRM] — multiple branches require separate scope |
| Intended patients and main services | [TO CONFIRM] |
| Public phone, email and WhatsApp preference | [TO CONFIRM] |
| Complete address, locality, postcode, landmark | [TO CONFIRM] |
| Exact approved map-listing link | [TO CONFIRM] |
| Languages required at launch | [TO CONFIRM; no preset language or city] |
| Logo files and permitted brand colours | [TO CONFIRM] |
| Clinic/doctor photographs and permission to use them | [TO CONFIRM] |
| Who approves website wording and profiles | [TO CONFIRM] |
| Domain, hosting/database account owners and support contact | [TO CONFIRM] — do not record passwords here |

### Healthcare clients only: per doctor

Record public name, stable slug, approved qualifications/registration text, speciality, languages, experience where verified, short biography, portrait/alt text, services offered and whether online booking is active. Have the clinic approve the exact displayed credentials; do not infer qualifications from a title or photo.

### Per service

Record display name, short plain-language description, duration, eligible doctors, preparation instructions if the clinic supplies them, and whether a fee should be shown. Specify what any fee includes. Do not add diagnosis/treatment guarantees or online-payment wording to a booking-only site.

### Appointment clients only: booking operations

- Which days/hours does each doctor actually accept online appointments?
- How long are appointments, and are breaks or date-specific closures needed?
- How far ahead may patients book, and what minimum notice is needed?
- Is a saved slot pending staff confirmation? Who reviews it, how do they contact patients, and what response time can they commit to?
- How are cancellations/rescheduling handled? The starter initially directs patients to call.
- Should reminders/confirmation messages be enabled? Who owns the destination/integration and verifies delivery?
- Who checks pending bookings when the usual receptionist is away?
- What happens when the website/database is unavailable? Confirm a public phone fallback.

These answers define product behavior. Do not silently change database rules to make a visual demo seem instant or fully automated.

## 2. Content and media checklist

Required public content: clinic identity/contact/address, doctor profiles, services, genuine schedules, booking explanation, contact/consent wording and privacy contact.

Optional: established year, registration text, facilities, about story, testimonials, social links and images. Hide an optional section when facts or permissions are missing. Do not fabricate a “years of trust” number, medical credential, patient quote, rating or facility.

Photo requests should be practical: clear exterior/reception images, uncluttered treatment-space images without identifiable patients, and consistent doctor portraits. Keep unedited originals outside the public website; ship approved optimized versions. Use assets the clinic has the right to publish and record the approval source without storing sensitive documents in Git.

For a bilingual site, obtain approved translations for navigation, service names, validation/errors, booking status, consent and privacy wording—not only the home page. Test script coverage, wrapping and screen-reader labels. Do not show a language toggle that leads to partially translated booking forms.

## 3. Approval log

| Area | Approver | Date | Outstanding change |
| --- | --- | --- | --- |
| Identity/contact/location | [TO CONFIRM] | — | — |
| Doctor credentials/profiles | [TO CONFIRM] | — | — |
| Services/durations/schedule | [TO CONFIRM] | — | — |
| Photos/logo/permissions | [TO CONFIRM] | — | — |
| Booking and notification policy | [TO CONFIRM] | — | — |
| Desktop/mobile pages and wording | [TO CONFIRM] | — | — |
| Privacy/retention/contact process | [TO CONFIRM] | — | — |
| Operational handover and launch | [TO CONFIRM] | — | — |

This worksheet is an implementation and approval record; it does not certify legal compliance. Client-specific privacy terms and operating obligations need the client's appropriate review before launch.

## 4. Fresh-project checklist

- [ ] Start from a known ClinicFlow starter release, not a previous client's repository.
- [ ] Record starter version/commit and client content schema version.
- [ ] Create a separate repository, database project, domain/deployment and credentials.
- [ ] Use distinct preview and production targets; confirm which target each command will affect.
- [ ] Apply migrations; initialize only the reviewed client catalog and schedule.
- [ ] Keep demo fixtures for isolated testing; exclude fictional appointments and testimonials from the live site.
- [ ] Give staff individual authorized accounts; verify signed-out and unauthorized access is refused.
- [ ] Configure branding and approved assets; confirm logo, favicon, page titles and footer all match.

## 5. Release gates

Select applicable gates from the agreed modules. All clients require content, accessibility, contact, security and ownership checks. Booking/reminder checks apply only to appointment clients. For hospitals, test enabled department/location journeys. For other businesses, define and verify their actual primary journey; never mark irrelevant medical features as required or claim an unimplemented module is enabled.

### Content and presentation

- [ ] No unresolved placeholders, fictional reviews, sample registration, wrong-city text, old client branding or `.example` contact values in the live candidate.
- [ ] Phone, email, maps and optional WhatsApp links have the client's approved destination.
- [ ] Public name/address and doctor credentials are approved; service durations and hours are accurate.
- [ ] Empty sections and missing images look deliberate; mobile text is readable and no action is obscured.
- [ ] Language/font coverage, keyboard operation, contrast and reduced motion are checked.

### Booking and staff operations

- [ ] End-to-end booking is persisted and shows an accurate status/reference.
- [ ] Simultaneous bookings cannot overlap or exceed the per-phone cap.
- [ ] Failed availability loads recover; stale date requests do not replace newer selections.
- [ ] Lost-response booking recovery is implemented and verified, or an explicit unresolved launch decision is recorded. Do not label this complete merely because the error wording improved.
- [ ] Cancel/reschedule updates availability, history and reminder eligibility correctly.
- [ ] Clinic-wide closures agree between public opening status and offered slots.
- [ ] Staff can sign in, find the booking, confirm/cancel it, edit schedules and sign out.
- [ ] Notifications are either verified end to end or disabled with honest patient-facing copy.

### Deployment and ownership

- [ ] Real site URL/domain, HTTPS and environment values are correct; secrets stay out of source and browser output.
- [ ] Health checks and logs work without exposing contact data.
- [ ] Backup/recovery expectations, retention decisions and access ownership are recorded.
- [ ] A rollback plan covers both application code and migration compatibility. Never reset a live DB to roll back code.
- [ ] Client staff have a short runbook and know who handles incidents and updates.
- [ ] Owner and client explicitly approve launch; deploying publicly is a separate action from completing code.

## 6. Handover contents

Give the client their website/domain details, agreed account ownership, staff operating guide, actual booking-confirmation process, support contact, update procedure and known limitations. Transfer credentials through an appropriate secure channel, not this document or a Git commit.

Keep a developer release record containing starter version, client version, migration state, test evidence and approved content revision. During maintenance, update the starter first for shared defects and selectively apply reviewed fixes to this client.
