# Stage 5 — Multi-Viewport Visual & Functional Verification Report

## 1. Before / After Evidence Artifacts

| Viewport | Before (Original Target Fixture) | After (`migrated-target/`, Adapted Direction) |
|---|---|---|
| Desktop `1440x900` | `target-before-1440x900.png` | `target-after-1440x900.png` |
| Mobile `375x812` | `target-before-375x812.png` | `target-after-375x812.png` |
| Narrow `320x568` | *(not captured in original)* | `target-after-320x568.png` |
| Browser Telemetry | *(baseline target)* | `evidence-after.json` |

## 2. Real-Browser Telemetry Summary (`evidence-after.json`)

| Check | Desktop `1440x900` | Mobile `375x812` | Narrow `320x568` |
|---|---:|---:|---:|
| `scrollWidth <= clientWidth` | `1440 <= 1440` (Pass) | `375 <= 375` (Pass) | `320 <= 320` (Pass) |
| `hasHorizontalOverflow` | `false` | `false` | `false` |
| `brokenImages` | `0` | `0` | `0` |
| `clippedElements` | `0` | `0` | `0` |
| `consoleErrors` / `pageErrors` | `0` / `0` | `0` / `0` | `0` / `0` |
| `zeroBorderRadius` (`0px` everywhere) | `true` | `true` | `true` |
| `zeroBoxShadows` (`none` everywhere) | `true` | `true` | `true` |
| `zeroGradients` (`none` everywhere) | `true` | `true` | `true` |
| Header Left Alignment Axis (`navX`) | Aligned (`1160px` span) | `18px` (exact gutter) | `16px` (exact gutter) |

## 3. Functional, Accessibility & Content-Preservation Checks

Verified in headless Chromium (`1440x900`, `deviceScaleFactor: 1`) with `0` console or page errors:

- **Workload Filter Tabs (`role="tablist"`):**
  - Click `gRPC Mesh`: `aria-selected="true"`, visible rows `["HT-01", "HT-04"]`.
  - Click `HTTP Edge`: `aria-selected="true"`, visible rows `["HT-02"]`.
  - Click `Batch Workers`: `aria-selected="true"`, visible rows `["HT-03"]`.
  - Click `All Workloads`: `aria-selected="true"`, visible rows `["HT-01", "HT-02", "HT-03", "HT-04"]`.
  - Keyboard `ArrowRight` from `All Workloads`: moves focus and activates `gRPC Mesh` (`aria-selected="true"`).
- **Hash-Ring Disclosure (`#ring-toggle` -> `#ring-spec`):**
  - Initial state: `aria-expanded="false"`, `#ring-spec` hidden (`isVisible: false`).
  - First click: `aria-expanded="true"`, `#ring-spec` visible (`isVisible: true`).
  - Second click: `aria-expanded="false"`, `#ring-spec` hidden (`isVisible: false`).
- **Interactive Hover, Focus, Sticky Header & Reduced Motion (`evidence-after.json`):**
  - `:hover` confirmed on `header nav a` (`color`, `borderColor`), `.btn-primary` (`backgroundColor`, `borderColor`), `.btn-secondary` (`backgroundColor`, `borderColor`), and `button` (`backgroundColor`, `borderColor`).
  - Keyboard Tab `:focus-visible`: `2px solid rgb(140, 63, 43)` (`#8C3F2B`), `outline-offset: 3px`, `boxShadow: none` across all sampled links.
  - Scroll probe (`window.scrollTo(0, 600)`): `header.site-header` remains `position: sticky; top: 0` on `#F4F1EA`.
  - `prefers-reduced-motion: reduce`: all sampled controls clamp `transitionDuration` and `animationDuration` to `0.01ms` (`1e-05s`).
- **Links & Target Brand/Copy Authenticity:**
  - All `11` `<a href>` links intact (`#main-content`, `#top`, `#pipeline`, `#benchmarks`, `#tiers`, `#contact`, `mailto:ops@helios-telemetry.example`, `https://docs.helios-telemetry.example/spec`), `100%` of in-page `#anchor` targets resolved.
  - `0` missing brand strings, metrics, tier prices, or prose sentences compared to the original Helios Telemetry fixture.

## 4. Major Deviations Found & Fixed During Visual Review

