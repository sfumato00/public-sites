# Sieve Technology — Brand Design System SSOT

- **Status:** Canonical (`sites/sieve-tech/` reference adopter; `sites/sieve-banking/` isolated per `D-PS-1`)
- **Active Direction:** `02 · Adapted` (Obsidian Dark + Archival Paper Light · Surgical Sieve Cobalt `< 5%`)
- **Font Delivery Profile:** Option A — Zero-CSP-Diff Metric-Matched Cross-OS Stacks *(Option B display-only OFL subset documented as optional future upgrade)*
- **Token Implementation:** `sites/sieve-tech/brand/sieve.css`
- **Provenance & Visual Calibration Record:** `sites/sieve-tech/brand/DESIGN.md`

---

## 1. Brand Visual Thesis & Personality

Sieve Technology builds deterministic software and bounded-autonomy operating systems for regulated financial institutions and high-stakes commerce operations. Every public surface must look and behave like an **architectural precision instrument**:

- **Calm authority over marketing noise:** Hierarchy is established through luminance value, typographic scale contrast, and hairline alignment — never through bright gradients, animated flourishes, or promotional urgency.
- **Spatial breathing room:** Generous bilateral outer framing rails (`clamp(20px, 6.5vw, 96px)`), open section rhythm, and restrained prose columns (`64ch`) make dense technical evidence effortless to scan.
- **Tabular truth:** Every engineering metric, ledger row (`GAP-0..8`), state-machine invariant (`T1–T13`), commit hash, and forecast bound renders in tabular numerals (`font-variant-numeric: tabular-nums`) with explicit provenance and honest operational limits.
- **Zero SaaS hype:** Flat architectural geometry, monochrome structural ink, and surgical chromatic signaling separate institutional engineering documentation from generic SaaS landing pages.

### Core Personality Axes

| Dimension | Sieve Standard | Explicitly Rejected |
|---|---|---|
| **Tone** | Institutional, empirical, understated, verifiable | Promotional, breathless, hype-driven |
| **Visual Grammar** | Architectural drafting substrate, `1px` hairlines, flat `2px` plates | Soft drop-shadow cards, glassmorphism, floating pastel widgets |
| **Chromatic Discipline** | Obsidian & archival paper monochrome + surgical Sieve Cobalt (`< 5%` pixel budget) | Multi-hue gradients, saturated hero banners, rainbow badge clusters |
| **Runtime Posture** | Strict Zero-JS HTML + external CSS + inline vector SVG (`zero_js: true`) | Client frameworks, WebGL runtimes, third-party CDN fonts or trackers |

---

## 2. Dual-Polarity Semantic Token Architecture (`--sieve-*`)

All Sieve visual surfaces consume semantic `--sieve-*` CSS custom properties from `sites/sieve-tech/brand/sieve.css`. Both polarities share identical structural proportions, hairline grammar, and WCAG AA accessibility parity (`>= 4.5:1` for normal text, `>= 3.0:1` for non-text UI boundaries and large display text).

### 2.1 Dark Polarity — Obsidian

Activated via `@media (prefers-color-scheme: dark)` (`:root:not([data-theme="light"])`) or explicit `[data-theme="dark"]`.

