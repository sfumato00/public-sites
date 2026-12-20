---
schema: website-taste-transfer.design.v1
source_type: screenshot_only
sources:
  - id: ref-desktop-screenshot
    input: "tests/website-taste-transfer/fixtures/reference-screenshot/reference-desktop-1440x900.png"
    image_dimensions: "1440x2167"
    viewports: ["1440x900 (full-page render at 1440px width)"]
    states: ["default (static)"]
tokens:
  color:
    canvas: "#F4F1EA"           # Measured (screenshot pixels, 87.60% coverage)
    surface: "#EAE4D7"          # Measured (screenshot pixels, active tab & figure mat/caption)
    surface_alt: "#E6DFD1"      # Measured (screenshot pixels, hero figure outer mat)
    drawing_paper: "#EFEAE0"    # Measured (screenshot pixels, hero figure inner plate)
    ink: "#1A1917"              # Measured (screenshot pixels, darkest primary glyph core)
    ink_muted: "#5C574F"        # Inferred (visual sampling; anti-aliased glyph core)
    accent: "#8C3F2B"           # Measured (screenshot pixels, CTA fill, active tab border, kickers, quote bar)
    rule: "#D5CFC2"             # Measured (screenshot pixels, 1px section & table dividers)
  typography:
    display: "Unknown — Inferred (visual sampling): high-contrast transitional/old-style serif"
    body: "Unknown — Inferred (visual sampling): humanist/neo-grotesque sans-serif"
    mono: "Unknown — Inferred (visual sampling): geometric/system uppercase monospace"
  geometry:
    container_max_width: "1160px" # Measured (screenshot pixels, x=140..1299 at 1440px width)
    radius_default: "0px"         # Measured (screenshot pixels, sharp corners across all visible boxes)
    rule_width: "1px"             # Measured (screenshot pixels, horizontal dividers and borders)
    accent_bar_width: "2px"       # Measured (screenshot pixels, pull-quote left border)
    shadow_default: "none"        # Measured (screenshot pixels, no drop-shadows in default desktop view)
---

# Design System Extraction — Single Desktop Screenshot (`screenshot_only`)

> **Operating Mode:** Analysis-only (`screenshot_only`). All values below are derived strictly from pixel and visual inspection of `tests/website-taste-transfer/fixtures/reference-screenshot/reference-desktop-1440x900.png`. No HTML, CSS, DOM computed styles, or target-site files were inspected or modified.

---

## 1. Capture Scope & Coverage Limits

- **Inspected input:** `tests/website-taste-transfer/fixtures/reference-screenshot/reference-desktop-1440x900.png`
  - **Source ID:** `ref-desktop-screenshot`
  - **Rendered PNG dimensions:** `1440x2167` px (full-page desktop capture at a `1440px` viewport width; filename denotes `1440x900` initial desktop viewport, so the `900px` fold falls midway through Section `02` between the `Commission Ledger` heading and the filter-tab row at `y=891..922`, placing the table below the fold).
  - **Captured state:** Single static `default` render only.
  - **Browser / font condition:** `Unknown` — browser engine, DPR scaling, OS font rasterizer, and loaded font files cannot be verified from a standalone PNG.
- **Explicitly NOT inspected (`Unknown`):**
  - Live HTML/CSS source, computed styles, or DOM semantics.
  - Tablet (`768x1024`), mobile (`375x812`), or narrow (`320x568`) breakpoints.
  - Interactive states (`:hover`, `:focus-visible`, `:active`, filter-tab clicks, navigation/CTA targets).
  - Scroll behaviors (sticky vs. static header, scroll reveals) and `prefers-reduced-motion: reduce`.
  - Inner/detail pages, holdout pages, dark color scheme, print stylesheet, or form validation states.
  - Holdout blind test: **Not performed** (single static image only; no multi-page coverage).

---

## 2. Visual Parameters (`Measured` from Screenshot Pixels & `Inferred (visual sampling)`)

> **Provenance note:** Color fills, hairline rules, and pixel bounding boxes are `Measured` directly from PNG pixels (cited by image region `x0..x1, y0..y1`). Exact CSS declarations (`font-family`, `font-size`, `line-height`, `letter-spacing`, CSS custom properties) are **not** DOM-measured and are explicitly marked `Inferred (visual sampling)` or `Unknown`.

### 2.1 Palette & Usage Scope

