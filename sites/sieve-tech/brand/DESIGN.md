---
schema: website-taste-transfer.design.v1
source_type: calibrated_brand_spec
captured_at: "2026-12-20T01:26:39Z"
sources:
  - id: ref-monochrome-classic
    input: "external monochrome editorial reference (classic navigation state)"
    viewports: ["1440x900", "768x1024", "375x812"]
    states: ["default", "hover", "focus-visible", "scroll", "reduced-motion"]
  - id: ref-monochrome-chooser
    input: "external monochrome editorial reference (binary chooser state)"
    viewports: ["1440x900", "768x1024", "375x812"]
    states: ["default", "hover", "focus-visible", "scroll", "reduced-motion"]
  - id: sieve-production-surfaces
    input: "sites/sieve-tech/ (Portfolio Home, Agent-Workforce Case Study, 4 Inline SVGs, OG Plate, 12-Slide Pitch Deck)"
    viewports: ["1440x900", "768x1024", "375x812", "320x568"]
    states: ["light", "dark", "focus-visible", "reduced-motion", "print"]
calibration:
  convergence_verified: true
  v1_mismatch_ratio: 0.107346
  v2_mismatch_ratio: 0.104363
  v1_mean_abs_channel_delta: 16.70
  v2_mean_abs_channel_delta: 14.29
  core_bands_mismatch_drop_pct: -21.6
  core_bands_channel_delta_drop_pct: -42.2
tokens:
  color:
    dark_canvas: "#05050A"
    dark_surface: "#0B0D12"
    dark_surface_recessed: "#11151F"
    dark_ink_peak: "#FFFFFF"
    dark_ink_strong: "#FAFAFA"
    dark_ink_body: "#E6E4DD"
    dark_ink_muted: "#A7B0BF"
    dark_accent: "#7FA2FF"
    dark_border: "#1E2534"
    dark_border_strong: "rgba(217, 224, 234, 0.44)"
    light_canvas: "#F5F4F0"
    light_surface: "#FFFFFF"
    light_surface_recessed: "#ECEAE3"
    light_ink_peak: "#07090D"
    light_ink_strong: "#0A0C10"
    light_ink_body: "#21262D"
    light_ink_muted: "#525966"
    light_accent: "#2457D6"
    light_border: "#D6D3C9"
    light_border_strong: "#5C6470"
    accent_mode: "achromatic-luminance-with-surgical-cobalt"
    accent_pixel_budget: "<5%"
  typography:
    display: "\"Helvetica Neue\", Inter, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, sans-serif"
    editorial: "Didot, \"Bodoni 72\", \"Iowan Old Style\", \"Playfair Display\", Georgia, serif"
    condensed: "\"Arial Narrow\", \"Roboto Condensed\", \"Liberation Sans Narrow\", \"Helvetica Neue\", Arial, sans-serif"
    body: "\"Helvetica Neue\", Inter, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Helvetica, Arial, \"PingFang SC\", \"Noto Sans SC\", sans-serif"
    mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, \"Liberation Mono\", monospace"
  geometry:
    radius_chrome: "0px"
    radius_plate: "2px"
    radius_control: "2px"
    rule_width: "1px"
    grid_pitch: "46px"
    outer_margin_rail: "clamp(20px, 6.5vw, 96px)"
    container_max: "1248px"
    prose_measure: "64ch"
    shadow_default: "none"
  motion:
    ui_transition: "150ms-180ms ease"
    reduced_motion_transition: "0.01ms"
    reduced_motion_animation: "0s"
---

# Sieve Technology — Brand Design & Calibration Token Specification

> **Ownership & Provenance Notice:** This specification is 100% Sieve Technology owned. Every visual parameter, generalized design law, negative constraint, and evidence boundary below was derived through empirical calibration against an **external monochrome editorial reference**, validated via isolated partial-clone convergence (`v1 -> v2`), verified on a three-direction visual canvas (`02 · Adapted` + Option A typography ratified `2026-12-19`), and locked into `sites/sieve-tech/brand/sieve.css` and `.trellis/spec/brand/sieve-design-system.md`. Zero third-party copy, brand marks, shaders, proprietary fonts, or copyrighted assets are included or copied.