| Semantic Token | Value | Role & Allowed Scope | Verified Contrast (`bg` / `plate` / `ledger`) |
|---|---|---|---|
| `--sieve-bg` | `#05050A` | Primary obsidian document canvas | Ground (`L = 0.0017`) |
| `--sieve-surface` | `#0B0D12` | Flat architectural plate surface (`01`/`02` cards, KPI strips, ledger containers, SVG canvas) | Elevated plane (`+0.002` tonal step) |
| `--sieve-surface-2` | `#11151F` | Recessed ledger header, inline `<code>`, subtle banded strips | Secondary surface tier |
| `--sieve-ink-peak` | `#FFFFFF` | Peak display headings (`h1`, `h2`), KPI headline values, monogram peak | `20.36:1` / `19.45:1` / `18.26:1` |
| `--sieve-text` (`--sieve-ink-strong`) | `#FAFAFA` | Primary ink, navigation links, plate headings, strong table values | `19.49:1` / `18.62:1` / `17.48:1` |
| `--sieve-ink-body` | `#E6E4DD` | Warm alabaster long-form body prose (reduces halation on obsidian ground) | `15.99:1` / `15.28:1` / `14.34:1` |
| `--sieve-text-muted` | `#A7B0BF` | Metadata labels, captions, telemetry keys, secondary prose, footnotes | `9.30:1` / `8.89:1` / `8.35:1` |
| `--sieve-border` | `#1E2534` | Opaque `1px` architectural hairline (section dividers, SVG gridlines, card frames) | Structural separator |
| `--sieve-border-subtle` | `rgba(217, 224, 234, 0.16)` | Translucent `1px` hairline over canvas & layered plates | Structural separator |
| `--sieve-border-rule` | `#38445C` | Solid mid-slate structural rule for non-interactive SVG dividers & framing axes | Mid-emphasis rule |
| `--sieve-border-strong` | `rgba(217, 224, 234, 0.44)` | Interactive control outlines, emphasized plate borders, SVG axes | `3.49:1` / `3.58:1` / `3.36:1` (WCAG AA UI) |
| `--sieve-border-peak` | `rgba(255, 255, 255, 0.56)` | Top cap hairline on major ledgers, pillar grids, and founder lists | High-emphasis cap rule |
| `--sieve-accent` | `#7FA2FF` | **Surgical Cobalt (`< 5%` pixel budget):** links, active indices, featured plate cap, focal SVG paths | `8.25:1` / `7.88:1` / `7.40:1` |
| `--sieve-accent-fg` | `#05050A` | Foreground ink on solid `--sieve-accent` interactive controls | `8.25:1` on `#7FA2FF` |
| `--sieve-accent-soft` | `#14203B` | Quiet cobalt surface tint for callout bands & SVG bar fills | `6.55:1` with `#7FA2FF` |
| `--sieve-focus` | `#7FA2FF` | `:focus-visible` `2px solid` keyboard focus outline (`3px` offset) | `8.25:1` on `#05050A` |

#### Dark Polarity Semantic Status Tokens (WCAG AA Verified)

| Status Role | Foreground (`*-fg`) | Surface Tint (`*-bg`) | Contrast vs Canvas / Plate / Own Tint |
|---|---|---|---|
| **Success / Resolved** (`--sieve-success-*`) | `#7EE09B` | `#0D2315` | `12.61:1` / `12.05:1` / `10.27:1` |
| **Warning / Engineering Gate** (`--sieve-warning-*`) | `#F4BA60` | `#2B1D06` | `11.66:1` / `11.14:1` / `9.40:1` |
| **Error / External Gate / Boundary** (`--sieve-error-*`) | `#FF9C91` | `#301513` | `10.09:1` / `9.64:1` / `8.38:1` |
| **Info / Provenance** (`--sieve-info-*`) | `#7CCFFE` | `#0B2435` | `11.83:1` / `11.30:1` / `9.27:1` |

### 2.2 Light Polarity — Archival Paper

Default root polarity (`:root, [data-theme="light"]`) and print/deck baseline.

