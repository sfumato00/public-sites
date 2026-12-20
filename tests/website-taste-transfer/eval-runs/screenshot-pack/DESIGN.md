---
schema: website-taste-transfer.design.v1
source_type: screenshot_pack
sources:
  - id: ref-desktop
    label: desktop
    input: "tests/website-taste-transfer/fixtures/reference-screenshot/reference-desktop-1440x900.png"
    dimensions: "1440x2167"
    viewports: ["1440x900 (full-page capture)"]
    states: ["default"]
  - id: ref-mobile
    label: mobile
    input: "tests/website-taste-transfer/eval-runs/analysis-url/evidence/viewport-375x812-full.png"
    dimensions: "375x3233"
    viewports: ["375x812 (full-page capture)"]
    states: ["default"]
evidence:
  screenshot_analyzer: "tests/website-taste-transfer/eval-runs/screenshot-pack/screenshot-evidence.json"
  observed_dimensions: ["desktop", "mobile"]
  unknown_dimensions: ["tablet", "hover", "focus-visible", "scroll", "reduced-motion", "holdout"]
  blind_test_eligible: false
tokens:
  color:
    canvas: "#F4F1EA"
    surface: "#EAE4D7"
    surface_mat_hero: "#E6DFD1"
    surface_sheet: "#EFEAE0"
    ink: "#1A1917"
    ink_muted: "#5C574F"
    accent: "#8C3F2B"
    rule: "#D5CFC2"
  typography:
    display: "Unknown (visually high-contrast editorial old-style serif)"
    body: "Unknown (visually clean humanist/neo-grotesque sans-serif)"
    mono: "Unknown (visually uppercase-tracked technical monospace)"
  geometry:
    radius_default: "0px"
    rule_width: "1px"
    quote_rule_width: "2px"
    shadow_default: "none"
    desktop_content_width: "1160px"
    desktop_outer_gutter: "140px"
    mobile_outer_gutter: "18px"
---

# Design System Analysis — Screenshot Pack (`desktop` + `mobile`)

> **Provenance Discipline:** This document was synthesized exclusively from two static PNG screenshots and deterministic pixel telemetry (`tests/website-taste-transfer/eval-runs/screenshot-pack/screenshot-evidence.json`). No HTML, CSS, or DOM was inspected. Solid fills, hairline rules, content rails, and box coordinates are tagged `Measured (screenshot pixels)`; anti-aliased glyph colors and estimated type metrics are tagged `Inferred (visual sampling)`; every unobserved viewport, state, or CSS declaration is tagged `Unknown` and paired with an explicit `Derived Target Default (unobserved in reference)` for safe downstream transfer.

---

## 1. Capture Scope & Coverage Limits

### Inspected Inputs

| View Label | Source File | Pixel Dimensions | Observed State | Provenance Method |
|---|---|---|---|---|
| `desktop` | `tests/website-taste-transfer/fixtures/reference-screenshot/reference-desktop-1440x900.png` | `1440x2167` (aspect `0.665`) | `default` (static full-page) | `inspect_screenshot.mjs` + direct PNG pixel inspection |
| `mobile` | `tests/website-taste-transfer/eval-runs/analysis-url/evidence/viewport-375x812-full.png` | `375x3233` (aspect `0.116`) | `default` (static full-page) | `inspect_screenshot.mjs` + direct PNG pixel inspection |

### Narrowed Coverage Matrix

- **Observed (`2 / 8` canonical dimensions):** `desktop` (`default` state), `mobile` (`default` state). Providing both views narrows responsive breakpoint unknowns compared to single-screenshot mode by confirming single-column collapse, mobile typography scaling, tab wrapping, mobile table column visibility, and intrinsic-width button stacking.
- **Strictly `Unknown` (`6 / 8` canonical dimensions + CSS/DOM specifics):** `tablet` (`~768px`–`1024px`), `:hover`, `:focus-visible`, `scroll` behavior (sticky vs static header, scroll reveals), `prefers-reduced-motion: reduce`, and `holdout` inner-page grammar—plus exact CSS `font-family` stacks/webfont files, active/expanded `aria-controls` disclosure panel styling, inactive-to-active filter tab transitions, the mechanism hiding/scrolling mobile table numeric columns (`AREA (SQM)`, `YEAR`), `320px` narrow-screen wrapping, dark mode, and print styles.
- **Holdout Blind Test Status:** **`Blind Test: Not Executed (reference coverage limited — no holdout screenshot was provided in this pack)`**. Because `coverageMatrix.blindTestEligible` is `false`, inner/detail page generalization has not been blind-tested and must not be claimed as validated.

### Analyzer Telemetry Notes (Transparency)

Two deterministic edge cases in `screenshot-evidence.json` were verified directly against the PNG pixels:
1. **Mobile `horizontalRules` 24-entry cap:** In `mobile` (`375px` wide), `Fig. 01`'s internal horizontal elevation lines (`x:36..338`, `303px` = `80.8%` of viewport width) satisfied the `>= 60%` row-span heuristic and occupied 12 of the 24 capped `horizontalRules` entries, truncating output at `y=2011`. Direct PNG scanning confirmed the remaining full-bleed section divider at `y=2896` (`1px`, `#D5CFC2`) and `Fig. 02`'s border (`x:18..356, y:2571..2843`).
2. **Mobile header left edge (`x=0`) vs `contentRails` (`leftRailX: 18`):** Because `inspect_screenshot.mjs` filters columns with `< 0.8%` vertical activity (`25px` on `3233px` height), it reported `leftRailX: 18` for the mobile page body while smoothing over the 2-row mobile header (`y:17..27` and `y:50..60`, `22px` total ink height), whose glyphs actually begin flush at `x=0`. Both the main `18px` rail and the `x=0` mobile header edge are recorded below.

