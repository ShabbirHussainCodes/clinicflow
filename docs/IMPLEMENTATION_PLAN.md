# Ordered implementation plan for Claude Code

Start from the reviewed state in [START_HERE.md](START_HERE.md). These are work packages, not features already delivered. Implement one phase per reviewable change set; the owner controls commits and publication.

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

## Phase 2 — separate the reusable core and make client setup repeatable

Status (27 November 2026): **reduced by owner decision to clinic-only.** Implemented: clinic setup files with validation, `clinic:check-release`, `clinic:plan`, `clinic:init` (scratch-database tested). Not built, by decision: business profiles, the non-medical fixture, module guards and the runtime client package.

Depends on a stable baseline; do not combine this with a large visual rewrite.

First implement the core/profile/module boundary in BUSINESS_ADAPTATION, then the package/schema/command contract in CLIENT_CONFIGURATION. Keep existing healthcare functions behind their module boundary; do not rename medical database tables to generic names as a shortcut. Add the smallest necessary configuration adapter and provisioning scripts; preserve current component APIs where practical.

Tasks:

1. Create a versioned fictional example package and schema with useful field errors.
2. Move client-specific editorial values behind the adapter without changing booking rules.
3. Introduce asset metadata and brand-token mapping; preserve no-image fallbacks.
4. Implement validate/plan/init/release-check commands, clearly documenting target selection.
5. Ensure initialization only targets an empty migrated DB and rolls back partial failures.
6. Add a fictional one-doctor fixture and a contact-only non-medical business fixture. Verify that the latter needs no doctor/service-eligibility records, medical copy or appointment backend. Use real contact links; do not add a fake enquiry form. Hospital departments and additional workflows remain unavailable until their modules are implemented.
7. Record starter provenance in each generated client project and document fresh-project creation.

Phase gate: fresh projects render from both healthcare and non-medical fixture profiles without editing shared presentation components. Required-module validation rejects unsupported/incomplete combinations; disabled workflows have no active route/action/nav entry. Test the healthcare importer separately from the database-free informational profile. Re-running initialization refuses to overwrite existing clinic data. Failed setup leaves no partial records. All tests use fictional data and a clearly isolated DB.

## Phase 3 — refine the reusable visual experience

Status (27 November 2026): first pass implemented (no summed-experience fact, doctor grid sized to the team, long clinic names truncate instead of overflowing, no demo-specific service link, 220 ms motion under motion-safe).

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

## Phase 4 — prepare a preview for the actual client

Depends on intake, not guessed facts. Use CLIENT_INTAKE_AND_LAUNCH.

There is no assumed city or first client. Establish business type, primary user journey and required modules from intake. Create a fresh client project from the accepted starter version. Add approved public content and assets. Provision a separate preview DB only for enabled backend features, with fictional operational test data. Review the correct phone/map destinations, booking policy, profiles and copy with the client.

If content is incomplete, leave explicit placeholders in a clearly labeled private preview and hide unsupported sections. Do not substitute another client's content. If Gujarati/Hindi is requested, scope translations, fonts, locale handling and layouts before offering a language selector.

Phase gate: client signs off the actual page content and appointment flow; all required content is resolved; no cross-client/demo residue remains in the candidate live pages.

## Phase 5 — launch and handover

This phase requires an explicit launch instruction. Follow the existing deployment guide after checking the current provider setup; do not assume a development/free plan meets the client's operational expectations.

For clients with backend modules, create an independent live database, apply the required migrations, initialize approved records and create named staff accounts. Configure the real domain/environment and test the agreed primary user journey. For booking clients, verify staff can see and manage the smoke booking; for an informational business, verify its contact and navigation journeys instead. Define who checks pending bookings and how outages are handled.

Phase gate: launch checklist complete, client account ownership and support responsibility recorded, rollback and backup recovery understood, staff trained, demo/test content absent, notifications verified or visibly disabled. Never run `db:reset` as an upgrade or rollback on live data.

## Later work, only when required

Staff editing of clinic content/media, additional staff roles, password recovery/MFA workflow, bilingual content, patient self-service, payments, multi-branch operation and analytics are separate scopes. Choose them from client requirements, not because the starter could eventually support them.

## Required report after each phase

- User-visible result and changed files.
- Migration/data impact and whether a restart/redeploy is necessary.
- Commands actually run, passed/failed counts and evidence.
- Remaining uncertainties or blockers.
- Suggested commit message; leave commit/push/PR/deploy to the owner unless explicitly instructed otherwise.

Use `npm run lint`, `npm run typecheck`, `npm test`, database tests and E2E tests as appropriate to changed behavior. Use the production build for browser regression checks. Do not repeatedly run unrelated suites without a new reason, or weaken assertions to obtain green results.
