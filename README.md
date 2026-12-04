# ClinicFlow

> **Scope:** a reusable **clinic** website and appointment starter. Each real clinic gets its own repository, Supabase project and deployment, with its name, branding, doctors, services, photos and timings changed. Begin with [docs/START_HERE.md](docs/START_HERE.md). Work happens on `main`; the owner reviews and commits from VS Code.

A professional clinic website and appointment management application. Patients discover the clinic,
pick a service, a doctor and a genuinely free time slot, and receive a booking reference in about a
minute. Clinic staff get a calm dashboard for today's appointments, status changes, doctor schedules
and holidays.

The included demo is **Sanjeevani Family Clinic**, a fictional clinic in Pune with fictional doctors,
patients, phone numbers and testimonials. ClinicFlow is the software; the clinic is replaceable data.

|                                                                    |                                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| ![Home page](docs/screenshots/home-desktop.png)                    | ![Booking: date and time](docs/screenshots/booking-date-time-desktop.png) |
| ![Booking confirmation](docs/screenshots/confirmation-desktop.png) | ![Admin dashboard](docs/screenshots/admin-dashboard.png)                  |
| ![Appointments](docs/screenshots/admin-appointments.png)           | ![Schedule management](docs/screenshots/admin-schedule.png)               |

Mobile: [home](docs/screenshots/home-mobile.png) · [booking](docs/screenshots/booking-mobile.png).
More: [services](docs/screenshots/services-desktop.png) · [doctors](docs/screenshots/doctors-desktop.png) ·
[admin login](docs/screenshots/admin-login.png) · [appointment detail](docs/screenshots/admin-appointment-detail.png) ·
[automation events](docs/screenshots/admin-events.png).

> **New to the project, or handing it to a client?** Read [docs/HANDOVER.md](docs/HANDOVER.md): a one-page guide for
> starting everything locally, working with Git, and handing over admin access. To turn the demo into a real clinic's site
> (data, words, photographs, colours), follow [docs/CUSTOMIZE.md](docs/CUSTOMIZE.md).

## Features

**Patients**

- Home, services and doctors pages in the clinic's own identity (approved navy/blue design, large clinic photos, a small
  decorative 3D element in the hero): live "next available" times for each doctor, open or closed now, opening hours
  day by day, the clinic, FAQ and location. Demo photos are labelled as sample images (`public/ASSETS.md`)
- Photographs and logo are picked up by file name (`public/`), and all wording lives in one file (`src/config/site.ts`)
- Multistep booking: service → doctor → date and time → details → review → confirmation
- Only real, open slots are shown (doctor hours, breaks, holidays, existing bookings, minimum notice)
- Field-level validation, clear messages, and recovery if a slot is taken while reviewing
- Safe retry after a lost connection: "Check again" (or a page reload) finds the booking that was already saved,
  and never creates a second one
- Confirmation page with a non-guessable booking reference, directions, next steps, calendar (.ics) download
- Honest status wording: an online booking is **reserved** (pending) until staff confirm it; how the clinic
  confirms is one sentence in `src/config/site.ts` (`confirmationNote`)

**Clinic staff**

- Secure sign-in (Supabase Auth); no public registration; protected routes
- Dashboard: today's schedule, upcoming, pending, confirmed, completed and cancelled counts, a daily
  chart, popular services, doctor workload and recent activity
- Appointments: search (name, phone, reference), filter (date, doctor, service, status), sort,
  detail view with history, confirm / complete / no-show / cancel (with confirmation), reschedule, notes
- New appointment for a patient on the **phone or at the desk**: same availability rules as online booking,
  staff choose "confirmed" or "pending", and the history records the source and the staff member; a double
  click or retry never creates a second appointment
- **Open WhatsApp** on an appointment: a ready-written message for its real status (reserved, confirmed,
  moved, cancelled) that staff review and send themselves; nothing is sent or recorded by ClinicFlow, and the
  message never contains the reason for visit or notes
