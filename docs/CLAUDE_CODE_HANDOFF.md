# Claude Code handoff

## Paste this into Claude Code in the ClinicFlow project

> We are evolving ClinicFlow into a flexible business website foundation, with independent projects for clinics, hospital websites and other client businesses. There is no fixed client or city. Read `docs/BUSINESS_ADAPTATION.md` for the shared-core, business-profile and module boundaries. The current implementation supports healthcare booking; other modules are planned, not already functional. Read `CLAUDE.md`, then `docs/START_HERE.md` and its linked architecture/design documents. Inspect the current branch, working changes and existing implementation before changing anything.
>
> Important workflow: the owner reviews and commits through VS Code. Do not automatically commit, push, create a PR, merge or deploy. Provide a changed-file summary and suggested commit message when a phase is ready. Preserve existing owner edits and the working local website/database.
>
> Start with Phase 0, then Phase 1A in `docs/IMPLEMENTATION_PLAN.md`: reliable booking submission and recovery after a lost response. Implement only this phase, including its migration and meaningful regression tests. Do not repeat the reliability fixes already present in commit `b0bf2b8` and do not start a visual rewrite in this change set.
>
> Keep Next.js/TypeScript/Supabase and the current server-only data access model. Booking rules remain enforced in PostgreSQL. Use forward migrations and fictional test data in an explicitly identified local test database. Never reset a live or unidentified database, stop all Supabase projects, or send real notifications during tests.
>
> Follow the phase's acceptance criteria. Update BUILD_REPORT and NEXT_STEPS with actual results, unresolved issues and the exact next task. If requirements genuinely block the phase, ask a focused question after completing independent work. Do not invent clinic information, silently add paid services, or implement optional features to expand the scope.

## Subsequent prompts

After reviewing a phase, use a narrow instruction:

> Continue with Phase 1B only: public opening status must respect clinic-wide unavailable blocks without exposing staff notes. Follow the acceptance criteria and leave the changes for my review and commit.

Then progress through Phase 1C, Phase 2 and Phase 3 as appropriate. For the first client, supply the completed intake worksheet before Phase 4. Phase 5 requires an explicit launch request and the correct environment/account access.

## What Claude should return each time

1. Concrete behavior changed and why.
2. Changed files, including migrations and any environment changes.
3. Actual checks performed and results; distinguish an environment failure from a product failure.
4. Remaining issues or acceptance criteria not met.
5. Suggested commit message and next phase. No automatic push or deployment.

## Avoid these common mistakes

- Building a multi-tenant SaaS system when the requirement is independent clinic websites.
- Copying a completed client repository/database for the next client.
- Treating proposed command names as existing scripts without implementing them.
- Rewriting the entire app to introduce a configuration layer.
- Running the initializer on a populated database or treating deployment as a schedule overwrite.
- Storing real appointment data, passwords or service keys in content files.
- Promising an email/WhatsApp message because an optional field exists.
- Marking a request failure as proof that the database transaction failed.
- Replacing real content with invented testimonials, staff credentials or AI-generated clinic photos.
- Treating a nice screenshot or passing unit suite as sufficient evidence for release.

## Suggested commit for this documentation package

`docs: define flexible business starter and client delivery blueprint`

Review the diff first. The intended documentation scope is `CLAUDE.md`, `README.md` and the listed files under `docs/`. This planning package includes no new application-code changes. Earlier application fixes remain in `b0bf2b8`.