---

## 1. Calibration Scope & Coverage Limits

### Verified Measurement Passes (`Measured`)

| Source ID | Scope | Viewports | Verified States | Runtime & Hygiene Condition |
|---|---|---|---|---|
| `ref-monochrome-classic` | External monochrome editorial reference — primary dark spatial canvas | `1440x900`, `768x1024`, `375x812` | `default`, `:hover`, `:focus-visible`, `scroll`, `prefers-reduced-motion: reduce` | Headless/CDP Chromium computed-style & pixel-level sampling; `0` horizontal overflow across all 3 viewports |
| `ref-monochrome-chooser` | External monochrome editorial reference — binary indexed decision overlay (`01` / `02`) | `1440x900`, `768x1024`, `375x812` | `default`, `:hover`, `:focus-visible`, `scroll`, `prefers-reduced-motion: reduce` | Pixel verification of `46px` crosshair grid geometry, `1px` border hierarchy, scrim attenuation, and specular inner rim |
| `sieve-production-surfaces` | `sites/sieve-tech/` Portfolio Home, Agent-Workforce Case Study, 4 Inline Vector SVGs, deterministic `brand/og.png`, and 12-slide 16:9 Vector Pitch Deck | `1440x900`, `768x1024`, `375x812`, `320x568` | `light`, `dark`, `:focus-visible`, `prefers-reduced-motion: reduce`, `@media print` | Zero-JS strict CSP (`default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'none'`); `0` `@axe-core/playwright` violations; `0` overflow; byte-identical deterministic `dist/` |

### Explicit Coverage Limits (`Unknown` Boundaries)

1. **Interactive WebGL/Shader Runtimes Excluded:** Any live WebGL/GLSL canvas particle loops or camera-driven navigation patterns observed in the external monochrome editorial reference are intentionally **dropped** under Sieve's strict Zero-JS CSP (`zero_js: true`). Only the transferable visual grammar (achromatic luminance hierarchy, drafting substrate, hairline precision, mixed typographic voice) is retained.
2. **Dark-Only Reference Polarity:** The external monochrome editorial reference operated solely in obsidian dark polarity on a single viewport-locked stage (`scrollY: 0`). Light polarity (`#F5F4F0` Warm Archival Paper), multi-section editorial vertical cadence, dense engineering ledgers (`GAP-0..8`, `T1–T13`), narrow `320px` mobile resilience, and `@media print` / 16:9 PDF deck pagination were explicitly logged as `Unknown` and resolved through Sieve's `Target Decision` synthesis below.

---

## 2. Calibrated Visual Parameters (`Measured` & `Target Decision`)

### 2.1 Dual-Polarity Palette & Contrast Discipline

Hierarchy is carried primarily through strict luminance contrast and `1px` structural hairlines. **Surgical Sieve Cobalt** (`#7FA2FF` dark / `#2457D6` light) is strictly rationed to `< 5%` of rendered viewport pixels for interactive links, active section/plate indices (`01`, `02`), `:focus-visible` outlines, featured plate top caps, and focal SVG execution spines.

