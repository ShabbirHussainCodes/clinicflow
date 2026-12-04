# Build report

## Staff-area polish for client demos — 4 December 2026

Branch `main`, base `1c4388f`. **Uncommitted for owner review.** Done after a UI review (ui-ux-pro-max skill) to make the demo convincing for a clinic owner.

- **Demo data:** `npm run demo:refresh` rebuilds the fictional bookings around today (local database and demo clinic only). The local test bookings (219) were removed first; a backup is in git-ignored `assets-originals/`. The browser tests now delete the bookings and events they create.
- **Phones:** the staff dashboard was 595 px wide on a 390 px screen (grid columns grew with their content) and the Automation page 676 px (a screen-reader-only label inside the scrolling table escaped its clipping). Both fixed; the overflow check now compares with the real screen width, which is why the old check missed it.
- **Appointments list:** starts from today with a "show past bookings" link; searches still cover every booking; filters sit behind a "Filters" button on phones; quick ranges are 44 px chips.
- **Call and Confirm** buttons for pending bookings on the dashboard and in the list (existing status action and database rules).
- **Dashboard card:** "N of M online bookings in the last 30 days were made outside opening hours", counted from real booking times against the clinic's weekly hours (unit-tested).
- **Patient side:** on a phone, choosing a date scrolls to the free times; an open/closed strip with Directions replaces the hidden utility bar; slightly less empty space between home-page sections; link preview image (`opengraph-image`) built from the clinic's name, tagline and hero photo; staff logo and tab icon now use the brand green.
- `sharp` is now a direct dependency (it was already installed through Next.js).

**Test change explained:** two specs located the search box with `getByLabel("Search")`. The new Call/Confirm buttons have labels such as "Call Searchable …", so that label matched several elements. They now use `getByRole("searchbox", { name: "Search" })`, which is stricter.

**Verification (actual runs):** lint and typecheck clean; unit **172 passed** (4 new); database **115 passed**; full browser suite on a fresh production build **84 passed, 0 failed** (9 new: staff lists, link preview, after-hours card, phone date scroll, filters button, open/closed strip, automation page). Screenshots reviewed at 390 and 1440 px. Local demo data left as 758 fictional bookings, no test rows.

**Not done / limits:** the planned "show the client's own clinic" step needs a real clinic name, services and timings (not available yet). Safari, Firefox and physical phones were not tested. The "outside opening hours" figure for the demo comes from the seed's invented booking times.

## Photo badges removed, smooth-scroll warning fixed — 28 November 2026

Branch `main`, base `cf643f3`. **Uncommitted for owner review.**

- Owner request: the "Sample image" badges on the hero, room and reception photos are gone (`PhotoFrame` no longer takes a label). The demo notice strip still says the photos are sample images, and the fictional doctor cards keep "Sample doctor profile" (see DECISIONS 57).
- Browser console warning from Next.js ("Detected `scroll-behavior: smooth` on the `<html>` element") fixed with `data-scroll-behavior="smooth"` on `<html>` in `src/app/layout.tsx`.
- Second console warning found while checking: the room photo's `fill` image had a `sticky` parent; the sticky positioning moved to a wrapper so the image keeps a `relative` parent.

**Verification (actual runs):** lint and typecheck clean; unit **168 passed**; fresh production build with the redesign, public-site, accessibility, layout-variant and mobile specs **33 passed**, and after the sticky fix redesign, public-site and layout specs **17 passed**; console on the owner's running dev server: no scroll-behavior or image-position warnings, 0 "Sample image" badges (remaining WebGL "GPU stall" lines come from the headless test browser's software renderer).

## Security upgrades — 28 November 2026

Branch `main`, base `c295c3f`. **Uncommitted for owner review.** Dependency changes only; no application code changed.

- `next` 16.3.8 → **16.4.6** (critical advisories for 16.0.0–16.4.4, including Image Optimization, Server Actions and cache issues) and `eslint-config-next` → 16.4.6.
- `zod` 4.6.5 → **4.6.7** (high: memory exhaustion on oversized constrained collections).
- `npm audit fix` (without `--force`) for development tooling: `vite` (via Vitest), `typescript-eslint`, `minimatch`. All within their current major versions.

