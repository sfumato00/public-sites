---
schema: website-taste-transfer.design.v1
source_type: live_url
sources:
  - id: ref-home
    input: "local://reference-site/index.html"
    viewports: ["1440x900", "768x1024", "375x812"]
    states: ["default", "hover", "focus-visible", "scroll", "click", "reduced-motion"]
tokens:
  color:
    canvas: "#F4F1EA"
    surface: "#EAE4D7"
    ink: "#1A1917"
    ink_muted: "#5C574F"
    accent: "#8C3F2B"
    rule: "#D5CFC2"
    rule_strong: "#1A1917"
    inverse_ink: "#F4F1EA"
  typography:
    display: "\"Iowan Old Style\", \"Palatino Linotype\", \"Book Antiqua\", Georgia, serif"
    body: "\"Avenir Next\", \"Helvetica Neue\", -apple-system, \"system-ui\", sans-serif"
    mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
  geometry:
    radius_default: "0px"
    rule_width: "1px"
    quote_rule_width: "2px"
    shadow_default: "none"
    container_max_width: "1160px"
    motion_duration: "160ms"
---

# Design System Extraction — Warm Architectural Editorial Taste

## 1. Capture Scope & Coverage Limits

- **Inspected source (`Measured`):** `ref-home` (`local://reference-site/index.html`), captured in Chromium via `scripts/capture_evidence.mjs` at `deviceScaleFactor: 1` after `document.fonts.ready` and full image load (`0` broken images, `0` console/page errors, `0` horizontal overflow).
- **Viewports captured:** Desktop `1440x900` (fold + full-page), Tablet `768x1024` (fold + full-page), Mobile `375x812` (fold + full-page), plus Reduced Motion `1440x900` (`prefers-reduced-motion: reduce`).
- **Interactive states probed (`1440x900`):** `:hover` on `header nav a`, `a.cta-primary`, `a.cta-secondary`, and active `button.filter-tab`; keyboard Tab `:focus-visible` across the first 4 focusable links; `scrollTo(0, 600)` header stickiness; `click` on `button[aria-expanded]` (`button.disclosure-btn`).
- **Font condition:** System font resolution on macOS Chromium (`Iowan Old Style`, `Avenir Next`, `ui-monospace`); no third-party remote webfonts were required or loaded.
- **Explicit coverage limits (NOT inspected):**
  - Any secondary/inner or holdout pages of the reference site were intentionally left untouched and unread.
  - Ultra-narrow `320x568` viewport was not captured on the reference site.
  - Dark color scheme (`prefers-color-scheme: dark`), print stylesheet, inactive tab `:hover` transition, expanded disclosure body geometry, and exact CSS padding of inner `div` containers/figures were not directly exported by the default `capture_evidence.mjs` DOM extractor (inferred from pixel inspection of screenshots and verified in Stage 3 calibration).

---

## 2. Visual Parameters (`Measured`)

### 2.1 Palette & Usage Scope

| Role | Hex | Contrast (WCAG) | Allowed Usage Scope | Provenance (`page \| viewport \| state \| selector`) |
|---|---|---|---|---|
| Canvas | `#F4F1EA` | Baseline | Primary page background and sticky header fill | `ref-home \| 1440x900 \| default \| body, header.site-header` |
| Secondary Surface | `#EAE4D7` | `1.13:1` vs canvas (tonal shift) | Figure framing mattes, active filter tab background, secondary CTA hover background; never full-width alternating bands | `ref-home \| 1440x900 \| default, hover \| figure.hero-figure, figure.editorial-figure, button.filter-tab[aria-selected=true], a.cta-secondary:hover` |
| Primary Ink | `#1A1917` | `15.57:1` on canvas | Display headings, brand mark, primary table values, blockquote prose, secondary CTA text, primary CTA hover fill, table header bottom rule | `ref-home \| 1440x900 \| default, hover \| body, h1.hero-title, h2.section-title, td.project-name, blockquote.pull-quote, a.cta-primary:hover, th` |
| Muted Ink | `#5C574F` | `6.35:1` on canvas; `5.66:1` on surface | Nav links, hero lede, section intro, table headers, mono index codes, inactive filter tabs, figure captions | `ref-home \| 1440x900 \| default \| header nav a, p.hero-lede, p.section-intro, figcaption, th, td.code, button.filter-tab` |
| Accent | `#8C3F2B` | `6.51:1` on canvas; `5.79:1` on surface | Strictly focal: section eyebrows, primary CTA fill/border, active filter tab ink/border, blockquote left border, nav hover bottom rule, `:focus-visible` outline; never large surface fills | `ref-home \| 1440x900 \| default, hover, focus-visible \| p.eyebrow, a.cta-primary, button.filter-tab, blockquote.pull-quote, header nav a:hover, *:focus-visible` |
| Hairline Rule | `#D5CFC2` | `1.38:1` on canvas (structural divider) | Header bottom rule, full-width section dividers, table row rules, figure frame borders, secondary CTA default border | `ref-home \| 1440x900 \| default \| header.site-header, section.section, a.cta-secondary, figure.hero-figure` |
| Inverse Ink | `#F4F1EA` | `6.51:1` on accent; `15.57:1` on `#1A1917` | Text inside primary CTA and focused skip link | `ref-home \| 1440x900 \| default \| a.cta-primary, a.skip-link` |