| Role | Hex Value | Provenance Tag | Allowed Usage Scope | Evidence (`page \| viewport \| state \| image region`) |
| --- | --- | --- | --- | --- |
| Canvas | `#F4F1EA` | `Measured` (screenshot pixels) | Primary full-page background (`87.60%` of PNG pixels); reversed text inside solid accent CTA; inner drawing ground of Fig. 02. | `ref-desktop-screenshot \| 1440x2167 \| default \| background canvas across y=0..2166; CTA glyph highlights x=150..335, y=555..588; Fig. 02 ground x=800, y=1520` |
| Surface (secondary) | `#EAE4D7` | `Measured` (screenshot pixels) | Active filter tab background; Section 03 architectural figure outer mat and caption band; Fig. 01 caption band. Never full-section fills. | `ref-desktop-screenshot \| 1440x2167 \| default \| active tab x=141..227, y=892..921; Fig. 01 caption x=841..1298, y=553..594; Fig. 02 mat x=749..1298, y=1459..1844` |
| Surface (hero figure mat) | `#E6DFD1` | `Measured` (screenshot pixels) | Outer mat surrounding the hero elevation drawing (slightly deeper warm stone than `#EAE4D7`). | `ref-desktop-screenshot \| 1440x2167 \| default \| Fig. 01 mat x=841..1298, y=247..551` |
| Drawing Plate | `#EFEAE0` | `Measured` (screenshot pixels) | Inner architectural drawing sheet inside Fig. 01 (between canvas `#F4F1EA` and mat `#E6DFD1`). | `ref-desktop-screenshot \| 1440x2167 \| default \| Fig. 01 inner plate x=863..1276, y=269..529` |
| Primary Ink | `#1A1917` | `Measured` (screenshot pixels) | Brand wordmark, H1, H2s, Section 03 body prose, pull-quote text, secondary CTA labels, table primary titles & right-aligned numeric metrics, table header bottom rule, footer underlined links. | `ref-desktop-screenshot \| 1440x2167 \| default \| H1 x=141..688, y=197..409; table head rule x=140..1299, y=1010; Sec. 03 body x=140..655, y=1555..1627; footer links x=955..1299, y=2079..2093` |
| Muted Ink | `#5C574F` | `Inferred (visual sampling)` (darkest anti-aliased glyph pixels) | Top nav links, hero lead paragraph, Section 02 intro paragraph, table column headers, secondary ledger columns (typology, material, index code), figure captions, footer studio location metadata. | `ref-desktop-screenshot \| 1440x2167 \| default \| nav x=1050..1297, y=27..37; hero lead x=140..620, y=440..508; table headers x=135..1305, y=975..1002; footer mono x=140..523, y=2079..2089` |
| Accent | `#8C3F2B` | `Measured` (screenshot pixels) | Strictly rationed (`0.36%` of pixels): numbered section kickers (`01 / ...`–`04 / ...`), sole primary CTA solid fill, active filter tab `1px` border and label, `2px` left rule on pull-quote, and dashed datum lines inside Fig. 02. Never large background fills or body text. | `ref-desktop-screenshot \| 1440x2167 \| default \| primary CTA x=140..345, y=548..595; active tab border x=140..228, y=891..922; quote bar x=140..141, y=1659..1727; kickers y=156..167, 774..785, 1463..1478, 1990..2001` |
| Hairline Rule | `#D5CFC2` | `Measured` (screenshot pixels) | Full-bleed `1px` section dividers, table top & row dividers, secondary button `1px` borders, figure frame & caption divider `1px` borders. | `ref-desktop-screenshot \| 1440x2167 \| default \| full rules y=68, 680, 1373, 1930; table rules x=140..1299 at y=939, 1080, 1149, 1218, 1288; Fig. 01/02 outer borders` |

### 2.2 Typography Scale & Wrapping

> Exact CSS `font-family`, `font-size`, `line-height`, and `letter-spacing` values are `Unknown` without DOM access. The table below pairs pixel-measured glyph/block heights and line counts (`Measured`) with visual classification (`Inferred (visual sampling)`).