| Semantic Token | Value | Role & Allowed Scope | Verified Contrast (`bg` / `plate` / `ledger`) |
|---|---|---|---|
| `--sieve-bg` | `#F5F4F0` | Warm archival paper document canvas | Ground (`L = 0.903`) |
| `--sieve-surface` | `#FFFFFF` | Clean elevated architectural plate surface & SVG canvas | Plate plane (`L = 1.000`) |
| `--sieve-surface-2` | `#ECEAE3` | Recessed ledger header, inline `<code>`, quiet metric strips | Secondary recessed plane |
| `--sieve-ink-peak` | `#07090D` | Peak display headings (`h1`, `h2`), KPI headline values | `18.30:1` / `20.14:1` / `16.73:1` |
| `--sieve-text` (`--sieve-ink-strong`) | `#0A0C10` | Primary ink, navigation links, plate titles, table values | `17.78:1` / `19.57:1` / `16.26:1` |
| `--sieve-ink-body` | `#21262D` | High-legibility charcoal editorial body prose | `13.83:1` / `15.22:1` / `12.64:1` |
| `--sieve-text-muted` | `#525966` | Metadata labels, telemetry keys, captions, secondary prose | `6.40:1` / `7.05:1` / `5.85:1` |
| `--sieve-border` | `#D6D3C9` | Warm archival `1px` hairline divider | Structural separator |
| `--sieve-border-subtle` | `rgba(10, 12, 16, 0.11)` | Translucent `1px` hairline over archival ground | Structural separator |
| `--sieve-border-rule` | `#B8B4A8` | Solid mid-tone archival rule for secondary SVG dividers | Mid-emphasis rule |
| `--sieve-border-strong` | `#5C6470` | Interactive control borders, emphasized plates, SVG axes | `5.43:1` / `5.98:1` / `4.97:1` (WCAG AA UI & Text) |
| `--sieve-border-peak` | `#0A0C10` | Top cap hairline on major ledgers, pillar grids, and founder lists | `17.78:1` cap rule |
| `--sieve-accent` | `#2457D6` | **Surgical Cobalt (`< 5%` pixel budget):** links, active indices, featured plate cap, focal SVG paths | `5.60:1` / `6.16:1` / `5.12:1` |
| `--sieve-accent-fg` | `#FFFFFF` | Foreground ink on solid `--sieve-accent` interactive controls | `6.16:1` on `#2457D6` |
| `--sieve-accent-soft` | `#E6EEFC` | Quiet cobalt surface tint for callout bands & SVG bar fills | `5.28:1` with `#2457D6` |
| `--sieve-focus` | `#2457D6` | `:focus-visible` `2px solid` keyboard focus outline (`3px` offset) | `5.60:1` on `#F5F4F0` |

#### Light Polarity Semantic Status Tokens (WCAG AA Verified)

| Status Role | Foreground (`*-fg`) | Surface Tint (`*-bg`) | Contrast vs Canvas / Plate / Own Tint |
|---|---|---|---|
| **Success / Resolved** (`--sieve-success-*`) | `#046C32` | `#E6F5EC` | `5.97:1` / `6.57:1` / `5.83:1` |
| **Warning / Engineering Gate** (`--sieve-warning-*`) | `#8A5400` | `#FBF2E3` | `5.70:1` / `6.27:1` / `5.65:1` |
| **Error / External Gate / Boundary** (`--sieve-error-*`) | `#A6211E` | `#FCECEB` | `6.68:1` / `7.35:1` / `6.42:1` |
| **Info / Provenance** (`--sieve-info-*`) | `#025F86` | `#E7F3FA` | `6.40:1` / `7.04:1` / `6.23:1` |

### 2.3 Surgical Cobalt Budget Rule (`< 5%` Pixel Area)

Sieve Cobalt (`#7FA2FF` dark / `#2457D6` light) is strictly rationed to **below 5% of rendered viewport pixels**:
- **Permitted:** Section & plate indices (`01`, `02`), eyebrow markers, `2px` top accent rule on featured plates and right-rail baseline, active hover/focus states, inline hyperlinks, and primary focal paths/bars in inline SVGs.
- **Forbidden:** Full-width promotional banners, solid cobalt section backgrounds, glowing drop shadows, or multi-button cobalt clusters.

### 2.4 Legacy Token Preservation

`sites/sieve-tech/brand/sieve.css` retains all legacy primitive scales (`--sieve-ink-50..950`, `--sieve-cobalt-50..950`, `--sieve-success-50..950`, `--sieve-warning-50..950`, `--sieve-error-50..950`, `--sieve-info-50..950`, `--sieve-space-*`, `--sieve-font-size-*`, `--sieve-radius-sm/md/lg/full`, `--sieve-font-family-*`) for non-breaking migration compatibility. New components MUST consume semantic tokens rather than raw palette numbers.

---

## 3. Mixed-Voice Typography & Font Delivery Contract

Sieve creates unmistakable editorial authority by contrasting five disciplined typographic voices:

| Voice | Semantic Token | Weight / Style / Case | Scale & Measure | Assigned Content Roles |
|---|---|---|---|---|
| **Display Grotesque** | `--sieve-font-display` | `600 normal`, tight `-0.03em` to `-0.02em` tracking, `1.09–1.14` leading, `text-wrap: balance` | H1 `clamp(2.15rem, 4.15vw, 3.85rem)` · H2 `clamp(1.75rem, 2.9vw, 2.65rem)` · H3 `clamp(1.3rem, 1.8vw, 1.6rem)` | Hero headlines, section titles, case-study titles, KPI headline values |
| **Editorial Serif Italic** | `--sieve-font-editorial` | `400 italic`, `-0.015em` tracking | Matches surrounding H1/H2 size; contact email `clamp(1.55rem, 2.9vw, 2.4rem)` | **Surgical `<em>` emphasis inside H1/H2** (1–3 pivotal words per heading, e.g. *bounded-autonomy*, *honest GAP ledger*) and primary editorial contact address. Never used for full paragraphs or UI chrome |
| **Condensed Utility / Nav** | `--sieve-font-condensed` | `700 italic uppercase`, `+0.03em` to `+0.05em` tracking | Nav `clamp(13px, 1.08vw, 15.5px)` (mobile floor `11.5px`) · Buttons/CTAs `14px` | Floating borderless top navigation, primary/secondary buttons, plate CTA bars, footer action links |
| **Body Neo-Grotesque** | `--sieve-font-body` | `400` / `500 normal`, `1.58–1.64` leading | `16px` base · Lead `clamp(1.05rem, 1.3vw, 1.2rem)` · Prose cap `64ch` | Executive summaries, technical prose, founder biographies, ledger explanations |
| **Tabular Monospace** | `--sieve-font-mono` | `400` / `600 normal`, strict `font-variant-numeric: tabular-nums` | `10.5px–13px`, uppercase `+0.06em` to `+0.12em` for labels | `01`/`02` indices, snapshot stamps, right-rail telemetry, KPI labels, `GAP-0..8` codes, status brackets, `T1–T13` spec identifiers, inline `<code>`, SVG axis labels |

### Font Delivery Contract

#### Option A — Metric-Matched Cross-OS CSS Stacks *(Current Default · Zero-CSP-Diff)*