| # | Deviation Observed (Visual Inspection) | Root Cause & Fix Rationale | Post-Fix Verification |
|---|---|---|---|
| 1 | **Hero CTAs wrapped onto two stacked lines at `1440x900`** (spotted in initial `adapted` desktop render) | `7fr : 5fr` hero header left only `~460px` for the right column while the two uppercase mono CTAs (`INSPECT LIVE BENCHMARKS` + `COMPARE DEPLOYMENT TIERS`) totaled `~470px`. Adjusted `.hero-header-grid` to `6.2fr : 5.8fr` (`gap: 44px`) and tuned CTA horizontal padding to `13px 20px` / `13px 18px` (`gap: 14px`). | Verified in `target-after-1440x900.png`: both CTAs sit side-by-side on a single baseline aligned with the H1 bottom. |
| 2 | **Redundant double hairline at bottom of Deployment Tiers** (spotted in initial `adapted` desktop render) | `.tier-price` had `border-top: 1px solid #D5CFC2` directly above `.tier-grid`'s bottom border, creating visual clutter. Removed the redundant sub-rule in favor of open vertical separation. | Verified in `target-after-1440x900.png`: crisp 3-column hairline architectural matrix with zero redundant lines. |
| 3 | **Mobile header brand & nav flushed to `x = 0px` at `375px` & `320px`** (spotted in first mobile `target-after-*.png` capture) | `.nav-row` and `.container` share the same `<div>`; `@media (max-width: 600px) { .nav-row { padding: 12px 0; } }` overwrote `.container`'s horizontal `18px`/`16px` gutters (the same cascade quirk observed in the reference site). Changed `.nav-row` to `padding-block: 12px;`. | Verified in `target-after-375x812.png` (`navX: 18px`) and `target-after-320x568.png` (`navX: 16px`): header aligns seamlessly on the page's left spine. |
| 4 | **`TIER 02 — Dedicated Edge` text touched its `2px` terracotta left rule on mobile** (spotted in first mobile `target-after-*.png` capture) | CSS specificity clash at `<= 900px`: `.tier-card + .tier-card { padding: 24px 0; }` (`0,2,0`) overrode `.tier-card--featured { padding-left: 18px; }` (`0,1,0`). Raised selector specificity to `.tier-card.tier-card--featured { padding: 24px 0 24px 18px; }`. | Verified in `target-after-375x812.png` and `target-after-320x568.png`: clean `18px` inset breathing room inside the terracotta bar. |
| 5 | **Standalone CSS portability for `migrated-target/`** | Using `@import url("../tokens.css")` would fail when `migrated-target/` is served as its own web root. Inlined the synchronized `:root` token block directly at the top of `migrated-target/styles.css`. | Verified via standalone capture and stylesheet audit: zero broken imports or 404 requests. |

## 5. Eight-Dimension Visual Audit Sign-Off

1. **Typography:** Regular (`400`) `Iowan Old Style` serif display headings paired with `Avenir Next` prose (`55ch` measure) and tracked uppercase `ui-monospace` controls; 112-char technical H1 wraps cleanly in 4 balanced lines on desktop (`46.4px` -> `30px`).
2. **Whitespace & Rhythm:** Consistent `40px`/`24px`/`18px`/`16px` gutters, `84px` desktop / `52px` mobile section cadence, calm breathing room between stacked elements.
3. **Hierarchy:** Terracotta accent (`#8C3F2B`) remains surgical (<5% viewport area) while primary CTA, headline, and `0.00%` zero-drop proof command immediate attention.
4. **Imagery & Graphics:** Owned `assets/pipeline-diagram.svg` restyled onto the warm limestone/linen/charcoal/terracotta palette loads cleanly (`naturalWidth: 960`) with every OTLP PoP, 30s hash-ring rule, and downstream sink legible above the `1440x900` fold.
5. **Color Discipline:** 100% of default SaaS blues (`#2563EB`, `#DBEAFE`, `#EFF6FF`) eliminated; all text/canvas and text/surface pairs exceed WCAG AA (`>= 5.66:1`), and interactive control borders (`#857E72`) exceed WCAG 1.4.11 (`3.56:1`).
6. **Component Surfaces & Omissions:** Hard negative constraints verified by DOM telemetry (`zeroBorderRadius: true`, `zeroBoxShadows: true`, `zeroGradients: true`).
7. **Interactive States:** Hover, keyboard `:focus-visible`, workload filter tabs (mouse + arrows), `#ring-toggle` disclosure, skip-link, and `#anchor` links all verified working with zero errors.
8. **Responsive Integrity:** Zero horizontal page overflow (`scrollWidth === clientWidth`) across `1440x900`, `375x812`, and `320x568`; 6-column benchmark table scrolls cleanly inside `.table-scroll` (`tabindex="0"` for keyboard scrolling).

## 6. Remaining Intentional Differences & Coverage Note

- **Intentional `Target Decision` Adaptations (not bugs):**
  - Two-tier hero (`6.2fr:5.8fr` header over full-measure `pipeline-diagram.svg` plate) instead of the reference's `7fr:5fr` side-by-side figure, preserving legibility of Helios Telemetry's horizontal 3-stage systems schematic.
  - Clamped `H1` (`clamp(1.875rem, 3vw, 2.9rem)`) instead of the reference's `67.68px` to accommodate Helios Telemetry's 112-character technical headline.
  - `1px solid #857E72` (`3.56:1`) borders on secondary CTA and disclosure controls and `1px solid #D5CFC2` outlines on inactive benchmark tabs for sharper developer affordance.
  - Hairline-divided 3-column `Deployment Tiers` matrix (target-native section with no counterpart in the reference studio home page).
- **Environmental Limit:** System font stacks (`Iowan Old Style`, `Avenir Next`) render natively on macOS Chromium and gracefully degrade to `Palatino Linotype`/`Georgia` and `Helvetica Neue`/`system-ui` on Linux/Windows.
- **Holdout Blind Test Status:** `Blind Test: Not Executed` in this taste-transfer slice (only `reference-site/index.html` was inspected; no holdout reference page was read or evaluated).

## 7. Target Baseline Regression Policy

Once Helios Telemetry's migrated design (`migrated-target/`) is approved, `target-after-1440x900.png`, `target-after-375x812.png`, and `target-after-320x568.png` become **Helios Telemetry's own visual regression baselines**. All future visual checks must diff against Helios Telemetry's confirmed baseline—never back against the architectural studio reference, and never silently overwriting baselines when an unexpected visual diff occurs without an explicit design review.