| Semantic Token (`--sieve-*`) | Calibrated Reference Anchor (`Measured`) | Dark Polarity — Obsidian (`Target Decision`) | Light Polarity — Archival Paper (`Target Decision`) | Verified Contrast & Usage Scope |
|---|---|---|---|---|
| `--sieve-bg` | `#05050A` obsidian canvas (`Measured`) | `#05050A` | `#F5F4F0` | Primary document ground (`L = 0.0017` dark / `0.903` light) |
| `--sieve-surface` | `#0A0B0D` monolith plane (`Measured`) | `#0B0D12` | `#FFFFFF` | Flat `2px` architectural plate & SVG canvas; zero `box-shadow` |
| `--sieve-surface-2` | Recessed specular tonal step (`Measured`) | `#11151F` | `#ECEAE3` | Recessed ledger headers, inline `<code>`, quiet metric strips |
| `--sieve-ink-peak` | `#FFFFFF` focal vector peak (`Measured`) | `#FFFFFF` | `#07090D` | `h1`/`h2` display headings, KPI headline values (`20.36:1` dark / `18.30:1` light) |
| `--sieve-text` | `#FAFAFA` primary focal ink (`Measured`) | `#FAFAFA` | `#0A0C10` | Primary navigation, plate titles, table values (`19.49:1` dark / `17.78:1` light) |
| `--sieve-ink-body` | `#EAE7DF` warm off-white body (`Measured`) | `#E6E4DD` | `#21262D` | Long-form engineering prose; prevents dark-ground halation (`15.99:1` / `13.83:1`) |
| `--sieve-text-muted` | `#B9B9BD` secondary footnote (`Measured`) | `#A7B0BF` | `#525966` | Captions, metadata keys, telemetry footnotes (`9.30:1` dark / `6.40:1` light) |
| `--sieve-border` | `#0C0C0C` / `rgba(255,255,255,0.133)` (`Measured`) | `#1E2534` | `#D6D3C9` | `1px` architectural section dividers, ledger rows, diagram gridlines |
| `--sieve-border-strong` | `rgba(217,224,234,0.44)` (`Measured`) | `rgba(217, 224, 234, 0.44)` | `#5C6470` | Interactive control frames & SVG axes (`>= 3.49:1` WCAG AA UI boundary) |
| `--sieve-accent` | Achromatic `#FFFFFF` focal cue (`Measured`) | `#7FA2FF` | `#2457D6` | Surgical Cobalt (`< 5%` area): links, `01`/`02` indices, focal SVG bars (`8.25:1` / `5.60:1`) |
| `--sieve-focus` | `1px solid #FFFFFF` crisp focus ring (`Measured`) | `#7FA2FF` (`2px solid`, `offset: 3px`) | `#2457D6` (`2px solid`, `offset: 3px`) | WCAG 2.2 keyboard `:focus-visible` across 100% of interactive controls |
| `--sieve-grid-line` / `--sieve-grid-crosshair` | `~5.1vh` square `1px` grid + `13x13px` `+` ticks (`Measured`) | `rgba(215,224,235,0.055)` / `0.17` | `rgba(10,12,16,0.055)` / `0.18` | Scoped strictly to hero architectural field & structural seams; disabled behind prose & print |
| `--sieve-{success,warning,error,info}-*` | `Unknown` (absent in reference) | WCAG AA dark semantic bracket pair | WCAG AA light semantic bracket pair | `1px` hairline status brackets (`6x6px` solid status square); zero rounded pastel pills |

### 2.2 Mixed-Voice Typography & Option A Font Delivery (`Target Decision`)

| Voice | Token | Weight / Style / Tracking | Scale & Measure | Assigned Content Roles |
|---|---|---|---|---|
| **Display Grotesque** | `--sieve-font-display` | `600 normal`, `-0.03em` to `-0.02em`, `1.09–1.14` leading, `text-wrap: balance` | H1 `clamp(2.15rem, 4.15vw, 3.85rem)` · H2 `clamp(1.75rem, 2.9vw, 2.65rem)` · H3 `clamp(1.3rem, 1.8vw, 1.6rem)` | Hero headlines, section titles, case-study titles, KPI headline values |
| **Editorial Serif Italic** | `--sieve-font-editorial` | `400 italic`, `-0.015em` tracking | Matches surrounding H1/H2 size; editorial contact `clamp(1.55rem, 2.9vw, 2.4rem)` | Surgical `<em>` emphasis inside H1/H2 (1–3 pivotal words) and primary contact address |
| **Condensed Utility / Nav** | `--sieve-font-condensed` | `700 italic uppercase`, `+0.03em` to `+0.05em` tracking | Nav `clamp(13px, 1.08vw, 15.5px)` (mobile floor `11.5px`) · CTAs `14px` | Floating borderless top navigation, action buttons, plate CTA bars, deck slide kickers |
| **Body Neo-Grotesque** | `--sieve-font-body` | `400` / `500 normal`, `1.58–1.64` leading | `16px` base · Lead `clamp(1.05rem, 1.3vw, 1.2rem)` · `max-width: 64ch` | Executive summaries, technical prose, founder biographies, GAP ledger notes |
| **Tabular Monospace** | `--sieve-font-mono` | `400` / `600 normal`, `font-variant-numeric: tabular-nums` | `10.5px–13px`, uppercase `+0.06em` to `+0.12em` | `01`/`02` indices, snapshot stamps, right-rail telemetry, `GAP-0..8`, `T1–T13`, SVG axes |

