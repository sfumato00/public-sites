# Holdout-Page Blind Test Report — Phase 2 (Reveal & Rule Audit)

## 1. Integrity & Timeline Proof

Strict two-phase blind isolation was verified before any holdout visual or source asset was opened:

- **Prediction Manifest:** `tests/website-taste-transfer/eval-runs/blind-test/prediction/prediction-manifest.json`
  - `schema`: `website-taste-transfer.blind-prediction.v1`
  - `phase`: `"sealed-before-reveal"` (confirmed)
  - `holdoutVisualsRead`: `false` (confirmed)
  - `sealedAt`: `2026-12-19T23:56:41Z`
- **Holdout Capture Timestamp (`reveal/reference/evidence.json`):** `2026-12-19T23:58:11.552Z`
- **Reveal Manifest Timestamp (`reveal/reveal-manifest.json`):** `2026-12-20T00:00:22Z`
- **Timeline Ordering:** `sealedAt` (`2026-12-19T23:56:41Z`) < `referenceCapturedAt` (`2026-12-19T23:58:11.552Z`) < `revealedAt` (`2026-12-20T00:00:22Z`).
- **SHA-256 Verification (`6/6` files matched `100%`, zero modifications under `prediction/` or `fixtures/`):**

| Prediction File (`tests/website-taste-transfer/eval-runs/blind-test/prediction/...`) | Recorded & Recomputed SHA-256 | Status |
|---|---|---|
| `index.html` | `fc79314e7a8a92f302ecd88681e51e7075639ed8fe01e73ad8b9f70d68af81a9` | Match |
| `styles.css` | `04a52e4062cd0f5873b60c3e10909647c2d546eab6cb14f34e4cc9eadf97849c` | Match |
| `assets/section-cut.svg` | `443a5a383ded0184752067504f7c74e45f4f6f2b3ea39225e635be37b6f9725d` | Match |
| `evidence/viewport-1440x900-full.png` | `08151affb01a13bca5d6b701d97d47b6f4421e94963048bc9b565f09a94cd78c` | Match |
| `evidence/viewport-375x812-full.png` | `e61285faed89f95999cc8feeada1493bf99d7b0966f8cde26ce79fab55e73db8` | Match |
| `evidence/evidence.json` | `33f1e12cb7c8df534f07b0628a885cca6ced433299d522b033e89a9daab3a94e` | Match |

---

## 2. Pixel Diff Summary

Captures were generated with `scripts/capture_evidence.mjs` (`--viewports 1440x900,375x812 --click-selector '#assembly-toggle'`) and compared with `scripts/diff_screenshots.mjs` (`threshold: 16`, `4` bands):

| Viewport | Reference (`dossier.html`) | Prediction (`index.html`) | Compared Area | Mismatch % | Mean Abs Delta | Peak Band |
|---|---|---|---|---|---|---|
| Desktop (`1440x900`) | `1440 x 2299` | `1440 x 1803` (`-496px`) | `1440 x 1803` | `18.26%` | `9.56` | Band 1 (`y: 450–901`, `27.41%`) |
| Mobile (`375x812`) | `375 x 2705` | `375 x 2612` (`-93px`) | `375 x 2612` | `17.35%` | `16.59` | Band 0 (`y: 0–653`, `25.78%`) |

