# Client configuration and fresh-project contract

Status: proposed structure. The commands and directories marked **planned** do not exist yet. Current customization remains documented in [CUSTOMIZE.md](CUSTOMIZE.md).

## 1. Files and authority

Introduce a small validated client package; avoid a theme engine or CMS rewrite.

```text
client/                         # planned; exactly one client per repository
  business.json                 # planned neutral identity, profile, locale, pages, module selection
  clinic.json                   # healthcare-module setup only; not required by generic core
  doctors.json                  # healthcare module only: approved profiles, stable slugs
  services.json                 # services, durations, doctor-slug relationships
  schedule.json                 # appointment module only: initial bookable hours/breaks/closures
  site-content.json             # hero/about/FAQ/CTA and other editorial wording
  brand.json                    # brand palette + approved local typography choices
  assets.json                   # paths, alt text, crop/focal-point metadata
  provenance.json               # starter version/commit; content schema version
public/
  brand/                        # client logo and optional inverse logo
  business/                     # planned neutral business-photo assets
  clinic/                       # existing healthcare media path retained through adapter
  doctors/                      # portraits by doctor slug
```

The reusable starter includes fictional example files. Each freshly generated client repository replaces those files with its own package. Do not keep a directory of every client inside the starter. Do not add patient data, secret keys or private account documents to `client/`.

| Content | Runtime authority | Editing v1 |
| --- | --- | --- |
| Clinic identity, phone/address, timezone, booking settings | `clinics` row | Reviewed initialization; later explicit update operation |
| Doctors, services and associations | Database | Reviewed initialization/update; no automatic destructive sync |
| Schedule, breaks and closures | Database | Staff Schedule screen after initialization |
| Headline, about, FAQs, CTA, section visibility | Client content files | Edit and deploy |
| Brand tokens, media and alt text | Client files/local assets | Edit and deploy |
| Staff accounts, appointments, history | Database/auth | Authorized workflows only |
| Deployment credentials and real site URL | Environment settings | Hosting/project owner |

Do not put clinic phone/address into marketing files as repeated literals. Continue using validated placeholders resolved from the database. Keep one source of truth for each value.

## 2. Validation contract

Validate the neutral business package first, then only the enabled module schemas. A non-medical contact-only website must not require doctor qualifications, patient consent or appointment schedules. Healthcare identity currently lives in `clinics`; the healthcare adapter resolves shared identity through that row. Do not create conflicting runtime identity values in both generic files and healthcare tables. Profile/module schema versions and dependency checks are specified in [BUSINESS_ADAPTATION.md](BUSINESS_ADAPTATION.md).

Add shared Zod schemas under a focused configuration module. Parse once at a sensible boundary and return field-specific errors such as `doctors[1].qualification: required`. Fail validation before provisioning or deployment.

| Package | Minimum validation |
| --- | --- |
| Clinic | Name, public phone, structured address, timezone, valid booking limits; correct mode: demo/preview/live |
| Doctors | Unique stable slug; approved display name, qualifications and speciality; active flag; non-negative experience; offered services resolve |
| Services | Unique slug, plain-text description, positive supported duration; at least one active eligible doctor for bookable services |
| Schedule | Valid weekdays, local times with end after start, no impossible ranges; breaks/closures linked to valid doctors; explicit clinic-wide closures |
| Content | Known placeholder names; length bounds; empty optional sections hide cleanly; plain text, no raw HTML or script execution |
| Brand | Complete required tokens; supported local font references; verify contrast of rendered combinations, not just valid hex strings |
| Assets | Local path within approved directories, existing file, supported format, explicit alt text or decorative marker; no traversal paths |
| Links | Allowed URL schemes; valid phone/WhatsApp format; map/social destination matches reviewed client information |
| Provenance | Content schema version, known starter release/commit; no credentials |

A long name, missing logo, one doctor, many doctors, unavailable portraits and empty testimonials must produce intentional layouts. Do not require invented data just to satisfy a component.