- **Zero-CSP-Diff Delivery (`Option A`):** Uses metric-matched cross-OS CSS font stacks (`0 KB` font payload, unchanged Zero-JS CSP, zero external font CDNs). Layouts are verified to tolerate `±8%` fallback glyph-width variation across macOS and headless Linux CI with `0` horizontal overflow from `320px` to `1440px`.

### 2.3 Structural Grid & Responsive Proportions (`Measured` -> `Target Decision`)

| Structural Dimension | Calibrated Reference (`Measured`) | Sieve Target Specification (`Target Decision`) |
|---|---|---|
| **Bilateral Outer Framing Rail** | `~6.8vw` (`98px` @ 1440, `52px` @ 768, `26px` @ 375) | `--sieve-rail-outer: clamp(20px, 6.5vw, 96px)` aligning lockup, nav, hero, right-rail ledger, and footer |
| **Inner Content Container** | `1244px` span @ `1440px` | `--sieve-container-max: 1248px` with `64ch` prose measure cap |
| **Crosshair Drafting Grid Pitch** | `~5.1vh` square (`45.8px` @ 1440x900) with `13x13px` `+` ticks | Fixed `--sieve-grid-pitch: 46px` pure-CSS SVG data-URI tile (avoids `vh` stretch in tall full-page renders) |
| **Top Header Chrome** | Transparent floating flex header (`>= 44px` touch height, `0px` radius, no bar) | Floating borderless header over `.hero-field-shell`; clean 2-row responsive wrap below `520px` |
| **Plate & Control Geometry** | `0px` main canvas; rare modal cards differentiated by `1px` border luminance | `--sieve-radius-chrome: 0px`, `--sieve-radius-plate: 2px`, `--sieve-radius-control: 2px`, `--sieve-shadow-none: none` |

---

## 3. Generalized Design Laws (`Inferred`)

1. **Law 1 — Achromatic Luminance Ladder Over Chromatic Brand Fill (`Inferred`):** Communicate visual hierarchy through disciplined luminance steps on obsidian dark (`#05050A`) or archival light (`#F5F4F0`) grounds; reserve Surgical Sieve Cobalt strictly as `< 5%` functional micro-signaling, never large promotional fills.
2. **Law 2 — Bilateral Framing Rail vs Display Focal Authority (`Inferred`):** Align all navigation, brand lockups, metadata rails, section headers, and footers cleanly to symmetric outer rails (`clamp(20px, 6.5vw, 96px)`) so figure-to-frame proportions feel engineered rather than boxed.
3. **Law 3 — Floating, Borderless Top Chrome With Dual Typographic Voice (`Inferred`):** Float top navigation directly over the drafting field without opaque navbar slabs, pill buttons, or heavy bottom shadows, separating primary route links (condensed bold italic uppercase) from secondary telemetry metadata (tabular monospace).
4. **Law 4 — Display-to-Metadata Scale Contrast & Voice Collision (`Inferred`):** Create institutional authority by pairing tight grotesque display headings (`-0.028em` tracking) with surgical italic editorial serif `<em>` inflection (1–3 pivotal words) against crisp `10.5px–13px` tabular monospace labels.
5. **Law 5 — Scoped Whisper-Quiet Drafting Substrate (`Inferred`):** Apply the `46px` `1px` crosshair grid strictly to hero fields and structural transition seams at `5.5%` line / `17%–18%` tick opacity; strictly suppress it behind dense body copy, ledgers, inline SVGs, and `@media print`.
6. **Law 6 — Real Snapshot Telemetry Framing (`Inferred`):** Frame hero and section anchors with verified tabular metadata (snapshot date, short commit SHA, test suites, active Workers, forecast bounds) drawn directly from the SHA-256 verified bundle — never ornamental filler strings.
7. **Law 7 — Flat Shadowless Plate Economy (`Inferred`):** Enforce `0px` canvas chrome and `<= 2px` flat plates separated by `1px` hairlines and `2px` top accent caps. Never drop-shadow routine cards, KPI tiles, or nested sub-blocks.
8. **Law 8 — Indexed Plate & Diagonal Action Grammar (`Inferred`):** Anchor flagship portfolio programs and engineering pillars with tabular 2-digit indices (`01`, `02`, `03`) paired with restrained `1px` diagonal `↗` directional affordances.
9. **Law 9 — Non-Destructive Responsive Collapse (`1440 -> 768 -> 375 -> 320`) (`Inferred`):** Scale margins and display typography via `clamp()`, maintain `scrollWidth <= clientWidth` down to `320px`, and collapse dense grids cleanly to single columns below `480px` without shrinking legibility below accessible floors.
10. **Law 10 — Crisp Hairline Keyboard Focus (`Inferred`):** Render `outline: 2px solid var(--sieve-focus); outline-offset: 3px; box-shadow: none;` on `:focus-visible` across 100% of links, buttons, and interactive controls (explicitly correcting the missing modal focus outline observed in the reference).