---

## 2. Visual Parameters

### 2.1 Palette & Usage Scope

| Role | Hex | Coverage (Desktop / Mobile) | Allowed Usage Scope | Provenance |
|---|---|---|---|---|
| **Canvas (Primary Background)** | `#F4F1EA` | `87.60%` / `80.76%` | Page background across all four sections, header, secondary/disclosure button interiors, and `Fig. 02` inner plan sheet | `Measured (screenshot pixels)` (`desktop` & `mobile` `canvasHex`) |
| **Secondary Surface** | `#EAE4D7` | `2.89%` / `4.79%` | Active filter tab fill (`desktop x:141..227, y:892..921`), `Fig. 01` caption band (`desktop y:553..594`), and `Fig. 02` outer mat + caption band (`desktop x:749..1298, y:1459..1844`) | `Measured (screenshot pixels)` (`dominantColors[1]`, region fills) |
| **Hero Figure Mat Surface** | `#E6DFD1` | `1.01%` / `1.40%` | `Fig. 01` upper diagram mat surrounding the elevation sheet (`desktop x:841..1298, y:247..551`) | `Measured (screenshot pixels)` (`dominantColors[4]/[3]`, `x=850, y=255`) |
| **Diagram Sheet Tint** | `#EFEAE0` | `2.11%` / `2.86%` | `Fig. 01` inner architectural drawing canvas (`desktop x:865..1274, y:271..527`) | `Measured (screenshot pixels)` (`dominantColors[2]`, inner bbox) |
| **Hairline Rule & Border** | `#D5CFC2` | `0.92%` / `1.00%` | Full-bleed `1px` section dividers, table row dividers, secondary & disclosure button `1px` borders, figure `1px` outer frames and internal caption rules | `Measured (screenshot pixels)` (`horizontalRules`, box borders) |
| **Primary Ink** | `#1A1917` | `0.82%` / `0.84%` | `H1`, `H2`, header brand mark, Section 03 editorial prose & pull-quote, table `WORK` titles and numeric cells, `1px` table header bottom rule (`desktop y=1010`, `mobile y=1415`), footer links & `1px` underlines | `Measured (screenshot pixels)` (table header rule & solid fills) + `Inferred (visual sampling)` (glyph cores) |
| **Muted Ink** | `~#5C574F` | Sub-pixel text cores | Header nav links, hero & Section 02 intro paragraphs, table column headers, `INDEX` codes, inactive filter tabs, figure captions, footer studio location subtitle | `Inferred (visual sampling)` (darkest anti-aliased glyph cores across `desktop` nav/body/table headers; exact CSS hex `Unknown`) |
| **Primary Accent** | `#8C3F2B` | `0.36%` / `0.85%` | Strictly restrained to: primary CTA solid fill (`desktop x:140..345, y:548..595`; `mobile x:18..223, y:474..520`), active filter tab `1px` border (`desktop x:140..228, y:891..922`), pull-quote `2px` left bar (`desktop x:140..141, y:1659..1727`; `mobile x:18..19, y:2342..2470`), section kickers (`01 /`–`04 /`), and small architectural diagram roof/axis accents. Never used as section background fills. | `Measured (screenshot pixels)` (`accentCandidates[0]`, CTA/tab/quote bar fills) + `Inferred (visual sampling)` (kicker glyph cores) |
| **Accent Button Label Ink** | `~#F4F1EA` | Inside `#8C3F2B` CTA | Uppercase label `BROWSE WORKS INDEX` on solid `#8C3F2B` primary CTA | `Inferred (visual sampling)` (brightest glyph cores inside `desktop x:155..330, y:558..585`) |

### 2.2 Typography Scale & Wrapping

Exact CSS `font-family`, `font-size`, `font-weight`, `line-height`, and `letter-spacing` declarations are **`Unknown`** without DOM/CSS access. The table below pairs deterministic pixel ink bounds (`Measured (screenshot pixels)`) with visually estimated typographic parameters (`Inferred (visual sampling)`).

