# ClinicFlow — approved visual direction

28 November 2026. Design specification, not an implemented or performance-tested website.

Owner approved the photography, navy/blue palette and overall direction in `approved-homepage-concept.png`. Preserve the existing clinic-only booking product. This round develops the public-facing visual experience; it is not a backend rewrite. The owner uses Claude Code for implementation and performs all git writes.

## Outcome

A prospective patient arriving from search should quickly understand what the clinic offers, where it is, who will see them and how to book. The demo should make the proposed client experience tangible through coherent sample photography and a small animated 3D brand element. Design quality is evaluated visually and through task completion; do not promise conversion improvements without measurement.

## Reference and intentional refinements

The approved image is an art-direction reference, not a literal screenshot specification. Its typography and composition are useful; its tiny mobile doctor cards and simplified footer need improvement. Do not turn the entire image into a background or crop it into production assets. Build real semantic HTML with independently generated or properly licensed photos.

- Mobile doctor profiles become readable stacked cards, not three miniature portraits in one row.
- Preserve real next-slot availability, location, opening hours and FAQs even though the mockup simplifies them.
- Keep clinic identity, locality and clinical services understandable alongside the emotional headline.
- Use one consistent primary label: “Book an appointment”; “Book” is acceptable in the compact mobile bar.
- Do not make the illustrated three-step explanation look clickable unless each item actually navigates somewhere useful.
- Keep sample-photo disclosure visible in demo mode, including near fictional doctor profiles. No invented ratings, outcomes or credentials.

## Page arrangement

1. **Demo disclosure:** compact, readable and distinct from clinic content. All appointments remain fictional in the demo.
2. **Header:** actual clinic brand, Services, Doctors, The clinic, Location, booking CTA. Sticky but compact. Mobile logo + menu; menu supports keyboard focus and Escape.
3. **Hero:** left: locality/service eyebrow, headline, short supporting copy, primary booking button and secondary doctor link. Right: large human clinic photo with one decorative blue/aqua 3D sculpture at its edge. Keep faces and controls unobscured. Suggested headline: “Care for your family. Time for your questions.” Add configured specialty/locality in supporting copy rather than assuming every future clinic is a family clinic.
4. **Live availability strip:** show real next bookable times with doctor names and appropriate links. Loading, unavailable and no-slot states must be honest. Decorative floating card says “Choose your doctor. Find your time.” It must not impersonate a live booking confirmation.
5. **Services:** editorial numbered rows with short descriptions and clear service-specific booking links, paired with a consultation-room photo. Render from catalog, not the three illustrative services in the mockup. Preserve selected service in the booking flow.
6. **Doctors:** portraits, name, verified qualification/specialty and clear profile/booking action. Adapt to 1, 2, 4 or more doctors. Long names wrap. On narrow phones, one card per row; two columns only when readable. No auto-rotating carousel.
7. **Clinic story:** welcoming reception photo beside short copy and only facilities supported by configured clinic information.
8. **How booking works:** choose service/doctor → choose a free time → submit and receive reference. Explain reservation and staff confirmation according to existing behavior. No automatic SMS/WhatsApp promises.
9. **FAQs:** four to six relevant items, including whether an account is needed and how changes/cancellations work.
10. **Location and hours:** address, accurate open/closed state including clinic-wide closures, phone and directions link. Do not replace this with a fabricated map image. Defer any heavy map embed.
11. **Closing booking CTA and footer:** strong navy panel, clear booking button, privacy/contact/staff links and configured clinic identity. Keep the existing emergency guidance.

Omit fictional testimonial sections from this presentation; do not use fabricated social proof to fill whitespace. Real testimonials can be enabled later with clinic-approved content.

## Visual system

| Role | Starting value | Use |
| --- | --- | --- |
| Ink | #102A43 | Headings, body, dark panels |
| Primary | #2457E6 | Booking CTA, selected controls, key links |
| Primary hover | #1C43B3 | Hover/pressed emphasis |
| Canvas | #F7F8FA | Main background |
| Surface | #FFFFFF | Cards and input areas |
| Aqua | #D9F3EF | Supporting panels; use navy text |
| Muted text | #486176 | Secondary copy; verify contrast |
| Divider | #DCE3EA | Nonessential separators |

These are candidate tokens, not a claim that every pairing passes. Measure actual text, focus-ring and control contrast. Do not use aqua as small text on white.

- Typography: clean humanist sans for both heading and body. First try the existing Source Sans font, with intentional weight and tracking; avoid a new font dependency unless the rendered result requires it. Remove the current serif display treatment from the redesigned public pages.
- Desktop content max width around 1200px; generous 64–96px section spacing. Mobile 20px side padding, 40–56px section spacing. Adjust by content, not identical empty blocks.
- Desktop hero approximately balanced text/photo columns; mobile order: copy, CTA, photo, availability. Booking CTA must be visible early without waiting for animation.
- Headline approximately 56–68px desktop, 34–40px mobile; body 16–18px. Verify 320px and long text, not just the mockup's short phrases.
- Buttons at least 44px tall as a project usability target, clear focus and pressed states. Moderate corner radii (8–12px); use larger image corners sparingly.
- Restrained shadows only where they communicate depth. No gradient text, glass panels over body copy or oversized empty cards.
- Public token changes must not accidentally reduce admin contrast; scope or regression-test shared tokens.

## Photography and asset brief

The reference includes generated sample imagery. It does NOT include separate production-ready photos, a 3D model, or animation files. Those assets still need creation/licensing and export. Keep an asset manifest with filename, origin, license/usage basis, demo status and intended replacement.