---

## 4. Graphics, Inline Vector SVGs & Motion Direction

- **Inline Vector Diagrams (`src/svg/{architecture,timeline,velocity,roadmap}.ts`):** All 4 diagrams render as pure Zero-JS inline `<svg>` plates styled via external `.svg-*` CSS classes (`--sieve-*` tokens), `rx="2"` sharp architectural corners, `font-variant-numeric: tabular-nums`, `role="img"`, `<title>`, and `<desc>` across Light, Dark, mobile, and `@media print`.
- **Immutable Brand Lockups (`brand/sieve-lockup-{color,reverse}.svg`):** Preserved verbatim (`viewBox="33 -751 6421 820"`), keeping the `3x3` Sieve Cobalt matrix `i`-dot intact across web, deterministic metadata-free `brand/og.png` (`1200x630`), and Slide 1 of the 16:9 Pitch Deck.
- **Restrained Pure-CSS Motion:** Linear/calm `150ms–180ms ease` transitions on color/border/background only (`0px` transform bounce), collapsing to `0.01ms` / `0s` and `scroll-behavior: auto` under `@media (prefers-reduced-motion: reduce)`.

---

## 5. Deliberate Omissions (Negative Constraints)

### Hard Invariants
1. **Zero `box-shadow` elevation, blur, or neon glow** on cards, plates, KPI tiles, buttons, diagrams, or navigation chrome.
2. **Zero `9999px` pastel SaaS badge clusters**; all operational states use `<= 2px` `1px`-bordered hairline status brackets prefixed with a `6x6px` status square.
3. **Zero nested card-inside-card stacks**; internal facts sit directly on their parent plate separated by flush `1px` hairlines.
4. **Zero saturated hero gradients, glassmorphism blur, stock photography, or promotional announcement ribbons.**
5. **Zero client-side JavaScript, WebGL runtimes, inline `<style>`/`style=`, off-origin CDN fonts, or trackers** (`zero_js: true`).
6. **Zero horizontal overflow (`scrollWidth <= clientWidth`)** from `320px` through `1440px`.

---

## 6. Unknowns, Evidence Gaps & Derived Target Defaults

