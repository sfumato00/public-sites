# Holdout Page Brief — Project Monograph (Text & Function Only)

Build an inner monograph detail page using ONLY your extracted `DESIGN.md` and design tokens. Do not inspect any holdout reference styles, images, or screenshots.

## Brand & Navigation
- Brand wordmark: `Kuroda & Lind` (links to `#top`)
- Navigation links: `Overview` (`#overview`), `Specifications` (`#specs`), `Notes` (`#notes`), `Back to Index` (`#inquiry`)
- Include a keyboard-accessible `Skip to content` link pointing to `#main`.

## Page Content

### 1. Monograph Header (`#overview`)
- Eyebrow: `MONOGRAPH KL-21 / CIVIC LIBRARY`
- Title (H1): `Seto Timber Reading Hall`
- Subtitle / Lede: `A single-story public archive on the Seto Inland Sea organized around three north-facing sawtooth light wells and demountable cedar trusses.`
- Primary CTA: `Request Drawing Set` (`#inquiry`)
- Visual placeholder slot: An architectural cross-section figure with caption `Fig. 01 — Longitudinal section through north reading bay (Scale 1:50)` (author a clean, on-system inline/local SVG architectural section drawing).

### 2. Technical Specifications Ledger (`#specs`)
- Eyebrow: `01 / VERIFIED DIMENSIONS`
- Heading (H2): `Building Specifications`
- Intro: `All structural tolerances and daylight metrics were recorded during post-occupancy commissioning in autumn 2025.`
- Key-value specification table (4 rows, columns: `Parameter`, `Measurement`, `Notes`):
  1. `Gross Floor Area` | `540 sqm` | `Single continuous reading floor plus subterranean mechanical vault`
  2. `Primary Span` | `18.40 m` | `Paired hinoki glulam rafters with recessed steel knife plates`
  3. `Daylight Factor` | `4.2 %` | `Measured at 0.85 m desk plane under overcast equinox sky`
  4. `Acoustic RT60` | `0.61 s` | `Slotted cedar soffits backed by mineral wool absorption`

### 3. Editorial Field Notes & Interactive Disclosure (`#notes`)
- Eyebrow: `02 / FIELD OBSERVATIONS`
- Heading (H2): `Thermal Mass and Acoustic Calm`
- Body paragraph: `Salt air from the strait dictated unpainted basalt thresholds and sacrificial cypress rain screens. Every joint remains accessible for inspection without disturbing the reading desks.`
- Pull quote: `A civic reading room succeeds when visitors notice the steadiness of afternoon light before they notice the roof holding it.`
- Interactive disclosure button: `Show Structural Assembly Notes` (`aria-expanded="false"` initially), revealing panel: `Truss bays repeat on a 3.20 m module. Roof panels can be unbolted individually for maintenance without scaffolding inside the archive.`

### 4. Footer Inquiry (`#inquiry`)
- Eyebrow: `03 / ARCHIVE ACCESS`
- Heading (H2): `Press & Study Visits`
- Meta line: `TAKAMATSU, KAGAWA — STUDY VISITS EVERY THURSDAY`
- Links: `archive@kurodalind.example` (`mailto:archive@kurodalind.example`) and `Return to Top` (`#top`).

## Functional & Responsive Requirements
- Must render cleanly at desktop (`1440x900`) and mobile (`375x812`) with zero horizontal overflow, zero console/page errors, and zero broken images.
- Disclosure toggle must genuinely update `aria-expanded` and reveal/hide the structural assembly notes panel.
- All anchor links and keyboard focus navigation must work cleanly.
