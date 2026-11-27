# ClinicFlow: start here

ClinicFlow is a **clinic website and appointment system**: a public site where patients book a doctor, and a staff area where the clinic manages appointments and schedules. It is a reusable **clinic starter**. There is no fixed client or city.

> **Owner decision, 27 November 2026:** clinic workflow only. A real client (a clinic, or a hospital's outpatient practice with the same workflow) gets a **separate repository and deployment**, made from this starter with the clinic's name, branding, doctors, services, photos and timings changed. Do not build generic business profiles, non-medical variants or "planned module" scaffolding.

## Current state (verified against the code)

| Area                | Status                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public website      | Home, doctors, services, privacy, booking wizard and confirmation page; content in `src/config/site.ts`, clinic data in the database                    |
| Booking rules       | In PostgreSQL: working hours, breaks, holidays, minimum notice, booking window, per-phone cap (public form only), no overlapping appointments           |
| Booking reliability | Idempotent booking attempts: a lost response, a retry or a reload finds the saved booking instead of booking twice (`1d3198f`, refined in this session) |
| Staff area          | Dashboard, appointment search/detail, confirm / reschedule / cancel / complete / no-show, notes, weekly hours, breaks, holidays and closures            |
| Staff booking       | Phone and walk-in appointments created by staff with the same availability rules, chosen initial status, source and staff member recorded               |
| WhatsApp shortcut   | "Open WhatsApp" on an appointment opens a ready-written, status-specific message that staff review and send themselves                                  |
| Automation          | Optional signed webhook outbox for n8n (bounded dispatcher); the app works without it                                                                   |
| Client setup        | `clinic-setup/` files, `clinic:check-release`, `clinic:plan`, `clinic:init` (`ade81ce`); see [CUSTOMIZE.md](CUSTOMIZE.md)                               |
| Not built           | Staff password reset screen, roles beyond one active-admin role, patient self-service, payments, multi-branch, translations                             |

Every change so far is committed on `main` except the work listed as uncommitted at the top of [BUILD_REPORT.md](BUILD_REPORT.md).

## Read in this order

1. [ARCHITECTURE.md](ARCHITECTURE.md) and [DATABASE.md](DATABASE.md): how the code and database fit together.
2. [PRODUCT_BLUEPRINT.md](PRODUCT_BLUEPRINT.md): product boundaries, system ownership and the booking contract.
3. [CUSTOMIZE.md](CUSTOMIZE.md): how a real clinic's details, branding and data are set up.
4. [CLIENT_INTAKE_AND_LAUNCH.md](CLIENT_INTAKE_AND_LAUNCH.md): what to collect from the clinic and the launch checklist.
5. [TESTING.md](TESTING.md), [DEPLOYMENT.md](DEPLOYMENT.md), [HANDOVER.md](HANDOVER.md), [SECURITY.md](SECURITY.md).
6. [EXPERIENCE_DESIGN.md](EXPERIENCE_DESIGN.md) and [DESIGN.md](DESIGN.md): visual direction and interaction rules.
7. [BUILD_REPORT.md](BUILD_REPORT.md), [NEXT_STEPS.md](NEXT_STEPS.md), [DECISIONS.md](DECISIONS.md): what was done, what remains, and why.

[PROJECT_BRIEF.md](PROJECT_BRIEF.md) is the original brief, kept for history. [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) records the phases already delivered.

## What "ready for a real clinic" means

A developer can create the clinic's own repository, fill in the setup files and website wording, initialise the clinic's empty Supabase project, create staff accounts, and pass `clinic:check-release` and the launch checklist without copying demo data. Different booking rules, branches, payments or staff permissions are new feature work, not a name change.

## Working agreement

- Work on `main` only. The owner does every git action (commit, push, merge) from VS Code; leave changes uncommitted and give an exact `git add` list and a commit message.
- Inspect first, propose a plan, ask the decisions together, and implement after the owner says yes.
- Preserve the running local site and data. Database changes are forward migrations. Use only the local demo database for tests.
- Never read or print `.env` files or secrets, and never touch production or hosted projects yourself; give the owner commands with placeholders.
- No paid services. Fictional data only. Record what was checked and what is still open; do not call the site production-ready while launch gates are open.
