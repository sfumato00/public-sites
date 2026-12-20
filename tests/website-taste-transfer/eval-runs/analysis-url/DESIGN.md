---
schema: website-taste-transfer.design.v1
source_type: live_url
sources:
  - id: ref-home
    input: "local://reference-site/index.html"
    evidence_dir: "tests/website-taste-transfer/eval-runs/analysis-url/evidence"
    extra_interaction_probes:
      - "tests/website-taste-transfer/eval-runs/analysis-url/evidence-disclosure/evidence.json"
      - "tests/website-taste-transfer/eval-runs/analysis-url/evidence-filter/evidence.json"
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
  typography:
    display: '"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif'
    body: '"Avenir Next", "Helvetica Neue", -apple-system, BlinkMacSystemFont, sans-serif'
    mono: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace'
  geometry:
    max_width: "1240px"
    inner_content_width_desktop: "1160px"
    radius_default: "0px"
    rule_width: "1px"
    quote_bar_width: "2px"
    shadow_default: "none"
  motion:
    transition_default: "160ms ease"
    reduced_motion_duration: "0.01ms"
---

# Design System Extraction — Live Local Reference Site (`live_url`)

> **Operating Mode:** Analysis-only (`live_url`). Evidence was collected from `local://reference-site/index.html` (`tests/website-taste-transfer/fixtures/reference-site`) via headless Chromium Playwright (`capture_evidence.mjs`) and stylesheet inspection. Target-site source files under `tests/website-taste-transfer/fixtures/target-site` were not modified.

---

## 1. Capture Scope & Coverage Limits

- **Inspected page:** `local://reference-site/index.html` (`title`: `"Kuroda & Lind — Spatial Practice"`, HTTP `200`, `pageErrors: []`, `brokenImages: []`, `hasHorizontalOverflow: false`, `clippedElements: []` across all three viewports).
  - *Console note:* `1440x900` recorded one `404 (Not Found)` console error from Chromium's automatic `/favicon.ico` request against the local static server (`768x1024` and `375x812` logged `0` console errors).
- **Captured viewports (`deviceScaleFactor: 1`, `document.fonts.ready` awaited):**
  - Desktop `1440x900` (`evidence/viewport-1440x900-fold.png`, `evidence/viewport-1440x900-full.png`, `evidence/reduced-motion-1440x900.png`)
  - Tablet `768x1024` (`evidence/viewport-768x1024-fold.png`, `evidence/viewport-768x1024-full.png`)
  - Mobile `375x812` (`evidence/viewport-375x812-fold.png`, `evidence/viewport-375x812-full.png`)
- **Captured states:**
  - `default` across `1440x900`, `768x1024`, `375x812`
  - `hover` on `header nav a`, `a.cta-primary`, `button.filter-tab` (active & inactive `data-filter="civic"`), and `#method-toggle` (plus CSS-verified rules on `a.cta-secondary`, `a`, and `.ledger-table tbody tr`)
  - `focus-visible` across 4 keyboard `Tab` stops (`a.skip-link`, `a.brand-mark`, `Works`, `Practice`)
  - `scroll` at `scrollY = 600` (verifying sticky header)
  - `click` on `button.filter-tab[data-filter="civic"]` (`aria-selected`: `"false"` -> `"true"`) and `#method-toggle` (`aria-expanded`: `"false"` -> `"true"`)
  - `reduced-motion` (`prefers-reduced-motion: reduce` matched `true`)
- **Explicitly NOT inspected (`Unknown`):**
  - Inner/detail pages or any holdout page (none read; only `/index.html` resides in `fixtures/reference-site`).
  - Narrow mobile `320x568` viewport.
  - Dark color scheme (`prefers-color-scheme: dark`), print styles (`@media print`), or form/input/error validation states (absent from reference CSS/HTML).
  - Non-macOS font fallback rasterization (`Iowan Old Style` and `Avenir Next` resolve locally on macOS; other OSes fall back to `Palatino Linotype`/`Georgia` and `Helvetica Neue`/`sans-serif`).

---

## 2. Visual Parameters (`Measured`)

### 2.1 Palette & Usage Scope