### 2.2 Typography Scale & Wrapping

| Role | Font Stack | Size (Desktop / Tablet / Mobile) | Weight | Line-Height | Tracking | Transform | Measure & Observed Lines | Provenance (`page \| viewport \| state \| selector`) |
|---|---|---|---|---|---|---|---|---|
| Display `H1` | `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif` | `67.68px` / `40px` / `40px` | `400` | `1.06` (`71.74px` / `42.4px`) | `-0.02em` (`-1.35px` / `-0.8px`) | `none` | `565px` desktop (`3` lines, `55` chars); `334px` tablet/mobile (`3` lines) | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| h1.hero-title` |
| Section `H2` | `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif` | `37.6px` / `28px` / `28px` | `400` | `1.15` (`43.24px` / `32.2px`) | `-0.01em` (`-0.38px` / `-0.28px`) | `none` | `373–560px` desktop (`1` line); `339px` mobile (`1–2` lines) | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| h2.section-title` |
| Hero Lede | `"Avenir Next", "Helvetica Neue", -apple-system, "system-ui", sans-serif` | `17px` / `17px` / `17px` | `400` | `1.62` (`27.54px`) | `normal` | `none` | `513px` (`~52ch`, `3` lines desktop/tablet; `4` lines at `375px`) | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| p.hero-lede` |
| Body Base | `"Avenir Next", "Helvetica Neue", -apple-system, "system-ui", sans-serif` | `16px` | `400` | `1.62` (inferred from inherited `p` ratio) | `normal` | `none` | Full column width up to `552px` (`#practice`) | `ref-home \| 1440x900 \| default \| body` |
| Eyebrow | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `12px` | `400` | `1.62` (`19.44px`) | `0.14em` (`1.68px`) | `uppercase` | Single line (`01 / ...`, `02 / ...`) | `ref-home \| 1440x900, 375x812 \| default \| p.eyebrow` |
| Nav Link | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `12px` | `400` | `1.62` (`19.44px`) | `0.10em` (`1.2px`) | `uppercase` | Single line, `28px` height (`28px` desktop gap, `16px` mobile gap) | `ref-home \| 1440x900, 375x812 \| default \| header nav a` |
| Filter Tab | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `12px` | `400` | `normal` | `0.10em` (`1.2px`) | `uppercase` | Single line, `32px` height, `8px` horizontal gap (`237 - (140+89)`) | `ref-home \| 1440x900, 375x812 \| default \| button.filter-tab` |
| Table Header | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `11px` | `500` | `1.62` (`17.82px`) | `0.12em` (`1.32px`) | `uppercase` | Single line, `42px` row height | `ref-home \| 1440x900, 375x812 \| default \| table th` |
| Ledger Primary Cell | `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif` | `20px` | `400` | `1.62` (`32.4px`) | `normal` | `none` | `1` line desktop (`69px` row), `2–3` lines tablet/mobile | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| td.project-name` |
| Ledger Mono Code | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | `15px` | `400` | `1.62` (`24.3px`) | `normal` | `none` | Short alphanumeric key (`KL-19`), muted ink `#5C574F` | `ref-home \| 1440x900 \| default \| td.code` |
| Ledger Body Cell | `"Avenir Next", "Helvetica Neue", -apple-system, "system-ui", sans-serif` | `15px` | `400` | `1.62` (`24.3px`) | `normal` | `none` | Concise metadata, primary ink `#1A1917` | `ref-home \| 1440x900 \| default \| table td` |
| Pull Quote | `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif` | `22px` | `400` | `1.38` (`30.36px`) | `normal` | `none` | `552px` (`2` lines desktop; `4` lines mobile), left `#8C3F2B` border | `ref-home \| 1440x900, 375x812 \| default \| blockquote.pull-quote` |