**Verification (actual runs):** `npm audit` 0 vulnerabilities (production and development); lint clean; typecheck clean; unit **168 passed**; database **115 passed**; full browser suite on a fresh production build with Next.js 16.4.6, desktop and mobile: **75 passed, 0 failed**. Demo data intact (4 active doctors).

## Redesign: real demo images, restored information — 28 November 2026 (later the same day)

Branch `main`, base `3ccfa64`. **Uncommitted for owner review**, together with the redesign entry below.

- **Images integrated:** the owner's 7 Google Flow images (record in `public/ASSETS.md`). Served as WebP exports made with `sharp` (about 410 KB in total instead of about 16 MB; hero 2400×1792 6.66 MB → 2000×1493 106 KB, transparency flattened). The supplied PNGs moved to the git-ignored `assets-originals/`, so the loader can only find the WebP files (verified in the browser: every `<img>` uses `.webp`). The hero still carries Google's visible AI-image mark (lower right, visible on phones); it was not edited or cropped away.
- **Owner-approved restorations:** facts line from the database under the hero actions (active doctors, services bookable online, days open); a small "Call the clinic" link on large screens; up to two lines of weekly timings on home doctor cards (experience and languages stay on the profile).
- **Fixes:** the home "All services" link is always shown; README and DECISIONS 14 no longer name the removed serif font. No code references to the deleted serif files or `facts-row.tsx` remain.
- **Test made date-independent:** `e2e/booking-reliability.spec.ts` (calendar month buttons) assumed a later month is always reachable. Earlier test runs today had filled Dr. Meera's 28–30 November slots, so the calendar opened on December, the last month of the 30-day window, and "Next month" was correctly disabled. The test now moves to whichever month is open and keeps every assertion. Local test bookings were not removed.

**Visual review (production build, real images):** 1440, 768, 390 (iPhone 13) and 320 px; doctors page; reduced motion. Faces are uncropped in the hero (4:3 phones, 5:4 desktop) and portraits (4:5 cards, narrow 4:5 thumbnails on phones); the 3D loops sit over the desk and the desktop note over the patient's back; no horizontal overflow; booking actions visible in the first screen down to 320 px.

**Verification (actual runs):** lint and typecheck clean; unit **168 passed**; database **115 passed**; full browser suite on a fresh production build **74 passed, 1 failed** (the calendar test above), then the fixed calendar spec and the redesign spec run twice each: **28 passed** (includes 3 new checks: facts counted from the database, WebP photos and timings on every card, desktop-only call link). Demo data intact (4 active doctors). Local production measurement on this machine: desktop load 302 ms, LCP 296 ms (hero image), 493 KB uncompressed JS before load, 3D chunk 541 KB after load; Pixel 7 profile load 149 ms, LCP 116 ms, no 3D chunk.

**Still open:** physical phones and 200% browser zoom not checked directly; the image licence/usage basis is for the owner to confirm (manifest); `next`/`zod` audit advisories (pre-existing) remain.

## Approved navy/blue redesign (public site) — 28 November 2026

Branch `main`, base `3ccfa64` (owner committed the concept and blueprint). **Uncommitted for owner review.** Implemented from `docs/design/approved-homepage-concept.png` and `docs/design/DESIGN_BLUEPRINT.md`.

- **Tokens and type:** navy ink, action blue `#2457E6`, aqua support, cool canvas, 8–20 px radii, Source Sans only (serif removed). Same token names, so the staff area follows (sidebar now navy). Contrast table in `docs/DESIGN.md`.
- **Home page:** demo disclosure; header with Services, Doctors, The clinic, Location and "Book an appointment"; hero with headline, Book + "Meet our doctors", large photo, 3D loops at its edge and a decorative "A simpler way to book" note; live availability band (real links, honest empty state); numbered service rows that start a booking beside a room photo; doctor cards (horizontal on phones); the clinic story with reception photo; three-step booking explanation with the clinic's confirmation note; FAQ cards; location and hours; navy closing panel; navy footer. Fictional testimonials and the facts row removed.
- **3D:** `three` 0.187.0 (pinned). `src/components/public/hero-sculpture.tsx` (static SVG + lazy loader) and `sculpture-scene.ts` (procedural loops, 7 s ease-out, paused off screen/hidden tab). Phones, reduced motion and missing WebGL keep the static drawing.
- **Inner pages:** new page header, services help panel, doctors grid (≤ 3 columns, anchors per doctor, sample labels), booking and confirmation follow the tokens.
- **Images:** `docs/design/IMAGE_PROMPTS.md` (7 prompts, ratios, exact file names) for the owner's Google Flow images; `public/ASSETS.md` manifest; new `room` slot in `src/lib/public-images.ts`. **The images in `public/` are labelled temporary placeholders, not the design result.**

