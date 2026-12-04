# Next steps (priority order)

**Scope:** reusable **clinic-only** website and appointment starter; each real clinic gets its own repository and deployment ([START_HERE.md](START_HERE.md)). Work happens on `main`; the owner reviews and commits in VS Code and does every git action.

Status (28 November 2026): reliability fixes, consistent booking wording, responsive polish, staff phone/walk-in booking and the Open WhatsApp shortcut are done and **uncommitted for owner review** (see the top of [BUILD_REPORT.md](BUILD_REPORT.md)). Earlier work is committed (`1d3198f`, `ade81ce`).

## Now

0. **Owner:** review and commit the staff-area polish for client demos (3–4 December 2026, see BUILD_REPORT). To see the demo with today's dates: `npm run demo:refresh` (local database and the demo clinic only). The browser tests now delete the bookings they create.

1. **Owner:** confirm the usage basis of the Google Flow images in `public/ASSETS.md`, and decide whether to keep or regenerate the hero (it shows Google's visible AI-image mark). Keep `assets-originals/` locally; it is not committed.
2. **Owner:** review and commit the redesign (new dependency `three`; no database change; `.gitignore` gains `assets-originals/`).
3. **Security:** done on 28 November 2026 (`next` 16.4.6, `zod` 4.6.7, `npm audit` 0). Re-run `npm audit` before each client launch.
4. **Hosted projects:** push `20261128100000_staff_booking.sql` before deploying the staff-booking release (see DEPLOYMENT).

## When a real clinic signs

5. Separate repository from this starter; fill `clinic-setup/` (example in `fixtures/clinic-setup/`) and `src/config/site.ts`, including `confirmationNote`; add photos and logo.
6. Client's own Supabase project: `npx supabase db push`, `clinic:plan`, `clinic:init`, `admin:create` for each staff member.
7. Launch checklist in [CLIENT_INTAKE_AND_LAUNCH.md](CLIENT_INTAKE_AND_LAUNCH.md): `clinic:check-release` clean, **live database checked for demo rows** (the release check cannot see the database), `SHOW_DEMO_NOTICE=false`, staff password-reset procedure agreed and tested, privacy notice reviewed.

## Backlog (only when a client needs it)

8. Real-device review (iOS Safari, Android Chrome) of booking, the staff booking form, the schedule on a phone and the WhatsApp link.
9. Self-service staff password reset / MFA screen (today: `npm run admin:create -- --reset-password`).
10. Today's printable reception list; appointments CSV export (deferred by owner).
11. Patient self-cancel with a verified secret (deferred by owner).
12. Staff booking "right now" for walk-ins inside the minimum-notice window (today the clinic lowers `min_notice_minutes`).
13. Edit clinic details, doctors, services and photos from the staff area instead of files.
14. Booking source in the n8n payload (version 2); n8n confirmation/reminder workflows.
15. Hindi/Marathi copy (needs a Devanagari font subset); structured data and social preview image.
16. Turnstile CAPTCHA and a shared rate-limit store if spam or scaling require it.
17. Retention/anonymisation of old appointments; visual-regression and load tests.
18. Confirm the `The destination stream closed early` e2e server log lines are only aborted-connection noise.

## Resume locally (on `main`)

```sh
cd /Users/shabbir/Projects/clinicflow
npm run db:start
npx supabase migration up --local
npm run dev
```

Keep the existing `.env.local`; use `npm run env:local` only when the local connection changes. Do not run `db:reset` to upgrade an existing database. Tests: [TESTING.md](TESTING.md).