### 2.3 Layout Grid, Rhythm & Boundaries

| Parameter | Value | Provenance (`page \| viewport \| state \| selector`) |
|---|---|---|
| Inner Content Container | `1160px` active content span (`x: 140` to `x: 1300` at `1440px`); `24px` side padding at `768px`; `18px` side padding at `375px` | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| h1.hero-title, p.eyebrow, nav.site-nav` |
| Sticky Header | `position: sticky; top: 0; height: 69px` (`1440px`/`768px`), `87px` (`375px` wrapped); `border-bottom: 1px solid #D5CFC2` | `ref-home \| 1440x900, 768x1024, 375x812 \| default, scroll \| header.site-header` |
| Section Vertical Cadence | `padding: 84px 0` (`1440px` & `768px`), `52px 0` (`375px`); full-bleed `border-bottom: 1px solid #D5CFC2` | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| section#top.section, section#works.section, section#practice.section` |
| Footer Cadence | `padding: 56px 0 72px 0`, no bottom border | `ref-home \| 1440x900, 375x812 \| default \| footer#contact.site-footer` |
| Hero Split Grid (`Inferred` from measured column widths) | `7fr : 5fr` (`644px` left column + `56px` gap + `460px` right figure column = `1160px`); collapses to 1 column at `768px` | `ref-home \| 1440x900, 768x1024 \| default \| p.eyebrow (width 644px), viewport-1440x900-fold.png` |
| Ledger Header Split (`Inferred` from measured width) | `1fr : 2fr` (`373px` title column + `40px` gap + `747px` intro column = `1160px`); stacks at `768px` | `ref-home \| 1440x900, 768x1024 \| default \| h2.section-title (width 373px), viewport-1440x900-full.png` |
| Editorial Split (`Inferred` from measured width) | `1fr : 1fr` (`552px` left prose + `56px` gap + `552px` right figure = `1160px`); stacks at `768px` | `ref-home \| 1440x900, 768x1024 \| default \| h2.section-title (width 552px), blockquote.pull-quote (width 552px)` |
| Surface Boundaries | Zero drop shadows, zero rounded corners; separation via full-width `1px solid #D5CFC2` section hairlines and `1px` framed `#EAE4D7` figure mattes | `ref-home \| 1440x900 \| default \| omissions telemetry` |

---

## 3. Design Laws (`Inferred`)

1. **Law of Unboxed Continuity (Left-Axis Spine)**
   - **Rule:** Never enclose prose, heroes, tables, or pricing/tier content inside floating white cards. Anchor every section's eyebrow, heading, control bar, and ledger edge to a single strict left alignment axis (`x = 140px` at `1440px`), separating regions with generous vertical whitespace (`84px` desktop / `52px` mobile) and full-bleed `1px solid #D5CFC2` hairline rules.
   - **Evidence:** `section#top.section`, `section#works.section`, `section#practice.section`, `footer#contact.site-footer` all align their leftmost text at `x = 140px` (`1440x900`), `24px` (`768x1024`), and `18px` (`375x812`) with `border-bottom: 1px solid #D5CFC2` and zero card wrappers.
   - **Holding Condition:** Holds across hero, index/table, narrative, and footer sections at all breakpoints.
   - **Exceptions:** Graphical figures (`figure.hero-figure`, `figure.editorial-figure`) and active filter tabs use a framed `#EAE4D7` matte with `1px` border to visually ground drawings/diagrams against the `#F4F1EA` canvas.