| Role | Visual Family (`Inferred (visual sampling)`) | CSS Font Stack | Pixel Geometry (`Measured`) | Estimated CSS Scale (`Inferred (visual sampling)`) | Observed Lines (Desktop `1440px`) | Provenance (`page \| viewport \| state \| image region`) |
| --- | --- | --- | --- | --- | --- | --- |
| H1 (Hero Display) | High-contrast editorial serif, regular weight (~400), sentence case | `Unknown` | Total bbox `548x213px` (`x=141..688, y=197..409`); line y-spans `197..261`, `282..321`, `341..409` (~`72px` baseline-to-baseline rhythm) | `~64–68px` / `~1.05–1.10` line-height, slight negative tracking | `3` lines (`45` chars) | `ref-desktop-screenshot \| 1440x2167 \| default \| hero H1 x=141..688, y=197..409` |
| H2 (Section Headings) | Same editorial serif, regular weight (~400), title/sentence case | `Unknown` | `Commission Ledger`: `329x39px` (`y=814..852`); `Restraint as structural clarity`: `515x44px` (`y=1511..1554`); `Studio Inquiries`: `261x39px` (`y=2031..2069`) | `~36–40px` / `~1.15–1.2` line-height | `1` line each (`17–31` chars) | `ref-desktop-screenshot \| 1440x2167 \| default \| Sec. 02 y=814..852; Sec. 03 y=1511..1554; Sec. 04 y=2031..2069` |
| Pull-Quote / Callout | Editorial serif, regular weight (~400), primary ink `#1A1917` | `Unknown` | Text bbox `505x53px` (`x=162..666, y=1669..1721`), inset `20px` right of `2px` accent bar at `x=140..141` | `~20–22px` / `~1.4–1.5` line-height | `2` lines (`95` chars) | `ref-desktop-screenshot \| 1440x2167 \| default \| Sec. 03 quote x=140..666, y=1659..1727` |
| Table Work Title | Editorial serif, regular weight (~400), primary ink `#1A1917` | `Unknown` | Column starts at `x=235`; single-line project titles vertically centered within `~69–70px` row bands | `~19–21px` | `1` line per row | `ref-desktop-screenshot \| 1440x2167 \| default \| ledger col 2 x=235..470, y=1011..1287` |
| Body / Lead Prose | Clean sans-serif, regular weight (~400), muted ink `#5C574F` (hero & Sec. 02) or primary ink `#1A1917` (Sec. 03) | `Unknown` | Hero lead: `481x69px` (`3` lines, `x=140..620`); Sec. 02 intro: `569x46px` (`2` lines, `x=553..1121`); Sec. 03 body: `516x73px` (`3` lines, `x=140..655`) | `~15–16px` / `~1.55–1.65` line-height; measure `~52–64ch` | `2–3` lines | `ref-desktop-screenshot \| 1440x2167 \| default \| hero lead y=440..508; Sec. 02 intro y=770..815; Sec. 03 body y=1555..1627` |
| Section Kickers (`01 / ...`, `02 / ...`, `04 / ...`) | Uppercase wide-tracked monospace, accent `#8C3F2B` | `Unknown` | Cap height `12px` (`y=156..167`, `774..785`, `1990..2001`); note Sec. 03 kicker `03 / MATERIAL DISCIPLINE` renders taller (`16px`, `y=1463..1478`) | `~11–12px` (`~14–15px` on Sec. 03), wide letter-spacing (`~0.10–0.14em`) | `1` line | `ref-desktop-screenshot \| 1440x2167 \| default \| kickers at x=140, y=156, 774, 1463, 1990` |
| Brand Wordmark & Top Nav | Uppercase tracked monospace; brand in `#1A1917`, nav links in `#5C574F` | `Unknown` | Brand bbox `114x11px` (`x=140..253, y=27..37`); nav group `248x11px` (`x=1050..1297, y=27..37`, 3 items) | `~11–12px`, uppercase, wide letter-spacing | `1` line | `ref-desktop-screenshot \| 1440x2167 \| default \| header x=140..1297, y=27..37` |
| Buttons & Filter Tabs | Uppercase tracked monospace | `Unknown` | Primary CTA `206x48px` (`x=140..345, y=548..595`); Secondary Hero CTA `207x48px` (`x=366..572, y=548..595`, `21px` gap); Active tab `89x32px` (`x=140..228, y=891..922`); Sec. 03 button `337x36px` (`x=140..476, y=1764..1799`) | `~11–12px`, uppercase, wide tracking | `1` line | `ref-desktop-screenshot \| 1440x2167 \| default \| hero CTAs y=548..595; tabs y=891..922; Sec. 03 CTA y=1764..1799` |
| Ledger Headers & Numeric / Meta Cells | Uppercase tracked mono headers (`#5C574F`); mono index (`KL-19`) and right-aligned tabular numerals (`AREA`, `YEAR` in `#1A1917`); sans typology & material (`#5C574F`) | `Unknown` | Row height `~69–70px` (`y=1010, 1080, 1149, 1218, 1288`); 6 columns spanning `x=140..1299` (`1160px`) | Headers `~10–11px` uppercase; body cells `~13–14px` | `1` line per cell | `ref-desktop-screenshot \| 1440x2167 \| default \| ledger x=140..1299, y=975..1288` |
| Figure Captions & Footer Meta | Uppercase tracked monospace, `#5C574F` (footer links `#1A1917` with `1px` underline) | `Unknown` | Fig. 01 caption band `43px` tall (`y=552..595`); Fig. 02 caption band `43px` tall (`y=1802..1845`); footer meta `11px` cap height (`y=2079..2089`) | `~11px` uppercase | `1` line | `ref-desktop-screenshot \| 1440x2167 \| default \| Fig. 01 y=552..595; Fig. 02 y=1802..1845; footer y=2079..2093` |

