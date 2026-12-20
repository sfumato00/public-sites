# Stage 3 — Isolated Partial-Clone Calibration Notes

## Calibration Scope & Parity Conditions

- **Representative region:** Sticky site header + primary hero (`header.site-header` + `section#top.section`, `y: 0..681` within a `1440x900` Chromium viewport).
- **Condition parity:** Identical local Chromium engine, `viewport: 1440x900`, `deviceScaleFactor: 1`, `reducedMotion: "reduce"`, `document.fonts.ready`, complete image loading, clipped to `0, 0, 1440, 681` (`dimensionMismatch: false`).
- **IP hygiene:** Neutral placeholder studio name (`Morita & Holm`), neutral placeholder copy matching reference character counts, and freshly authored neutral architectural SVG (`placeholder-elevation.svg`). No reference brand marks or text were copied.

## Quantitative Comparison (`v1` -> `v2`)

| Metric | `v1` (`diff-v1.json`) | `v2` (`diff-v2.json`) | Delta |
|---|---:|---:|---:|
| Overall `mismatchPct` | `15.09%` | `6.31%` | `-8.78 pp` (`-58.2%` relative) |
| `mismatchedPixels` (of `980,640`) | `148,023` | `61,844` | `-86,179 px` |
| `meanAbsChannelDelta` | `14.12` | `7.66` | `-6.46` (`-45.8%`) |
| Band 0 (`y: 0..170` — Header + Eyebrow) | `4.37%` | `0.90%` | `-3.47 pp` |
| Band 1 (`y: 170..340` — H1 top + Figure top) | `13.22%` | `8.00%` | `-5.22 pp` |
| Band 2 (`y: 340..510` — H1 bottom + Lede + Figure mid) | `19.16%` | `14.80%` | `-4.36 pp` |
| Band 3 (`y: 510..681` — CTAs + Caption + Bottom Rule) | `23.69%` | `1.57%` | `-22.12 pp` (`-93.4%`) |

## Concrete `v1` Deviations Triaged & Fixed in `v2`

1. **Hero Grid Vertical Alignment (`align-items: start` -> `align-items: end`) [Priority 1 — Layout Grid]**
   - **Observed in `diff-v1.png`:** Solid red bands above (`y: 153..246`) and below (`y: 510..596`) the right-hand figure column.
   - **Root cause:** `capture_evidence.mjs` reports landmarks (`header`, `section`) but omits inner grid wrapper `div`s; `v1` assumed top-alignment instead of baseline/bottom alignment.
   - **Fix in `v2`:** Set `.hero-grid { align-items: end; }` so the figure bottom (`y: 596px`) anchors flush with the CTA button baseline.

2. **Display `H1` Measure (`max-width: 14ch` -> `16ch`) [Priority 2 — Type Scale & Wrapping]**
   - **Observed in `diff-v1.png`:** Even with matching 55-character placeholder copy, `v1`'s `14ch` measure forced `"light."` onto a 4th line, cascading `+72px` downward shift into `.hero-lede`, `.cta-row`, and pushing the section bottom hairline past `y = 681px` (visible as a red horizontal line along the bottom of `diff-v1.png`).
   - **Root cause:** `Iowan Old Style` average advance width is wider than `0`-glyph `ch` assumptions used in `v1`; browser inspection confirmed `.hero-title` computed `max-width: 564.6px` (`16ch`).
   - **Fix in `v2`:** Updated `.hero-title { max-width: 16ch; }`, restoring the exact 3-line stack (`height: 215px`) and eliminating the `+72px` vertical cascade in Band 3 (`23.69% -> 1.57%`).

3. **Figure Matte Framing & Aspect Ratio (`3:2` flush image + compact caption) [Priority 3 — Alignment & Borders]**
   - **Observed in `diff-v1.png`:** Extra `.figure-frame` `20px` CSS padding shrunk the image inside a taller box with a `640x420` aspect ratio that misaligned both the matte border and caption hairline.
   - **Fix in `v2`:** Removed `.figure-frame` wrapper padding, gave `.hero-figure` direct `padding: 0; border: 1px solid #D5CFC2; background: #EAE4D7`, matched the `3:2` (`720x480`) placeholder graphic with integrated `#EAE4D7` architectural matte, and set `figcaption` to `padding: 12px 16px; font-size: 11px; letter-spacing: 0.08em; border-top: 1px solid #D5CFC2`.

4. **CTA Button Geometry & Brand Mark Precision [Priority 2 & 3 — Typography & Spacing]**
   - **Observed in `diff-v1.png`:** `.brand-mark` (`13px / 400`) was slightly taller/wider than reference (`12px / 500 / 0.14em`), and CTA buttons had slightly narrower padding (`13px 22px`, `0.10em`) and tighter gap (`16px`).
   - **Fix in `v2`:** Matched `.brand-mark` (`12px`, `500`, `0.14em`), `.cta-row` (`gap: 20px`), `.cta-primary` (`padding: 13px 24px; letter-spacing: 0.12em`), `.cta-secondary` (`padding: 13px 20px; letter-spacing: 0.12em`), and `.container` (`max-width: 1240px; padding: 0 40px` yielding exact `1160px` inner span).

## Irreducible Deltas Remaining in `v2` (`6.31%`)

As confirmed visually in `diff-v2.png`, every container boundary, hairline rule, button rectangle, figure outer frame, and text baseline aligns to the pixel. The remaining `6.31%` pixel mismatch consists strictly of irreducible non-structural differences:
- **Neutral placeholder copy glyphs:** Different characters (`Morita & Holm` vs reference studio name, `Plain timber...` vs reference headline, `Browse Study Index` vs reference CTA copy) produce glyph-outline deltas inside otherwise identical line boxes.
- **Freshly authored placeholder SVG geometry:** Column bay spacing and interior linework in `placeholder-elevation.svg` intentionally differ from the reference elevation drawing to maintain IP hygiene.

All verified parameters from `v2` have been back-propagated into `DESIGN.md` (Section 8: Validated Adjustments) and `tokens.css`.