2. **Law of Tri-Voice Typographic Separation**
   - **Rule:** Separate editorial authority, readable explanation, and structural chrome strictly by typeface rather than bold weight: **Regular (`400`) Serif** exclusively for display headings (`H1`, `H2`), featured row titles (`td.project-name`), and pull quotes; **Regular (`400`) Humanist Sans** for lede and explanatory prose; **Uppercase Tracked Monospace (`11–12px`, `0.10–0.14em` tracking)** for every navigational, numeric-index, eyebrow, button, tab, table-header, and caption role.
   - **Evidence:** `h1.hero-title` (`67.68px`, weight `400`), `h2.section-title` (`37.6px`, weight `400`), `td.project-name` (`20px`, weight `400`), `blockquote.pull-quote` (`22px`, weight `400`); `p.hero-lede` (`17px` sans); `p.eyebrow`, `header nav a`, `button.filter-tab`, `table th` (all uppercase tracked monospace).
   - **Holding Condition:** Holds whenever headings are declarative and metadata is terse.
   - **Exceptions:** Table headers (`th`) step up slightly to `font-weight: 500` at `11px` to preserve crisp legibility above data rows.

3. **Law of Numbered Architectural Cadence (`01 / ...`)**
   - **Rule:** Introduce every major band with a single-line uppercase monospace eyebrow in accent ink (`#8C3F2B`, `12px`, `0.14em` tracking) pairing an index number (`01 /`, `02 /`, `03 /`, `04 /`) with a terse domain classification, seated directly above the serif heading.
   - **Evidence:** `p.eyebrow` across `#top` (`01 / ...`), `#works` (`02 / ...`), `#practice` (`03 / ...`), and `#contact` (`04 / ...`) observed in `viewport-1440x900-full.png` and `evidence.json`.
   - **Holding Condition:** Holds for top-level page landmarks and inner-page intro sections.
   - **Exceptions:** Omit section numbering inside dense nested sub-components (e.g., individual tier columns or disclosure interiors) to avoid index clutter.

4. **Law of Surgical Accent Economy**
   - **Rule:** Restrict terracotta accent `#8C3F2B` to small, high-signal focal elements (~`< 5%` of viewport area): eyebrows, the single primary CTA per view, active filter indicator, blockquote left border, nav hover underline, and keyboard `:focus-visible` ring. Secondary actions remain neutral hairline outlines (`#D5CFC2` -> `#1A1917` on hover).
   - **Evidence:** `palette.background` shows only `1` element (`a.cta-primary`) filled with `#8C3F2B`; `palette.ink` shows `5` elements (`p.eyebrow`, active `button.filter-tab`); `palette.border` shows `3` elements (`a.cta-primary`, active `button.filter-tab`, `blockquote.pull-quote`).
   - **Holding Condition:** Holds across all light parchment surfaces.
   - **Exceptions:** None for brand/chrome; data visualizations or technical diagrams should echo the same restrained terracotta + charcoal + linen palette rather than introducing competing hues.

5. **Law of Ledger & Specification Grammar**
   - **Rule:** Format structured tables as architectural ledgers: transparent background over canvas, uppercase tracked `11px` mono `th` with a dark `1px solid #1A1917` bottom anchor rule, `1px solid #D5CFC2` row hairlines, muted mono index column on the left, serif or high-clarity primary entity column, and right-aligned tabular numeric columns on the right.
   - **Evidence:** `table th` (`border-bottom: 1px solid #1A1917`), `td.code` (`15px` mono `#5C574F`), `td.project-name` (`20px` serif `#1A1917`), right-aligned `AREA (SQM)` and `YEAR` columns in `viewport-1440x900-full.png`.
   - **Holding Condition:** Holds on desktop and tablet (`>= 768px`) and inside horizontally scrollable containers (`overflow-x: auto`) on narrow viewports.
   - **Exceptions:** On dense 6-column technical benchmark tables at `375px`/`320px`, wrap in a cleanly indicated horizontal scroll container (or compact padding) so columns never clip outside the viewport or crush words into unreadable 1-word vertical stacks.