### 2.3 Layout Grid & Rhythm

| Parameter | Value (`Measured` from Screenshot Pixels) | Provenance (`page \| viewport \| state \| image region`) |
| --- | --- | --- |
| Desktop canvas width | `1440px` (`2167px` full-page height) | `ref-desktop-screenshot \| 1440x2167 \| default \| full image` |
| Content container width & outer margins | `1160px` (`x=140..1299`), symmetric `140px` left and right margins | `ref-desktop-screenshot \| 1440x2167 \| default \| header, table rules x=140..1299, Fig. 01/02 right edges x=1299` |
| Strict alignment rails | Left rail locked at `x=140px` across header brand, all 4 kickers, H1/H2s, CTAs, active tab, table, quote bar, and footer; right rail locked at `x=1299px` across nav, Fig. 01, table rules, Fig. 02, and footer links | `ref-desktop-screenshot \| 1440x2167 \| default \| x=140 and x=1299 across y=27..2093` |
| Header height | `68px` (`y=0..68`, terminated by full-bleed `1px` `#D5CFC2` rule at `y=68`) | `ref-desktop-screenshot \| 1440x2167 \| default \| y=0..68` |
| Major section vertical bands | Header `68px` (`y=0..68`); Hero (`01`) `612px` (`y=68..680`); Ledger (`02`) `693px` (`y=680..1373`); Material Discipline (`03`) `557px` (`y=1373..1930`); Commissions Footer (`04`) `237px` (`y=1930..2167`) | `ref-desktop-screenshot \| 1440x2167 \| default \| full-bleed dividers y=68, 680, 1373, 1930` |
| Section vertical padding rhythm | Generous breathing room: `~85–90px` top/bottom inside major bands (`y=68->156` = `88px`; `y=595->680` = `85px`; `y=680->774` = `94px`; `y=1288->1373` = `85px`; `y=1373->1458` = `85px`; `y=1845->1930` = `85px`; footer top `60px` `y=1930->1990`) | `ref-desktop-screenshot \| 1440x2167 \| default \| distances between full rules and content bounds` |
| Asymmetric 2-column ratios | **Hero (`01`):** Text column `~548px` (`x=140..688`) vs. Fig. 01 `460px` (`x=840..1299`) with `152px` open space (or `~60/40` grid with `~700px` left track and `460px` right track); **Section `02` header:** Left kicker+H2 (`x=140..469`) vs. right intro prose (`x=553..1121`); **Section `03`:** Text column `526px` (`x=140..666`) vs. Fig. 02 `552px` (`x=748..1299`), `~82px` gap (`~49/51` split) | `ref-desktop-screenshot \| 1440x2167 \| default \| Sec. 01, 02, 03 horizontal bounds` |
| Mobile / tablet layout | `Unknown` (not present in single desktop screenshot) | `ref-desktop-screenshot \| 1440x2167 \| default \| unobserved` |

### 2.4 Containers & Boundaries