| Role | Token & Hex | Contrast (WCAG) | Allowed Usage Scope | Provenance (`page \| viewport \| state \| selector`) |
| --- | --- | --- | --- | --- |
| Canvas | `--ref-canvas` `#F4F1EA` | Baseline ground | Page background (`html`, `body`), sticky header background, reversed text on `a.cta-primary` and `a.skip-link`. | `ref-home \| 1440x900 \| default \| body, header.site-header, a.cta-primary (color)` |
| Secondary Surface | `--ref-surface` `#EAE4D7` | Subtle tonal step on canvas | Mounted architectural plates (`figure.hero-figure`, `figure.editorial-figure`), active filter tab (`button.filter-tab[aria-selected="true"]`), expanded disclosure panel (`#method-panel`), hover fill on `a.cta-secondary` and `.ledger-table tbody tr`. Never full-width section fills. | `ref-home \| 1440x900 \| default & hover \| figure.hero-figure, figure.editorial-figure, button.filter-tab[aria-selected="true"], .disclosure-panel` |
| Primary Ink | `--ref-ink` `#1A1917` | `15.57:1` on `#F4F1EA` (AAA) | `body` default ink, `a.brand-mark`, `h1.hero-title`, `h2.section-title`, `.manifesto-copy p`, `blockquote.pull-quote`, `td.project-name`, `td`, `td.num`, `a.cta-secondary`, `.disclosure-btn`, table header bottom rule (`th`), `.disclosure-panel` left bar, `a.cta-primary:hover` background, `a.skip-link` background. | `ref-home \| 1440x900 \| default & hover \| body, h1.hero-title, h2.section-title, th, a.cta-primary:hover` |
| Muted Ink | `--ref-ink-muted` `#5C574F` | `6.35:1` on `#F4F1EA`; `5.66:1` on `#EAE4D7` (AA+) | `nav.site-nav a`, `p.hero-lede`, `p.section-intro`, inactive `button.filter-tab`, `th`, `td.code`, `figcaption`, `.disclosure-panel`, `.footer-meta`. | `ref-home \| 1440x900 \| default \| nav.site-nav a, p.hero-lede, p.section-intro, th, td.code, figcaption` |
| Accent | `--ref-accent` `#8C3F2B` | `6.51:1` on `#F4F1EA`; `5.79:1` on `#EAE4D7` (AA+) | Strictly rationed: `p.eyebrow` kickers, `a.cta-primary` fill & border (sole solid accent CTA), active `button.filter-tab` text & border, `blockquote.pull-quote` `2px` left rule, `nav.site-nav a:hover` bottom rule, `.disclosure-btn:hover` text & border, `a:hover` text, and `:focus-visible` `2px` outline. Never large container/section backgrounds. | `ref-home \| 1440x900 \| default, hover, focus-visible \| p.eyebrow, a.cta-primary, button.filter-tab[aria-selected="true"], blockquote.pull-quote, a:focus-visible` |
| Hairline Rule | `--ref-rule` `#D5CFC2` | `1.38:1` on `#F4F1EA` (decorative) | `1px` bottom borders on `header.site-header`, `.section`, `.filter-bar`, and `td`; `1px` full borders on `a.cta-secondary`, `.disclosure-btn`, `figure.hero-figure`, `figure.editorial-figure`, and caption top rules; hover border on inactive `.filter-tab`. | `ref-home \| 1440x900 \| default & hover \| header.site-header, section.section, .filter-bar, td, a.cta-secondary, figure` |

### 2.2 Typography Scale & Wrapping

