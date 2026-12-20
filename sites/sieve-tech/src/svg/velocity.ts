import type { AgentCommerceTelemetry } from "../telemetry/schema.ts";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * SVG 3: Empirical Weekly Commit/PR Throughput Histogram + Cumulative Delivery Curve.
 * Includes contiguous zero-commit pause weeks honestly so inactive weeks are never hidden.
 */
export function renderVelocitySvg(telemetry: AgentCommerceTelemetry, idPrefix = "vel"): string {
  const titleId = `${idPrefix}-title`;
  const descId = `${idPrefix}-desc`;
  const series = telemetry.git.weekly_series;

  const left = 64;
  const right = 888;
  const top = 66;
  const bottom = 286;
  const plotW = right - left;
  const plotH = bottom - top;

  const maxWeekly = Math.max(10, ...series.map((p) => p.commits));
  const yWeeklyMax = Math.ceil(maxWeekly / 50) * 50;
  const maxCum = Math.max(10, telemetry.git.total_commits);
  const yCumMax = Math.ceil(maxCum / 100) * 100;

  const n = Math.max(1, series.length);
  const slotW = plotW / n;
  const barW = Math.max(12, Math.min(34, slotW * 0.62));

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const gridLines = gridTicks
    .map((frac) => {
      const y = bottom - frac * plotH;
      const wVal = Math.round(frac * yWeeklyMax);
      const cVal = Math.round(frac * yCumMax);
      return `
  <line class="svg-grid" x1="${left}" y1="${y.toFixed(1)}" x2="${right}" y2="${y.toFixed(1)}"/>
  <text class="svg-axis-label" x="${left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end">${wVal}</text>
  <text class="svg-axis-label" x="${right + 10}" y="${(y + 4).toFixed(1)}" text-anchor="start">${cVal}</text>`;
    })
    .join("");

  const barsAndLabels = series
    .map((pt, idx) => {
      const cx = left + idx * slotW + slotW / 2;
      const x = cx - barW / 2;
      const hTotal = (pt.commits / yWeeklyMax) * plotH;
      const hPr = (pt.prs / yWeeklyMax) * plotH;
      const yTotal = bottom - hTotal;
      const yPr = bottom - hPr;
      const shortWk = pt.week.replace(/^\d{4}-/, "");
      const cumY = bottom - (pt.cumulative_commits / yCumMax) * plotH;
      const defaultLabelY = yTotal - 6;
      const labelY = Math.abs(defaultLabelY - cumY) < 16 ? yTotal + 14 : defaultLabelY;
      const countLabel =
        pt.commits > 0
          ? `<text class="svg-bar-val" x="${cx.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle">${pt.commits}</text>`
          : `<text class="svg-tiny" x="${cx.toFixed(1)}" y="${(bottom - 5).toFixed(1)}" text-anchor="middle">0</text>`;
      return `
  <g>
    ${hTotal > 0 ? `<rect class="svg-bar-soft" x="${x.toFixed(1)}" y="${yTotal.toFixed(1)}" width="${barW.toFixed(1)}" height="${hTotal.toFixed(1)}" rx="1"/>` : ""}
    ${hPr > 0 ? `<rect class="svg-bar-accent" x="${x.toFixed(1)}" y="${yPr.toFixed(1)}" width="${barW.toFixed(1)}" height="${hPr.toFixed(1)}" rx="1"/>` : ""}
    ${countLabel}
    <text class="svg-axis-label" x="${cx.toFixed(1)}" y="${bottom + 18}" text-anchor="middle">${esc(shortWk)}</text>
  </g>`;
    })
    .join("");

  const cumPoints = series
    .map((pt, idx) => {
      const cx = left + idx * slotW + slotW / 2;
      const cy = bottom - (pt.cumulative_commits / yCumMax) * plotH;
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(" ");

  const cumDots = series
    .map((pt, idx) => {
      const cx = left + idx * slotW + slotW / 2;
      const cy = bottom - (pt.cumulative_commits / yCumMax) * plotH;
      return `<circle class="svg-line-dot" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3"/>`;
    })
    .join("\n  ");

  const activePct = Math.round(telemetry.git.active_day_ratio * 1000) / 10;

  return `<svg class="diagram-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 356" role="img" aria-labelledby="${esc(titleId)} ${esc(descId)}">
  <title id="${esc(titleId)}">Empirical Weekly Git Throughput and Cumulative Commit Curve</title>
  <desc id="${esc(descId)}">Weekly commit and PR throughput across ${series.length} contiguous ISO weeks including zero-commit pause weeks, reaching ${telemetry.git.total_commits} cumulative commits over ${telemetry.git.active_days} active days (${activePct}% active ratio).</desc>

  <rect class="svg-canvas" x="1" y="1" width="958" height="354" rx="2"/>
  <text class="svg-eyebrow" x="28" y="30">EMPIRICAL GIT VELOCITY · CONTIGUOUS ISO WEEKS</text>

  <!-- Legend -->
  <rect class="svg-bar-soft" x="530" y="18" width="12" height="12" rx="1"/>
  <text class="svg-tiny" x="548" y="28">Weekly commits</text>
  <rect class="svg-bar-accent" x="652" y="18" width="12" height="12" rx="1"/>
  <text class="svg-tiny" x="670" y="28">PR-tagged squash commits</text>
  <line class="svg-line-cum" x1="824" y1="24" x2="844" y2="24"/>
  <text class="svg-tiny" x="850" y="28">Cumulative</text>

  <text class="svg-tiny" x="${left}" y="${top - 12}">Commits / week</text>
  <text class="svg-tiny" x="${right}" y="${top - 12}" text-anchor="end">Cumulative commits</text>

  ${gridLines}
  <line class="svg-axis" x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}"/>
  ${barsAndLabels}
  ${cumPoints ? `<polyline class="svg-line-cum" fill="none" points="${cumPoints}"/>` : ""}
  ${cumDots}

  <rect class="svg-strip" x="28" y="318" width="904" height="24" rx="2"/>
  <text class="svg-tiny" x="480" y="334" text-anchor="middle">${esc(`Active days: ${telemetry.git.active_days}/${telemetry.span_days} (${activePct}%) · Daily PR median: ${telemetry.git.pr_daily_distribution.median} (P25: ${telemetry.git.pr_daily_distribution.p25}, P75: ${telemetry.git.pr_daily_distribution.p75}) · Rolling 30d: ${telemetry.git.rolling_30d.per_cal_day}/cal day · Rolling 7d sprint: ${telemetry.git.rolling_7d.per_cal_day}/cal day`)}</text>
</svg>`;
}