| Pattern | Observed Treatment (`Measured` from Screenshot Pixels) | Provenance (`page \| viewport \| state \| image region`) |
| --- | --- | --- |
| Major sections | Separated solely by full-bleed `1px solid #D5CFC2` horizontal rules on a uniform `#F4F1EA` canvas—no alternating dark/tinted section stripes or enclosing boxes. | `ref-desktop-screenshot \| 1440x2167 \| default \| y=68, 680, 1373, 1930` |
| Architectural plates (Fig. 01 & Fig. 02) | Framed with `1px solid #D5CFC2` outer border, `0px` radius, warm stone mat fill (`#E6DFD1` / `#EAE4D7`), an inner hairline rule separating a `43px` caption strip at the bottom. | `ref-desktop-screenshot \| 1440x2167 \| default \| Fig. 01 x=840..1299, y=246..595; Fig. 02 x=748..1299, y=1458..1845` |
| Buttons & filter controls | Sharp `0px` corners; primary CTA solid `#8C3F2B` fill (`48px` tall); secondary buttons transparent (`#F4F1EA`) with `1px solid #D5CFC2` border (`48px` hero, `36px` Sec. 03); active filter tab `#EAE4D7` fill + `1px solid #8C3F2B` border (`32px` tall); inactive tabs borderless text. | `ref-desktop-screenshot \| 1440x2167 \| default \| y=548..595, y=891..922, y=1764..1799` |
| Pull-quote | No background box; bounded exclusively by a `2px` vertical `#8C3F2B` left rule (`x=140..141, y=1659..1727`) with `20px` left text inset. | `ref-desktop-screenshot \| 1440x2167 \| default \| x=140..666, y=1659..1727` |
| Elevation / shadows | Flat (`none`) everywhere on the visible page. | `ref-desktop-screenshot \| 1440x2167 \| default \| full image` |

---

## 3. Design Laws (`Inferred`)

### Law 1 — Indexed Editorial Section Grammar
- **Rule:** Every major page band opens on the `x=140px` left rail with a two-part header: a zero-padded uppercase monospace kicker in accent `#8C3F2B` (`NN / LABEL`), followed immediately by a regular-weight editorial serif heading (`H1` in Section `01`, `H2` in Sections `02`–`04`).
- **Evidence:** Section `01` (`01 / KYOTO & COPENHAGEN` + H1 at `y=156..409`), Section `02` (`02 / SELECTED WORKS` + `Commission Ledger` at `y=774..852`), Section `03` (`03 / MATERIAL DISCIPLINE` + `Restraint as structural clarity` at `y=1463..1554`), Section `04` (`04 / COMMISSIONS` + `Studio Inquiries` at `y=1990..2069`).
- **Holding Condition:** Applies to all top-level page bands and should generalize to inner/detail page sections.
- **Exceptions:** Notice Section `03`'s kicker (`03 / MATERIAL DISCIPLINE`) renders slightly larger (`16px` bbox height) than kickers `01`, `02`, and `04` (`12px` bbox height); whether this is an intentional typographic shift or minor source inconsistency cannot be confirmed without CSS inspection.

### Law 2 — Three-Voice Typographic Division of Labor
- **Rule:** Assign strict semantic roles to three contrasting type voices: **Serif** carries editorial voice and titles (H1, H2, pull-quotes, project names in the ledger); **Sans-serif** carries explanatory prose and categorical metadata (lead paragraphs, typology, material descriptions); **Uppercase wide-tracked Monospace** carries structural indexing, navigation, controls, column headers, figure captions, and numeric/code identifiers (`KL-19`, `420`, `2025`).
- **Evidence:** Hero (serif H1 + sans lead + mono kicker/CTAs), Ledger (mono `INDEX`/`AREA`/`YEAR` + serif `WORK` + sans `TYPOLOGY`/`MATERIAL`), Section `03` (serif H2 & quote + sans body + mono kicker/button/caption).
- **Holding Condition:** Holds wherever narrative content coexists with catalog or specification data.
- **Exceptions:** None observed in the desktop screenshot; serif/sans pairing inside dense multi-paragraph technical pages or forms is `Unknown`.

