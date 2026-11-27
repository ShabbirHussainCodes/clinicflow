# Build report

## Architecture and implementation handoff — 27 November 2026

At the owner's request, work switched from application implementation to documentation. Added START_HERE, PRODUCT_BLUEPRINT, CLIENT_CONFIGURATION, EXPERIENCE_DESIGN, IMPLEMENTATION_PLAN, CLIENT_INTAKE_AND_LAUNCH and CLAUDE_CODE_HANDOFF. These define a reusable starter, independent client environments, data/content ownership, safe provisioning, booking recovery, page/motion design, acceptance tests and Ahmedabad intake/launch gates.

No additional application code was implemented in this documentation phase. The reliability code below already existed in local commit `b0bf2b8`. Its migration was applied to the original local ClinicFlow database without resetting it; the live local calendar was checked after the branch switch. The isolated test database was stopped, and the owner's localhost server was left running.

Repository guidance now reflects owner-controlled commits from VS Code instead of automatic push/PR instructions. Proposed scripts/features are explicitly marked as planned. These documentation changes are left uncommitted for owner review. See the handoff for the next implementation task: Phase 0 then Phase 1A.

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

## Scope clarification — flexible business foundation

The owner clarified that Ahmedabad was an example, not a selected client. Updated the architecture, configuration, design, implementation plan, intake and Claude handoff to support a reusable website core with business profiles and explicit workflow modules. Added BUSINESS_ADAPTATION with dependency validation, disabled-feature behavior and incremental extraction from the existing healthcare implementation. No application code changed; other business modules remain planned. Documentation remains uncommitted for owner review.