- Schedule: weekly hours (including split shifts), slot length, breaks, holidays and unavailable dates; on phones
  each day collapses to a one-line summary, and unsaved changes are marked and protected from accidental navigation

**Platform**

- Double-booking is impossible: an exclusion constraint in PostgreSQL is the final guard, backed by a
  per-doctor lock and a recheck at submission (proven by concurrency tests)
- Row Level Security on every table; the browser never receives any Supabase key
- Automation outbox for a future n8n integration: works fully without n8n; each dispatcher run is time-bounded
- Accessible (WCAG 2.1 AA checks in CI), responsive, reduced-motion aware, no remote fonts or images

## Architecture in brief

```
Browser ── HTML/RSC + Server Actions ──▶ Next.js (App Router, Node)
                                              │  server-side only
                      anon key (public data, booking RPCs)   user JWT (admin, RLS)   service key (rare)
                                              ▼
                                  Supabase: PostgreSQL + Auth (+ PostgREST)
                                              │ outbox table
                                              ▼
                       /api/cron/dispatch-events ──▶ signed webhook ──▶ n8n (optional, later)
```

Full detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · schema: [docs/DATABASE.md](docs/DATABASE.md) ·
security: [docs/SECURITY.md](docs/SECURITY.md).

## Technology

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Zod 4 ·
Supabase (PostgreSQL 17, Auth) via `@supabase/supabase-js` and `@supabase/ssr` · Vitest · Playwright +
axe-core · a locally bundled font (Source Sans 3, SIL OFL). Everything runs on free tiers.

## Local setup

Prerequisites: **Node.js 22+**, **Docker** (for the local Supabase stack), `git`.

```bash
npm ci

# 1. Start the local Supabase stack (PostgreSQL, Auth, API)
npm run db:start

# 2. Write .env.local from the running stack (never hand-copy keys)
npm run env:local

# 3. Apply every migration and load the fictional demo data (safe to repeat at any time)
npm run db:reset

# 4. Create your first administrator (prompts for a password; it never goes on the command line)
npm run admin:create -- --email you@example.com --name "Your Name"

# 5. Run the app
npm run dev          # http://localhost:3000   (admin: http://localhost:3000/admin)
```

Stop the stack with `npm run db:stop`. Supabase Studio (database browser) is at http://127.0.0.1:54323
when the full stack is running.

> **Restricted networks.** If the Supabase CLI cannot pull images from `ghcr.io`, set
> `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io` for the CLI commands (this is how the project was built
> and verified in a sandbox). On a normal machine you do not need it.

### Troubleshooting local setup

- **`Bind for 0.0.0.0:54322 failed: port is already allocated`**: another local Supabase project (or an old
  container) already uses ClinicFlow's ports (API 54321, database 54322, Studio 54323). Find it with
  `docker ps --format 'table {{.Names}}\t{{.Ports}}'`, then stop it (`npx supabase stop --all` stops every local
  Supabase project on the machine) and run `npm run db:start` again. To keep the other project running instead,
  change the ports in `supabase/config.toml` (`[api]`, `[db]` `port`/`shadow_port`, `[studio]`, ...), then run
  `npm run db:start` and `npm run env:local -- --force`. Database tests assume port 54322; set
  `TEST_DATABASE_URL` if you change it.
- **`SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set`** when running `admin:create`: the stack was not
  running when `npm run env:local` ran, so `.env.local` does not exist yet. Start the stack first, then run
  `npm run env:local`, then `admin:create`.

## Environment variables

Copy `.env.example` to `.env.local` (or run `npm run env:local`). All are read on the server at runtime;
there are no `NEXT_PUBLIC_` variables.

