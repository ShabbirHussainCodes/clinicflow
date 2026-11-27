# Business adaptation: flexible core, profiles and modules

Owner clarification, 27 November 2026: there is no fixed Ahmedabad client. The foundation must adapt to the requirements of future clinics, hospital websites and other businesses. This is a target design; ClinicFlow currently implements healthcare appointments.

## 1. Three layers

```mermaid
flowchart TD
    C[Shared website core] --> P[Client business profile]
    P --> H[Clinic pages and appointment module]
    P --> S[Hospital website pages and selected modules]
    P --> B[Other business pages and selected modules]
    H --> I[Independent client project and deployment]
    S --> J[Independent client project and deployment]
    B --> K[Independent client project and deployment]
```

| Layer | Responsibility | Examples |
| --- | --- | --- |
| Shared core | Reusable presentation and foundational utilities | Brand, navigation, footer, page sections, media, contact links, responsive tokens, accessible controls, metadata, configuration validation |
| Business profile | Selects suitable pages, terminology, layout variants and supported modules | Clinic, hospital website, general service business; each customized to the actual client |
| Workflow modules | Own domain-specific data, rules, authorization, UI states and tests | Healthcare appointments, hospital departments, enquiries, catalogue, payments when implemented |

Profiles are presets, not separate copies of the shared components. Workflows are real implementations, not labels attached to the same booking form. Separate client deployments remain the delivery model; flexibility does not require a shared multi-tenant database.

## 2. Examples of adaptation

| Requirement | Reuse | Configuration | Additional work when absent |
| --- | --- | --- | --- |
| Small clinic | Core + existing healthcare appointments | Identity, doctors, services, schedule, policy, imagery | Only requirements beyond current booking behavior |
| Hospital public website | Core; healthcare appointments where appropriate | Identity, approved contact routes, navigation and department/location content | Department/location models and route flows; hospital-specific appointment routing |
| Consulting or other service business | Core and service/team sections | Business wording, services, team, hours, branding, call/contact actions | Enquiry handling or a suitable scheduling model if requested |
| Informational business website | Core | Pages, gallery, services, location and contact links | No appointment backend required |
| Retail/catalogue business | Core | Brand, navigation and editorial content | Product catalogue, stock, checkout/payments only after explicitly designed and implemented |

These examples show extension points. They do not mean all profiles/workflows are currently supported. Do not sell a hospital management system or ecommerce system on the strength of a configurable website shell.

## 3. Proposed client manifest

The following describes fields to implement in `client/business.json`, not an existing API:

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Validated configuration contract version |
| `profile` | A registered business profile with an explicit implementation status |
| `identity` | Public business name and canonical identity source |
| `locale` | Language, timezone and regional formatting requirements |
| `brand` | Validated theme tokens and approved asset references |
| `navigation` | Ordered links to actual enabled pages |
| `pages` | Approved page composition from registered sections and bounded layout variants |
| `modules` | Enabled supported workflows and their validated settings |
| `primaryAction` | Actual enabled journey: book, call, enquire or other implemented action |

Keep secret keys outside the manifest. Avoid duplicated phone/address values: the healthcare adapter resolves identity from `clinics`; a simple informational profile can resolve it from files. Only one runtime source is authoritative for a value. Do not introduce a new generic database table merely to render a contact-only website.

## 4. Module contract

Each implemented module declares:

- A stable identifier, configuration schema and version.
- Dependencies and incompatible combinations.
- Required routes, server actions, data adapters and optional migrations.
- Staff capabilities and server-side authorization checks.
- UI labels, supported states and any locale requirements.
- Its tests, health/readiness checks and operational constraints.

For example, healthcare appointments require eligible doctors/services, schedules, database connectivity and staff authorization. A testimonial section requires none of those. An enquiry form is not enabled until its actual submission/persistence/delivery path and failure behavior work.

Feature settings are not security controls. A disabled module must be absent from navigation, sitemaps and primary CTAs, and its routes/actions must fail closed. Protect writes on the server regardless of the visible page. Do not leave a hidden but callable disabled endpoint.

Configuration validation must reject an unsupported profile, missing dependency, unavailable action, invalid page reference or conflicting data owner before release. Render unknown module names as configuration errors, never as a silent fallback to clinic booking.

## 5. Code organization: incremental, not a rewrite

Proposed boundaries, to introduce only where extraction is useful:

```text
src/components/ui/             # existing accessible reusable controls
src/components/site/           # planned generic brand/navigation/content sections
src/lib/config/                # planned manifest validation and profile resolution
src/modules/healthcare/        # planned boundary around current clinic domain
src/modules/<enabled-domain>/  # only after a real workflow is implemented
client/                        # one client's approved configuration
```

Next.js route files remain in `src/app`; they call the appropriate enabled module through explicit adapters. Do not build a plugin runtime that executes arbitrary client code. Do not move every file simply to match this sketch.

First remove clinic assumptions from the shared presentation layer: hardcoded medical labels, mandatory doctor data and unconditional booking navigation. Retain existing `clinics`/`doctors` tables and medical validation inside the healthcare module. Do not rename `patient` to `customer` in a medical schema and declare the business rules generalized.

Keep public business opening hours separate from appointment availability. A service business's office hours do not imply schedulable staff, and a hospital's public opening time does not mean every department accepts bookings around the clock.

## 6. What can be configured versus what needs development

**Configuration:** approved content, contact/location, colours/fonts, imagery, supported page sections/order, labels appropriate to the module, module selection and already-supported business settings.

**Development:** new data relationships, booking policies, departments/branches, approval processes, payment/refund logic, permission models, inventory, external integrations or any unsupported workflow.

A new client intake produces a short fit-gap record: requirement, existing module/config support, missing work, acceptance check. This prevents a simple name/photo update from quietly becoming a promise to build an entire new operational system.

## 7. Acceptance criteria for flexibility

1. The current fictional clinic still books and manages appointments correctly.
2. A fictional non-medical contact-only website renders from a different package with no patient/doctor vocabulary, medical fields or unnecessary Supabase dependency.
3. Long names, different cities/languages, single/multiple team members, absent images and empty optional sections render intentionally.
4. Changing client content does not edit shared booking/domain code.
5. Disabled modules expose no active page action or write endpoint, and validation refuses unsupported combinations.
6. Hospital and other advanced profiles are labeled unavailable until their required modules and acceptance tests exist.
7. Every client starts from the clean starter release and has independent data/credentials where applicable.

Use these criteria in Phase 2. Keep future modules as separately scoped work; do not implement every example in this document at once.