| Role | Font Stack (`Measured`) | Desktop `1440x900` (`size / lh / tracking / lines`) | Tablet `768x1024` (`size / lh / lines`) | Mobile `375x812` (`size / lh / lines`) | Measure / Notes | Provenance (`page \| viewport \| state \| selector`) |
| --- | --- | --- | --- | --- | --- | --- |
| H1 (`h1.hero-title`) | `"Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif` | `67.68px` (`clamp(2.5rem, 4.7vw, 4.25rem)`) / `71.74px` (`1.06`) / `-1.35px` (`-0.02em`) / `400` / `3` lines (`565x215px`) | `40px` / `42.4px` / `3` lines (`334x127px`) | `40px` / `42.4px` / `3` lines (`334x127px`) | `max-width: 15ch`; `55` chars wraps evenly to 3 lines on all viewports | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| h1.hero-title` |
| H2 (`h2.section-title`) | Same display serif | `37.6px` (`clamp(1.75rem, 2.8vw, 2.35rem)`) / `43.24px` (`1.15`) / `-0.38px` (`-0.01em`) / `400` / `1` line | `28px` / `32.2px` / `1` line | `28px` / `32.2px` / `1` line (`16–17` chars) or `2` lines (`31` chars) | Sentence/title case, regular weight (`400`) | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| h2.section-title` |
| Pull-Quote (`blockquote.pull-quote`) | Same display serif | `22px` / `30.36px` (`1.38`) / `normal` / `400` / `2` lines (`552x69px`) | `22px` / `30.36px` / `2` lines (`720x69px`) | `22px` / `30.36px` / `4` lines (`339x129px`) | `border-left: 2px solid #8C3F2B`, `padding: 4px 0 4px 20px` | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| blockquote.pull-quote` |
| Table Work Title (`td.project-name`) | Same display serif | `20px` / `32.4px` (`1.62`) / `normal` / `400` / `1` line | `20px` / `32.4px` / `1–2` lines | `20px` / `32.4px` / `2–3` lines (`107px` col) | Serif titles anchor the ledger rows visually | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| td.project-name` |
| Lead & Body Prose (`p.hero-lede`, `p.section-intro`, `.manifesto-copy p`) | `"Avenir Next", "Helvetica Neue", -apple-system, BlinkMacSystemFont, sans-serif` | `17px` / `27.54px` (`1.62`) / `normal` / `400` / `3` lines (`p.hero-lede`, `513x83px`) | `17px` / `27.54px` / `3` lines (`513x83px`) | `17px` / `27.54px` / `4` lines (`339x110px`) | `max-width: 52ch` (`.hero-lede`), `58ch` (`.section-intro`, `.manifesto-copy p`) | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| p.hero-lede, p.section-intro, .manifesto-copy p` |
| Table Body (`td`, `td.code`, `td.num`) | Sans (`td`) / Mono (`td.code`, `td.num`) | `15px` / `24.3px` (`1.62`) / `normal` / `400` / `1` line (`69px` row) | `15px` / `24.3px` / `1–2` lines (`102px` row 1) | `15px` / `24.3px` / `3–4` lines (`140px` row 1) | `.code` & `.num` use `font-variant-numeric: tabular-nums; white-space: nowrap`; `.num` right-aligned | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| td.code, td, td.num` |
| Eyebrow Kickers (`p.eyebrow`) | `ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace` | `12px` / `19.44px` / `1.68px` (`0.14em`) / `uppercase` / `1` line (Sec. `01`, `02`, `04`) | `12px` / `19.44px` / `1` line | `12px` / `19.44px` / `1` line | **Measured CSS quirk:** `.manifesto-copy p` (`17px`) overrides `.eyebrow` (`12px`) on Section `03` (`03 / Material Discipline`) due to selector specificity `(0,1,1)` > `(0,1,0)`. | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| p.eyebrow, .manifesto-copy p.eyebrow` |
| Brand Mark & Nav Links (`a.brand-mark`, `nav.site-nav a`) | Same monospace | `12px` / `19.44px` / `0.14em` (`brand`, `500`) or `1.2px` (`0.1em`, `nav`, `400`) / `uppercase` / `1` line | `12px` / `1` line | `12px` / `1` line (stacked in 2 rows inside header) | `nav.site-nav` gap `28px` (`>=521px`) -> `16px` (`<=520px`) | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| a.brand-mark, nav.site-nav a` |
| CTAs, Filter Tabs, Disclosure (`a.cta-*`, `button.filter-tab`, `.disclosure-btn`) | Same monospace | `12px` / `0.12em` (CTAs) or `0.10em` (`1.2px`, tabs & disclosure) / `uppercase` / `400` / `1` line | `12px` / `1` line | `12px` / `1` line (`Exhibition` tab wraps to row 2 via `flex-wrap`) | Heights: `a.cta-primary`/`secondary` `48px` (`13px 24px`/`20px` pad), `filter-tab` `32px` (`8px 14px`), `disclosure-btn` `36px` (`10px 16px`) | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| a.cta-primary, a.cta-secondary, button.filter-tab, #method-toggle` |
| Table Headers & Captions (`th`, `figcaption`) | Same monospace | `11px` / `17.82px` / `1.32px` (`0.12em`, `th`, `500`) or `0.08em` (`figcaption`, `400`) / `uppercase` / `1` line | `11px` / `1` line | `11px` / `1` line (`figcaption` wraps to `2` lines at `375px`) | Captions sit inside `padding: 12px 16px` with `border-top: 1px solid #D5CFC2` | `ref-home \| 1440x900, 768x1024, 375x812 \| default \| th, figcaption` |