| Role | Visual Family Class | CSS Stack | Measured Vertical Ink / Pitch (`desktop` / `mobile`) | Estimated Scale & Styling (`Inferred (visual sampling)`) | Ink Tone | Observed Line Wrap (`1440px` / `375px`) | Provenance |
|---|---|---|---|---|---|---|---|
| **Hero `H1`** | High-contrast old-style serif | `Unknown` | Line pitch `~71–72px` (`y:197..409`, `3` lines) / `~42px` (`y:180..305`, `3` lines); max line width `547px` / `324px` | `~64–68px` desktop / `~38–40px` mobile; regular (`400`), tight leading (`~1.06–1.10`), sentence case | `#1A1917` | `3` lines / `3` lines | `Measured (screenshot pixels)` (bounds) + `Inferred (visual sampling)` (size/weight) |
| **Section `H2`** (`02`, `03`, `04`) | High-contrast old-style serif | `Unknown` | Single-line glyph span `39px` tall (`desktop y:814..852`, `1511..1549`, `2031..2069`) / `28–29px` tall (`mobile y:1051..1078`, `2996..3023`) | `~36–40px` desktop / `~26–30px` mobile; regular (`400`), tight leading (`~1.15`), sentence case | `#1A1917` | `1` line each / `1` line (`02`, `04`), `2` lines (`03`) | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Lead / Intro Body** (Hero, Sec 02) | Humanist / neo-grotesque sans | `Unknown` | Line pitch `~27–28px` (`17px` glyph band; desktop `y:440..508`, width `480px`; Sec 02 `y:771..814`, width `568px`) / `~28px` (`mobile y:337..433`, width `320px`) | `~16–18px`; regular (`400`), open leading (`~1.55–1.65`), measure `~52–62ch` desktop | `~#5C574F` | Hero `3` / `4` lines; Sec 02 `2` / `4` lines | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Editorial Body** (Sec 03) | Humanist / neo-grotesque sans | `Unknown` | Line pitch `~28px` (`17px` glyph band; desktop `y:1554..1626`, width `514px` / mobile `y:2182..2308`, width `328px`) | `~16–17px`; regular (`400`), leading `~1.6`, darker primary ink for body essay | `#1A1917` | `3` lines / `5` lines | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Pull-Quote** (Sec 03) | High-contrast old-style serif | `Unknown` | Block height `69px` (`desktop y:1659..1727`, width `~504px` inset from `2px` bar) / `129px` (`mobile y:2342..2470`) | `~22–24px` desktop / `~20–22px` mobile; regular (`400`), leading `~1.4`, upright (non-italic) | `#1A1917` | `2` lines / `4` lines | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Kickers (`01`, `02`, `04`)** | Technical monospace | `Unknown` | Cap height `11px` (`desktop y:156..166`, `774..784`, `1990..2000`; `mobile y:142..152`, `1012..1022`, `2956..2966`) | `~12px`, uppercase, tracked (`~0.12–0.16em`), `NN / LABEL` format | `#8C3F2B` | `1` line / `1` line | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Kicker (`03`) Anomaly** | Technical monospace | `Unknown` | Cap height `16px` (`desktop y:1463..1478`, `mobile y:2069..2084`, width `299px`) | Visibly larger (`~15–16px` vs `~12px` on `01/02/04`), uppercase tracked `03 / MATERIAL DISCIPLINE` | `#8C3F2B` | `1` line / `1` line | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Header Brand & Nav** | Technical monospace | `Unknown` | Cap height `11px` (`desktop y:27..37`; `mobile y:17..27` brand, `y:50..60` nav) | `~12–13px`, uppercase, wide tracking; brand `#1A1917`, nav links `~#5C574F` | `#1A1917` / `~#5C574F` | `1` row / `2` rows | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Buttons & Filter Tabs** | Technical monospace | `Unknown` | CTA boxes `48px` (`desktop`) / `47px` (`mobile`) tall; disclosure `36px` tall; active tab `32px` tall; glyph height `~9–11px` | `~11–12px`, uppercase, tracked (`~0.10–0.14em`), single-line labels | `#F4F1EA` (primary), `#1A1917` / `~#5C574F` | `1` line / `1` line (tabs wrap `1` -> `2` rows) | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Table Header (`th`)** | Technical monospace | `Unknown` | Glyph band `desktop y:975..1005`, `mobile y:1375..1410` (`~9–10px` cap height) | `~11px`, uppercase, wide tracking, above `1px #1A1917` rule | `~#5C574F` | `1` line / `1` line (`6` cols / `4` visible cols) | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Table `WORK` Title** | High-contrast old-style serif | `Unknown` | Row pitch `69–70px` (`desktop`) / `134–141px` (`mobile`) | `~20–22px` desktop / `~18–20px` mobile; regular (`400`), sentence case | `#1A1917` | `1` line / `3` lines per entry | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Table `INDEX` & Numeric Cells** | Technical monospace | `Unknown` | `INDEX` width `43px` (`x:141..183` desktop, `x:19..61` mobile); `AREA` `x1=1201`; `YEAR` `x1=1282..1283` | `~13–14px`; `INDEX` in muted ink `~#5C574F`, `AREA`/`YEAR` in `#1A1917` right-aligned tabular numerals | `~#5C574F` / `#1A1917` | `1` line / `1` line (`INDEX` only visible on mobile) | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |
| **Figure Captions & Footer Links** | Technical monospace | `Unknown` | Caption band `42px` (`desktop`) / `60px` (`mobile` 2-line `Fig. 01`); footer links `11–12px` tall with `1px #1A1917` underline `3px` below (`desktop y=2093`, `mobile y=3115, 3158`) | `~11–12px`, uppercase, tracked; captions `~#5C574F`, footer links `#1A1917` | `~#5C574F` / `#1A1917` | Captions `1` / `2` lines; links inline / stacked | `Measured (screenshot pixels)` + `Inferred (visual sampling)` |

### 2.3 Layout Grid & Rhythm