### Law 3 — Hairline-Ruled Architectural Ledger (Anti-Card Catalog)
- **Rule:** Present structured catalogs as full-container-width horizontal ledgers bounded by `1px` rules (`#D5CFC2` top/row rules, stepped up to `1px` `#1A1917` under the header row), with uppercase tracked mono column headers, generous vertical row air (`~69–70px`), serif primary titles, muted sans secondary attributes, and right-aligned tabular numeric columns (`AREA`, `YEAR`).
- **Evidence:** Section `02` ledger (`x=140..1299, y=939..1288`), featuring top rule at `y=939`, darker header bottom rule at `y=1010`, and 4 evenly spaced rows (`y=1080, 1149, 1218, 1288`) with right-aligned metrics at `x=1176..1201` and `x=1249..1282`.
- **Holding Condition:** Holds on wide viewports (`1440px`) for 4–6 column comparative indexes.
- **Exceptions:** Narrow/mobile responsive collapse (`<=768px`) is `Unknown` and will require either horizontal scroll or structured key-value stacking on target implementation.

### Law 4 — Rationed Terracotta Accent Discipline
- **Rule:** Keep the canvas overwhelmingly quiet (`~88%` `#F4F1EA` warm paper + neutral warm stone/charcoal) and spend the single accent (`#8C3F2B`, `<0.5%` of page pixels) exclusively on directional signals: section index kickers, **one** primary filled CTA on the page, the active filter border/text, and the `2px` quote rail.
- **Evidence:** Hero primary CTA (`x=140..345, y=548..595`) is the sole filled accent button; secondary hero CTA (`x=366..572`) and Section `03` CTA (`x=140..476, y=1764..1799`) step back to outlined neutral buttons; inactive filter tabs drop both fill and border.
- **Holding Condition:** Holds across marketing, editorial, and catalog views to maintain calm visual hierarchy.
- **Exceptions:** Dashed structural datum lines inside Fig. 02 also borrow the muted terracotta hue for visual cohesion with the page accent.

### Law 5 — Open-Canvas Separation via Hairlines & Whitespace
- **Rule:** Separate regions with full-bleed `1px` rules (`#D5CFC2`) and `~85px` vertical padding rather than enclosed card boxes, shaded section alternating backgrounds, or drop shadows. Reserve tonal `#EAE4D7` / `#E6DFD1` fills strictly for mounted technical plates and active filter chips.
- **Evidence:** Four full-bleed dividers (`y=68, 680, 1373, 1930`) with `85–94px` clearances; pull-quote uses a bare `2px` left rule without background shading; Section `02` header splits title left and intro prose right over open `#F4F1EA` canvas.
- **Holding Condition:** Holds whenever content density stays moderate and the left rail (`x=140px`) provides clear vertical anchoring.
- **Exceptions:** Technical illustrations (`Fig. 01`, `Fig. 02`) explicitly use bordered tonal mats so drawings read as mounted architectural plates.

### Law 6 — Responsive Collapse Rules (`Unknown`)
- **Rule:** `Unknown` — responsive breakpoint thresholds, column stacking order, navigation collapse, and ledger table adaptation cannot be observed from a single `1440px` desktop image.
- **Evidence:** Single desktop capture only (`1440x2167`).
- **Holding Condition / Exceptions:** Must be explicitly defined as `Target Decision` rules when adapting to tablet/mobile viewports.

---

## 4. Imagery, Graphics & Motion Direction

### 4.1 Imagery & Technical Plates (`Measured` / `Inferred (visual sampling)`)
- **Visual Character:** Flat, orthogonal architectural line drawings (elevation in `Fig. 01`, axial floor plan in `Fig. 02`) rendered in the exact site palette (`#1A1917` linework, `#8C3F2B` accent roof/datum lines, warm limestone/timber neutrals `#EFEAE0` / `#E3DCCD` / `#DDD6C7`), with internal uppercase monospace annotations (`SPAN 24.80 M / SOUTH ELEVATION / SCALE 1:100`, `FIG. 02 — AXIAL PLAN / KYOTO COURTYARD HOUSE`). Zero stock photography or glossy 3D renders.
- **Aspect Ratios & Framing (`Measured` from PNG pixels):**
  - `Fig. 01` (Hero right column): outer framed plate `460x350px` (`~1.31:1`), inner drawing area `414x261px` (`~1.59:1`, close to `16:10`), `~22–23px` mat padding around top/sides, `43px` separated caption footer (`FIG. 01 — KAMAKURA TIMBER PAVILION, 24.8 M CLEAR SPAN`). Bottom edge aligns flush (`y=595`) with the hero CTA buttons!
  - `Fig. 02` (Section `03` right column): outer framed plate `552x388px` (`~1.42:1`), inner drawing area `492x285px` (`~1.73:1`, close to `16:9`), `~29–30px` mat padding, `43px` separated caption footer (`FIG. 02 — AXIAL PLAN STUDY, KYOTO STONE COURTYARD (1:100)`).