### 2.3 Layout Grid & Rhythm

| Parameter | Desktop `1440x900` | Tablet `768x1024` (`<=900px`) | Mobile `375x812` (`<=520px`) | Provenance (`page \| viewport \| state \| selector`) |
| --- | --- | --- | --- | --- |
| Container width & outer margin | `max-width: 1240px`, `padding: 0 40px` -> `1160px` inner track (`x=140..1300`) | `padding: 0 24px` -> `720px` inner track (`x=24..744`) | `padding: 0 18px` -> `339px` inner track (`x=18..357`) | `ref-home \| all viewports \| default \| .container` |
| Alignment rail | Strict left rail `x=140` and right rail `x=1300` across header, all 3 main sections, and footer | Strict left rail `x=24` and right rail `x=744` across all bands | Strict left rail `x=18` across main/footer; **Measured quirk:** `.header-inner { padding: 14px 0; }` overrides `.container` horizontal padding so header brand & nav sit at `x=0` | `ref-home \| all viewports \| default \| header.site-header, nav.site-nav, main#main, footer#contact` |
| Sticky header height | `69px` (`min-height: 68px` + `1px` border), single row | `69px`, single row | `87px`, column-stacked (`brand-mark` above `nav.site-nav`, `gap: 10px`) | `ref-home \| all viewports \| default & scroll \| header.site-header, .header-inner` |
| Section vertical padding | `84px 0` (`section.section`); footer `56px 0 72px` | `84px 0`; footer `56px 0 72px` | `52px 0`; footer `56px 0 72px` | `ref-home \| all viewports \| default \| section.section, footer#contact.site-footer` |
| Multi-column grids | Hero `7fr / 5fr` (`gap: 56px`, `align-items: end`); Works header `4fr / 8fr` (`gap: 40px`, `align-items: baseline`); Practice `6fr / 6fr` (`gap: 56px`, `align-items: start`); Footer `6fr / 6fr` (`gap: 40px`, `align-items: end`) | All 4 grids collapse to `1fr` (`gap: 28px`); `.footer-links` flips `justify-content: flex-start` | All 4 grids stay `1fr` (`gap: 28px`); `.table-wrap` scrolls horizontally (`overflow-x: auto`) so page `scrollWidth === clientWidth` (`375px`) | `ref-home \| all viewports \| default \| .hero-grid, .section-header, .manifesto-grid, .footer-grid, .table-wrap` |

### 2.4 Containers, Boundaries & Interactive States