**Verification (actual runs):** lint and typecheck clean; unit **168 passed** (one expectation split: the demo no longer sets `testimonialsNote`, so the gate is now tested with an explicit note); database **115 passed**; full browser suite on a fresh production build **65 passed, 1 failed** (the one-doctor layout test still looked for the removed facts row; that line was removed and the test re-run green); targeted re-run of accessibility (axe on all public and admin pages, booking steps, confirmation), layout variants, public site and the 6 new redesign tests: **25 passed**. Demo data restored afterwards (4 active doctors). Screenshots reviewed at 1440 px and 390 px. Local production measurement (this machine, not a field result): desktop load event 295 ms, LCP 280 ms, 493 KB uncompressed JS before load, the 3D chunk (541 KB uncompressed) only after load; Pixel 7 profile load 152 ms, LCP 148 ms, no 3D chunk.

**Not done / limits:** real images not yet supplied, so the final visual review against the concept, image cropping and photo performance are still open; 200% zoom checked only through the 768 px overflow test; no physical devices; `npm audit --omit=dev` reports pre-existing advisories for `next` (critical) and `zod` (high), not caused by this change.

## Reliability, booking wording, polish, staff booking and Open WhatsApp — 28 November 2026

Branch `main`, base `ade81ce`. **Uncommitted for owner review.** Local Docker Supabase only; one forward migration applied with `supabase migration up` (no reset, seed untouched). Hosted projects were not touched.

**Reliability**

- Bug fixed: after an uncertain send, a later refusal that never reached the booking logic (rate limit, spam check, validation) made the wizard forget the attempt ID, so the next confirmation could book twice. `attemptAfterResult` (`src/lib/booking-attempt.ts`) now keeps the ID in that case.
- "Checking…" now really shows while a resend runs (the old label was unreachable). After two uncertain sends the alert says the booking system cannot be reached and points to the clinic phone.
- New tests: unit (keep/forget rule); e2e for an unreachable booking system (503 twice, then one booking), changing the time after a lost response (shows the saved reference, no second booking), and an attempt too old to check (sends the patient to the clinic, ID dropped). Existing tests already covered lost response + "Check again", reload recovery, never-reached requests, concurrency and a taken slot.

**Booking wording:** "the time you choose is the time you get" removed. Online bookings are _reserved_ until staff confirm; the patient badge reads "Awaiting confirmation". How the clinic confirms is one configurable sentence, `confirmationNote` in `src/config/site.ts` (placeholder `{confirmation}`), used on the home page, FAQ and confirmation page and scanned by the release check. The privacy notice now says what a staff WhatsApp message contains. Reminder wording was already qualified ("if the clinic enables automated reminders").

