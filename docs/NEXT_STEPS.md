# Next steps (priority order)

**Current owner direction:** architecture/design is documented in [START_HERE.md](START_HERE.md); implement [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) one phase at a time on `main`. The owner reviews and commits in VS Code and handles all git actions.

Status (27 November 2026): Phase 0 and Phase 1 (1A lost-response recovery, 1B opening status, 1C bounded dispatch) are implemented and verified locally, uncommitted for review. See BUILD_REPORT.

Next, in order:

1. **Owner:** review and commit Phase 1; apply the three new migrations to any hosted Supabase project **before** deploying this code (the public site now calls `get_public_closures`).
2. **Phase 2:** core/profile/module separation and validated client configuration (`client/` package, `CLIENT_DIR`, `client:validate|plan|init|check-release`), with a fictional one-doctor clinic fixture and a fictional contact-only accounting/tax consultancy fixture that runs without Supabase. Agreed choices: test `client:init` against a scratch database `clinicflow_init_test` created and dropped inside the local Postgres container (never the demo DB).
3. **Phase 3:** visual refinement per EXPERIENCE_DESIGN (remove the summed "combined experience" fact, one-doctor/no-photo/long-name variants, restrained hero motion with reduced-motion support, 320–1440 px review).
4. Complete a client branding/content pass only after a real client intake.

The longer-term backlog follows:

1. **Real photography and logo for each client** (portraits, clinic photo, map picture, logo) and a read-through of every sentence in `src/config/site.ts`. Without photographs the site is clean but cannot look like a specific clinic. See `docs/CUSTOMIZE.md`.
2. **Edit the site from the staff area**: clinic details, doctors, services, the wording in `src/config/site.ts` (move it to a table) and photo upload through Supabase Storage, so a client never edits files or the database by hand.
3. **Manual accessibility pass** (`docs/ACCESSIBILITY.md`) and a real-device check (iOS Safari, Android Chrome), including the new FAQ accordion, hours table and the pinned Call and Book bar.
4. **Investigate the `The destination stream closed early` server log lines** seen during e2e runs (see `docs/BUILD_REPORT.md`); confirm they are only aborted-connection noise. They are now more frequent because one test navigates quickly between pages.
5. **Real clinic data**: replace seed content, set `SHOW_DEMO_NOTICE=false`, review the privacy notice with a lawyer, add the clinic's real hours/holidays.
6. **Hosted deployment dry run** following `docs/DEPLOYMENT.md` (not performed here: no hosted Supabase/Render access). Verify the checklist.
7. **Search and sharing**: structured data (`MedicalClinic`, `Physician`), a social preview image, a page per doctor and per service.
8. **Automation**: connect n8n (`docs/N8N_INTEGRATION.md`), pick a scheduler, build confirmation/reminder workflows.
9. **Abuse protection**: Turnstile CAPTCHA; shared rate-limit store if scaling beyond one instance.
10. **Staff features**: create bookings by phone (`source='admin'` exists in the schema), multiple roles, MFA, password reset.
11. **Patient self-service** cancel/reschedule via a verified secret; waitlist.
12. **Languages**: Hindi and Marathi copy needs a Devanagari font subset (the bundled fonts are Latin only).
13. **Data lifecycle**: retention/anonymisation of old appointments; export.
14. **Quality**: visual regression snapshots, load test of the slot RPCs, CI caching.

Resume locally (on `main`):

```sh
cd /Users/shabbir/Projects/clinicflow
npm run db:start
npx supabase migration up --local
npm run dev
```

Keep the existing `.env.local`; use `npm run env:local` only when the local connection changes. Do not run `db:reset` to upgrade an existing database. Testing instructions remain in `docs/TESTING.md`.