| Element / State | Measured Treatment | Provenance (`page \| viewport \| state \| selector`) |
| --- | --- | --- |
| Section boundaries | Full-bleed `1px solid #D5CFC2` bottom border on `header.site-header` and every `section.section`; zero alternating background bands. | `ref-home \| 1440x900 \| default \| header.site-header, section#top, section#works, section#practice` |
| `header nav a:hover` | `color`: `#5C574F` -> `#1A1917`; `border-bottom-color`: `transparent` -> `#8C3F2B` (`160ms ease`). | `ref-home \| 1440x900 \| hover \| header nav a` |
| `a.cta-primary:hover` | `background-color` & `border-color`: `#8C3F2B` -> `#1A1917`; `color` remains `#F4F1EA` (`160ms ease`). | `ref-home \| 1440x900 \| hover \| a.cta-primary` |
| `a.cta-secondary:hover` | `border-color`: `#D5CFC2` -> `#1A1917`; `background-color`: `transparent` -> `#EAE4D7` (`160ms ease`, verified in `styles.css`). | `ref-home \| 1440x900 \| hover (CSS) \| a.cta-secondary` |
| `button.filter-tab:hover` (inactive) & `click` | Hover shifts `color`: `#5C574F` -> `#1A1917` and `border-color`: `transparent` -> `#D5CFC2` (`160ms ease`). Click toggles `aria-selected`: `"false"` -> `"true"` (accent `#8C3F2B` text/border + `#EAE4D7` fill) and sets `row.hidden` on non-matching `#works-tbody tr`. | `ref-home \| 1440x900 \| hover & click \| button.filter-tab[data-filter="civic"]` |
| `#method-toggle` (`hover` & `click`) | Hover shifts `color` (`#1A1917` -> `#8C3F2B`) and `border-color` (`#D5CFC2` -> `#8C3F2B`), `transitionDuration: 0s`. Click flips `aria-expanded`: `"false"` -> `"true"` and reveals `#method-panel` (`background: #EAE4D7`, `border-left: 2px solid #1A1917`, `padding: 18px 20px`, `15px` `#5C574F`). | `ref-home \| 1440x900 \| hover & click \| #method-toggle, #method-panel` |
| `.ledger-table tbody tr:hover` | Row background shifts from transparent canvas to `#EAE4D7` (`styles.css:323`). | `ref-home \| 1440x900 \| hover (CSS) \| .ledger-table tbody tr` |
| Keyboard `:focus-visible` | Consistent `outline: 2px solid #8C3F2B; outline-offset: 3px; box-shadow: none;` across links and buttons (`matchesFocusVisible: true`); `a.skip-link` becomes visible at `left: 16px; top: 16px` (`#1A1917` bg, `#F4F1EA` ink). | `ref-home \| 1440x900 \| focus-visible \| a.skip-link, a.brand-mark, header nav a` |
| Scroll (`scrollY: 600`) | `header.site-header` remains `position: sticky; top: 0; background-color: #F4F1EA` with unchanged flat `1px` bottom rule (no added scroll shadow). | `ref-home \| 1440x900 \| scroll \| header.site-header` |

---

## 3. Design Laws (`Inferred`)

### Law 1 — Numbered Editorial Band Grammar
- **Rule:** Every top-level section opens left-aligned with a zero-padded uppercase monospace accent kicker (`01 / ...` through `04 / ...`, `#8C3F2B`, `0.14em` tracking) above a regular-weight (`400`) editorial serif heading (`H1` or `H2`), separated from adjacent bands by `84px` vertical padding (`52px` on `<=520px`) and a full-bleed `1px solid #D5CFC2` bottom hairline.
- **Evidence:** `section#top.section` (`p.eyebrow` + `h1.hero-title`), `section#works.section` (`p.eyebrow` + `h2.section-title`), `section#practice.section` (`p.eyebrow` + `h2.section-title`), `footer#contact.site-footer` (`p.eyebrow` + `h2.section-title`).
- **Holding Condition:** Applies across all primary landing sections and generalizes directly to inner/detail page sections.
- **Exceptions:** Section `03` suffers a CSS specificity leak where `.manifesto-copy p` enlarges `p.eyebrow` to `17px`; treat uniform `12px` as the intended rule. Footer omits a bottom border and uses `56px 0 72px` padding.

### Law 2 — Three-Voice Functional Typography
- **Rule:** Partition content strictly across three font families without bold display weights (`400` everywhere except `500` on `a.brand-mark` and `th`):
  1. **Display Serif (`Iowan Old Style` / `Georgia`):** Headlines, pull-quotes, and primary catalog item titles (`td.project-name`).
  2. **Body Sans (`Avenir Next` / system sans):** Running explanatory prose (`17px` at `52–58ch`) and categorical table text (`15px`).
  3. **Uppercase Tracked Monospace (`ui-monospace`):** Index kickers, navigation, CTAs, filter controls, column labels, captions, codes (`KL-19`), and right-aligned tabular numbers (`tabular-nums`).
- **Evidence:** `h1.hero-title`, `h2.section-title`, `blockquote.pull-quote`, `td.project-name` (serif); `p.hero-lede`, `p.section-intro`, `.manifesto-copy p`, `td` (sans); `a.brand-mark`, `nav.site-nav a`, `a.cta-primary`, `button.filter-tab`, `th`, `td.code`, `td.num`, `figcaption`, `.footer-meta` (mono).
- **Holding Condition:** Holds across editorial narratives, specification tables, and navigation chrome.
- **Exceptions:** Body codes (`td.code`) and numeric cells (`td.num`) retain natural case (`text-transform: none`) rather than uppercase.