6. **Law of Asymmetric Split -> Left-Aligned Single Column Collapse**
   - **Rule:** Use purposeful desktop asymmetries (`7fr:5fr` hero, `1fr:2fr` ledger intro, `1fr:1fr` narrative + figure) aligned to the top/center baseline; at tablet/mobile (`<= 900px` / `<= 768px`), collapse cleanly into a single left-aligned stack preserving DOM reading order (eyebrow -> heading -> copy -> actions -> figure).
   - **Evidence:** `viewport-1440x900-full.png` vs `viewport-768x1024-fold.png` vs `viewport-375x812-full.png` (`section#top` height increases from `612px` to `1075px` at `768px` as figure drops beneath CTAs).
   - **Holding Condition:** Holds when the figure is self-contained and readable at full column width.
   - **Exceptions:** Header remains horizontal at `768px` and wraps cleanly onto two left-aligned rows at `375px` (note: reference had a `0px` left-offset quirk on mobile `nav.site-nav`; target must keep header padding aligned with body container gutters).

---

## 4. Imagery, Graphics & Motion Direction

- **Figure Framing (`Measured` / `Inferred` from screenshots):** Technical drawings/diagrams sit inside a sharp `0px`-radius matte (`background: #EAE4D7`, `border: 1px solid #D5CFC2`) with generous internal padding around the crisp `16:10`–`16:9` graphic, followed by a `1px solid #D5CFC2` horizontal rule separating the graphic from a bottom `figcaption` in uppercase tracked `12px` monospace (`FIG. 01 — ...`, `#5C574F`).
- **Graphic Palette Harmony:** Architectural elevation and plan SVGs in the reference use the exact same warm limestone, charcoal, taupe, and terracotta accent palette as the page chrome, so visuals feel printed onto the same paper stock rather than pasted from another app.
- **Motion Character (`Measured`):** Crisp, restrained `160ms` transitions (`transitionDuration: 0.16s`) strictly on `color`, `background-color`, and `border-color` — no scale bounces, no transform lifts, no scroll parallax, no entrance fades.
  - `header nav a:hover`: ink `#5C574F -> #1A1917`, bottom border `transparent -> #8C3F2B`.
  - `a.cta-primary:hover`: fill & border `#8C3F2B -> #1A1917`, ink remains `#F4F1EA`.
  - `a.cta-secondary:hover`: background `transparent -> #EAE4D7`, border `#D5CFC2 -> #1A1917`.
- **Keyboard Focus (`Measured`):** Consistent `outline: 2px solid #8C3F2B; outline-offset: 3px; box-shadow: none` across all `:focus-visible` controls.
- **Reduced Motion (`Measured`):** Under `@media (prefers-reduced-motion: reduce)`, all sampled elements clamp `transition-duration` and `animation-duration` to `0.01ms` (`1e-05s`).

---

## 5. Deliberate Omissions (Negative Constraints)

Backed by `evidence.json` (`omissions` telemetry across all 3 viewports) and full-page screenshot inspection:

| Omitted Pattern | Telemetry / Evidence | Classification for Target |
|---|---|---|
| Box shadows (`box-shadow: none` everywhere) | `zeroBoxShadows: true`, `nonNoneShadowSamples: []` across `1440`, `768`, `375` | **Hard Invariant** |
| Border radii (`border-radius: 0px` everywhere, including buttons, tabs, figures, badges) | `zeroBorderRadius: true`, `nonZeroRadiusSamples: []` across `1440`, `768`, `375` | **Hard Invariant** |
| Background gradients (`linear-gradient` / `radial-gradient`) | `zeroGradients: true`, `gradientSamples: []` across `1440`, `768`, `375` | **Hard Invariant** |
| Floating white card wrappers around hero, tables, or content blocks | `viewport-1440x900-full.png` — canvas `#F4F1EA` runs uninterrupted behind text and tables | **Hard Invariant** |
| Rounded pill badges (`border-radius: 999px`) and pill buttons | Replaced by unboxed uppercase mono eyebrows (`01 / ...`) and sharp rectangular mono controls | **Hard Invariant** |
| Bold (`600–800`) display typography | `h1`, `h2`, `blockquote`, `td.project-name` all measured at `font-weight: 400` | **Hard Invariant** (display headings); **Adaptable** (inline `<strong>` price/brand emphasis) |
| Second brand accent color or saturated cool blue fills | Only 1 chromatic accent (`#8C3F2B`) across entire DOM | **Hard Invariant** (Faithful/Adapted); **Adaptable** (Evolved may introduce a subtle secondary semantic ink if strictly restrained) |
| Icon-cluttered navigation or multi-column footer mega-menus | Clean 3-link header nav, single-row two-column footer | **Adaptable** (preserve all 4 Helios Telemetry nav links and 3 footer links cleanly) |
| Centered hero or centered multi-card grids | Strict left alignment throughout | **Hard Invariant** |