- **Surface Integration:** Column-aligned to the `x=1299px` right rail (never full-bleed), enclosed in `1px solid #D5CFC2` with `0px` radius, creating a gallery-plate specimen feel rather than a decorative hero banner.
- **Implementation format (`Unknown`):** Whether the drawings are inline `<svg>`, `<img>` (SVG/PNG), or `<canvas>` is `Unknown` from a static screenshot.

### 4.2 Motion & Scroll Direction (`Unknown`)
- **Transition durations, easings, hover micro-interactions:** `Unknown` (static image).
- **Header scroll behavior (static vs. sticky/fixed):** `Unknown` (static image).
- **Scroll-triggered reveals / parallax:** `Unknown` (static image).
- **`prefers-reduced-motion: reduce` handling:** `Unknown` (static image).

---

## 5. Deliberate Omissions (Negative Constraints)

Observed directly in the desktop default screenshot (note: absence during `:hover`/`:focus`/mobile states cannot be proven from one static image):

| Omitted Pattern | Screenshot Evidence (`Measured`) | Classification |
| --- | --- | --- |
| Zero border-radius (`0px` corners everywhere) | Primary CTA corners at `(140,548)`, `(345,548)`, `(140,595)`, `(345,595)` are 100% solid `#8C3F2B`; secondary CTAs, active tab, and both figure frames have crisp `90°` corners. | **Hard invariant** (core to the architectural drafting aesthetic) |
| Zero box-shadows / drop-shadows / blurs | No tonal gradient halo or elevation feathering around any frame, button, or header divider across `1440x2167`. | **Hard invariant** |
| Zero background gradients | All fills (`#F4F1EA`, `#EAE4D7`, `#E6DFD1`, `#8C3F2B`) are flat matte solids. | **Hard invariant** |
| Zero boxed multi-card grids | Works catalog (`02`) uses a hairline typographic ledger instead of image cards or bento tiles. | **Hard invariant** for index/catalog views; **Adaptable** if target domain requires visual thumbnails |
| Zero decorative UI icons / emoji / pill badges | Header nav (`3` bare text links), CTA buttons, filter tabs, and footer links contain pure typography—zero chevrons, arrows, search icons, or rounded pill tags. | **Hard invariant** for chrome restraint; **Adaptable** only where target functional affordances genuinely require icons |
| Zero second accent color | Only `#8C3F2B` departs from warm stone/charcoal neutrals (`0.36%` of pixels). | **Hard invariant** (reserve additional semantic colors strictly for functional status/error states if needed) |
| Zero dark hero banner / centered marketing stack | Page starts immediately on the `#F4F1EA` paper canvas with strict `x=140px` left-aligned editorial typography. | **Hard invariant** |

---

## 6. Unknowns & Evidence Gaps (`Unknown`)

Because only a single static desktop PNG was provided, the following dimensions are **explicitly `Unknown`** and must **not** be fabricated:

1. **Non-desktop breakpoints (`Unknown`):**
   - Tablet (`768x1024`), mobile (`375x812`), and narrow (`320x568`) layouts, breakpoint media-query thresholds, outer margin scaling, H1 fluid clamping, header nav wrapping/menu behavior, 2-column grid collapse order, and ledger table overflow/stacking strategy.
2. **Interactive states (`Unknown`):**
   - `:hover` treatments on nav links, primary/secondary buttons, inactive/active filter tabs, ledger rows, and footer links.
   - `:focus-visible` outline color, width, offset, or ring treatment for keyboard navigation.
   - `:active` / pressed states and client-side behavior of filter tabs (`ALL (4)`, `CIVIC`, `RESIDENTIAL`, `EXHIBITION`) and `INSPECT ACOUSTIC & DAYLIGHT PROTOCOL`.
   - Form controls, inputs, disclosure panels, and validation/error states (none appear in the screenshot).
3. **Motion & scroll mechanics (`Unknown`):**
   - CSS `transition-duration` / `transition-timing-function`, keyframe animations, scroll-reveal triggers, sticky vs. static `<header>` behavior on scroll, and `prefers-reduced-motion: reduce` overrides.
