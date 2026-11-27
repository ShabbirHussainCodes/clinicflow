# Adaptable business experience and healthcare reference design

The reusable design system covers identity, typography, spacing, navigation, editorial sections, contact presentation, responsive behavior and accessible motion. Each client selects approved page sections/order, imagery and a primary action appropriate to its business. No city or client is assumed. The detailed clinic layouts below are the first reference profile, not mandatory content for every website.

For a hospital website, the profile may prioritize departments, specialists, locations and accurate contact routes; admission/emergency/clinical operations require separately implemented workflows. For a non-medical service business, use its services, team, work/gallery, locations and call/enquiry journey; remove patient language, medical qualifications and appointment controls unless an appropriate module exists. Section configuration selects from registered components; it must not execute arbitrary supplied HTML or JavaScript. See [BUSINESS_ADAPTATION.md](BUSINESS_ADAPTATION.md).

Status: design direction for implementation. Keep the working booking engine; improve how its real behavior is communicated.

## 1. Design character

The site should feel like the clinic's own reception desk: clear, calm, easy to contact and specific to its people/location. Establish trust through accurate profiles, real photographs and understandable booking information.

Retain the existing warm-paper/deep-teal direction as the starter default. A client's logo and palette may replace it. Avoid generic health illustrations, decorative floating cards, rotating testimonial carousels, unverified star ratings, automatic counters and unsupported “best hospital” claims.

A one-doctor practice should look intentionally small. A clinic with several doctors needs a useful directory. Neither should stretch invented content to fill the same grid.

## 2. Page structure

| Page | Patient's question | Primary action | Required content |
| --- | --- | --- | --- |
| Home | Is this the right clinic, nearby, and available? | Book appointment | Clinic/speciality/location, contact, real services/doctors, hours, map destination, booking explanation |
| Services | Can they help with the visit I need? | Book this service | Plain-language description, duration, eligible doctors; only approved claims |
| Doctors | Who will I see? | Book with this doctor | Approved portrait/name, qualifications, speciality, languages, experience where verified |
| Booking | Can I reserve a suitable time? | Continue / Reserve appointment | Real availability, timezone, contact consent, summary, recovery states |
| Confirmation | Was it saved and what happens next? | Save reference / calendar where eligible | Accurate status, reference, date/time, doctor/service, clinic contact and status-specific steps |
| Privacy | What information is used, and who can I contact? | Contact clinic | Actual collection/use/retention/contact practices reviewed for this client |
| Staff area | What needs attention today? | Open appointment | Today's list, pending work, search and clear appointment actions |

Doctor/service detail pages and local-search structured data can be a later enhancement. Do not promise those routes before they exist.

## 3. Home page composition

Desktop, suggested order:

```text
Clinic logo/name       Services  Doctors  About  Contact     Book
Public phone / current opening information where useful
────────────────────────────────────────────────────────────────
[Speciality + locality]                 [Real clinic photograph]
Clear clinic-specific heading          [or live availability]
One short factual paragraph
[Book appointment] [Call clinic]
────────────────────────────────────────────────────────────────
Services: useful rows with descriptions and duration
Doctors: portrait/profile directory appropriate to team size
How booking works: choose → reserve → clinic confirms → visit
About: genuine practice story and verified facilities
FAQs: booking, confirmation, changes, accessibility, contact
Visit: full address + landmarks + map link + actual hours
Footer: contact, privacy, staff sign-in, optional product credit
```

Approved testimonials are optional and appear after factual information. Hide the section if there are none. A few precise facts beat a row of decorative “trust badges”; avoid summing doctors' experience into a misleading clinic-history number.

On mobile, use one column. Show clinic identity and the main booking action early. Keep paragraphs short; stack service rows; put the chosen doctor and appointment details above long explanatory text. The existing Call/Book bar remains outside the booking flow and must leave bottom padding so it never covers content or the keyboard.

### Hero rules

- Heading: specific service/speciality and place, typically 6–12 words. Example structure only: `[Business offering] in [Client locality]`.
- Supporting sentence: what the clinic offers and how to book, without unsupported outcomes or speed guarantees.
- Primary button: “Book appointment”. Secondary: “Call clinic”. No third competing primary action.
- Real clinic image available: use it with deliberate crop and descriptive alt text. Do not place text directly over a busy photograph.
- No real image: retain the finished typography/live-availability composition. Do not substitute an invented clinic image that could be mistaken for the real place.
- Live next-free times must have loading, empty and failure alternatives; failure says availability could not be loaded, not that the clinic is full.

## 4. Layout and tokens

Build from existing semantic tokens and UI components. Suggested targets, to be confirmed in browser review:

| Element | Target |
| --- | --- |
| Content width | Approximately 1120–1200 px maximum; 20–24 px mobile gutters |
| Spacing | Consistent 4/8 px base; 24–32 px component groups; 48–80 px sections depending on viewport |
| Text | Existing readable local sans body at 16–18 px; 1.5–1.65 line height; paragraphs about 60–70 characters wide |
| Headings | Existing local serif or an approved client pairing; mobile hero about 36–42 px, desktop about 48–60 px |
| Surfaces | Paper background, white input surfaces, restrained borders; avoid a card around every piece of text |
| Buttons/inputs | Minimum 44 px practical touch target; persistent visible focus; meaningful labels |
| Brand | Existing `brand-*` ramp plus separate status colours; do not recolour errors as decorative accents |
| Photographs | Clinic landscape with intentional crop; consistent 4:5 doctor portraits; initials fallback when unavailable |

Do not shrink text or hide content to force long clinic names into the demo layout. Test long doctor names/qualifications, two-line service titles, absent photos and translated text before approval.

## 5. Motion specification

Motion should explain interaction, not delay the patient.

| Interaction | Behavior | Reduced motion |
| --- | --- | --- |
| Initial hero | One subtle opacity/vertical reveal, roughly 180–240 ms and at most 8 px movement | Render immediately |
| Buttons | Short nonessential hover/focus feedback, roughly 120–160 ms; no bouncing or movement of nearby content | Immediate state |
| Wizard step | Focus new heading; optional short opacity transition after valid progression | Immediate content/focus |
| Dialog/menu | Brief opacity or small translate, around 150–180 ms; native focus trapping remains | Immediate open/close |
| Calendar/date/time selection | Immediate foreground/background state change; stable geometry | Same |
| Availability loading | Stable skeleton or status text without layout jumps | Static skeleton/status |
| Validation/error | Show beside field and in an accessible alert when needed; no shake effect | Same |

The selected date/time colour transition was a real contrast bug and has already been removed. Do not reintroduce interpolated pale-to-dark text/background pairs. Do not animate every section on scroll, auto-scroll to marketing content, use parallax, hide critical information until JavaScript runs, or add an animation library for these simple effects.

## 6. Patient flow and state contract

```mermaid
flowchart LR
    S[Service] --> D[Doctor]
    D --> A[Date and time]
    A --> C[Contact details]
    C --> R[Review]
    R --> B[Reserve]
    B --> F[Saved reference and actual status]
    B --> U[Slot unavailable: select another time]
    U --> A
    B --> N[Uncertain response: recover same attempt]
    N --> F
```

| State | What the patient sees | Recovery/interaction |
| --- | --- | --- |
| Loading dates/times | Specific status text and stable space | Preserve previous form details |
| Load failed | “We couldn't load…” with Retry | Retry same selection; ignore stale responses |
| No dates / no times | Explain no availability for this selection | Choose another doctor/date or call |
| Invalid contact field | Inline error and preserved value | Focus first invalid field on Continue |
| Slot taken at submit | Clear notice; do not clear contact details | Refresh times, choose another slot |
| Submitting | Busy primary button; prevent duplicate clicks | Same attempt identity for retries |
| Outcome uncertain | Do not say “nothing booked” | Current behavior: call to verify; planned behavior: recover same attempt |
| Reserved (`pending`) | Time held; staff will confirm according to approved process | Reference, contact, eligible calendar download |
| Confirmed | Confirmed visit instructions | Reference and eligible calendar download |
| Cancelled | Cancelled; no arrival instructions | Contact clinic/new booking |
| Completed/no-show | Accurate completed/missed status | Contact clinic; no future-visit calendar CTA |

Use copy consistent with the actual clinic policy across hero, FAQs, review, confirmation and notifications. If staff cannot commit to calling within a defined time, do not invent that time. Fees should appear only if approved and their meaning is explicit; online booking is not payment unless that feature exists.

## 7. Staff workflow

Today's appointments should be the working surface: search by reference/name/phone, filter date/doctor/status, open detail, take one clear action. Preserve the current functional dashboard rather than making decorative chart work a release prerequisite.

- Detail: reference, status, date/time, doctor/service and contact information; actions grouped separately.
- Cancel: explicit confirmation and optional reason; free the slot only after success.
- Reschedule: selected date and offered time shown together; stale requests cannot cross dates; failed saves stay visible inside the dialog.
- Complete/no-show: only when the appointment has started; explain disabled actions.
- Schedule: use clinic-local times; preview closure effects; show clear success/error feedback.
- Destructive or sensitive changes must never be inferred from a decorative icon alone.

## 8. Accessibility and review evidence

Keyboard access must cover navigation, the calendar, date/time selection, form validation and dialogs. Keep exactly one date tab stop in the visible month. Do not use colour alone for availability or status. Ensure visible labels, live feedback, focus restoration and sensible reading order.

For each visual phase capture home desktop/mobile, one-doctor and multi-doctor layouts, booking selected/error states, confirmation, and staff detail/dialog. Review at 320, 390, 768, 1024 and 1440 px; include 200% zoom, reduced motion and keyboard-only navigation. Run existing axe checks. Before real launch, test at least one physical Android and one physical iPhone where available; automated emulation does not establish real-device coverage.

Done means the flow is understandable and works with real content lengths. A screenshot alone is not proof that booking, keyboard access or data persistence works.