Locked as the current production default for `sites/sieve-tech/`:
- **Zero font payload (`0 KB`)** and **zero changes to `_headers` CSP** (`default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'none'`).
- **Locked `packages/check` remains 100% untouched** (no binary `.woff2` files added to `dist/`).
- Canonical CSS font stacks in `sites/sieve-tech/brand/sieve.css`:
  - `--sieve-font-display`: `"Helvetica Neue", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`
  - `--sieve-font-editorial`: `Didot, "Bodoni 72", "Iowan Old Style", "Playfair Display", Georgia, serif`
  - `--sieve-font-condensed`: `"Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", "Helvetica Neue", Arial, sans-serif`
  - `--sieve-font-body`: `"Helvetica Neue", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, "PingFang SC", "Noto Sans SC", sans-serif`
  - `--sieve-font-mono`: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace`
- **Known cross-OS trade-off:** On Linux headless CI or Android where `"Arial Narrow"` / `"Didot"` are absent, the browser falls back cleanly to `"Liberation Sans Narrow"` / `"Roboto Condensed"` / `Arial` and `Georgia, serif`. All layouts must tolerate `±8%` nav/headline width variation without horizontal overflow at `320px–1440px`.

#### Option B — Scoped Display-Only Embedded Subset WOFF2 *(Optional Future Upgrade)*

If 100% cross-OS byte-identical display glyph geometry is later requested by the owner:
1. Subset **only** the two signature display accents under an open license (OFL-1.1, Latin Basic + punctuation):
   - High-contrast italic editorial serif (e.g., Instrument Serif Italic, `<= 18 KB` WOFF2) for `--sieve-font-editorial`.
   - Condensed bold italic (e.g., Barlow Condensed 700 Italic, `<= 20 KB` WOFF2) for `--sieve-font-condensed`.
   - Keep `--sieve-font-body` and `--sieve-font-mono` on zero-payload system stacks.
2. Embed base64 `data:font/woff2;base64,...` `@font-face` rules inside `sites/sieve-tech/brand/fonts.css` (`<= 55 KB` total). Because `.css` is in `packages/check`'s `TEXT_SUFFIXES` and `url(data:...)` is explicitly allowed, locked `packages/check` still requires zero edits.
3. Add strictly `font-src 'self' data:` to `sites/sieve-tech/_headers` and `sites/sieve-tech/policy.yaml` with explicit owner sign-off. Zero external font CDNs are ever permitted.

---

## 4. Spatial Substrate, Geometry & Hairline Grammar

### 4.1 Crosshair Drafting Substrate (`46px`)

- **Geometry:** Continuous `46px × 46px` square hairline grid (`--sieve-grid-pitch: 46px`) marked at every intersection by a `13×13px` (`±6px`) `+` fiducial crosshair, encoded as a self-contained pure-CSS SVG data URI (`--sieve-grid-tile`).
- **Luminance Discipline:** Lines sit at `~5.5%` ink opacity (`rgba(215,224,235,0.055)` dark; `rgba(10,12,16,0.055)` light) and `+` ticks at `17%–18%` (`rgba(215,224,235,0.17)` dark; `rgba(10,12,16,0.18)` light) — visible as quiet precision calibration, never competing with foreground ink.
- **Scoped Placement:** Applied **only** to the top-chrome + hero architectural field (`.hero-field-shell`) and rare full-bleed structural transition seams (`.section--seam`).
- **Mandatory Suppression:** Strictly **disabled** behind long-form reading sections, `GAP-0..8` ledgers, founder bios, inline SVGs, and `@media print` layouts.

### 4.2 Grid Rails, Reading Measure & Vertical Rhythm

- **Bilateral Outer Framing Rail:** `--sieve-rail-outer: clamp(20px, 6.5vw, 96px)` aligning header brand lockup, top navigation right edge, hero content, right-rail telemetry ledger, section heads, and footer seamlessly across `320px–1440px`.
- **Inner Container Cap:** `--sieve-container-max: 1248px`.
- **Reading Column Discipline:** `--sieve-measure-prose: 64ch` (`60–68ch` hard envelope) on all paragraphs, executive leads, and ledger notes so eyes never scan overly wide horizontal lines.
- **Floating Borderless Top Chrome:** Header floats directly over the hero drafting field with transparent background and zero solid bar or drop shadow; interactive targets maintain `>= 44px` minimum height on desktop (`>= 32px` compact row on `<= 520px` mobile without crowding).

### 4.3 Plate Geometry, Indices & Status Brackets

- **Canvas Chrome (`--sieve-radius-chrome: 0px`):** Full-bleed section dividers, KPI strips, `GAP-0..8` ledger rows, and header/footer bars use strict `0px` corners.
- **Flat Plates, Controls & Brackets (`--sieve-radius-plate: 2px`, `--sieve-radius-control: 2px`):** Case-study plates (`01`/`02`), buttons, plate CTA bars, status brackets (`0px`–`2px`), and outer diagram canvases use razor-crisp architectural corners (`<= 2px`) with `1px solid` hairline rules and `--sieve-shadow-none: none`.
- **Indexed Hierarchy (`01`/`02`) & Diagonal Affordances (`↗`):** Primary programs and sections carry tabular 2-digit indices (`01`, `02`, `03`) paired with `1.35px`-stroke diagonal `↗` vector arrows for directional actions.
- **Hairline Status Brackets:** Operational states (`RESOLVED ON MAIN`, `OPEN · ENGINEERING`, `OPEN · EXTERNAL GATE`, `ACTIVE`) render as crisp `0px`–`2px` `1px solid` hairline frames (`3px 8px` padding) prefixed with a `6×6px` solid status square in semantic `--sieve-*-fg` color — never rounded `9999px` pastel bubbles.
- **Restrained Pure-CSS Motion & Focus:** Micro-transitions run at `150ms–180ms ease` on color/border/background only (`0px` transform bounce), collapsing to `0.01ms` / `0s` and `scroll-behavior: auto` under `@media (prefers-reduced-motion: reduce)`. Every interactive element renders `outline: 2px solid var(--sieve-focus); outline-offset: 3px; box-shadow: none;` on `:focus-visible`.

---

## 5. Formal Deliberate Omissions (Sieve Ban List)

Taste is enforced as strictly by what is refused as by what is built. Every Sieve surface MUST obey these negative constraints:

1. **Zero `box-shadow` blur, drop-shadow elevation, or neon glow** on cards, plates, KPI tiles, buttons, diagrams, or navigation bars. Hierarchy is achieved exclusively through surface value steps, `1px` hairlines, and `2px` top accent caps.
2. **Zero `9999px` pastel SaaS badge clusters** or pill-shaped status tags in prose, cards, or inline SVGs. Replace all rounded pills with `<= 2px` `1px`-bordered hairline status brackets.
3. **Zero nested card-inside-card stacks.** Key-value facts (`metric-pairs`, `inline-facts`) sit directly inside their parent plate separated strictly by flush `1px` horizontal hairlines — never wrapped in an inner bordered box.
4. **Zero background hero gradients, decorative stock photos, glassmorphism blur, or promotional announcement ribbons.** Atmospheric depth is limited to whisper-quiet (`<= 9%` alpha) monochrome/cobalt radial illumination on the hero field and is stripped completely in print.
5. **Zero client-side JavaScript, WebGL/canvas runtime, inline `<style>`/`style=`, off-origin CDN fonts, or third-party trackers.** All pages enforce `zero_js: true` and strict same-origin CSP (`default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'none'`).
6. **Zero unverified decorative telemetry.** Side rails and header stamps must display real snapshot telemetry (snapshot date, commit SHA, test counts, active Workers, forecast dates) verified against the committed bundle manifest — never ornamental placeholder strings.

---

## 6. Multi-Surface Standards

### 6.1 Lockup Stewardship (`sieve-lockup-color.svg` & `sieve-lockup-reverse.svg`)

- **Immutable Vector Assets:** `sites/sieve-tech/brand/sieve-lockup-color.svg` and `sites/sieve-tech/brand/sieve-lockup-reverse.svg` (aspect ratio `6421 : 820`, `viewBox="33 -751 6421 820"`) are **preserved verbatim**.
- **Signature Mark:** The `3×3` matrix `i`-dot in Sieve Cobalt (`#2457D6` color / `#7FA2FF` reverse) is the primary brand equity element and MUST NEVER be altered, re-proportioned, removed, or recolored.
- **Polarity Pairing:**
  - Light / Archival Paper (`#F5F4F0`, `#FFFFFF`, print, Pitch Deck): `sieve-lockup-color.svg` exclusively.
  - Dark / Obsidian (`#05050A`, `#0B0D12`, `og.png`): `sieve-lockup-reverse.svg` exclusively.