4. **Typography files & exact CSS metrics (`Unknown`):**
   - Exact CSS `font-family` stacks, font licenses/sources (`@font-face` vs. local system stack), exact `font-size`, `line-height`, `letter-spacing`, `font-variant-numeric: tabular-nums`, and why Section `03`'s kicker (`16px` bbox height) differs from kickers `01`/`02`/`04` (`12px`).
5. **DOM semantics, accessibility & technical coverage (`Unknown`):**
   - Semantic tags (`<table>` vs. CSS grid, `<figure>`/`<figcaption>`, `<blockquote>`, skip links, `aria-pressed`/`aria-selected` on tabs), SVG vs. raster asset implementation, dark mode (`prefers-color-scheme: dark`), print stylesheet, and inner/detail or holdout page layouts.

---

## 7. Target Token Mapping (`Target Decision`)

> **Analysis-only boundary:** No target site files were inspected or edited. The CSS custom properties below provide a framework-agnostic starter token layer translating verified screenshot parameters alongside explicit `Target Decision` guardrails for unobserved dimensions.

```css
:root {
  /* Palette — pixel-sampled from screenshot (verified WCAG AA text contrast) */
  --wtt-canvas: #F4F1EA;        /* Canvas ground */
  --wtt-surface: #EAE4D7;       /* Framed figure mats, caption bands, active tab fill */
  --wtt-surface-deep: #E6DFD1;  /* Hero figure outer mat */
  --wtt-plate: #EFEAE0;         /* Inner drawing/diagram paper */
  --wtt-ink: #1A1917;           /* 15.57:1 on --wtt-canvas (AAA) */
  --wtt-ink-muted: #5C574F;     /* 6.35:1 on --wtt-canvas, 5.66:1 on --wtt-surface (AA+) */
  --wtt-accent: #8C3F2B;        /* 6.51:1 on --wtt-canvas; #F4F1EA text on accent = 6.51:1 (AA+) */
  --wtt-rule: #D5CFC2;          /* 1.38:1 decorative structural divider */

  /* Typography — Target Decision: safe local/system editorial fallbacks (exact reference fonts Unknown) */
  --wtt-font-display: "Iowan Old Style", "Palatino Linotype", Georgia, serif;
  --wtt-font-body: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --wtt-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  /* Geometry — Measured from 1440px screenshot */
  --wtt-container-max: 1160px;
  --wtt-radius: 0px;
  --wtt-rule-width: 1px;
  --wtt-quote-bar-width: 2px;
  --wtt-shadow: none;

  /* Spacing rhythm — Measured desktop baseline + Target Decision fluid bounds for Unknown mobile */
  --wtt-header-height: 68px;
  --wtt-section-pad-y: clamp(48px, 6vw, 88px);
  --wtt-gutter-x: clamp(20px, 9.7vw, 140px);

  /* Interactive & Motion — Target Decision placeholders (all Unknown in single static PNG) */
  --wtt-focus-ring: 2px solid #8C3F2B;
  --wtt-focus-offset: 3px;
  --wtt-transition-fast: 150ms ease;
}
```

### Key `Target Decision` Notes for Future Transfer
1. **System Font Fallbacks (`Target Decision`):** Because exact webfont files are `Unknown`, use a high-contrast editorial serif + clean neutral sans + crisp monospace fallback stack (or the target project's licensed fonts) rather than guessing proprietary font names.
2. **Contrast & Interactive Borders (`Target Decision`):** All sampled text/background pairings already exceed WCAG AA (`>= 5.66:1`). Because `#D5CFC2` against `#F4F1EA` is `1.38:1`, keep it for decorative rules and framed plates, and ensure secondary buttons rely on high-contrast ink labels (`15.57:1`) plus an explicit `:hover`/`:focus-visible` border darkening (e.g., to `#1A1917` or `#8C3F2B`) when implementing interactive states.
3. **Unobserved Breakpoints, Focus & Motion (`Target Decision`):** Explicitly author tablet/mobile single-column collapse, narrow-viewport ledger responsiveness (`375px`/`320px`), visible `:focus-visible` outlines (`2px solid #8C3F2B`, `3px` offset), and `@media (prefers-reduced-motion: reduce)` zero-motion rules when moving to Taste-Transfer mode.
4. **Kicker Size Consistency (`Target Decision`):** Standardize all section kickers to one consistent scale (`~11–12px` uppercase mono) unless an explicit editorial reason favors enlarging a specific section kicker.