| Variable                      | Required | Purpose                                                                          |
| ----------------------------- | :------: | -------------------------------------------------------------------------------- |
| `SUPABASE_URL`                |   yes    | Project URL (local: `http://127.0.0.1:54321`)                                    |
| `SUPABASE_ANON_KEY`           |   yes    | Anon / publishable key                                                           |
| `SUPABASE_SERVICE_ROLE_KEY`   |    no    | Only for `admin:create` and the automation dispatcher. Server-only, bypasses RLS |
| `SITE_URL`                    |    no    | Public site URL (canonical links, sitemap, robots)                               |
| `SHOW_DEMO_NOTICE`            |    no    | `false` removes the "demonstration site" strip for a real clinic                 |
| `BOOKING_RATE_LIMIT_PER_HOUR` |    no    | Booking submissions per client address per hour (default 8)                      |
| `LOGIN_ATTEMPTS_PER_15_MIN`   |    no    | Sign-in attempts per e-mail per 15 minutes (default 6)                           |
| `CRON_SECRET`                 |    no    | Bearer secret for the dispatcher endpoint (16+ chars)                            |
| `N8N_WEBHOOK_URL`             |    no    | Webhook the dispatcher posts events to                                           |
| `N8N_WEBHOOK_SECRET`          |    no    | HMAC signing secret (defaults to `CRON_SECRET`)                                  |
| `N8N_WEBHOOK_AUTH_TOKEN`      |    no    | Optional static `X-ClinicFlow-Token` header                                      |
| `EVENT_REMINDER_LEAD_HOURS`   |    no    | Hours before an appointment that `reminder_due` is queued (default 24)           |
| `EVENT_RETENTION_DAYS`        |    no    | Days to keep delivered events (default 30)                                       |

## Database: migrations and seed data

All database changes live in versioned files under `supabase/migrations/`. The fictional demo data is
`supabase/seed.sql` (dates are relative to "today", so the demo always looks current).

```bash
npx supabase migration up --local  # upgrade an existing local DB without deleting bookings
npm run db:reset      # local: drop, re-apply every migration, load seed data
npm run db:types      # regenerate src/lib/supabase/database.types.ts after schema changes
```

Hosted projects: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (`supabase link`, `supabase db push`).
Schema reference and design decisions: [docs/DATABASE.md](docs/DATABASE.md).

## Handing over to a real clinic

The site is built for clinics. For a client, copy this repository into a separate repo, change the
clinic's data and wording (see [docs/CUSTOMIZE.md](docs/CUSTOMIZE.md)) and use these helpers:

```bash
npm run clinic:check-release -- --dir clinic-setup   # lists demo or placeholder text left behind
npm run clinic:plan -- --dir clinic-setup --expect <host:port/db>   # preview, no writes
npm run clinic:init -- --dir clinic-setup --expect <host:port/db> --environment production --confirm-production
```

`fixtures/clinic-setup/` is a fictional one-doctor example of the setup files.

`clinic:check-release` only reads `src/config/site.ts` and the setup files. It **cannot see the live database**:
before launch, also check the clinic, doctor and service rows in the staff area or the Supabase table editor, and
set `SHOW_DEMO_NOTICE=false`. There is no self-service password reset screen yet; staff passwords are reset with
`npm run admin:create -- --email <STAFF_EMAIL> --name "<NAME>" --reset-password`. Full launch checklist:
[docs/CLIENT_INTAKE_AND_LAUNCH.md](docs/CLIENT_INTAKE_AND_LAUNCH.md).

### Demo data around today

The demo's bookings are generated relative to the day the seed ran. To refresh them (about three weeks of history and a few weeks ahead) without resetting the database:

```bash
npm run demo:refresh   # local database and the fictional demo clinic only
```

## Tests and quality gates

```bash
npm run lint           # ESLint (Next.js + TypeScript rules)
npm run typecheck      # tsc --noEmit with strict flags
npm test               # unit tests (no services needed)
npm run test:db        # database integration tests (needs `npm run db:start`)
npm run test:e2e       # Playwright: builds, starts the production server, drives real browsers
npm run verify         # lint + typecheck + unit tests + production build
```