| # | Dimension | Provenance | Gap & Derived Sieve Target Default |
|---|---|---|---|
| 1 | **Light Color Polarity (`prefers-color-scheme: light`)** | `Unknown` | Unobserved in dark-only reference -> synthesized Warm Archival Paper (`#F5F4F0` ground, `#FFFFFF` plate, `#0A0C10` primary ink, `#21262D` body ink, `#525966` muted ink, `#D6D3C9` hairline, `#2457D6` Surgical Cobalt) passing WCAG AA across every token pair |
| 2 | **Dense Engineering Ledgers & Inline Vector Diagrams (`GAP-0..8`, `T1–T13`, 4 SVGs)** | `Unknown` | Unobserved on reference splash canvas -> full-bleed `1px` horizontal hairline rows, uppercase tabular mono headers, right-aligned numeric columns, and `--sieve-*`-tokenized inline vector SVGs |
| 3 | **Print Styles (`@media print`) & 16:9 Vector Deck Pagination** | `Unknown` | Unobserved on interactive splash canvas -> crisp archival paper/white print tokens, zero atmospheric fills, and deterministic 12-slide `13.333in x 7.5in` vector-searchable PDF export |
| 4 | **Narrow Mobile (`320x568`) & Multi-Clause Engineering Headlines** | `Unknown` | Reference captured down to `375px` with terse labels -> fluid `clamp()` display scale, `text-wrap: balance`, single-column collapse below `480px`, verified zero overflow at `320x568` |
| 5 | **Accessible `:hover` & `:focus-visible` Across All Controls** | `Unknown` | Reference lacked computed hover delta and suppressed modal button focus outlines -> quiet `150ms–180ms` border/ink transitions and mandatory `2px solid var(--sieve-focus)` (`3px` offset) on every interactive element |
| 6 | **Cross-OS Display Font Licensing & Portability** | `Unknown` | Proprietary reference webfont cannot be reused -> resolved at Gate B1 via Option A zero-CSP-diff metric-matched cross-OS CSS stacks (with optional OFL-1.1 WOFF2 Option B documented in `.trellis/spec/brand/sieve-design-system.md`) |

---

## 7. Validated Adjustments

### Post-Calibration — Stage 3 (Isolated Partial-Clone Calibration)
- **Measured Convergence (`v1 -> v2`, `Measured`):** Built a zero-JS isolated partial clone with neutral placeholder geometry (`1440x900`, zero third-party branding or proprietary fonts). Full-fold `mismatchRatio` converged **`0.107346` (`10.73%`) -> `0.104363` (`10.44%`)** and `meanAbsChannelDelta` improved **`16.70 -> 14.29`**. Across structural core Bands 0–2 (`y=0..675` — floating header chrome, crosshair grid, bilateral rails, and `01`/`02` binary plates), average mismatch dropped **`3.08% -> 2.42%` (`-21.6%`)** and mean channel delta dropped **`7.32 -> 4.23` (`-42.2%`)**.
- **Key Calibrated Refinements (`Measured`):** Confirmed `46px` crosshair grid luminance (`5.5%` hairline, `14.5%–18%` tick), flush `inset: 0` inner plate edge framing without antialiased corner clipping, cap-top glyph vertical alignment for `01`/`02` plate zones, and cross-OS condensed fallback width parity (~`2%` tolerance).

### Stage 4 Canvas Decision (`Target Decision`)
- **Owner-Ratified Direction (`2026-12-19`):** Evaluated **Faithful**, **Adapted**, and **Evolved** prototypes across 18 headless Chromium renders (`1440x900`, `375x812`, `320x568` x Light + Dark, `0` overflow, `0` `axe-core` violations). Ratified **`02 · Adapted` + Option A typography** as canonical baseline in `.trellis/spec/brand/sieve-design-system.md` and `sites/sieve-tech/brand/sieve.css`.
- **Multi-Site Isolation (`D-PS-1`, `Target Decision`):** `sites/sieve-tech/` is the canonical adopter; `sites/sieve-banking/` remains 100% isolated and untouched.

### Post-Review — Stage 5 (Multi-Surface Production Parity & Baseline Lock)
- **Full Verification Parity (`Measured`):** Confirmed across Portfolio Home, Agent-Workforce Case Study, all 4 CSS-classed inline SVGs, deterministic metadata-free `brand/og.png` (`1200x630`, `extractImageMetadata === []`), and the 12-slide `16:9` searchable Vector Pitch Deck PDF (`0` DOM overflow, `0` `axe-core` violations across `16/16` Playwright viewport/theme/reduced-motion runs, `10`-file byte-identical `verify:determinism`).
- **Full-Page Viewport-Unit Guardrail (`Inferred`):** Anchored drafting grid pitch to explicit fixed pixels (`--sieve-grid-pitch: 46px`) rather than raw `vh` units so tall scrollable pages and full-page screenshots preserve exact 1:1 square proportions.
