# Testing

| Command                              | What it runs                                                                                                                                                                                         | Needs                   |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `npm run lint` / `npm run typecheck` | ESLint, `tsc --noEmit` (strict, `noUncheckedIndexedAccess`)                                                                                                                                          | nothing                 |
| `npm test`                           | Unit tests (`tests/unit`): dates/timezones, validation, rate limit, ICS, signing, dispatcher, logger, env, cookies, clinic hours, open status, site text/config, booking attempts, WhatsApp messages | nothing                 |
| `npm run test:db`                    | Integration tests (`tests/db`) against local Postgres                                                                                                                                                | `npm run db:start`      |
| `npm run test:e2e`                   | Playwright against a **production build**: patient, admin, schedule, accessibility (axe), mobile, automation                                                                                         | `db:start`, `env:local` |

Single test: `npx vitest run tests/unit/datetime.test.ts`, `npx playwright test e2e/admin-schedule.spec.ts --project=desktop`.
Sandboxes without Playwright's browser download: `E2E_CHROMIUM_PATH=/path/to/chrome npm run test:e2e`.

## What the database tests prove

Slot rules (hours, split shifts, breaks, blocks, window, min-notice, long services, timezone, inactive/unlinked); booking validation; **25 simultaneous
requests for one slot yield exactly one booking**; mixed-length overlapping races never overlap; raw inserts are stopped by the constraint; status
transition matrix equals the TypeScript table; history and actors; reschedule rules; search (wildcard/phone-text escaping); atomic schedule replacement;
RLS/grant audit; outbox payload, events, reminders (idempotent), claim/lock/backoff/dead/retry/purge, concurrent dispatchers,
claim tokens (a stale run's bookkeeping is refused) and release of unstarted events. Booking attempts (`tests/db/booking-attempts.test.ts`):
replay returns the original reference, 20 concurrent retries create one appointment/history entry/event, normalised equivalents
replay, changed details are rejected, failed or rolled-back bookings leave no mapping, recovery waits for an in-flight booking,
expiry answers `expired`, only digests are stored and visitors cannot read the mapping table. Public closures (`tests/db/closures.test.ts`):
clinic-wide `unavailable` blocks are included without staff notes, doctor leave and past closures are not.
Staff booking (`tests/db/staff-booking.test.ts`): anonymous users, non-admins and inactive admins are refused; the chosen status, source and staff member are recorded; four concurrent submissions of one attempt create one appointment, history entry and event; reused attempts with other details are refused; taken slots, closed hours, the past and clinic-wide holidays are refused exactly as online; source/status/consent/phone are validated; staff may book several family members on one number; online booking is unchanged (pending, `web`, no id exposed); staff names are visible to admins only.
They create throw-away fixtures and clean up (including side effects of global outbox functions); they are intended for the local database.

## Browser tests

Patient: full booking with persistence and outbox check, deep links, slot taken during review, 404s. Recovery (`e2e/booking-recovery.spec.ts`):
the response is dropped after the server commits, then "Check again" and a page reload both recover the same reference with exactly one
appointment; a request that never reached the server is reported as not booked; a clinic-wide closure today shows "Closed now" without
the staff note, while a doctor's leave does not change the status. Recovery guidance: an unreachable booking system is explained, repeated failures point to the clinic phone, "Checking…" shows while a resend runs and the later retry books once; going back to change the time after a lost response shows the booking already saved instead of booking again; an attempt too old to check sends the patient to the clinic. Staff booking (`e2e/staff-booking.spec.ts`): a double-clicked phone booking creates one confirmed appointment with source and staff name in the history; a lost response retried books once; missing choices are explained; taken times are not offered; Open WhatsApp builds a status-specific message without the reason or notes, opening it (stubbed, never leaves the machine) changes nothing, and the text follows a confirm; leaving the schedule with unsaved hours asks first. Admin: auth (anonymous redirect, wrong password, a real
non-admin account, sign-out, open-redirect), search/filter, confirm → cancel with confirmation, reschedule, notes, blocked dates, breaks, weekly hours, overlap error.
Accessibility: axe WCAG A/AA on all public and admin pages and every booking step, keyboard calendar, skip link, reduced motion. Public site (`e2e/public-site.spec.ts`): clinic identity in the header, open/closed status and hours table, per-doctor booking links, FAQ, navigation, no horizontal scroll at 320 to 1440 px.
Redesign (`e2e/redesign.spec.ts`): the booking buttons are visible at once and never covered by the 3D loops; reduced motion and phone widths keep the static drawing and load no 3D canvas; the demo notice discloses sample photos, photos carry no badge and demo doctors are labelled; a service row starts a booking with that service; no testimonials are shown.
Staff lists (`e2e/staff-lists.spec.ts`): the appointments list starts today and a search still finds past bookings; a pending booking is called (tel link) and confirmed from the list; the dashboard waiting list has Call and Confirm; the dashboard says how many online bookings came outside opening hours; the shared-link image is a PNG. Phone checks (`e2e/responsive.mobile.spec.ts`, Pixel 7): the dashboard and the automation page (with an event) fit the screen, staff filters sit behind a button, open or closed and Directions are shown, and choosing a date brings the free times into view. Unit tests cover the opening-hours counting (`tests/unit/after-hours.test.ts`). The browser tests delete the bookings they made when the run ends; run `npm run demo:refresh` to rebuild the fictional demo bookings around today.
Mobile (Pixel 7): no horizontal scroll, menus, the pinned Call and Book bar, touch targets, a complete booking, admin on a phone (including collapsible schedule days and the new-appointment form). Automation: dispatcher against a local webhook receiver.
The browser and database tests expect the demo seed data (see `docs/CUSTOMIZE.md`). The checks on the public site read the clinic's name from the database and do not depend on the wording in `src/config/site.ts`.
Test admins are created with random passwords per run (`.e2e-state.json`, git-ignored); no credential is committed.

## Clinic setup and layout variants

- Unit (`tests/unit/clinic-setup.test.ts`): the fictional example in `fixtures/clinic-setup/` is valid; errors name file and field; HTML, unknown time zones, missing files, unknown services, overlapping hours and doctors without hours are refused; the release check flags the starter's demo wording.
- Database (`tests/db/clinic-init.test.ts`): creates a scratch database `clinicflow_init_test` in the local Postgres container (the demo database is never touched), refuses an unmigrated target, applies every migration, runs `clinic:plan` (no writes, no secret printed), refuses a mismatched `--expect`, rolls back a failure part way, initialises through the command (the booking engine then offers dates), refuses a second run and requires `--confirm-production`. The scratch database is dropped afterwards.
- Browser (`e2e/layout-variants.spec.ts`): temporarily reduces the demo to one doctor and lengthens the clinic name, checks the layouts at 320–1440 px, then restores the data.

## Known gaps

Automated axe finds only part of the issues; do the manual pass in `docs/ACCESSIBILITY.md`. No visual-regression tests. No load tests. Real devices (iOS Safari, a physical Android phone) were not tested. The WhatsApp link is checked for format only; opening it in the real WhatsApp app was not tested (and must only ever be tried with a staff test number).
