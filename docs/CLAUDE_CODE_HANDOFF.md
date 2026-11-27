# Claude Code handoff

## Paste this into a new Claude Code session

> ClinicFlow is a reusable clinic website and appointment starter (clinic workflow only; every real client gets a separate repository). Read `CLAUDE.md`, then `docs/START_HERE.md`, `docs/BUILD_REPORT.md` and `docs/NEXT_STEPS.md`. Work on `main` only and check the branch and `git status` first. Do not commit, push, stage, merge or deploy: the owner does all git actions. Inspect the code before proposing changes, give a short plan with the decisions you need, and wait for "yes".
>
> Booking rules stay in PostgreSQL. Use forward migrations, fictional data and the local Supabase stack only; never reset a database, overwrite seed data on a live project, stop unrelated services or send real messages. Do not read `.env` files or secrets.
>
> When done, run lint, typecheck, unit, database and end-to-end tests and a production build; update BUILD_REPORT, NEXT_STEPS and DECISIONS; and give the exact `git add` file list and a commit message without AI attribution.

## What Claude should return each time

1. Concrete behaviour changed and why.
2. Changed files, including migrations and environment changes.
3. Checks actually run and their results; separate an environment failure from a product failure.
4. What is still unverified or open.
5. Exact `git add` commands and a suggested commit message.

## Avoid these mistakes

- Building multi-tenant or multi-business features: one clinic per repository and deployment.
- Copying a completed client repository or database for the next client.
- Running `clinic:init` on a populated database, or treating it as a schedule sync.
- Storing real appointment data, passwords or service keys in files.
- Promising an e-mail, SMS or WhatsApp message the clinic's configured workflow does not send.
- Treating a lost response as proof that the booking failed.
- Using invented testimonials, credentials or AI-generated clinic photos for a real clinic.
- Treating screenshots or a passing unit suite as release evidence.