| Parameter | Desktop (`1440x2167`) | Mobile (`375x3233`) | Provenance |
|---|---|---|---|
| **Content Rails & Width** | `leftRailX: 140`, `rightRailX: 1299`, `contentWidthPx: 1160` (`140px` symmetric outer margins) | `leftRailX: 18`, `rightRailX: 356`, `contentWidthPx: 339` (`18px` symmetric outer margins across main sections; header text flush at `x=0`) | `Measured (screenshot pixels)` (`screenshot-evidence.json` `contentRails` + header edge probe) |
| **Header Height & Layout** | `68px` (`y:0..67` above `y=68` rule); single horizontal row, brand left (`x:140..253`), 3 nav links right (`x:1050..1297`) | `86px` (`y:0..85` above `y=86` rule); 2 stacked rows, brand `y:17..27`, nav `y:50..60`, both starting at `x=0` | `Measured (screenshot pixels)` (`horizontalRules[0]` & header bands) |
| **Section Vertical Cadence** | Hero `611px` (`y:69..679`), Sec 02 `692px` (`y:681..1372`), Sec 03 `556px` (`y:1374..1929`), Footer `236px` (`y:1931..2166`) | Hero `869px` (`y:87..955`), Sec 02 `1054px` (`y:957..2010`), Sec 03 `884px` (`y:2012..2895`), Footer `336px` (`y:2897..3232`) | `Measured (screenshot pixels)` (full-bleed rule `y` intervals) |
| **Hero Column Split** | 2-column asymmetric split: left text/CTA `x:140..687` (`~59%` incl. gutter), right `Fig. 01` `x:840..1299` (`460px` = `39.7%`); bottom edges aligned (`y=595` CTA bottom = `y=595` Fig 01 bottom) | 1-column stack (`1fr`): kicker -> H1 -> body -> primary CTA -> secondary CTA -> `Fig. 01` (`339x288px`) | `Measured (screenshot pixels)` (desktop & mobile bounding boxes) |
| **Sec 02 Intro & Filter Bar** | 2-column header split: left kicker + H2 (`x:140..469`, `y:774..852`) paired with right intro prose (`x:553..1121`, `y:771..814`, top-aligned). Single-row filter bar (`y:891..922`) above `y=939` container rule. | 1-column stack: kicker -> H2 -> 4-line intro -> 2-row wrapped filter bar (`y:1257..1316`) above `y=1345` container rule. | `Measured (screenshot pixels)` |
| **Sec 02 Ledger Columns** | 6 columns inside `1160px` (`x:140..1299`): `INDEX` (`141..183`), `WORK` (`235..470`), `TYPOLOGY` (`628..701`), `MATERIAL` (`770..945`), `AREA (SQM)` (`1123..1201`, right-aligned), `YEAR` (`1249..1283`, right-aligned). | 4 visible columns inside `339px` (`x:18..356`): `INDEX` (`19..61`), `WORK` (`79..169`), `TYPOLOGY` (`186..247`), `MATERIAL` (`277..338`). `AREA (SQM)` & `YEAR` absent from `375px` frame. | `Measured (screenshot pixels)` (column horizontal ink clusters) |
| **Sec 03 Split** | 2-column balanced split: left prose + quote + disclosure (`x:140..665`, `526px`) + `~83px` gutter + right `Fig. 02` (`x:748..1299`, `552x388px`). | 1-column stack (`1fr`): kicker -> H2 -> prose -> quote (`2px` bar) -> disclosure button -> `Fig. 02` (`339x273px`). | `Measured (screenshot pixels)` |
| **Footer Split** | 2-column bottom/baseline-aligned split: left kicker/H2/subtitle (`x:140..523`, subtitle `y:2079..2089`), right 2 inline links (`x:956..1298`, `y:2079..2090`). | 1-column stack (`1fr`): kicker -> H2 -> 2-line subtitle -> Link 1 (`y:3101..3115`) -> Link 2 (`y:3144..3158`). | `Measured (screenshot pixels)` |

### 2.4 Containers & Boundaries

| Element | Separation Mechanism | Border / Rule | Radius | Elevation | Provenance |
|---|---|---|---|---|---|
| **Page Sections** | Full-bleed horizontal hairline dividers | `1px solid #D5CFC2` (`spanPx: 1440` desktop at `y=68, 680, 1373, 1930`; `spanPx: 375` mobile at `y=86, 956, 2011, 2896`) | `0px` | `none` | `Measured (screenshot pixels)` |
| **Primary CTA (`BROWSE WORKS INDEX`)** | Solid `#8C3F2B` fill (`206x48px` desktop, `206x47px` mobile) | None (solid fill) | `0px` (`sharpCornerCount: 4/4`, `likelyZeroRadius: true` on both views) | `none` | `Measured (screenshot pixels)` (`screenshot-evidence.json` `cornerChecks`) |
| **Secondary CTA & Disclosure Trigger** | Transparent canvas `#F4F1EA` interior with hairline outline (`207x48px` / `207x47px`; disclosure `337x36px` on both views) | `1px solid #D5CFC2` | `0px` (sharp 90° pixel corners) | `none` | `Measured (screenshot pixels)` |
| **Active Filter Tab (`ALL (4)`)** | Tonal fill shift `#EAE4D7` + accent hairline (`89x32px` on both views) | `1px solid #8C3F2B` | `0px` (`4/4` corner pixels `#8C3F2B`) | `none` | `Measured (screenshot pixels)` |
| **Ledger Table Rules** | Hairline-only rows (zero zebra striping, zero vertical cell borders, zero outer box) | Header bottom `1px solid #1A1917`; filter & row dividers `1px solid #D5CFC2` (`1160px` desktop / `339px` mobile) | `0px` | `none` | `Measured (screenshot pixels)` |
| **Architectural Figures (`Fig. 01`, `Fig. 02`)** | Framed flat plate with inner tonal mat + internal `1px` caption divider | Outer `1px solid #D5CFC2`; caption rule `1px solid #D5CFC2` (`desktop y=552, 1802`; `mobile y=842`) | `0px` | `none` | `Measured (screenshot pixels)` |
| **Pull-Quote Callout** | Left vertical accent bar only (no background box) | Left `2px solid #8C3F2B` (`desktop x:140..141, h=69px`; `mobile x:18..19, h=129px`) | `0px` | `none` | `Measured (screenshot pixels)` |

---

## 3. Design Laws (`Inferred`)