What is covered, and how to run a single test: [docs/TESTING.md](docs/TESTING.md). Manual accessibility
checklist: [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## Deployment (Render + hosted Supabase, free tiers)

1. Create a Supabase project; `supabase link --project-ref <ref>`; `supabase db push`
2. Disable public sign-ups; create the first administrator with `npm run admin:create`
3. On Render choose **New → Blueprint** (uses `render.yaml`) and fill in the environment variables
4. Verify with the post-deployment checklist

Step-by-step with every command, the Render variables and the verification checklist:
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). The health check is `GET /api/health` (add `?deep=1` to also test the database).

## Connecting n8n later

The app never needs n8n. Every booking change is written to an outbox table in the same database
transaction, so bookings cannot fail because an automation service is down. When the owner is ready,
setting three environment variables enables signed webhook delivery with retries.
See [docs/N8N_INTEGRATION.md](docs/N8N_INTEGRATION.md) for the payloads, authentication, scheduling options and a
local receiver to try it without n8n (`npm run webhook:receiver`).

## Project structure

```
src/app/(public)/      public site and booking flow           src/app/admin/     staff area
src/app/api/           health check and dispatcher            src/proxy.ts       CSP nonce + admin gate
src/components/        ui kit, public sections, booking       src/lib/           data access, validation
src/config/site.ts     the clinic's website wording           public/            photographs and logo
supabase/migrations/   schema, functions, RLS (versioned)     supabase/seed.sql  fictional demo data
tests/unit, tests/db   Vitest suites                          e2e/               Playwright suites
docs/                  architecture, database, deployment, n8n, security, testing, customizing, decisions
```

## Demo limitations

- All clinic content, doctors and patients are fictional, and the demo shows no testimonials. Placeholder phone
  numbers (`+91 90000 xxxxx`) and `.example` e-mail addresses are used throughout. Photos are labelled sample images
  (until the owner's Google Flow images arrive, `public/` holds labelled temporary placeholders).
- ClinicFlow does not send SMS, WhatsApp or e-mail itself; that is what the n8n integration is for. The
  "Open WhatsApp" button only opens WhatsApp with a draft that a staff member sends by hand.
- Patients cannot cancel or reschedule on their own; they call the clinic and staff do it.
- Rate limiting is in memory per server instance (correct for one Render instance); the database
  enforces the per-phone booking cap regardless.
- The sample privacy notice is not legal advice and must be reviewed before a real launch.
- More honest limitations and next steps: [docs/BUILD_REPORT.md](docs/BUILD_REPORT.md), [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md).

## Documentation index

**[HANDOVER (start here)](docs/HANDOVER.md)** · [CUSTOMIZE](docs/CUSTOMIZE.md) · [ARCHITECTURE](docs/ARCHITECTURE.md) · [DATABASE](docs/DATABASE.md) · [DEPLOYMENT](docs/DEPLOYMENT.md) ·
[N8N_INTEGRATION](docs/N8N_INTEGRATION.md) · [SECURITY](docs/SECURITY.md) · [TESTING](docs/TESTING.md) ·
[ACCESSIBILITY](docs/ACCESSIBILITY.md) · [DESIGN](docs/DESIGN.md) · [DECISIONS](docs/DECISIONS.md) ·
[BUILD_REPORT](docs/BUILD_REPORT.md) · [NEXT_STEPS](docs/NEXT_STEPS.md) · [START_HERE](docs/START_HERE.md) ·
[CLIENT_INTAKE_AND_LAUNCH](docs/CLIENT_INTAKE_AND_LAUNCH.md) · [PROJECT_BRIEF (original brief)](docs/PROJECT_BRIEF.md)

Fonts are licensed under the SIL Open Font License (see `src/assets/fonts/`). Icons are from
[lucide](https://lucide.dev) (ISC).