Set location, timezone and languages from the actual client's requirements. There is no Ahmedabad default. For a client operating in India, `Asia/Kolkata` is an example timezone; confirm operating geography and required languages rather than inferring them from a city. The bundled Latin fonts do not supply Gujarati or Devanagari coverage; translated content and suitable licensed fonts require an explicit language phase.

## 3. Integrating with the current source

- Keep `src/config/site.ts` as the public content contract or a small adapter while moving the per-client values into `client/site-content.json`.
- Add a validated content loader; avoid mass renaming components during this change.
- Keep `src/lib/data/catalog.ts` and existing database queries responsible for operational records.
- Map brand values to the existing semantic CSS tokens in `src/app/globals.css`; do not insert client-specific conditional styles throughout components.
- Extend the existing media conventions with metadata for alt text and focal points. Validate paths before file access.
- Map the default example package back to the existing fictional demo fixtures so existing integration tests still run.

The import source is a snapshot of initial setup. After the clinic edits its schedule, changing a JSON file and redeploying must not overwrite that schedule.

## 4. Provisioning commands to implement

Names below are the proposed interface, not commands the owner can run today.

| Planned command | Expected behavior |
| --- | --- |
| `npm run client:validate` | Validate files/assets/placeholders; exit nonzero with actionable paths; no database writes |
| `npm run client:plan` | Inspect the explicit target, verify migration readiness and show exactly which initial records would be created; no secrets/patient data in output |
| `npm run client:init` | Apply the reviewed initial package to an empty migrated database transactionally; reject populated/ambiguous targets |
| `npm run client:check-release` | Check content completeness, demo residue, URLs and required assets; print unresolved launch gates |

Implementation requirements:

1. Require an explicit target environment and an expected project identifier; print a safe confirmation of the target before mutation. Never infer “production” from the presence of credentials.
2. Apply versioned migrations separately; import tools must not improvise schema changes.
3. Refuse initialization when clinic/operational data is already present. A retry after a successful initialization reports “already initialized”; it does not delete and recreate data.
4. Validate the entire package before any insert. Map relationships by slug, insert in dependency order, and use one transaction for public records and schedule setup.
5. A failed import leaves no partial clinic/doctor/service setup. Provisioning staff auth is a separate explicit step using the existing admin creation workflow.
6. Show a dry-run record count and environment identifier. Do not log imported contact records or credentials.
7. Do not import appointments, history, automation payloads or staff credentials from another environment.
8. Plan a separate reviewed update flow later. Do not turn initialization into an unconditional upsert that can overwrite staff edits.

For local development, give simultaneous client Supabase stacks unique project IDs and available ports. Changing one client's database configuration must not stop or reset another local project.

## 5. Demo and real-client data separation

Keep `supabase/seed.sql` fictional for the existing regression suite. Never seed it into live production. Client staging may load the real public clinic catalog but only fictional test appointments. Use a second small fixture package to prove a one-doctor clinic works without depending on the demo's names/slugs.

Production content validation should catch known demo clinic names, sample registration text, fictional testimonials, `.example` addresses, placeholder phone/address values and localhost/cross-client links. Report hits with context: a scan is not a substitute for client review, and a legitimate name may coincidentally match a test phrase.

Do not hide the demo banner before that content review passes. Conversely, removing a banner does not make unverified content genuine.

## 6. What a new client changes

For every business, collect identity, business type, location, audience, primary action, pages, branding, media, contact details and required workflows. Enable only supported modules. For informational sites, skip appointment provisioning entirely. The healthcare-specific inputs below apply only when that module is selected.

Required: approved name/logo, speciality, doctor profiles and qualifications, services/durations, real bookable schedules, public contact details, location/map link, booking confirmation process, privacy/contact wording, domain and account owners.

Optional: real clinic/doctor photography, facilities, approved patient quotes, FAQs, social links, colours and language variants. Omit any unsupported section. Features beyond these fields go through the scope boundary in [PRODUCT_BLUEPRINT.md](PRODUCT_BLUEPRINT.md).