### Law 1 — Strict Left-Rail Architectural Spine
- **Rule:** Every major page element—kickers, headings, body copy, button groups, filter bars, table left edges, pull-quote accent bars, and footer metadata—locks onto a single vertical left rail (`x=140px` at `1440px`; `x=18px` at `375px`), with mirrored outer margins defining a clean inner column (`1160px` desktop, `339px` mobile).
- **Evidence:** `desktop` `contentRails` (`leftRailX: 140`, `rightRailX: 1299`, `symmetricMargins: true`) verified across header (`x=140`), Hero CTA (`x0=140`), Sec 02 active tab (`x0=140`), table rules (`xStart=140, xEnd=1299`), Sec 03 quote bar (`x0=140`) & disclosure (`x0=140`), and Footer (`x0=140`). Confirmed on `mobile` main sections (`leftRailX: 18`, `rightRailX: 356`).
- **Holding Condition:** Holds for all primary sections and inner editorial/index pages at both desktop and mobile widths.
- **Exceptions:** Observed mobile header (`y:17..60`) sits flush at `x=0` rather than `x=18` (likely a responsive padding omission in the reference; corrected via `Target Decision` in Section 7). Full-bleed section dividers intentionally break the rail to span `100%` viewport width.

### Law 2 — Role-Specific Horizontal Pairing & Edge Alignment
- **Rule:** Desktop 2-column bands pair visual anchors and text using deliberate vertical alignment rather than generic vertical centering: hero copy/CTAs align bottom-flush (`align-items: end`) with the accompanying figure; section-intro pairings (`02`) align at the top of the kicker/paragraph; footer action links baseline-align with the bottom studio subtitle.
- **Evidence:** Hero CTA bottom `y=595` equals `Fig. 01` bottom border `y=595`; Sec 02 left kicker `y0=774` pairs with right intro line 1 `y0=771`; Footer subtitle `y:2079..2089` aligns directly with right links `y:2079..2090`.
- **Holding Condition:** Holds on desktop (`>= 1100px`) wherever a 2-column asymmetric band appears.
- **Exceptions:** Collapses on mobile (`375px`), where all paired columns stack vertically in DOM reading order.

### Law 3 — Co-Located Narrative Column (Prose + Pull-Quote + Disclosure)
- **Rule:** In figure-paired editorial sections, the kicker, heading, explanatory prose, left-bordered pull-quote, and collapsed disclosure trigger remain vertically stacked inside the single narrative column adjacent to the diagram—never detaching the quote or disclosure button into a separate full-width band.
- **Evidence:** `desktop` Section 03 left column (`x:140..665, y:1463..1799`) co-locates all five elements beside `Fig. 02` (`x:748..1299, y:1458..1845`); `mobile` preserves the exact linear order (`y:2069..2542`) immediately above `Fig. 02` (`y:2571..2843`).
- **Holding Condition:** Holds for technical/editorial narrative blocks paired with a diagram or specification plate.
- **Exceptions:** Expanded `aria-controls` disclosure panel geometry and surface are `Unknown` (only collapsed trigger observed).

### Law 4 — Editorial Ledger Grammar & Data-Type Numeric Alignment
- **Rule:** Tabular indices avoid heavy grid boxes in favor of open horizontal hairlines: a stronger `1px #1A1917` rule anchors the tracked uppercase mono header row, while uniform `1px #D5CFC2` rules separate rows. Entity display titles (`WORK`) use primary serif ink (`#1A1917`), categorical descriptors (`TYPOLOGY`, `MATERIAL`) use left-aligned sans, reference codes (`INDEX`) use muted mono, and numeric/quantitative columns (`AREA (SQM)`, `YEAR`) align **right by data type** with tabular figures regardless of column position.
- **Evidence:** `desktop` ledger header rule (`y=1010`, `#1A1917`), 4 row rules (`y=1080, 1149, 1218, 1288`, `#D5CFC2`, `69–70px` pitch), `AREA (SQM)` header/values terminating at `x1=1198..1201`, `YEAR` header/values terminating at `x1=1282..1283`. Confirmed on `mobile` (`y=1415` `#1A1917` header rule; `y=1556, 1690, 1824, 1958` `#D5CFC2` row rules).
- **Holding Condition:** Holds for any multi-column catalog, specification ledger, or benchmark table.
- **Exceptions:** At `375px` mobile, only 4 non-numeric columns (`INDEX`, `WORK`, `TYPOLOGY`, `MATERIAL`) are visible inside `339px` (`AREA (SQM)` and `YEAR` are absent from the static capture; whether hidden via CSS or scrollable is `Unknown`).

### Law 5 — Single-Accent Restraint & Flat Control Differentiation
- **Rule:** Only one primary CTA per section/page uses solid `#8C3F2B` fill (`#F4F1EA` ink). Secondary buttons and disclosure triggers remain canvas-transparent (`#F4F1EA`) with `1px #D5CFC2` sharp hairlines. Active filter tabs communicate selection via a quiet `#EAE4D7` fill + `1px #8C3F2B` border, while inactive tabs remain bare text with identical horizontal padding so wrapped rows align cleanly.
- **Evidence:** Accent coverage is strictly `< 1%` (`0.36%` desktop, `0.85%` mobile); primary CTA (`x:140..345`) vs secondary CTA (`x:366..572`) and disclosure (`x:140..476`); active tab `ALL (4)` (`x:140..228, y:891..922`) vs wrapped mobile `EXHIBITION` (`x0=34`, matching `16px` left inset inside `x0=18` active box).
- **Holding Condition:** Holds across all navigation, filtering, and action tiers.
- **Exceptions:** Interactive `:hover`, `:focus-visible`, and post-click tab/disclosure transitions are `Unknown`.