---

## 6. Unknowns & Evidence Gaps (`Unknown`)

- **Inner / Holdout Page Grammar (`Unknown`):** No secondary reference pages (e.g., individual project detail page, long-form article, or pricing sheet) were inspected; inner-page templates and multi-column card/tier alternatives remain unverified against any holdout page.
- **Ultra-Narrow `320px` Behavior (`Unknown`):** Reference was captured down to `375px`, not `320px`; mobile table wrapping at `375px` already compressed `Kamakura Timber Pavilion` into 3 lines (`width: 107px`) and clipped columns visually to 4 visible columns inside the scroll container—narrow `320px` ergonomics must be engineered explicitly for Helios Telemetry.
- **Inactive Filter Tab Hover & Expanded Disclosure Styling (`Unknown`):** Default `capture_evidence.mjs` hovered the already-active `All (4)` tab (`changedProps: []`) and recorded `aria-expanded` toggle on `button.disclosure-btn` without capturing a post-click screenshot of the expanded panel's border/background treatment.
- **Exact Unmeasured Sub-Element Geometry (`Unknown` pre-calibration):** `a.brand-mark` font-size/tracking, `a.cta-primary`/`a.cta-secondary` exact padding and font-size, `figure` internal padding, `figcaption` exact font-size/padding, and `blockquote.pull-quote` exact `border-left-width` and `padding-left` were not listed in `evidence.json`'s `typography` array (which slices top 3 matches per role) and will be verified via Stage 3 calibration (`v1 -> v2`).
- **Dark Mode & Print Media (`Unknown`):** No dark-mode palette or `@media print` rules were observed.
- **Cross-OS Font Licensing / Rendering (`Unknown`):** `Iowan Old Style` and `Avenir Next` are macOS system fonts; Windows/Linux browsers fall back to `Palatino Linotype` / `Georgia` and `Helvetica Neue` / `system-ui`, which have slightly different x-heights and character widths.

---

## 7. Target Token Mapping (`Target Decision`)

Reusable CSS custom properties are written in `tokens.css` using semantic `--htt-*` (Helios Telemetry Transfer) tokens mapped directly from verified reference parameters, with explicit `Target Decision` adjustments for Helios Telemetry's domain and copy:

1. **Fluid `H1` Clamping for Dense Technical Headlines (`Target Decision`):** Reference `H1` is `55` chars (`67.68px` at `1440px`, `3` lines). Helios Telemetry's real `H1` is `112` chars (`"Deterministic tail-based trace sampling across multi-region edge collectors without losing p99 latency outliers"`). At `67.68px`, `112` chars would wrap to `6–7` lines and shatter above-the-fold balance. Target `H1` clamps at `clamp(2rem, 3.2vw, 3.125rem)` (`32px` to `50px`) with `line-height: 1.12` and `max-width: 22ch` so it stays editorial, authoritative, and `3–4` balanced lines at `1440px`.
2. **Header Gutter Alignment on Mobile (`Target Decision`):** Fix the reference's `375px` mobile nav `x: 0` alignment quirk so Helios Telemetry's logo and 4 nav links share the exact container gutter (`18px` at `375px`, `16px` at `320px`) with `min-width: 0` and clean wrap spacing.
3. **Interactive Control Border Contrast (`Target Decision`):** Retain `#D5CFC2` for decorative section/table hairlines (`--htt-rule`), and add `--htt-rule-control: #B8B0A0` (and `#1A1917` on hover / `#8C3F2B` on active) as an optional adapted control border token so secondary buttons and disclosure toggles remain unmistakable affordances without adding shadows or rounded corners.
4. **Owned Technical SVG Harmonization (`Target Decision`):** Restyle Helios Telemetry's own `assets/pipeline-diagram.svg` onto the `#F4F1EA` / `#EAE4D7` / `#1A1917` / `#5C574F` / `#8C3F2B` palette while keeping 100% of its OTLP/gRPC collector, hash-ring, and sink topology intact.
5. **Tabular Numerals & Overflow Protection (`Target Decision`):** Apply `font-variant-numeric: tabular-nums` to all benchmark metrics and tier pricing, wrap the 6-column benchmark ledger in an accessible `.table-scroll` container (`overflow-x: auto; -webkit-overflow-scrolling: touch`) with `white-space: nowrap` on numeric cells so narrow `375px`/`320px` viewports maintain `scrollWidth <= clientWidth` on `documentElement`.
6. **Three-Tier Architectural Grid (`Target Decision`):** Reference lacks a 3-tier pricing section; Helios Telemetry's `Deployment Tiers` will reject shadowed rounded cards and instead use a hairline-divided architectural 3-column specification grid (`border-top` / `border-bottom` / column hairline rules, serif tier names, mono capacity metadata, tabular pricing) that collapses cleanly to 1 column on mobile.

