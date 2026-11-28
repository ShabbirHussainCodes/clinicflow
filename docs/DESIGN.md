# Design system

Approved direction (28 November 2026, `docs/design/approved-homepage-concept.png` and `docs/design/DESIGN_BLUEPRINT.md`): a bright, calm clinic site with navy ink, one clear blue for actions, soft aqua supporting panels, large human photographs and a small decorative 3D element in the hero. The clinic's own name and photographs carry the identity. ClinicFlow appears only in the staff area and as a small footer credit.

## Principles

- **Real content, not slogans.** Live next-free times come from the booking database; opening hours and "Open now / Closed now" are computed in the clinic's time zone, including clinic-wide closures. No invented ratings, facts or testimonials (the demo shows none).
- **Booking first.** "Book an appointment" is the one primary label (the compact phone bar says "Book"). Every next-free time is a link that opens the form with that time chosen.
- **Honest imagery.** Photographs are slots filled by file name (see [CUSTOMIZE.md](CUSTOMIZE.md) and `public/ASSETS.md`). On the demo the notice strip says the photos are sample images and demo doctor cards are labelled "Sample doctor profile" (no badge on the photos, owner decision). Without photos each section has a finished photo-free layout. No fabricated map.
- **Motion that never blocks.** Content is readable before any JavaScript; the 3D loops are decorative, stop after a short introduction and are replaced by a static drawing on phones, with reduced motion or without WebGL.

## Tokens

Defined in `src/app/globals.css` (`@theme`). Names were kept from the first palette so every component, including the staff area, follows the new values.

- Colours: `paper` #F7F8FA canvas, `surface` white, `sand-*` cool neutrals (divider `sand-200` #DCE3EA), `ink-*` navy text (`ink-900` #102A43 also for dark panels), `brand-*` action blue (`brand-700` #2457E6 primary, `brand-800` #1C43B3 hover), `sage-*` aqua support (`sage-100` #D9F3EF), plus `clay`, amber, danger, slate and violet status colours.
- Type: Source Sans 3 for headings and text (one bundled variable font, SIL OFL); the serif was removed. Headings are bold with slightly tight tracking. Home headline 36 / 52 / 64 px, section titles 30 / 40 px, body 17 px.
- Shape: radii 4 / 8 / 10 / 14 px, `--radius-photo` 20 px for photographs. Light shadows only on cards that need depth.
- Motion: hero text fades up once (320 ms, 8 px); cards and buttons change colour/shadow in 150 ms; all of it respects `prefers-reduced-motion`.

## Page patterns (home page order)

| Part               | Pattern                                                                                                                                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Top of every page  | demo disclosure (when enabled), utility bar on large screens, sticky white header with Services, Doctors, The clinic, Location and "Book an appointment"                                                                                                                                                                                               |
| Hero               | eyebrow (locality, year), headline, one paragraph, Book + "Meet our doctors", a small "Call the clinic" link on large screens, and a facts line counted from the data (doctors, services bookable online, days open); large photo with the 3D loops at its lower-left edge and a decorative "A simpler way to book" note; phones: copy, buttons, photo |
| Live availability  | aqua band with a card per doctor and real time links; an honest message and calendar link when nothing can be shown                                                                                                                                                                                                                                    |
| Services           | numbered rows that each start a booking for that service, beside the consultation-room photo                                                                                                                                                                                                                                                           |
| Doctors            | cards with a 4:5 portrait, name, specialty, qualification, up to two lines of weekly timings, Book and Profile links (experience and languages stay on the profile); phones: one horizontal card per row                                                                                                                                               |
| The clinic         | reception photo beside the story and confirmed facilities                                                                                                                                                                                                                                                                                              |
| How booking works  | three information cards (not links) and the clinic's confirmation note                                                                                                                                                                                                                                                                                 |
| Questions          | native `<details>` cards                                                                                                                                                                                                                                                                                                                               |
| Location and hours | address, phone, directions link and the hours table with today marked                                                                                                                                                                                                                                                                                  |
| Closing            | navy panel with the two actions                                                                                                                                                                                                                                                                                                                        |
| Footer             | navy; clinic, links, contact; emergency line, privacy and staff sign-in                                                                                                                                                                                                                                                                                |
| Phones             | Call and Book bar fixed to the bottom (hidden during booking)                                                                                                                                                                                                                                                                                          |

## Contrast

Ratios computed with the WCAG formula for the 28 November 2026 tokens: ink-900 on paper 13.8, ink-700 on paper 9.3, ink-500 on paper 6.1 / on white 6.5 / on sand-50 5.8 / on sage-100 5.5, brand-700 on paper 5.5 / on white 5.9 / on sage-100 5.0, white on brand-700 5.9 and on brand-800 8.4, brand-800 on brand-50 7.5, sand-100 on ink-900 12.3, brand-200 on ink-900 9.1, sage-700 on sage-100 5.4. The focus ring (brand-500) is 4.7 against white. `ink-400` (4.1) is used for borders and icons only. Aqua is never used for text. axe-core checks the rendered pages in the browser tests.

## Review

Layouts were reviewed visually at 390 px (phone), 768 px (tablet) and 1280 px (desktop), with and without photographs, and are checked automatically for horizontal overflow at 320, 390, 768, 1024, 1280 and 1440 px (and on a Pixel 7 phone profile, 412 px wide).
Components: `Button` / `ButtonLink`, form fields, `Alert`, `Dialog`, `StatusBadge`, `SectionHeading`, `ClinicBrand`, `DoctorPortrait`, `AvailabilityPanel`, and the page sections in `src/components/public`.