### Law 6 — Minimal Underlined Footer Actions
- **Rule:** Footer destinations eschew button chrome and icons, rendering as uppercase tracked monospace text in primary ink (`#1A1917`) with crisp `1px #1A1917` underlines offset `~3px` below the baseline.
- **Evidence:** `desktop` footer links (`x:956..1298, y:2079..2090`, `1px` `#1A1917` underline at `y=2093`); `mobile` stacked links (`y:3101..3112` underline `y=3115`; `y:3144..3154` underline `y=3158`).
- **Holding Condition:** Holds for end-of-page utility/contact links and anchor returns.
- **Exceptions:** Hover underline shifts or color transitions are `Unknown`.

### Law 7 — Intrinsic-Width Mobile Controls & Reading-Order Collapse
- **Rule:** When desktop 2-column bands collapse to `1fr` on mobile (`375px`), reading order is preserved verbatim (text/controls precede paired figures), filter bars wrap cleanly into multiple left-aligned rows, and CTA/disclosure buttons retain their exact intrinsic desktop widths (`206px`, `207px`, `337px`) stacked vertically on the left rail rather than stretching `100%` full-width.
- **Evidence:** Primary CTA `206px` wide on both desktop (`x:140..345`) and mobile (`x:18..223`); secondary CTA `207px` on both desktop (`x:366..572`) and mobile (`x:18..224`, stacked `20px` below); disclosure button `337px` on both desktop (`x:140..476`) and mobile (`x:18..354`); filter tabs wrap `4` -> `3 + 1` rows (`mobile y:1257..1316`).
- **Holding Condition:** Holds for mobile layouts where labels fit comfortably inside `339px` content width (`375px` viewport).
- **Exceptions:** Target labels exceeding `339px` (or `320px` viewports) require wrapping or `max-width: 100%` safeguards (`Target Decision`).

---

## 4. Imagery, Graphics & Motion Direction

- **Architectural Plate Framing (`Measured (screenshot pixels)`):** Visuals are flat vector/technical architectural drawings (`Fig. 01` south elevation, `Fig. 02` axial plan) mounted inside a sharp `0px`-radius `1px solid #D5CFC2` outer frame. Each figure uses a quiet warm-stone outer mat (`#E6DFD1` on `Fig. 01`, `#EAE4D7` on `Fig. 02`, `~24px` desktop inset on `Fig. 01`) framing an inner paper sheet (`#EFEAE0` / `#F4F1EA`) at roughly `~1.6:1` desktop sheet proportions (`410x257px` on `Fig. 01`).
- **Caption Discipline (`Measured (screenshot pixels)`):** Every figure terminates with a full-width internal `1px solid #D5CFC2` rule (`desktop y=552` and `y=1802`; `mobile y=842`) separating the diagram from a `#EAE4D7` caption band (`42px` desktop single-line; `60px` mobile 2-line wrap on `Fig. 01`) carrying left-aligned uppercase monospace captions (`FIG. 01 — ...`, `FIG. 02 — ...`) in muted ink (`~#5C574F`).
- **Surface Integration:** Diagrams are column-aligned—never full-bleed—and reuse the exact page palette (`#F4F1EA`, `#EAE4D7`, `#D5CFC2`, `#1A1917`, `#8C3F2B`) so imagery reads as printed drafting plates rather than pasted photographs.
- **Motion & `prefers-reduced-motion` (`Unknown`):** Because only static PNGs were supplied, transition timings, hover choreography, scroll reveals, sticky-header dynamics, and `prefers-reduced-motion: reduce` behavior are strictly **`Unknown`**. Downstream transfer must use the `Derived Target Default` rows in Section 6.

---

## 5. Deliberate Omissions (Negative Constraints)

| Omitted Pattern | Observed Pixel Evidence | Constraint Tier |
|---|---|---|
| **Zero box-shadows / drop shadows** | Flat pixel transitions across header, buttons, tabs, figures, and section boundaries on both `desktop` and `mobile` (`0` soft-shadow halo gradients) | **Hard Invariant** |
| **Zero background gradients** | Solid single-hex fills dominate (`#F4F1EA` `87.6%`/`80.76%`, `#EAE4D7`, `#E6DFD1`, `#EFEAE0`, `#8C3F2B`) with no tonal sweeps | **Hard Invariant** |
| **Zero rounded corners (`border-radius: 0px`)** | `cornerChecks` confirms `4/4` sharp 90° corners (`likelyZeroRadius: true`) on `#8C3F2B` CTAs on both views; active tab, outline buttons, and figure frames all terminate at crisp 90° pixel corners | **Hard Invariant** |
| **No second accent color** | `accentCandidates` detects only `#8C3F2B` (`0.36%` desktop, `0.85%` mobile; all other entries are `<= 0.02%` anti-aliased edge blends of `#8C3F2B`) | **Hard Invariant** |
| **No boxed / elevated card grids** | Sections separate via `1px` `#D5CFC2` hairlines and whitespace; ledger entries use hairline rows without cards or zebra fills | **Hard Invariant** |
| **No floating pill badges or chip tags** | Kickers (`01 / ...`) and metadata render as plain tracked monospace text; inactive filter tabs have no borders or pill backgrounds | **Hard Invariant** |
| **No UI icons in nav, buttons, or footer** | Zero icons, arrows, or chevrons appear beside nav links, CTA labels, disclosure button, or footer links | **Hard Invariant** |
| **No centered multi-column layouts** | Every heading, prose block, button group, table, and caption is left-aligned (with numeric ledger columns right-aligned by data type) | **Hard Invariant** |
| **No full-bleed photographic banners** | Visual anchors remain column-contained inside `1px` matted figure frames | **Adaptable** (retain matted plate framing even if target imagery is photographic or live product UI) |

