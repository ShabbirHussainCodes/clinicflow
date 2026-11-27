# Implementation plan (history and remaining phases)

Clinic-only starter (owner decision, 27 November 2026). Phases 0–3 are delivered; phases 4–5 happen per real clinic in that clinic's own repository. Current status lives in [BUILD_REPORT.md](BUILD_REPORT.md) and [NEXT_STEPS.md](NEXT_STEPS.md).

## Phase 0 — preserve and establish the baseline

Read current `git status`, branch and recent commits. Preserve owner edits and the existing `.env.local`. Inspect the actual connected database identity before any DB command. Keep the owner's dev server running unless a specific change needs a restart; never stop all Supabase projects.

Read the architecture package and existing tests. The reliability commit `b0bf2b8` already fixes the confirmed review defects listed in START_HERE; do not reimplement it.

Evidence from that implementation: 133 unit tests, 81 database tests and 51 desktop/mobile browser tests passed. Final dialog/calendar-download changes also passed 10 focused browser tests and 10 privilege checks; lint/typecheck and a Webpack production build passed. Default Turbopack was blocked by the earlier environment's worker/port restrictions. This evidence is historical, not a substitute for validating later changes.

Output: brief phase scope and baseline status. Do not spend a phase rewriting unrelated components or switching stacks.

## Phase 1 — finish release-critical reliability

Status (27 November 2026): 1A, 1B and 1C implemented and verified locally; see BUILD_REPORT for results. Next: Phase 2.

### 1A. Recover a booking after a lost response

Implement the idempotency/recovery contract in PRODUCT_BLUEPRINT. Inspect before editing:

- `src/components/booking/booking-wizard.tsx`
- `src/app/(public)/book/actions.ts`
- `src/lib/data/booking.ts`, `src/lib/validation/booking.ts`
- Existing booking migrations and `src/lib/supabase/database.types.ts`
- `tests/db/booking.test.ts`, `tests/db/security.test.ts`, booking E2E specs

Keep the private mapping and booking in the same transaction. Do not log or expose the attempt secret. Address RPC compatibility explicitly. A retry must return the original reference, including when the first response was lost after commit.

Acceptance:

- Concurrent same-attempt requests create exactly one appointment, history entry and creation event.
- Different attempts still obey phone caps and overlap protection.
- Reusing an attempt ID with different normalized data is rejected.
- A failed transaction leaves no success mapping; an expired attempt does not falsely report a failed booking.
- A browser test loses the response after the server commits and then recovers the same reference.
- Anonymous/signed-in users cannot read the recovery table or another person's booking details through it.

### 1B. Correct public opening status for closures

Inspect `src/lib/open-status.ts`, `src/lib/data/catalog.ts`, the header/location components and blocked-date policies in migrations. The source review found that public data exposes clinic-wide holidays but may omit clinic-wide `unavailable` blocks, while the booking engine respects both.

Make public open/closed display use sanitized clinic-wide closure information consistent with booking. A doctor's individual leave must not close the whole clinic. Do not expose staff notes/reasons merely to fix a status label.

Acceptance: holiday and clinic-wide unavailable closures show closed; doctor-only leave does not; normal daily breaks and timezone/day boundaries remain correct. Test the public data path as well as the pure calculation.

### 1C. Bound automation work before enabling delivery

Inspect dispatcher, route timeout and claim lease. Bound the worst-case work and define recovery after a crash. Preserve stable event IDs and at-least-once delivery.

Acceptance: slow receivers cannot silently cause overlapping ownership of an active batch; failed/time-limited work remains retryable; cancelled/rescheduled reminders are suppressed; incomplete batches are reported honestly. If automation stays disabled for the first client, document this as an explicit disabled feature rather than inventing a connected email service.

Phase gate: relevant unit/DB/browser regressions, authorization checks, typecheck/lint and production build pass; no real messages sent.

## Phase 2 — repeatable clinic setup (delivered, clinic-only)

Delivered in `ade81ce`: validated clinic setup files (`clinic-setup/`, example in `fixtures/clinic-setup/`), `clinic:check-release`, `clinic:plan` and `clinic:init`. Initialisation only targets an empty migrated database, runs in one transaction and refuses a second run. Generic business profiles, non-medical fixtures and module guards were dropped by owner decision.

## Phase 3 — refine the reusable visual experience

Status: first pass in `ade81ce` (no summed-experience fact, doctor grid sized to the team, long names truncate, 220 ms motion under motion-safe). Second pass on 28 November 2026: consistent reserved/confirmed wording, tighter mobile hero, collapsible staff schedule days on phones, 44 px touch targets in the schedule. See BUILD_REPORT.

Use EXPERIENCE_DESIGN as the specification; keep the existing brand components and semantic tokens unless there is a concrete gap.

Likely files: `src/components/public/*`, `src/components/layout/*`, `src/components/brand/*`, shared UI components, public page composition, `globals.css` and local font setup.

Work in this order:

1. Content hierarchy and responsive home/doctor/service layouts.
2. No-photo, one-doctor, long-name and empty-section variants.
3. Booking/review/confirmation wording and state consistency.
4. Restrained motion and reduced-motion behavior.
5. Keyboard, contrast, overflow and physical-device review.

Do not add a dashboard redesign, theme marketplace or animation library to this phase. Keep state-changing text/background colours instantly readable.

Phase gate: desktop/mobile captures reviewed against the layout contract; no horizontal overflow or obscured CTAs; booking and staff journeys still persist correctly; accessibility checks pass. Record visual decisions and images so the owner can assess the result.

## Phase 4 — preview for a real clinic (in the clinic's own repository)

Depends on intake, not guessed facts: use [CLIENT_INTAKE_AND_LAUNCH.md](CLIENT_INTAKE_AND_LAUNCH.md) and [CUSTOMIZE.md](CUSTOMIZE.md). Create the clinic's repository from the starter, fill `clinic-setup/` and `src/config/site.ts`, add approved photos and logo, provision a separate preview database with fictional operational test data, and review phone/map destinations, booking policy, profiles and wording with the clinic. Hide sections whose facts are missing instead of substituting another clinic's content.

Phase gate: the clinic signs off the content and appointment flow; `clinic:check-release` is clean; no demo rows remain in the candidate database.

## Phase 5 — launch and handover

Requires an explicit launch instruction from the owner. Create the clinic's live Supabase project, apply all migrations, run `clinic:init`, create named staff accounts, configure the domain and environment, and complete the launch checklist (including the staff password-reset procedure). Never run `db:reset` on live data.

## Later work, only when required

Staff editing of clinic content/media, additional staff roles, a self-service password recovery/MFA screen, bilingual content, patient self-service, payments, multi-branch operation and analytics are separate scopes. Choose them from client requirements, not because the starter could eventually support them.

## Required report after each phase

- User-visible result and changed files.
- Migration/data impact and whether a restart/redeploy is necessary.
- Commands actually run, passed/failed counts and evidence.
- Remaining uncertainties or blockers.
- Suggested commit message; leave commit/push/PR/deploy to the owner unless explicitly instructed otherwise.

Use `npm run lint`, `npm run typecheck`, `npm test`, database tests and E2E tests as appropriate to changed behavior. Use the production build for browser regression checks. Do not repeatedly run unrelated suites without a new reason, or weaken assertions to obtain green results.