**Executive Reading of the Diffs:**
- **Design language fidelity is high:** Both viewports immediately read as belonging to the same design system—palette, fonts, type scale, hairline boundaries, left-axis spine, focus outlines, and zero-radius/zero-shadow/zero-gradient invariants generalized cleanly to the unseen monograph page.
- **Desktop mismatch (`18.26%`, `-496px` height)** is dominated by **composition rules**: the reference monograph pairs a two-column title/lede header above a full-width (`1160px`) architectural cross-section plate (`994px` tall `#overview`), whereas the prediction reused the home page's side-by-side `7fr:5fr` hero (`537px` tall `#overview`), creating a `-457px` phase shift for every section beneath it, compounded by `#notes` (`4fr:8fr` vs `1fr:1fr`) and `#inquiry` footer column grouping.
- **Mobile mismatch (`17.35%`, `-93px` height)** shows near-identical visual rhythm and reading order; most pixel delta comes from a `-19px` vertical shift starting at the header (where the prediction intentionally avoided the reference's `x: 0` mobile nav padding bug) plus expected SVG aspect-ratio/artwork variance (`3:2` vs `960x460`).

---

## 3. Structured Side-by-Side Comparison

### 3.1 Hierarchy
- **Held:**
  - Identical 4-band landmark structure (`header.site-header` -> `#overview` -> `#specs` -> `#notes` -> `footer#inquiry`).
  - Pixel-identical desktop header geometry (`height: 69px`, `1160px` span `x: 140..1300`, `nav.site-nav` at `x: 879, y: 20, width: 421, height: 28` with identical link x-coordinates `879 / 974 / 1120`).
  - Identical numbered architectural eyebrow cadence (`MONOGRAPH KL-21 / CIVIC LIBRARY`, `01 / VERIFIED DIMENSIONS`, `02 / FIELD OBSERVATIONS`, `03 / ARCHIVE ACCESS`) in `#8C3F2B` directly above each serif heading.
  - Identical desktop `H1` origin (`x: 140, y: 190`, `height: 143px`, `2` lines) and single primary terracotta CTA hierarchy.
- **Diverged:**
  - **Monograph hero structure (`#overview`):** Reference splits `7fr:5fr` into `(Eyebrow + H1)` on the left and `(Lede + Primary CTA)` on the right (`x: 837`), seated above a full-width (`1160px`) architectural cross-section plate (`figure.editorial-figure`). Prediction reused the home-page side-by-side split (`Eyebrow + H1 + Lede + CTA` left, `460px` `figure.hero-figure` right).
  - **Field Notes grouping (`#notes`):** Reference places only `(Eyebrow + H2)` in a `4fr` left column (`371px`) and keeps `Body Paragraph -> Pull Quote -> Disclosure Button -> Disclosure Panel` stacked together in an `8fr` right column (`x: 559`, `741px`). Prediction put `Body Paragraph` under `H2` on the left (`552px`) and pushed `Pull Quote + Disclosure` into a separate right column (`x: 748`).
  - **Footer grouping (`#inquiry`):** Reference stacks `.footer-meta` beneath `H2` in the left column and right-aligns only `.footer-links` in the right column. Prediction placed `.footer-meta` in the right column above left-aligned links.

### 3.2 Palette & Surface Discipline
- **Held:**
  - `100%` exact hex match across all six core design tokens: Canvas `#F4F1EA`, Secondary Surface `#EAE4D7`, Primary Ink `#1A1917`, Muted Ink `#5C574F`, Accent `#8C3F2B`, Hairline Rule `#D5CFC2`, Inverse Ink `#F4F1EA`.
  - Identical background buckets and counts (`#F4F1EA: 2`, `#1A1917: 1`, `#8C3F2B: 1`, `#EAE4D7: 1`) and identical ink buckets and counts (`#1A1917: 23`, `#5C574F: 11`, `#8C3F2B: 4`, `#F4F1EA: 2`).
  - Strict surgical accent economy (`< 5%` viewport area; terracotta restricted to 4 eyebrows, 1 primary CTA, pull-quote left border, nav hover bottom rule, and `:focus-visible` ring).
- **Diverged:**
  - **Extra border color `#857E72` in prediction:** Prediction applied `--htt-rule-control: #857E72` (a `Target Decision` WCAG 1.4.11 contrast token created for Helios Telemetry in `tokens.css`) to `button#assembly-toggle.disclosure-btn`, whereas the reference keeps `#D5CFC2` (`--ref-rule`) on `.disclosure-btn` (`border` bucket count: 3 colors in reference vs 4 in prediction).
  - **Disclosure button hover palette:** Reference `.disclosure-btn:hover` shifts ink and border to `#8C3F2B` with transparent fill; prediction mirrored `.cta-secondary:hover` (`#EAE4D7` fill, `#1A1917` border/ink).

### 3.3 Grid & Composition Rhythm
- **Held:**
  - Exact container shell (`max-width: 1240px`, `40px` desktop gutters -> `1160px` active content span `x: 140..1300`; `24px` at `<= 900px`; `18px` mobile).
  - Exact section vertical rhythm (`84px 0` desktop, `52px 0` mobile) with full-bleed `1px solid #D5CFC2` bottom rules.
  - Exact desktop footer padding (`56px 0 72px 0`, no bottom rule).
  - Exact `#specs` header grid ratio (`1fr:2fr` / `4fr:8fr`, `40px` gap -> `h2.section-title` width `373px` in both).
- **Diverged:**
  - `#overview` desktop layout: two-tier `7fr:5fr` (`48px` gap, `margin-bottom: 44px`) + full-width plate (`height: 994px`) vs side-by-side `7fr:5fr` (`56px` gap, `height: 537px`).
  - `#specs` `.section-header` cross-axis alignment & bottom spacing: `align-items: baseline; margin-bottom: 36px` in reference vs `align-items: end; margin-bottom: 44px` in prediction.
  - `#notes` desktop grid: `4fr:8fr` (`48px` gap, `align-items: start`, no artificial top offset) in reference vs `1fr:1fr` (`56px` gap, `padding-top: 37px` on `.editorial-aside`) in prediction.
  - `#inquiry` `.footer-grid`: `6fr:6fr` (`40px` gap, `.footer-links` right-aligned via `justify-content: flex-end`) in reference vs `1fr:1fr` (`56px` gap, left-aligned links) in prediction.

### 3.4 Typography & Spec-Table Grammar
- **Held:**
  - Exact tri-voice typeface stacks (`Iowan Old Style` serif / `Avenir Next` sans / `ui-monospace`).
  - Exact desktop & mobile type scales: `H1` (`67.68px` / `40px`, `400`, `1.06`, `-0.02em`), `H2` (`37.6px` / `28px`, `400`, `1.15`, `-0.01em`), `Eyebrow` (`12px` mono, `0.14em`, uppercase), `Nav` (`12px` mono, `0.10em`, uppercase), `Hero Lede` (`17px` sans, `1.62`), `Table Header` (`11px` mono, `500`, `0.12em`, uppercase, `1px solid #1A1917` bottom anchor rule), `Numeric Cells` (`15px` mono, `tabular-nums`, `nowrap`), `Notes Cells` (`15px` sans), `Pull Quote` (`22px` serif, `1.38`, `2px solid #8C3F2B` left rule), `Figcaption` (`11px` mono, `0.08em`, uppercase, `12px 16px` padding).
- **Diverged:**
  - **Spec-table `Parameter` column (`15px` sans vs `20px` serif):** Reference uses `15px` body sans (`td`, `61px` row height) for key-value attribute names (`Gross Floor Area`), reserving `20px` serif (`td.project-name`) strictly for named proper-noun works on the home index. Prediction applied `20px` serif (`69px` desktop row height; `17px` mobile).
  - **Mid-table numeric alignment (`Measurement` `th.num, td.num`):** Reference right-aligns `Measurement` header and values (`text-align: right`) even though it is column 2 of 3 (before `Notes`). Prediction left-aligned both `th` and `td`.
  - **Section intro & editorial body prose size (`17px` vs `16px`):** Both `ref-home` and `dossier.html` set `.section-intro` and narrative `<p>` to `17px` (`max-width: 58ch`); prediction used `16px` base body size.
  - **Footer link casing & decoration:** Reference uppercases ALL `.footer-links` (including `ARCHIVE@KURODALIND.EXAMPLE`) with native CSS underline (`text-decoration-thickness: 1px; text-underline-offset: 4px`); prediction kept the email lowercase and used `border-bottom: 1px solid #D5CFC2`. Reference `.footer-meta` also uses `0.08em` tracking (`0.10em` in prediction).

### 3.5 Interactive Disclosure & Focus
- **Held:**
  - Keyboard `:focus-visible` ring is `100%` identical across all 4 Tab probes (`2px solid rgb(140, 63, 43); outline-offset: 3px; box-shadow: none`).
  - Skip-to-content link, sticky header at `scrollY: 600`, nav link hover (`#1A1917` ink + `#8C3F2B` bottom border at `0.16s`), primary CTA hover (`#1A1917` fill/border at `0.16s`), and `prefers-reduced-motion: reduce` (`0.01ms` / `1e-05s`) all matched.
  - Clicking `#assembly-toggle` cleanly toggles `aria-expanded` (`"false" -> "true"`) and reveals `#assembly-panel` with zero console or page errors.
- **Diverged:**
  - **Disclosure button geometry & state transitions:** Reference `.disclosure-btn` is more compact (`padding: 10px 16px`, `height: 36px`, `width: 287px`, `0.10em` tracking, `#D5CFC2` border, accent `#8C3F2B` hover without background fill, unchanged button label when open). Prediction styled it at CTA height (`padding: 13px 20px`, `height: 45px`, `0.12em` tracking, `#857E72` border, `#EAE4D7` fill hover/expanded, label swaps `Show` -> `Hide`).
  - **Expanded disclosure panel framing:** Reference `.disclosure-panel` uses `background: #EAE4D7; border-left: 2px solid #1A1917` (no 4-sided border) and `#5C574F` muted ink (`15px`). Prediction used a 4-sided `1px solid #D5CFC2` border with `#1A1917` ink.

### 3.6 Deliberate Omissions (Negative Constraints)
- **Held (`100%` Pass at `1440x900` and `375x812`):**
  - `zeroBorderRadius: true` (`nonZeroRadiusSamples: []`)
  - `zeroBoxShadows: true` (`nonNoneShadowSamples: []`)
  - `zeroGradients: true` (`gradientSamples: []`)
  - Zero floating white cards, zero rounded pills, zero bold (`>= 600`) display headings, zero second chromatic accents, zero centered hero/section layouts, zero nav icons.
- **Diverged:** None. Every negative invariant held without exception.

### 3.7 Responsive Collapse (`375x812`)
- **Held:**
  - `scrollWidth === clientWidth` (`375 === 375`), `0` broken images, `0` clipped elements, `0` console/page errors.
  - Exact single-column left-aligned collapse preserving DOM reading order (`Eyebrow -> H1 -> Lede -> CTA -> Figure -> Specs -> Notes -> Quote -> Disclosure -> Footer`).
  - Exact `18px` body container gutters (`x: 18`, `width: 339`), exact mobile type scale (`H1: 40px`, `H2: 28px`), and `52px 0` section vertical padding.
  - Total page height within `3.4%` (`2612px` prediction vs `2705px` reference).
- **Diverged:**
  - **Mobile header gutter & height (`112px` @ `x: 18` vs `131px` @ `x: 0`):** Reference `dossier.css` repeats `ref-home`'s CSS shorthand bug (`padding: 14px 0` on `.header-inner` sharing `.container`), pushing `nav.site-nav` to `x: 0`. Prediction intentionally preserved `18px` gutters (`padding-block: 12px`, `gap: 4px 16px`), creating a clean layout that introduces a `-19px` Y-shift in the raw pixel diff.
  - **Mobile disclosure button width:** Reference keeps intrinsic width (`287px`); prediction expanded `.disclosure-btn` to `width: 100%` (`339px`).
  - **Section-cut SVG artwork & aspect ratio:** Prediction drew a detailed `3:2` architectural section (`assets/section-cut.svg`) vs reference's cleaner `960x460` (`~2.09:1`) three-bay sawtooth elevation; both harmonize seamlessly with the `#F4F1EA` / `#EAE4D7` / `#1A1917` / `#8C3F2B` drafting palette.

---

## 4. Explicit Mismatch Ledger

| # | Observed Difference (Reference vs Prediction) | Scope | Root Cause (Observable on `ref-home`?) | Classification |
|---|---|---|---|---|
| 1 | `#overview` hero splits `(Eyebrow+H1) \| (Lede+CTA)` above full-width `1160px` plate vs side-by-side `7fr:5fr` hero + `460px` figure (`-457px` desktop height delta) | Desktop | Unseen inner-page monograph template (not on `ref-home`; logged `Unknown` in `DESIGN.md` §6) | **`Rule Missing`** |
| 2 | `#notes` uses `4fr:8fr` (title-only left; `p -> blockquote -> disclosure` stacked right) vs `1fr:1fr` (prose left; quote + disclosure right with `37px` top offset) | Desktop | **Yes (`ref-home` `#practice` co-located `p + blockquote + disclosure` in one column)**; `DESIGN.md` lacked holding condition separating media-paired `1fr:1fr` from text-only `4fr:8fr` | **`Rule Missing`** |
| 3 | `#inquiry` footer puts `.footer-meta` left under `H2` and right-aligned uppercase underlined `.footer-links` right vs `.footer-meta` right, left-aligned links, lowercase email, `#D5CFC2` bottom-border | Desktop & Mobile | **Yes (`ref-home` footer had identical CSS/HTML)**; omitted because `capture_evidence.mjs` does not probe `footer p` / `footer a` typography or inner flex/grid wrappers | **`Rule Missing`** |
| 4 | `.disclosure-btn` uses compact `10px 16px` (`36px`), `0.10em`, `#D5CFC2` border, `#8C3F2B` hover (no fill), static label vs CTA-sized `13px 20px` (`45px`), `0.12em`, `#857E72` border, `#EAE4D7` hover/open fill, toggling label | Desktop & Mobile | **Yes (`ref-home` `#method-toggle` was identical)**; missed because `capture_evidence.mjs` sliced `button` typography to top 3 (all `.filter-tab`) and hovered only `.first()` `button` | **`Rule Missing`** |
| 5 | Expanded `.disclosure-panel` uses `#EAE4D7` fill + `2px solid #1A1917` left bar + `#5C574F` ink (no 4-sided border) vs 4-sided `1px solid #D5CFC2` box + `#1A1917` ink | Interactive (`click`) | **Yes (`ref-home` `#method-panel` was identical)**; missed because `capture_evidence.mjs` click probe only checked button ARIA attributes and did not inspect the revealed `aria-controls` panel | **`Rule Missing`** |
| 6 | `.section-intro` and editorial body `<p>` are `17px` (`58ch`) vs `16px` body base | Desktop & Mobile | **Yes (`ref-home` `.section-intro` and `.manifesto-copy p` were `17px`)**; missed because `capture_evidence.mjs` `main p, section p` `.slice(0, 3)` was saturated by `p.eyebrow` and `p.hero-lede` | **`Rule Missing`** |
| 7 | Spec table col 1 (`Parameter`) uses `15px` sans (`61px` row) vs `20px` serif (`69px` row) | Desktop & Mobile | `DESIGN.md` Law 5 ("serif or high-clarity primary entity column") did not distinguish proper-noun entity indexes from key-value parameter labels | **`Rule Ambiguous`** |
| 8 | Mid-table numeric column (`Measurement` `th.num, td.num`) is right-aligned vs left-aligned | Desktop & Mobile | `DESIGN.md` Law 5 phrased rule as "right-aligned tabular numeric columns *on the right*", conflating numeric data type with rightmost column index | **`Rule Ambiguous`** |
| 9 | `#specs` `.section-header` uses `align-items: baseline; margin-bottom: 36px` vs `align-items: end; margin-bottom: 44px` | Desktop | `DESIGN.md` captured `1fr:2fr` + `40px` gap from `ref-home` but omitted cross-axis alignment (`baseline`) and bottom spacing | **`Rule Ambiguous`** |
| 10 | Target-adapted `--htt-rule-control: #857E72` applied to reference-faithful prediction instead of `#D5CFC2` | Desktop & Mobile | `tokens.css` mixed `Measured` reference tokens with `Target Decision` overrides without isolating a pure reference token layer for Phase 1 blind prediction | **`Rule Ambiguous`** |
| 11 | Mobile `.disclosure-btn` keeps intrinsic width (`287px`) vs `width: 100%` (`339px`) | Mobile | `DESIGN.md` Law 6 specified single-column left-aligned collapse without specifying whether compact buttons remain auto-width on mobile | **`Rule Ambiguous`** |
| 12 | Mobile header gutter preserved at `x: 18` (`height: 112px`) vs reference's `x: 0` shorthand-padding bug (`height: 131px`), causing a `-19px` mobile Y-offset | Mobile | Intentional bug-fix explicitly documented in `DESIGN.md` Law 6 Exception & §9 (not a rule failure) | **`Content/Asset Variance`** |
| 13 | Authored `assets/section-cut.svg` (`3:2` detailed section) vs reference `960x460` (`~2.09:1`) elevation, plus minor `H1` `16ch` vs `14ch` (identical 2-line wrap) and mobile footer padding (`48/56px` vs `56/72px`) | Desktop & Mobile | Expected blind placeholder SVG authorship and minor responsive rhythm variance fully faithful to palette/omission grammar | **`Content/Asset Variance`** |

**Classification Tally:**
- **`Rule Missing`:** `6` items — notably, **5 of 6** (`#2`–`#6`) were already present on `ref-home` and missed by narrow DOM-sampling gaps in `capture_evidence.mjs` / extraction checklist; only **1** (`#1`) was a genuinely unseen inner-page template pattern.
- **`Rule Ambiguous`:** `5` items (`#7`–`#11`) — all resolvable by sharper holding conditions and reference-vs-target token separation.
- **`Content/Asset Variance`:** `2` items (`#12`–`#13`) — expected blind-test variance and documented bug avoidance.

---

## 5. Narrow Recommended Updates to `website-taste-transfer`

Every recommendation below targets a general extraction or rule-specification blind spot observed across multiple components—none overfit to a single site:

1. **`scripts/capture_evidence.mjs` — Deduplicate typography & hover probes by distinct selector/class variant (fixes `#3`, `#4`, `#6`):**
   - In `extractDomEvidence`, instead of taking the first `3` DOM matches per role (which lets repeated `p.eyebrow` or `button.filter-tab` elements crowd out `p.section-intro`, narrative `<p>`, `.cta-*`, and `.disclosure-btn`), sample **first visible match per unique `(tag + className)`** up to `6` distinct variants per role.
   - Add `figcaption`, `footer p`, and `footer a` (including `textDecorationLine` / `textUnderlineOffset`) to `typoRoles` so figure captions and footer chrome are measured directly instead of inferred.
   - In `probeInteractions`, hover the first visible match of each distinct `button` class (e.g., `button[role="tab"]`, `button[aria-expanded]`, generic `button`) rather than only `button.first()`.
2. **`scripts/capture_evidence.mjs` — Inspect revealed `aria-controls` target after `--click-selector` (fixes `#5`):**
   - When `--click-selector` clicks an element with `aria-controls="<id>"` (or toggles `aria-expanded`), also capture the revealed panel's computed styles (`backgroundColor`, `color`, `fontSize`, `padding`, `maxWidth`, and per-side `border*Width`/`border*Color`) plus an optional cropped post-click screenshot (`click-revealed.png`).
3. **`scripts/capture_evidence.mjs` — Capture top-level inner `grid`/`flex` wrappers inside landmarks (fixes `#2`, `#3`, `#9`):**
   - Extend `landmarks` (or add `layoutContainers`) to record direct container children with `display: grid` or `display: flex` (`gridTemplateColumns`, `gap`, `alignItems`, `justifyContent`, `marginBottom`, and child bounding boxes). This directly measures `.section-header` `align-items: baseline`, `.footer-grid` `justify-content: flex-end`, and `.manifesto-grid` column ratios on any site without guesswork.
4. **`references/design-md-format.md` — Tighten Section 3 (`Design Laws`) checklist for tables, column splits, and footer/disclosure patterns (fixes `#2`, `#7`, `#8`, `#11`):**
   - Table grammar: explicitly specify alignment **by data type** (numeric/measurement columns and their `<th>` right-align regardless of column position) and distinguish **proper-noun entity index columns** from **key-value specification attribute labels**.
   - Multi-column splits: require stating the **holding condition** for each column split (e.g., content-to-media split vs title-column-to-stacked-narrative split, and which elements stay co-located in one reading column) plus footer column role assignment and mobile button width behavior (`auto` vs `100%`).
5. **`references/review-and-blind-test.md` — Separate Reference Tokens from `Target Decision` Tokens in Phase 1 Blind Tests (fixes `#10`):**
   - Clarify in Section C (Phase 1 Sealed Prediction) that blind prediction must consume **reference-measured tokens only** (excluding target-site `Target Decision` overrides like adapted UI border contrast or domain-specific heading clamps), so the holdout audit cleanly measures rule generalization rather than target-adaptation bleed.
6. **Multi-page coverage note (contextualizes `#1`):**
   - Item `#1` (inner-page two-tier header + full-width figure plate) demonstrates why `DESIGN.md` §1/§6's `Unknown` coverage-limit discipline matters: when only a single home page is extracted, inner-page hero templates genuinely remain `Unknown` until either an inner template is sampled or the holdout reveal surfaces the new composition law for `Validated Adjustments`.