### Law 3 — Asymmetric Desktop Splits with Uniform `900px` Single-Column Collapse
- **Rule:** Pair copy and supporting visuals/prose in intentional asymmetric ratios tuned to content weight (`7fr/5fr` hero bottom-aligned to the CTA baseline; `4fr/8fr` baseline-aligned catalog intro; `6fr/6fr` top-aligned editorial split; `6fr/6fr` bottom-aligned footer), then collapse all multi-column grids simultaneously at `<=900px` to `1fr` (`gap: 28px`) preserving source reading order and strict left alignment.
- **Evidence:** `.hero-grid`, `.section-header`, `.manifesto-grid`, `.footer-grid` across `1440x900` vs. `768x1024` and `375x812` captures.
- **Holding Condition:** Holds for landing pages and inner detail pages pairing specifications with diagrams or editorial narrative.
- **Exceptions:** `.footer-links` right-aligns (`justify-content: flex-end`) on desktop and left-aligns (`flex-start`) at `<=900px`. On `<=520px`, `.header-inner` stacks brand above nav (`flex-direction: column`), and its CSS shorthand unintentionally zeros out `.container` horizontal padding.

### Law 4 — Architectural Ledger Grammar (Anti-Card Catalog)
- **Rule:** Present structured inventories as full-width hairline tables (`border-collapse: collapse`) inside an `overflow-x: auto` wrapper, separated from filter tabs by a `1px solid #D5CFC2` bar rule; anchor the header row with a darker `1px solid #1A1917` bottom rule, space rows generously (`18px` vertical cell padding, `baseline` alignment), set item titles in `20px` serif, set codes/metrics in `tabular-nums` monospace with numeric columns right-aligned (`.num`), and highlight hovered rows with `#EAE4D7`.
- **Evidence:** `.filter-bar`, `.table-wrap`, `.ledger-table`, `th`, `td.code`, `td.project-name`, `td.num`, `.ledger-table tbody tr:hover`.
- **Holding Condition:** Holds for 3–6 column catalogs and spec matrices; generalizes naturally to inner-page spec sheets or release logs.
- **Exceptions:** On `375px` mobile, the `6`-column table stays horizontally scrollable inside `.table-wrap` (leaving `Area` and `Year` off-screen until scrolled), while narrow title cells wrap to `3` lines (`140px` row height).

### Law 5 — Left-Rail Framing for Callouts & Progressive Disclosures
- **Rule:** Never wrap callouts or secondary technical details in rounded cards or floating modals. Frame pull-quotes with a bare `2px solid #8C3F2B` left rule on the open `#F4F1EA` canvas; frame expandable technical disclosures (`aria-expanded`) as inline `#EAE4D7` panels anchored by a `2px solid #1A1917` left rule.
- **Evidence:** `blockquote.pull-quote` (`border-left: 2px solid #8C3F2B`, `padding-left: 20px`) and `#method-panel.disclosure-panel` (`background: #EAE4D7`, `border-left: 2px solid #1A1917`, `padding: 18px 20px`).
- **Holding Condition:** Holds for editorial pull-quotes, architectural/engineering notes, and expandable methodology/spec blocks.
- **Exceptions:** Framed figures (`figure.hero-figure`, `figure.editorial-figure`) use full `1px solid #D5CFC2` 4-sided borders to read as mounted plates.

### Law 6 — Rationed Accent & Restrained Hover Inversion
- **Rule:** Restrict `#8C3F2B` to active/directional markers and a single filled primary CTA; on `:hover`, invert/darken quietly with color and `1px` border shifts (`160ms ease`) rather than scaling, lifting, or adding shadows (`a.cta-primary` deepens from `#8C3F2B` to `#1A1917`; `a.cta-secondary` shifts to `#EAE4D7` + `#1A1917` border; nav links gain a `1px` `#8C3F2B` bottom rule).
- **Evidence:** `interactions.hover` in `evidence.json`, `evidence-filter/evidence.json`, `evidence-disclosure/evidence.json`, and `styles.css:56-292, 370-386`.
- **Holding Condition:** Holds across all interactive text links, tabs, buttons, and table rows.
- **Exceptions:** `#method-toggle` omits the `160ms` transition declaration (`transitionDuration: 0s`).

---

## 4. Imagery, Graphics & Motion Direction