**Responsive polish:** mobile hero is tighter (smaller headline, shorter demo lede, less spacing; the first doctor's free times are visible on a Pixel 7 first screen); the desktop hero column is centred against the availability panel. Staff schedule: on phones each day is a one-line summary that expands (`aria-expanded`); days with unsaved edits show "Unsaved change"; following a link (e.g. another doctor) or closing the page with unsaved hours asks first; a day with a validation error stays open; remove buttons, add-window links and doctor pills are at least 44 px.

**Staff phone/walk-in booking (Feature A):** migration `20261128100000_staff_booking.sql` (source values `phone`/`walk_in`, `created` history carries the source, shared `app_private.create_appointment`, `admin_create_appointment`, admins may read staff names). Page `/admin/appointments/new` with "New appointment" buttons on the dashboard and appointments list. Same slot function as online booking (hours, breaks, holidays, minimum notice, window, conflicts); server action and database both require an active admin; attempt ID + disabled button make double clicks and retries safe; the initial status (confirmed/pending) has no default and must be chosen; the detail page shows the source and the staff member's name in the history.

**Open WhatsApp (Feature B):** `src/lib/whatsapp.ts` + card on the appointment page. Message follows the real status (reserved, confirmed, moved and pending/confirmed, cancelled; none for completed/no-show); only name, clinic, service, doctor, date, time and reference; E.164 validation, control characters removed, length cap, URL-encoded. Plain link in a new tab: nothing sent, recorded or changed.

**Docs:** CLAUDE.md now says work on `main`; START_HERE, handoff, product blueprint, intake/launch checklist (live-database check, staff booking/WhatsApp gates, staff password reset), implementation plan, README, CUSTOMIZE, DATABASE, TESTING, SECURITY, HANDOVER (no feature branches, no `git add .`), DEPLOYMENT, N8N_INTEGRATION and DECISIONS 42–48 updated. `BUSINESS_ADAPTATION.md` and `CLIENT_CONFIGURATION.md` deleted (multi-business only). Old entries that called committed work "uncommitted" corrected.

**Verification (actual runs):** lint clean (one new hook-dependency warning found and fixed); typecheck clean; unit **167 passed** (19 files; baseline 154); database **115 passed** (9 files; baseline 106; the privilege audit list gained `admin_create_appointment`, an intended new API); browser, fresh production build, **66 passed** (desktop + mobile; previous 57). Two new e2e tests first failed because of ambiguous test locators (fixed in the tests, not the app). Local demo data intact afterwards (clinic name, 4 active doctors, 25 schedule windows; test bookings remain as in earlier runs; scratch DB absent). Screenshots of the home page checked at 1440 px and Pixel 7.

**Not verified / limits:** no physical phone or iOS Safari; the WhatsApp link was checked for format and stubbed in tests, never opened in the real app; hosted Supabase/Render not touched (the new migration must be pushed there before deploying); walk-ins inside the clinic's minimum notice cannot be booked (same rule as online); `clinic:check-release` still cannot see database rows; known `The destination stream closed early` server log noise during e2e (aborted connections, pre-existing); `format:check` still warns on three docs that were unformatted in the baseline.

## Clinic setup tools and layout fixes (Phases 2–3, clinic only) — 27 November 2026

Branch `main`, base `1d3198f`. Committed by the owner as `ade81ce`. **Owner decision:** clinic only. A first, larger implementation (generic business profiles, a fictional non-medical business, module guards, runtime client package) was discarded before commit; the owner restored the tree with `git restore .` and removed those files. What remains:

- `fixtures/clinic-setup/`: fictional one-doctor example of the setup files (`clinic.json`, `services.json`, `doctors.json`, `schedule.json`).
- `src/lib/clinic-setup/` (schema, validation with file/field errors, transactional import) and `scripts/clinic.ts`: `npm run clinic:check-release`, `clinic:plan`, `clinic:init` (see CUSTOMIZE section 6).
- Layout fixes: no "years of combined experience" fact (facts row sized to three items), doctor grid sized to the team on home and doctors pages, long clinic names truncate in header/footer instead of widening the page at 320 px, the services page no longer links to the demo-only `general-consultation` slug (it offers a call instead), hero entrance 220 ms / 8 px under `motion-safe`.
- Bug fixed during testing: initialisation locked `clinics` before checking migrations, so an unmigrated database gave a raw SQL error instead of "not migrated".

**Verification (actual runs):** lint passed; typecheck passed; build passed without warnings; unit **154 passed**; database **106 passed** (8 new, scratch database created and dropped); browser **57 passed** (2 new layout-variant tests; demo data restored and confirmed afterwards).

**Limits:** `clinic:check-release` does not scan live database rows; no real photography, physical devices or hosted deployment; `format:check` still warns on files that were already unformatted in the committed baseline.

## Phase 0 + Phase 1 (release-critical reliability) — 27 November 2026

Branch `main` (owner works on `main` only). Base: `cec1896` (docs package) on top of `b0bf2b8` (earlier reliability fixes, verified present and not repeated). Committed by the owner as `1d3198f`. Only the local Docker Supabase stack (`clinicflow`, 127.0.0.1:54322) with fictional demo/test data was used; the three new migrations were applied with `npx supabase migration up --local` (no reset). No hosted service, real message or credential was touched.

**Phase 0 baseline (before any change):** lint and typecheck clean; unit **133 passed**; database **81 passed**; browser (production build, desktop + mobile) **51 passed**.

**1A — lost-response booking recovery**

- Migration `20261127130000_booking_attempts.sql`: private `app_private.booking_attempts` (SHA-256 digests of the attempt ID and of the normalised request, appointment id, 24 h validity); `book_appointment_attempt` (lock order attempt → phone → doctor; replay returns the original reference, changed details → `attempt_mismatch`, expired → `attempt_expired`; mapping written in the same transaction as the appointment); `recover_booking_attempt` (waits on the attempt lock, answers found/not_found/expired). `book_appointment` keeps its signature and rules (now a wrapper over the shared implementation).
- Server action: requires `attemptId`; a retry of an attempt that already has an outcome skips the creation rate limit; an unreachable database answer is reported as `uncertain` (never "failed"); `attempt_mismatch` shows the earlier saved reference. New `checkEarlierBooking` action (60 lookups/hour/IP).
- Wizard: attempt ID kept in the tab's `sessionStorage` (ID + time only, no patient details, try/catch for blocked storage). While uncertain the primary button becomes "Check again" and resends the same ID; after a reload the page reports whether the earlier request saved a booking (with a link), saved nothing, could not be checked (retry button) or expired (call the clinic). Attempt IDs are redacted by the logger.

**1B — opening status:** migration `20261127130100_public_closures.sql` adds `get_public_closures()` (clinic-wide holidays with their public reason and other clinic-wide blocks without the staff note; doctor leave excluded). The public catalog, header status and "Upcoming closures" list use it, so "Open now" matches the booking engine. The table policy for visitors is unchanged.

**1C — bounded automation:** migration `20261127130200_bounded_dispatch.sql` adds per-claim `claim_token`; prepare/complete/fail now require it and the new `release_automation_event` returns unstarted events without counting an attempt. The dispatcher claims 10 events, uses an 8 s request timeout and a 45 s budget inside the 60 s route limit (lease 120 s), never starts a request that could overrun, releases the rest and reports `"status":"partial"` with `incomplete`, `released` and `ownershipLost`. Delivery remains at least once. Automation stays disabled unless its environment variables are set.

**Verification after the change (actual runs):**

- `npm run lint`: passed. `npm run typecheck`: passed. `npm run build`: passed (default bundler).
- `npm test`: **148 passed** (17 files; new: dispatcher budget/ownership, closure mapping + timezone boundary, attempt storage, attempt-ID validation, logger redaction).
- `npm run test:db`: **98 passed** (7 files; new: `booking-attempts.test.ts` 12 tests incl. 20 concurrent same-attempt requests → one appointment/history/event, rollback leaves no mapping, recovery waits for in-flight commit, visitors cannot read the mapping table; `closures.test.ts` 3 tests; outbox stale-token and release tests; privilege audit lists the new functions).
- `npm run test:e2e`: **55 passed** (desktop + Pixel 7). New `e2e/booking-recovery.spec.ts`: response dropped after the server committed → "Check again" returns the same reference with exactly one appointment in the database; same via page reload; a request that never reached the server → "did not create a booking" and zero appointments; a clinic-wide `unavailable` block today → "Closed now" without the staff note, doctor leave alone does not change the status.
- Manual screenshots at 390 px and 1280 px of the uncertain-result and reload-recovery states: no horizontal overflow, 48 px primary button, readable warning colours.

**Test changes explained:** outbox DB tests and the dispatcher unit-test store now pass the claim token because the bookkeeping functions' signatures changed (same assertions kept, ownership tests added); the privilege audit lists the new functions; the submission-schema fixture gained the now-required `attemptId` (plus a test that it is required); dispatcher summary expectations gained the three new fields.

**Limits / not verified:** hosted Supabase and deployment not touched (migrations must be applied there before deploying this code); `npm run format:check` reports 8 files that were already unformatted in the committed baseline (6 docs, 2 e2e specs), none changed here; recovery depends on the same tab (sessionStorage) — a different device must still call the clinic; the in-memory rate limiter remains per-process; `destination stream closed early` log noise still appears during e2e; no physical iOS/Android testing.

## Architecture and implementation handoff — 27 November 2026

At the owner's request, work switched from application implementation to documentation. Added START_HERE, PRODUCT_BLUEPRINT, CLIENT_CONFIGURATION, EXPERIENCE_DESIGN, IMPLEMENTATION_PLAN, CLIENT_INTAKE_AND_LAUNCH and CLAUDE_CODE_HANDOFF. These define a reusable starter, independent client environments, data/content ownership, safe provisioning, booking recovery, page/motion design, acceptance tests and Ahmedabad intake/launch gates.

No additional application code was implemented in this documentation phase. The reliability code below already existed in local commit `b0bf2b8`. Its migration was applied to the original local ClinicFlow database without resetting it; the live local calendar was checked after the branch switch. The isolated test database was stopped, and the owner's localhost server was left running.

Repository guidance now reflects owner-controlled commits from VS Code instead of automatic push/PR instructions. Proposed scripts/features are explicitly marked as planned. These documentation changes were committed by the owner as `cec1896`. See the handoff for the next implementation task: Phase 0 then Phase 1A.

## Local reliability fixes — 27 November 2026

Branch: `fix/booking-reliability`, based on `824591f`. Work was implemented and tested in an isolated local checkout and Supabase project; no hosted service, email or n8n workflow was enabled.

- Booking dates and slots recover from rejected server-action requests through the existing retry controls, including initial deep links. Late results cannot overwrite newer selections.
- Calendar month controls retain one keyboard tab stop; PageUp/PageDown preserve the day when possible. Selected dates and times change colour immediately to avoid unreadable intermediate contrast.
- Each rate-limit bucket expires using its own window. Confirmation lookups can no longer clear the longer booking limit.
- A phone advisory lock precedes the doctor lock in `book_appointment`, making the per-phone cap hold across concurrent requests to different doctors.
- Migration `20261127120000_booking_reliability.sql` gives stale reminders a non-retryable `discarded` status. Appointment changes invalidate queued reminders; claiming and pre-send checks also validate the current appointment. Discarded contact payloads follow the existing retention period. Lifecycle events stay intact.
- Calendar downloads correctly escape semicolons. Only pending/confirmed appointments offer calendar downloads.
- Confirmation headings and next steps reflect the actual status. Optional email no longer promises automatic delivery. Lost submission responses tell patients that the outcome is uncertain instead of falsely claiming that nothing was booked.
- Admin rescheduling ignores stale date responses, allows retry, resets on reopening, and displays failed save feedback inside the dialog.

Verification on the local isolated stack:

- ESLint and TypeScript passed.
- Unit suite: **133 passed**.
- Database integration suite: **81 passed**, including cross-doctor concurrency and stale-reminder regressions.
- Desktop/mobile browser suite: **51 passed**, including axe accessibility, booking persistence, admin permissions, schedule changes, automation signing/retries and responsive layouts.
- Production build: **passed with Webpack** (`npm run build -- --webpack`). The earlier default Turbopack attempt hit the environment's worker/port sandbox restriction; no bundler configuration was changed.
- After the final dialog-feedback and calendar-download adjustments: lint/typecheck/build passed again; **10 focused browser tests passed** and the **10 database privilege checks passed** again.

Remaining limits: submission retries do not yet have idempotency keys; patients must check with the clinic after an uncertain result. External webhook delivery cannot be atomic with a database edit: a reminder already in flight cannot be recalled. Per-process rate limiting still requires a shared store for multiple app instances. The public open-status handling of clinic-wide `unavailable` blocks remains a follow-up review item. Fast navigation still produces occasional `destination stream closed early` server logs. No hosted deployment or physical iOS/Android device testing was performed.

Historical baseline: branch `claude/magical-mayer-mda3ec`. Everything below was built and verified in a cloud sandbox with a real local Supabase stack (Docker, PostgreSQL 17, Auth, PostgREST).

## Completed

- **Database**: 5 migrations (schema, availability engine, booking/confirmation RPCs, history + outbox, admin functions, RLS/grants), fictional date-relative seed.
- **Public site**: home, services, doctors, privacy, multistep booking (service → doctor → date & time → details → review), confirmation with `.ics`, robots/sitemap, 404/error pages, health endpoint. Redesigned to look like a real clinic's own site (see below).
- **Admin**: login, dashboard, appointment search/filter/sort/detail, status transitions with cancel confirmation, reschedule, notes, schedule (hours, breaks, holidays), automation events page.
- **Automation**: outbox, signed webhook dispatcher, reminders, retries, retention, local receiver. Disabled unless configured.
- **Platform**: security headers + nonce CSP, hardened cookies, rate limiting, Render blueprint, CI workflow, `.env.example`, admin-creation script, screenshot script.
- **Docs**: README and `docs/` (architecture, database, deployment, n8n, security, testing, accessibility, design, decisions, next steps).

## Professional redesign of the public site

Requested by the owner after seeing the first design ("not professional looking ... looks AI made"), so the site can be handed to a real client by changing information only.

- **Removed**: the cartoon arches, faceless doctor illustrations, hero scene, floating UI cards, icon tiles, pastel circles, the fake map sketch and the ClinicFlow wordmark on the public pages.
- **Added**: clinic-branded header, footer and favicon (logo by file name, otherwise a monogram and the name); utility bar with open/closed status in the clinic's time zone; hero with each doctor's next free times as real booking links; facts computed from the data; ruled services list; doctor directory (portraits when photos exist); About, patient quotes, FAQ (native `<details>`); visit section with a day-by-day hours table (today marked) and holiday list; closing call to action; Call and Book bar on phones. Typography changed to Source Serif 4 and Source Sans 3; tokens flattened (small radii, almost no shadow); colour tokens renamed `teal-*` to `brand-*`.
- **Customisation**: clinic data stays in the database; all wording is in `src/config/site.ts`; photographs and logo are picked up from `public/` by file name; colours are one ramp in `globals.css`. Step by step: `docs/CUSTOMIZE.md`. Decisions 18 to 25 in `docs/DECISIONS.md`.
- **Corrected along the way**: clinic hours used to be shown as "earliest start to latest end", which advertised hours nobody worked (for example 9:00 AM to 7:40 PM across an afternoon gap). They are now the union of the doctors' working windows.

Redesign verification (all run in the sandbox, against the local Supabase stack):

| Check                                                                                                                                                                                                                                                                              | Result                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify` (ESLint, `next typegen` + `tsc`, unit tests, production build) and `prettier --check`                                                                                                                                                                             | pass                                                                                                                                                          |
| Unit tests                                                                                                                                                                                                                                                                         | 131 pass (new: clinic hours, open status, site text, brand text, site content)                                                                                |
| Database tests (`npm run test:db`), re-run although no migration changed                                                                                                                                                                                                           | 78 pass                                                                                                                                                       |
| Playwright full suite on a production build (desktop + mobile, axe on every public page and booking step, patient, admin, schedule, automation, new public-site spec)                                                                                                              | **46 pass**                                                                                                                                                   |
| No horizontal scroll at 320, 390, 768, 1024, 1280 and 1440 px on home, services, doctors, privacy and booking; and on a Pixel 7 profile (412 px)                                                                                                                                   | pass (automated)                                                                                                                                              |
| Photographs and logo path, on a production server with temporary test images (hero, about, map, one doctor portrait, an SVG logo)                                                                                                                                                  | images served through the Next.js optimizer (JPEG to WebP, about 7 KB from 22 KB); SVG logo served; path-traversal URL refused (400); temporary files removed |
| Visual review from screenshots by the assistant: home page at 1280 px (full page), 768 px and 390 px; services, doctors, booking, sign-in and confirmation at 1280 px; the phone menu. With the temporary test images at 1280 px only (home hero strip, doctors page, header logo) | done; **not** reviewed by a human designer                                                                                                                    |

Not verified for the redesign: real device rendering (iOS Safari, Android Chrome), a screen-reader pass of the new FAQ, hours table and pinned Call and Book bar, and how the design looks with a client's real photographs (none were available; the demo shows the finished no-photo layout). Whether the result "looks professional" is a judgement for the owner and the client.

## Verification of the original build (what was actually run)

| Check                                                                                                        | Result                                                                                                  |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| ESLint, `tsc --noEmit` (strict)                                                                              | clean (last run before final commit)                                                                    |
| Unit tests                                                                                                   | 105 pass                                                                                                |
| Database integration tests                                                                                   | 78 pass against a freshly reset database                                                                |
| Playwright full suite on a production build (desktop + mobile, axe, patient, admin, schedule)                | 33 pass                                                                                                 |
| Playwright automation spec (dispatcher ↔ local receiver)                                                     | 4 pass (run separately)                                                                                 |
| `next build` with and without environment variables                                                          | passes                                                                                                  |
| Production probe: headers, CSP console violations, external requests, cookie flags                           | no violations; 0 external origins; cookie HttpOnly/Secure/Lax/7d                                        |
| Live API with a real non-admin JWT                                                                           | admin RPCs and writes refused; appointments read returns `[]`                                           |
| `npm audit --omit=dev`                                                                                       | 0 vulnerabilities                                                                                       |
| Owner's run on macOS after PR #1 was merged: `npm run test:e2e` on the final code                            | **37 passed** (desktop + mobile, axe, patient, admin, schedule, automation)                             |
| Owner's local setup on macOS: `db:start`, `env:local`, `db:reset`, `admin:create`, `dev`                     | worked, after clearing a port conflict with another local Supabase project (see README troubleshooting) |
| Tablet width (768 px) visual review: home, services, doctors, booking, admin dashboard/appointments/schedule | no horizontal overflow; layouts adapt (booking summary moves under the form)                            |

Bugs found and fixed by this verification: email provider disabled by the sign-up setting (login failed); loose reference regex; search matching phones from digits in text; build failing without env;
insufficient contrast on a few text colours; invalid `<dl>` markup; test-induced pollution of outbox data; service role unable to insert appointments directly.

## Genuine limitations and what was NOT verified

- **Resolved by the owner**: the full Playwright suite was re-run on the final code on macOS (37 passed), and a fresh local setup worked.
- **Still unverified**: that `supabase start` on a completely empty volume applies migrations and seed data by itself. Use `npm run db:reset` (verified) after the first start.
- **Unexplained log noise**: the Playwright web-server log shows `Error: The destination stream closed early` a few times during otherwise passing tests (observed on the owner's Mac). It is most likely Next.js reporting that the test browser closed a connection mid-response when a page navigated away, but it was not root-caused. No test fails because of it.
- **No hosted Supabase or Render deployment was performed** (no access); `render.yaml` and `docs/DEPLOYMENT.md` follow documented commands (CLI flags checked with `--help`) but are untested end to end.
- **No manual accessibility/screen-reader review and no real-device (iOS) test.** Automated axe checks pass; tablet width was reviewed visually.
- n8n itself was never connected (by design); n8n Code-node `crypto` availability is unverified (noted in the doc).
- Placeholder phone numbers are fictional but follow real-looking formats.
- No patient self-service, no CAPTCHA, no MFA, in-memory rate limiting (see `docs/SECURITY.md`).
- Dev-only `npm audit` findings (5, lint toolchain) remain.

## Scope clarification — flexible business foundation (superseded: clinic only, see DECISIONS 38 and 42)

The owner clarified that Ahmedabad was an example, not a selected client. Updated the architecture, configuration, design, implementation plan, intake and Claude handoff to support a reusable website core with business profiles and explicit workflow modules. Added BUSINESS_ADAPTATION with dependency validation, disabled-feature behavior and incremental extraction from the existing healthcare implementation. No application code changed; other business modules remain planned. Documentation remains uncommitted for owner review.