- **Clearspace & Sizing:** Maintain minimum clearspace equal to `1×` the cap-height of `s` on all four sides; never place inside a backing pill, colored box, or drop-shadow container. Minimum rendered width: `152px` on mobile (`<= 520px`), `184px` standard web header, `290px` on `1200×630` Open Graph plate.

### 6.2 Inline Vector Diagram Grammar (`.svg-*`)

All four data-driven inline diagrams (`src/svg/{architecture,timeline,velocity,roadmap}.ts`) inherit the exact same architectural vocabulary:
- **Zero-JS CSP Compliance:** Pure SVG presentation attributes + semantic `.svg-*` CSS classes styled exclusively from external stylesheets (`brand/sieve.css` + `src/style.css`); zero `<style>` tags, zero `style=` attributes, zero script hooks.
- **Architectural Framing:** Sharp `<= 2px` architectural corners (`rx="2"` on `.svg-canvas`, `.svg-panel`, nodes, and status brackets; `rx="0"`–`"2"` on divider strips — retiring legacy rounded `rx="12"`/`rx="11"` pill containers).
- **Chromatic Restraint:** Monochrome canvas (`--sieve-surface`), structural panels (`--sieve-bg`), hairline gridlines (`.svg-grid`, `.svg-divider`), and strong axes (`.svg-axis`) carry 90%+ of visual weight; Surgical Cobalt (`--sieve-accent`) highlights primary execution spines, connectors, and active throughput bars; semantic status hues (`--sieve-success-fg`, `--sieve-warning-fg`, `--sieve-error-fg`) mark trust boundaries, exogenous floors, and verification gates.
- **Tabular & Polarity Parity:** All axis numbers, dates, and bar counts apply `font-variant-numeric: tabular-nums`. Every `.svg-*` foreground/fill pair must verify WCAG AA contrast across Light, Dark, and `@media print` (no hardcoded `#FFFFFF` text on light fills or crushed dark-on-dark strokes).

### 6.3 Open Graph Card (`1200×630` · `brand/og.png`)