- **Imagery & Technical Plates (`Measured`):**
  - Both graphics are palette-locked architectural SVG drawings loaded via `<img>` (`assets/pavilion.svg` at `960x640`, `3:2` ratio; `assets/courtyard.svg` at `800x500`, `16:10` / `8:5` ratio) with explicit `width`/`height` attributes and semantic `alt` descriptions.
  - Drawn strictly in the site's own warm neutral + terracotta ink system (`#E6DFD1`/`#EAE4D7` mat, `#EFEAE0`/`#F4F1EA` sheet, `#1A1917` structural strokes, `#5C574F` muted labels, `#8C3F2B` dimension ticks and dashed axes) with internal uppercase monospace callouts (`12–13px`).
  - Mounted column-aligned inside `1px solid #D5CFC2` frames on `#EAE4D7` surface (`0px` radius), with `11px` uppercase monospace `<figcaption>` strips (`padding: 12px 16px`, `border-top: 1px solid #D5CFC2`). Hero figure aligns flush to the bottom edge of `.hero-actions` (`align-items: end`).
- **Motion & Reduced-Motion (`Measured`):**
  - Motion is deliberately minimal: `html { scroll-behavior: smooth; }` plus crisp `160ms ease` transitions solely on `color`, `border-color`, and `background-color` (`a`, `.filter-tab`). Zero `transform`, parallax, entrance reveals, or continuous animations.
  - Sticky header (`position: sticky; top: 0`) stays visually static on scroll (`scrollY: 600` shows zero background/elevation change).
  - Under `prefers-reduced-motion: reduce` (`evidence/reduced-motion-1440x900.png`), `html` switches to `scroll-behavior: auto` and all elements clamp `transition-duration` and `animation-duration` to `0.01ms !important` (measured in Chromium as `1e-05s` across all 12 sampled elements).

---

## 5. Deliberate Omissions (Negative Constraints)

Backed by `evidence.json` telemetry (`omissions` across `1440x900`, `768x1024`, and `375x812`) and global reset (`styles.css:14-20`):

| Omitted Pattern | Measured Evidence | Invariant Status |
| --- | --- | --- |
| Zero border-radius (`0px` everywhere) | `omissions.zeroBorderRadius: true` (`nonZeroRadiusSamples: []`) at all 3 viewports; enforced globally via `*, *::before, *::after { border-radius: 0; }`. | **Hard invariant** |
| Zero box-shadows / elevation | `omissions.zeroBoxShadows: true` (`nonNoneShadowSamples: []`) across default, hover, focus, and scrolled sticky header; enforced via `box-shadow: none;`. | **Hard invariant** |
| Zero CSS gradients | `omissions.zeroGradients: true` (`gradientSamples: []`) across all 3 viewports. | **Hard invariant** |
| Zero card grids / floating pills / icon clutter | Catalog uses a flat hairline `<table>` (`#works`); nav has `3` bare text links; buttons/tabs contain text only with zero icons, arrows, or rounded badges. | **Hard invariant** for chrome restraint; **Adaptable** only if target product has mandatory media cards or functional icon controls |
| Zero second accent color | Only `#8C3F2B` departs from warm stone/charcoal neutrals across all 4 background, 4 ink, and 3 border colors reported in `palette`. | **Hard invariant** (add functional status colors only if target has errors/warnings) |
| Zero entrance animations or scroll shadows | Zero keyframes or `transform` transitions in `styles.css`; sticky header remains flat at `scrollY: 600`. | **Hard invariant** |

---

## 6. Unknowns & Evidence Gaps (`Unknown`)

1. **Inner / Detail & Holdout Pages (`Unknown`):** Only `/index.html` was available in `fixtures/reference-site`. Multi-page templates (individual project case studies, long-form articles, specification detail views, breadcrumbs, or secondary navigation) were not observed.
2. **Narrow Mobile `320x568` (`Unknown`):** Captures covered `1440x900`, `768x1024`, and `375x812`. Extreme narrow wrapping of the `337px`-wide `#method-toggle` button label (`Inspect Acoustic & Daylight Protocol`) and 6-column table at `320px` was not measured.
3. **Dark Mode & Print Styles (`Unknown`):** Neither `@media (prefers-color-scheme: dark)` nor `@media print` exists in `styles.css`.
4. **Form Controls & Validation States (`Unknown`):** No `<form>`, `<input>`, `<select>`, error message, or empty-state UI appears on `/index.html` (the contact section is a `mailto:` link).
5. **Cross-OS Webfont Loading (`Unknown`):** `styles.css` loads zero `@font-face` webfonts; `Iowan Old Style` and `Avenir Next` resolve locally on macOS, so visual parity on Linux/Windows depends on system fallbacks (`Georgia` / `sans-serif`) unless self-hosted fonts are added as a `Target Decision`.