---

## 6. Unknowns, Evidence Gaps & Derived Target Defaults

Every unobserved canonical dimension from `screenshot-evidence.json -> coverageMatrix.unknown` plus every unobservable CSS/DOM detail is recorded below as `Unknown` and paired with an explicit `Derived Target Default (unobserved in reference)` so downstream transfer can proceed safely without fabricating reference behavior.

### 6.1 Canonical Coverage Dimensions (`Unknown` -> `Derived Target Default`)

| Dimension | Reference Status | What Is Unobserved | Derived Target Default (unobserved in reference) | Verification Requirement on Transfer |
|---|---|---|---|---|
| **`tablet`** (`768x1024`–`1024px`) | `Unknown` | Exact breakpoint width where 2-column splits collapse, tablet outer gutters, and tablet table column visibility | Collapse multi-column grids to `1fr` at `<= 900px` with `24px` horizontal padding, preserving reading order (`inspect_screenshot.mjs -> derivedTargetDefaults.tablet`). | Verify `768x1024` render with `scrollWidth <= clientWidth` and balanced measure. |
| **`hover`** | `Unknown` | Pointer hover ink/border/fill shifts on nav links, primary/secondary buttons, filter tabs, ledger rows, disclosure trigger, and footer links | Shift link/button ink or border quietly toward primary ink (`#1A1917`) or accent (`#8C3F2B`) over `150–160ms ease` (primary CTA shifts `#8C3F2B` -> `#733221` or `#1A1917`) without adding shadows or scaling (`derivedTargetDefaults.hover`). | Verify live `:hover` computed styles show zero `box-shadow` and zero `transform: scale`. |
| **`focus-visible`** | `Unknown` | Keyboard focus ring color, width, offset, and skip-link treatment | Enforce WCAG-compliant `outline: 2px solid var(--accent); outline-offset: 3px` on all interactive controls (`a`, `button`, `[tabindex]`), plus an accessible skip-to-content link (`derivedTargetDefaults["focus-visible"]`). | Keyboard-tab every interactive control and confirm visible high-contrast focus ring (`>= 3:1`). |
| **`scroll`** | `Unknown` | Whether header is `position: static` or `position: sticky`, scrolled backdrop opacity, and any scroll-triggered reveals | Keep header flat (`position: sticky` or `static` on `#F4F1EA` canvas) with `1px solid var(--rule)` bottom hairline and zero scroll-triggered drop shadows (`derivedTargetDefaults.scroll`). | Capture scrolled viewport and verify zero elevation or clipping. |
| **`reduced-motion`** | `Unknown` | Behavior under `@media (prefers-reduced-motion: reduce)` | Honor `@media (prefers-reduced-motion: reduce)` with `scroll-behavior: auto` and `transition-duration: 0.01ms; animation-duration: 0.01ms` (`derivedTargetDefaults["reduced-motion"]`). | Verify under emulated `reducedMotion: "reduce"` in Playwright. |
| **`holdout`** (Inner / Detail Pages) | `Unknown` | Multi-page generalization (detail pages, long-form articles, forms, breadcrumbs, pagination) | **`Blind Test: Not Executed (unobserved in reference)`** — report the holdout coverage gap honestly and never claim a completed blind test until an uninspected inner-page reference is supplied (`derivedTargetDefaults.holdout`). | Do not mark blind test passed unless a sealed holdout view is later provided. |

### 6.2 Additional Technical & Component Unknowns (`Unknown` -> `Derived Target Default`)

| Technical Gap | Reference Status | What Is Unobserved | Derived Target Default (unobserved in reference) |
|---|---|---|---|
| **Exact CSS Font Stacks & Webfont Files** | `Unknown` | Actual `font-family` names, WOFF2 sources, licensing, and cross-OS fallback metrics | Use cross-OS portable serif/sans/mono stacks or self-hosted licensed WOFF2 fonts with metric-matched fallbacks (`size-adjust` / `ascent-override`) so macOS, Linux, and Windows render comparable proportions. |
| **Expanded Disclosure Panel (`aria-controls`)** | `Unknown` | Surface fill, border, padding, and typography once `INSPECT ACOUSTIC & DAYLIGHT PROTOCOL` is toggled open | Render expanded panel flush below trigger on `var(--surface)` (`#EAE4D7`) with `1px solid var(--rule)` border (`border-left: 2px solid var(--accent)` optional), `0px` radius, `16–20px` padding, and `aria-expanded` state sync. |
| **Filter Tab Click & Empty States** | `Unknown` | Live row filtering behavior, count updates, and active state transition when clicking `CIVIC` / `RESIDENTIAL` / `EXHIBITION` | Apply active `#EAE4D7` fill + `1px solid #8C3F2B` border to whichever tab holds `aria-selected="true"` / `aria-pressed="true"`, keeping inactive tabs bare canvas text with matching horizontal padding (`16px`). |
| **Mobile Ledger Columns (`AREA`, `YEAR`) Mechanism** | `Unknown` | Whether `AREA (SQM)` and `YEAR` are hidden via CSS (`display: none`) on `<= 375px` or clipped inside a scrollable wrapper | On target sites, never silently drop critical user data: wrap wide multi-column tables in `overflow-x: auto` with `min-width` preservation or stack secondary spec pairs beneath the row title while keeping `scrollWidth <= clientWidth` on `body`. |
| **Ultra-Narrow Mobile (`320x568`)** | `Unknown` | Wrapping of `337px` disclosure button label and `4`-column table at `320px` viewport | Enforce `max-width: 100%; white-space: normal; text-align: left` on long button labels and `min-width: 0; overflow-wrap: anywhere` on grid/flex children so `320px` never overflows horizontally. |
| **Dark Scheme & Print Styles** | `Unknown` | `@media (prefers-color-scheme: dark)` and `@media print` rules | Ship light paper-palette mode only unless target product explicitly requires dark mode; if print is needed, preserve `#1A1917` ink and `1px` hairlines on white paper. |