Generated deterministically via `pnpm --filter @public-sites/sieve-tech brand:og` (`sites/sieve-tech/src/brand/render-og.ts`):
- **Dimensions & Polarity:** Fixed `1200×630px` PNG on Obsidian `#05050A` canvas with `46px` architectural crosshair drafting grid (`#0C0E14` continuous hairlines, `#252A36` `+` ticks) and a crisp top `1px` Sieve Cobalt accent bar (`#7FA2FF` / `#2457D6`).
- **Verbatim Lockup:** Reads vector `<path>` geometry directly from `sites/sieve-tech/brand/sieve-lockup-reverse.svg` so the `3×3` matrix `i`-dot is pixel-identical to web surfaces.
- **Policy Parity:** Reads `og_lines` directly from `sites/sieve-tech/policy.yaml` so rendered headline and subtitle remain locked in sync with static policy checks (`"Deterministic systems and bounded-autonomy engineering"` / `"for institutional banking and direct-to-consumer commerce"`), applying mixed-voice emphasis (*bounded-autonomy* in italic editorial serif).
- **Telemetry Footer:** Right-aligned uppercase monospace index `sieve-tech.com · ZERO-JS · AUDIT-GRADE` separated by a `1px` `#1E2534` hairline.
- **Determinism & Metadata Hygiene:** Stripped of ALL EXIF, XMP, ICC, and PNG text metadata chunks (`extractImageMetadata` returns `[]`), and guaranteed byte-identical across consecutive regenerations.

### 6.4 16:9 Vector Pitch Deck Grammar (`src/deck/render.ts`)

- **Polarity & Canvas:** Warm Archival Paper (`#F5F4F0`) slide ground with `#FFFFFF` flat architectural plates (`2px` radius, `1px solid #D6D3C9`, zero `box-shadow`), `#0A0C10` primary ink, `#21262D` body prose, `#525966` metadata, and `#2457D6` Surgical Cobalt slide kickers, top plate caps, and indices.
- **Slide Chrome:** `01 / 12` tabular slide numbering top-right, hairline `1px` header/footer rules, verbatim `sieve-lockup-color.svg` on Slide 1 cover, hairline status brackets replacing rounded pill tags, and shared `.svg-*` styling across all 4 embedded vector diagrams.
- **Pagination & Integrity:** Exactly 12 `16:9` vector-searchable PDF pages (`13.333in × 7.5in`) with zero DOM overflow, zero clipping, and zero banned terms.

---

## 7. Multi-Site Adoption Boundary (`D-PS-1`)

Per `.trellis/spec/frontend/multisite-architecture.md`, sites inside this monorepo remain strictly isolated packages with zero cross-site CSS, asset, or brand leakage:

- **Canonical Reference Adopter:** `sites/sieve-tech/` owns and implements this design system across Portfolio Home (`/`), Case Study (`/case-studies/agent-workforce-commerce/`), 4 inline vector SVGs, deterministic `brand/og.png`, and the 12-slide Pitch Deck PDF.
- **Strict Isolation of `sites/sieve-banking/`:** `sites/sieve-banking/` is **100% untouched** by this design system rollout. Never import `sites/sieve-tech/brand/sieve.css` or link `sites/sieve-tech/` assets from `sites/sieve-banking/`.

### Opt-In Future Migration Checklist for `sites/sieve-banking/`

If the owner later authorizes aligning `sites/sieve-banking/` to this Brand Design System:
1. Open a dedicated task with explicit owner sign-off; keep `sites/sieve-tech/` untouched during banking adoption.
2. Copy the semantic `--sieve-*` token layer into `sites/sieve-banking/brand/sieve.css` as an isolated package asset (preserving banking-specific policy, CSP, and `showcase-bundle.v1` AC4 value/number/tier parity).
3. Verify banking confidence-tier badges (`tier-high`, `tier-medium`, `tier-low`) convert cleanly to `1px` hairline status brackets while preserving every `data-src`, `data-fmt`, `data-v`, and `tier-*` contract checked by `@public-sites/check`.
4. Re-verify full `packages/check` static checks, byte-identical determinism, and the 16-run Playwright + `axe-core` matrix (`320–1440px`, light/dark/reduced-motion) plus owner visual baseline sign-off prior to preview or apex release.