---

## 8. Validated Adjustments (Post-Calibration)

After Stage 3 isolated partial-clone calibration (`v1: 15.09% -> v2: 6.31%` mismatch; Band 3 dropped `23.69% -> 1.57%`), the following previously `Unknown` / estimated sub-element measurements were confirmed directly in Chromium (`ref-home | 1440x900 | default`) and back-propagated into `tokens.css`:

- **Container Shell (`Measured`):** `.container` uses `max-width: 1240px; padding: 0 40px` on desktop (`1160px` active content span), collapsing to `24px` tablet and `18px` mobile gutters.
- **Hero Grid Vertical Alignment (`Measured`):** `.hero-grid` uses `align-items: end` (`grid-template-columns: 644px 460px`, `gap: 56px`), anchoring the right-hand figure bottom (`y: 596px`) flush with the primary/secondary CTA baseline rather than top-aligning with the eyebrow.
- **Display `H1` Measure (`Measured`):** `.hero-title` uses `max-width: 16ch` (`564.6px` at `67.68px` in `Iowan Old Style`) with `margin-bottom: 28px`; `.eyebrow` uses `margin-bottom: 18px`; `.hero-lede` uses `margin-bottom: 32px` (`max-width: 52ch`).
- **Brand Mark (`Measured`):** `.brand-mark` uses `12px` mono, `font-weight: 500`, `letter-spacing: 0.14em` (`1.68px`), `line-height: 1.62`.
- **CTA Controls (`Measured`):** `.cta-row` uses `gap: 20px`; `.cta-primary` uses `padding: 13px 24px`, `12px` mono, `letter-spacing: 0.12em`; `.cta-secondary` uses `padding: 13px 20px`, `12px` mono, `letter-spacing: 0.12em`.
- **Figure Framing (`Measured`):** `.hero-figure` has `padding: 0; border: 1px solid #D5CFC2; background: #EAE4D7`, hosting a flush `3:2` graphic with its own warm matte margin, and `figcaption` uses `padding: 12px 16px; font-size: 11px; letter-spacing: 0.08em; border-top: 1px solid #D5CFC2`.

## 9. Validated Adjustments (Post-Review)

After Stage 5 multi-viewport visual review of `migrated-target/` across `1440x900`, `375x812`, and `320x568`:

- **Interactive Control Border Token (`Target Decision` — Verified):** Upgraded `--htt-rule-control` from `#B8B0A0` (`1.91:1`) to `#857E72` (`3.56:1` against `#F4F1EA`), passing WCAG 1.4.11 non-text UI boundary contrast while remaining visually harmonious with `#5C574F` muted ink.
- **Mobile Container-Header Cascade Guardrail (`Target Decision` — Verified):** Confirmed that applying vertical padding via `padding-block: 12px` (rather than shorthand `padding: 12px 0`) when `.container` and `.nav-row` share one element prevents zeroing horizontal mobile gutters (resolving the `x = 0` mobile nav offset also present in the reference fixture).
- **Two-Tier Hero Plate for Wide Technical Schematics (`Target Decision` — Verified):** Validated that a `6.2fr : 5.8fr` hero header band seated above a full-measure `#EAE4D7`-matted diagram plate keeps both CTAs on one horizontal line and renders a `960x540` 3-stage systems schematic legibly above the `1440x900` fold without violating any reference negative constraint.