---

## 7. Target Token Mapping (`Target Decision`)

The token set below translates verified reference values into framework-agnostic CSS custom properties for downstream transfer, with explicit `Target Decision` upgrades for accessibility, cross-OS portability, and the observed mobile header alignment bug.

### 7.1 WCAG 2.1 Contrast Verification of Sampled Palette

| Pairing | Contrast Ratio | WCAG AA Result | Target Decision |
|---|---|---|---|
| `#1A1917` on `#F4F1EA` (primary ink on canvas) | `15.57:1` | Pass (AAA) | Inherit verbatim (`--ink` / `--canvas`) |
| `#1A1917` on `#EAE4D7` (primary ink on surface) | `13.87:1` | Pass (AAA) | Inherit verbatim |
| `#5C574F` on `#F4F1EA` (muted ink on canvas) | `6.35:1` | Pass (AA) | Inherit (`--ink-muted`) — comfortably clears `4.5:1` normal text |
| `#5C574F` on `#EAE4D7` (muted ink on surface) | `5.66:1` | Pass (AA) | Inherit for captions and tab labels on `--surface` |
| `#8C3F2B` on `#F4F1EA` (accent on canvas) | `6.51:1` | Pass (AA) | Inherit (`--accent`) for kickers and focus rings |
| `#8C3F2B` on `#EAE4D7` (accent on surface) | `5.79:1` | Pass (AA) | Inherit for active tab borders/text |
| `#F4F1EA` on `#8C3F2B` (CTA label on accent) | `6.51:1` | Pass (AA) | Inherit for primary button text |
| `#D5CFC2` on `#F4F1EA` (hairline rule on canvas) | `1.38:1` | Decorative only | Keep `#D5CFC2` for decorative section/table dividers and figure frames; for interactive outline buttons requiring WCAG 1.4.11 (`>= 3:1`) boundary contrast, darken `--border-interactive` to `#8C867B` (`3.2:1`) or pair with `#1A1917` hover/focus borders (`Target Decision`) |

### 7.2 Reusable Target Token Draft (`Target Decision`)

```css
:root {
  /* Palette (Measured screenshot pixels + Inferred muted ink) */
  --canvas: #F4F1EA;
  --surface: #EAE4D7;
  --surface-mat: #E6DFD1;
  --surface-sheet: #EFEAE0;
  --ink: #1A1917;
  --ink-muted: #5C574F;
  --accent: #8C3F2B;
  --accent-hover: #733221;           /* Target Decision (hover unobserved) */
  --rule: #D5CFC2;
  --border-interactive: #8C867B;     /* Target Decision (WCAG 1.4.11 >=3:1 boundary option) */

  /* Typography (Target Decision: portable cross-OS stacks; reference CSS stacks Unknown) */
  --font-display: "Source Serif 4", "Iowan Old Style", Georgia, "Times New Roman", serif;
  --font-body: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  /* Fluid Type Scale (Target Decision grounded in desktop & mobile visual sampling) */
  --text-h1: clamp(2.35rem, 4.2vw, 4.1rem);
  --text-h2: clamp(1.65rem, 2.4vw, 2.35rem);
  --text-quote: clamp(1.25rem, 1.5vw, 1.45rem);
  --text-body: 1rem;
  --text-meta: 0.75rem;              /* Unified kicker/nav/caption scale (normalizes Sec 03 kicker anomaly) */

  /* Layout & Geometry (Measured screenshot pixels) */
  --container-max: 1160px;
  --gutter-desktop: 40px;            /* Target Decision: fluid outer padding while capping content at 1160px */
  --gutter-tablet: 24px;             /* Derived Target Default (tablet unobserved) */
  --gutter-mobile: 18px;             /* Applied to header AND main sections (fixes observed x=0 mobile header anomaly) */
  --radius-default: 0px;
  --rule-width: 1px;
  --quote-rule-width: 2px;
  --shadow-default: none;

  /* Motion & Focus (Derived Target Defaults — unobserved in static screenshot pack) */
  --transition-fast: 150ms ease;
  --focus-ring: 2px solid var(--accent);
  --focus-offset: 3px;
}
```

### 7.3 Key Intentional Target Decisions for Future Transfer

1. **Fix Mobile Header Left Rail:** Apply `padding-inline: var(--gutter-mobile)` (`18px`) to the mobile header so brand and navigation links align cleanly with the `18px` body rail instead of sitting flush at `x=0`.
2. **Normalize Section Kicker Scale:** Unify all section kickers (`01 /`–`04 /`) to a single `--text-meta` token (`12px` / `0.75rem`) rather than replicating the observed `16px`-tall `03 / MATERIAL DISCIPLINE` outlier.
3. **Preserve All Data Columns on Mobile:** Wrap target specification/benchmark tables in a horizontal scroll container (`overflow-x: auto`) or structured narrow-viewport stack so quantitative columns remain accessible on `375px` and `320px` viewports.
4. **Enforce Intrinsic-to-Fluid Button Bounds:** Keep desktop/mobile CTA buttons intrinsic width (`width: fit-content; max-width: 100%`) aligned to the left rail, allowing long technical labels to wrap cleanly on `320px` screens without overflow.
