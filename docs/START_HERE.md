# ClinicFlow: start here

Owner direction recorded 27 November 2026. This package is a design and implementation handoff, not a claim that every proposed feature already exists.

> **Owner decision, 27 November 2026 (supersedes the multi-business parts below and BUSINESS_ADAPTATION.md):** the product is a **clinic** website and appointment system only. A real client (clinic or hospital outpatient practice) gets a separate repository with the name and real data changed. Do not build generic business profiles, non-medical variants or "planned module" scaffolding.

## The product we are building

Maintain one clean, reusable **business website foundation**, developed from ClinicFlow. For every client, create a fresh project from a known starter release, select the business profile and required modules, then customize the content, design and workflows. Each project has its own domain/deployment and, when backend features are needed, its own database and credentials. Never use one client's completed project as the starting point for another client.

There is no fixed client, city or business type. Ahmedabad was an example, not a requirement or committed first project. Gather the actual client's business, location, content and operating requirements at intake; do not invent details or reuse the Pune demo's claims.

The current implementation is a clinic website with appointment operations. The target architecture separates a reusable website core from business modules. Clinics, hospital websites and other service businesses can share the core while using different pages, terminology and workflows. A hospital website does not automatically include admissions, clinical records, billing or emergency operations; those need their own designed and tested modules. See [BUSINESS_ADAPTATION.md](BUSINESS_ADAPTATION.md).

## Current state and proposed work

| State | What it means |
| --- | --- |
| Existing | Next.js website, Supabase database/auth, public booking, staff appointment/schedule management, optional webhook outbox, demo customization conventions |
| Implemented in `b0bf2b8` | Booking request recovery, calendar keyboard/contrast fixes, mixed-window rate limiting, cross-doctor phone cap, stale-reminder suppression, ICS escaping, honest status copy, rescheduling request/error handling |
| Implemented in Phase 1 (27 Nov 2026, on `main`, awaiting owner commit) | Lost-response booking recovery (idempotent attempts), opening status that respects every clinic-wide closure, bounded automation dispatch with claim tokens. See BUILD_REPORT. |
| Planned in this package | Safe repeatable client provisioning, validated client content packages, launch-content checks, core/profile/module separation (Phase 2), deliberate visual refinement (Phase 3) |
| Optional later | Staff content editor/uploads, bilingual site, patient self-service, multiple staff roles, online payments |

The `b0bf2b8` fixes and this documentation package are committed on local `main` (`cec1896`); the owner works on `main` only and handles all git actions. Phase 1 changes are left uncommitted for review.

## Read in this order

0. [BUSINESS_ADAPTATION.md](BUSINESS_ADAPTATION.md): flexible core, business profiles and module boundaries.
1. [PRODUCT_BLUEPRINT.md](PRODUCT_BLUEPRINT.md): product boundaries, system ownership and data architecture.
2. [CLIENT_CONFIGURATION.md](CLIENT_CONFIGURATION.md): what changes per client and how fresh projects are provisioned safely.
3. [EXPERIENCE_DESIGN.md](EXPERIENCE_DESIGN.md): page layouts, visual direction, interaction states and motion.
4. [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md): ordered tasks, code locations, dependencies and acceptance gates.
5. [CLIENT_INTAKE_AND_LAUNCH.md](CLIENT_INTAKE_AND_LAUNCH.md): business-neutral client intake sheet, approval record and delivery checklist.
6. [CLAUDE_CODE_HANDOFF.md](CLAUDE_CODE_HANDOFF.md): the prompt to paste into Claude Code and how to work in small phases.

Existing documents still describe the current code: [ARCHITECTURE.md](ARCHITECTURE.md), [DATABASE.md](DATABASE.md), [CUSTOMIZE.md](CUSTOMIZE.md), [TESTING.md](TESTING.md), [DEPLOYMENT.md](DEPLOYMENT.md). The new package describes the target and the route to it. When they differ, do not pretend the proposed feature is already implemented.

## What “ready for another client” means

A developer can create a fresh client project, select supported business modules, supply approved content/assets, initialize its backend when needed, and pass the release checks without copying another client's data. The agreed primary journey must work end to end: an appointment for a clinic, a department/contact journey for a hospital website, or the appropriate enquiry/contact journey for another business.

Simple branding/content changes should be routine. Different booking rules, departments, branches, payments or staff permissions are a scoped feature request; changing a clinic's name alone cannot provide them.

## Working agreement

- Codex provides architecture, design, review and clear task specifications; Claude Code performs the planned implementation when the owner requests it.
- Work on one phase at a time. Read the existing code before creating abstractions or replacing working modules.
- Preserve the running local site and existing data. Database changes use forward migrations.
- The owner reviews and commits from VS Code. Provide a suggested commit message and a precise changed-file list; do not auto-commit, push, open a PR or deploy without a new explicit instruction.
- Do not add plugins, paid services or a new framework merely to follow this blueprint. The current tools are enough for these phases.
- Record completed checks and unresolved items. Do not claim the site is production-ready while release gates remain open.