---

## 7. Target Token Mapping (`Target Decision`)

> **Analysis-only boundary:** Zero files under `tests/website-taste-transfer/fixtures/target-site` were read or modified. The token draft below translates the verified reference parameters into target-ready CSS custom properties and records deliberate `Target Decision` fixes for measured reference quirks.

```css
:root {
  /* Verified Palette (WCAG AA/AAA text contrast confirmed) */
  --wtt-canvas: #F4F1EA;
  --wtt-surface: #EAE4D7;
  --wtt-ink: #1A1917;          /* 15.57:1 on canvas */
  --wtt-ink-muted: #5C574F;    /* 6.35:1 on canvas, 5.66:1 on surface */
  --wtt-accent: #8C3F2B;       /* 6.51:1 on canvas; #F4F1EA on accent = 6.51:1 */
  --wtt-rule: #D5CFC2;         /* Decorative 1px hairline (1.38:1) */

  /* Typography — Target Decision: preserve 3-voice roles with cross-OS fallbacks */
  --wtt-font-display: "Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif;
  --wtt-font-body: "Avenir Next", "Helvetica Neue", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --wtt-font-mono: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;

  /* Fluid Type Scale (Measured from styles.css) */
  --wtt-text-h1: clamp(2.5rem, 4.7vw, 4.25rem);
  --wtt-text-h2: clamp(1.75rem, 2.8vw, 2.35rem);
  --wtt-text-quote: 1.375rem;  /* 22px */
  --wtt-text-lead: 1.0625rem;  /* 17px */
  --wtt-text-body: 1rem;       /* 16px */
  --wtt-text-table: 0.9375rem; /* 15px */
  --wtt-text-ui: 0.75rem;      /* 12px mono */
  --wtt-text-caption: 0.6875rem; /* 11px mono */

  /* Geometry & Rhythm */
  --wtt-container-max: 1240px;
  --wtt-gutter-desktop: 40px;
  --wtt-gutter-tablet: 24px;
  --wtt-gutter-mobile: 18px;
  --wtt-section-pad-desktop: 84px;
  --wtt-section-pad-mobile: 52px;
  --wtt-radius: 0px;
  --wtt-rule-width: 1px;
  --wtt-accent-bar-width: 2px;
  --wtt-shadow: none;

  /* Interactive & Motion */
  --wtt-focus-outline: 2px solid var(--wtt-accent);
  --wtt-focus-offset: 3px;
  --wtt-transition: 160ms ease;
}
```

### Recommended `Target Decision` Adjustments for Transfer
1. **Fix Mobile Header Padding Leak (`Target Decision`):** Do not replicate the reference's `@media (max-width: 520px)` `.header-inner { padding: 14px 0; }` override; use `padding-block: 14px;` so the `18px` `.container` left/right rail remains aligned with main content at `375px` and `320px`.
2. **Fix Section `03` Eyebrow Specificity Leak (`Target Decision`):** Scope body paragraph rules (e.g., `.manifesto-copy p:not(.eyebrow)`) so every section kicker consistently renders at `12px` uppercase monospace.
3. **Unify Button Transition Timing (`Target Decision`):** Add `transition: color var(--wtt-transition), border-color var(--wtt-transition), background-color var(--wtt-transition);` to disclosure buttons so hover feedback matches links and filter tabs (while honoring `@media (prefers-reduced-motion: reduce)`).
4. **Long-Title & Narrow-Table Stress Guardrails (`Target Decision`):** If the target site has longer technical headlines or dense 6+ column tables, keep `max-width: 15ch–18ch` fluidly clamped on `H1`, add `overflow-wrap: anywhere` on long button/URL text at `320px`, and pair `.table-wrap { overflow-x: auto; }` with subtle scroll cues or mobile stacked-row fallbacks where appropriate.
5. **Favicon & Cross-OS Font Parity (`Target Decision`):** Provide an inline or local favicon to eliminate the `404` console error, and evaluate whether the target site's existing licensed font stack or self-hosted serif/sans should replace macOS-only `Iowan Old Style` / `Avenir Next`.
