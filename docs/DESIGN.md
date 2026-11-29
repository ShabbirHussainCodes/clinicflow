# Design system

Current direction (30 November 2026): a simple, call-first clinic site with navy ink, calm teal actions, a light canvas and large human photographs. Online booking remains available but secondary. The clinic's own name and photographs carry the identity. ClinicFlow appears only in the staff area and as a small footer credit. The earlier blue and 3D concept in `docs/design/` is historical reference, not the current homepage specification.

## Principles

- **Real content, not slogans.** Live next-free times come from the booking database; opening hours and "Open now / Closed now" are computed in the clinic's time zone, including clinic-wide closures. No invented ratings, facts or testimonials (the demo shows none).
- **Call first.** The primary action is a `tel:` link in the header, hero, mobile bar and closing panel. "Book online" stays visible as a secondary choice. Every next-free time still opens the form with that time chosen.
- **Honest imagery.** Photographs are slots filled by file name (see [CUSTOMIZE.md](CUSTOMIZE.md) and `public/ASSETS.md`). On the demo the notice strip says the photos are sample images and demo doctor cards are labelled "Sample doctor profile" (no badge on the photos, owner decision). Without photos each section has a finished photo-free layout. No fabricated map.
- **Quiet motion.** Content and actions are readable before JavaScript. A short fade-up respects reduced-motion preferences; the hero has no 3D scene.

## Tokens

Defined in `src/app/globals.css` (`@theme`). Names were kept from the first palette so every component, including the staff area, follows the new values.

- Colours: `paper` #F7F8FA canvas, `surface` white, `sand-*` cool neutrals (divider `sand-200` #DCE3EA), `ink-*` navy text (`ink-900` #102A43), `brand-*` teal actions (`brand-700` #0B746C primary, `brand-800` #075E59 hover), `sage-*` aqua support (`sage-100` #D9F3EF), plus status colours.
- Type: Source Sans 3 for the interface and body; the homepage headline uses system Georgia for a warmer editorial feel. Home headline scales from about 42 to 70 px; section titles from 30 to 40 px; body 17 px.
- Shape: radii 4 / 8 / 10 / 14 px, `--radius-photo` 20 px for photographs. Light shadows only on cards that need depth.
- Motion: hero text fades up once (320 ms, 8 px); cards and buttons change colour/shadow in 150 ms; all of it respects `prefers-reduced-motion`.

## Page patterns (home page order)

| Part               | Pattern                                                                                                                                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top of every page  | demo disclosure (when enabled), utility bar on large screens, sticky white header with Services, Doctors, The clinic, Location and Call the clinic                                                                   |
| Hero               | locality and year, warm headline, one paragraph, prominent Call and secondary Book online, and a large consultation photo; facts counted from clinic data below the buttons on desktop and below the photo on phones |
| Live availability  | after the doctor section, an optional online booking path with real time links; an honest message and calendar link when nothing can be shown                                                                        |
| Services           | numbered rows that each start a booking for that service, beside the consultation-room photo                                                                                                                         |
| Doctors            | cards with a 4:5 portrait, name, specialty, qualification, up to two lines of weekly timings, Book and Profile links (experience and languages stay on the profile); phones: one horizontal card per row             |
| The clinic         | reception photo beside the story and confirmed facilities                                                                                                                                                            |
| How booking works  | three information cards (not links) and the clinic's confirmation note                                                                                                                                               |
| Questions          | native `<details>` cards                                                                                                                                                                                             |
| Location and hours | address, phone, directions link and the hours table with today marked                                                                                                                                                |
| Closing            | navy panel with the two actions                                                                                                                                                                                      |
| Footer             | navy; clinic, links, contact; emergency line, privacy and staff sign-in                                                                                                                                              |
| Phones             | wider Call button and secondary Book online button fixed to the bottom (hidden during booking)                                                                                                                       |

## Contrast

The 30 November colours give white on brand-700 a 5.63:1 text contrast ratio and ink-900 on paper 13.78:1. The brand-500 focus ring is 3.94:1 against white, above the 3:1 non-text threshold. Aqua is never used for small text. Browser tests include axe checks.

## Review

Layouts were reviewed visually at 390 px (phone), 768 px (tablet) and 1280 px (desktop), with and without photographs, and are checked automatically for horizontal overflow at 320, 390, 768, 1024, 1280 and 1440 px (and on a Pixel 7 phone profile, 412 px wide).
Components: `Button` / `ButtonLink`, form fields, `Alert`, `Dialog`, `StatusBadge`, `SectionHeading`, `ClinicBrand`, `DoctorPortrait`, `AvailabilityPanel`, and the page sections in `src/components/public`.