| Asset | Composition | Suggested output |
| --- | --- | --- |
| Hero consultation | Indian woman doctor speaking at eye level to an adult patient, natural expressions, bright oak/accent-blue clinic, no visible records | 1800px wide source; responsive WebP/AVIF exports, crop-safe faces |
| Consultation room | Same warm daylight/materials, clean desk and examination space, no people or invented equipment claims | 1200px wide source |
| Reception | Same location's visual language, welcoming reception, no embedded brand text so client identity remains replaceable | 1400px wide source |
| Demo portraits | Consistent light/background and 4:5 crop, distinct fictional adults; match actual demo catalog count rather than image count | 640×800px or larger source each |
| Hero sculpture | Two smooth blue/aqua interlocking loops, soft light, modest footprint; decorative, not a medical efficacy symbol | Small code-generated 3D scene plus static fallback |

Prompts should request natural skin texture, believable anatomy, warm daylight, coordinated interiors, no watermark/text, no staged handshake, no visible health records. Hero copy is HTML, never baked into photos. Portraits must be explicitly presented as demo people, not real clinicians. Actual client assets replace demo assets before launch.

Use existing discovery in `src/lib/public-images.ts`: `public/clinic/hero.*`, `public/clinic/about.*`, `public/doctors/<doctor-slug>.*`, `public/brand/logo.*`. There is currently no `public/` folder in the inspected checkout. Extend the existing image helper narrowly if a separate services-room slot is needed; do not create a second unrelated configuration system. Preserve its supported formats and document replacement/rebuild behavior.

## Animation contract

| Element | Behavior | Guardrails |
| --- | --- | --- |
| Hero copy | Short 250–400ms entrance, 8–12px movement | Initially readable without JS; no typing effect |
| 3D sculpture | Slow subtle turn/float; maximum 4–6px apparent travel | Decorative, no pointer capture, no CTA occlusion |
| Section entrances | Once-only, 250–350ms, small movement | Never hide content indefinitely if observer/JS fails |
| Cards/buttons | 140–180ms color/shadow change; card lift at most 2–3px | No hover-only information or layout shift |
| Booking steps | Short existing/new transition | Keep validation focus and recovery state intact |

Recommended implementation: CSS for simple states and Motion only where sequencing warrants it. For actual 3D, use a small lazily loaded React Three Fiber/Three.js scene with procedural geometry; verify package compatibility before installing. Spline is an alternative authoring path, not an additional required runtime. Google Flow/video is not required for this design. No tool purchase is assumed.

Keep the photo as the main visual, with the sculpture adding depth. Render a static fallback before 3D loads. Small screens, reduced-motion preferences, WebGL errors and weak devices must have an attractive static experience. Pause offscreen/hidden rendering. Continuous motion must stop after a brief introduction or provide an accessible pause control. No scroll hijacking, cursor replacement, autoplay audio or full-screen loading gate.

## Existing code mapping

- `src/app/(public)/page.tsx`: section composition; keep current server-side catalog and availability queries.
- `src/components/public/hero.tsx`: photo composition and existing photo/no-photo behavior.
- `src/components/public/availability-panel.tsx`: genuine live availability, not a decorative fake.
- `src/components/public/services-list.tsx`, `doctor-card.tsx`, `doctor-portrait.tsx`, `about-section.tsx`: targeted visual work.
- `src/components/public/location-section.tsx`, `faq-section.tsx`, `how-it-works.tsx`, `closing-cta.tsx`: retain information and improve presentation.
- `src/components/layout/site-header.tsx`, `site-footer.tsx`, `mobile-action-bar.tsx`: responsive navigation and conversion actions.
- `src/config/site.ts`: reusable copy and options; actual clinic/catalog data remains in its existing source.
- `src/app/globals.css`: inspect shared token effects before editing.
- Keep animation/3D client components as small islands. Do not turn the whole server-rendered homepage into a client component.

## Implementation and acceptance

1. Read current docs/code and verify main + working tree. Preserve other work. Summarize any decision that changes scope; approved colors/layout need no repeat approval.
2. Prepare separate image assets and manifest; do not silently substitute blank blocks. If image tooling is unavailable, report exactly which assets are needed.
3. Implement static responsive homepage first, then add the 3D/motion layer. Preserve working routes, booking actions, closures, staff booking and WhatsApp behavior.
4. Extend visual identity to services, doctors and booking/confirmation pages. Keep admin functional and visually consistent where shared tokens affect it; no admin redesign is required.
5. Compare screenshots at 390px and 1440px against the approved direction. Also check 320px, 768px, 200% zoom, long clinic names and mixed/missing photo sets. No horizontal overflow or hidden actions.
6. Verify keyboard navigation, menu/FAQ focus, readable contrast, reduced motion, static fallback and visible sticky-bar safe-area spacing. Keep the sticky booking bar out of the way during the booking form.
7. Run lint, typecheck, unit tests and production build; relevant browser/DB regression tests only against confirmed local demo data. Existing tests must not be weakened to accept regressions.
8. Repeat public booking, confirmation refresh, service deep link and closure behavior. Verify staff phone/walk-in booking and WhatsApp shortcut if their components or shared styling are affected. Do not send messages to real people.
9. Check a local production build's loading behavior: reserve image dimensions, prioritize only the main hero image, lazy-load below-fold media/3D. Record actual measured performance and environment; do not report a target as a measured result.
10. Report changed files, screenshots, tests, remaining issues and exact-file git commands. Owner commits/pushes. No production changes, secrets access, branch creation, AI commit mentions or coauthor trailers.

## Current delivery status

- Approved visual concept: supplied.
- Layout, imagery, responsive and motion specification: supplied.
- Current repo path and component mapping: read-only inspected on main, clean working tree at inspection.
- Separate photos/3D asset bundle: not yet supplied.
- Website implementation, animation and new-design browser/performance tests: not done in this design handoff.
- Earlier successful booking tests are not evidence that a future redesign passes.
