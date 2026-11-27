# Next steps (priority order)

**Scope:** reusable **clinic-only** website and appointment starter; each real clinic gets its own repository and deployment ([START_HERE.md](START_HERE.md)). Work happens on `main`; the owner reviews and commits in VS Code and does every git action.

Status (28 November 2026): reliability fixes, consistent booking wording, responsive polish, staff phone/walk-in booking and the Open WhatsApp shortcut are done and **uncommitted for owner review** (see the top of [BUILD_REPORT.md](BUILD_REPORT.md)). Earlier work is committed (`1d3198f`, `ade81ce`).

## Now

1. **Owner:** review and commit this change set. It contains a new migration (`20261128100000_staff_booking.sql`); it is already applied to the local database. Any hosted Supabase project needs it before the new code is deployed:
   `npx supabase link --project-ref <YOUR_PROJECT_REF>`, `npx supabase db push --dry-run`, then `npx supabase db push`.
2. **Owner:** quick manual check on localhost: book online, create a phone booking in Admin → Appointments → New appointment, try Open WhatsApp only with your own test number, and open Schedule on a phone.

## When a real clinic signs

3. Separate repository from this starter; fill `clinic-setup/` (example in `fixtures/clinic-setup/`) and `src/config/site.ts`, including `confirmationNote`; add photos and logo.
4. Client's own Supabase project: `npx supabase db push`, `clinic:plan`, `clinic:init`, `admin:create` for each staff member.
5. Launch checklist in [CLIENT_INTAKE_AND_LAUNCH.md](CLIENT_INTAKE_AND_LAUNCH.md): `clinic:check-release` clean, **live database checked for demo rows** (the release check cannot see the database), `SHOW_DEMO_NOTICE=false`, staff password-reset procedure agreed and tested, privacy notice reviewed.

## Backlog (only when a client needs it)

6. Real-device review (iOS Safari, Android Chrome) of booking, the staff booking form, the schedule on a phone and the WhatsApp link.
7. Self-service staff password reset / MFA screen (today: `npm run admin:create -- --reset-password`).
8. Today's printable reception list; appointments CSV export (deferred by owner).
9. Patient self-cancel with a verified secret (deferred by owner).
10. Staff booking "right now" for walk-ins inside the minimum-notice window (today the clinic lowers `min_notice_minutes`).
11. Edit clinic details, doctors, services and photos from the staff area instead of files.
12. Booking source in the n8n payload (version 2); n8n confirmation/reminder workflows.
13. Hindi/Marathi copy (needs a Devanagari font subset); structured data and social preview image.
14. Turnstile CAPTCHA and a shared rate-limit store if spam or scaling require it.
15. Retention/anonymisation of old appointments; visual-regression and load tests.
16. Confirm the `The destination stream closed early` e2e server log lines are only aborted-connection noise.

## Resume locally (on `main`)

```sh
cd /Users/shabbir/Projects/clinicflow
npm run db:start
npx supabase migration up --local
npm run dev
```

Keep the existing `.env.local`; use `npm run env:local` only when the local connection changes. Do not run `db:reset` to upgrade an existing database. Tests: [TESTING.md](TESTING.md).
