import type { ForecastReport } from "../telemetry/schema.ts";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * SVG 4: Dual-Track P50 / P85 Projected Roadmap Gantt Chart (M1-M5).
 * Explicitly contrasts engineering PR execution time against exogenous supply-chain,
 * contract, legal, and soak-window floors so readers see the binding bottleneck.
 */
const SHORT_MILESTONE_LABELS: Record<string, string> = {
  M1: "Monitor & Cloud Ops Cutover",
  M2: "Tracking Ledger & Mobile Intake",
  M3: "Stage 2 Replay (G1-G6) & DDP",
  M4: "Stage 3 Shadow & Retirement",
  M5: "Stage 4 Per-Action Rollout",
};

export function renderRoadmapSvg(forecast: ForecastReport, idPrefix = "rm"): string {
  const titleId = `${idPrefix}-title`;
  const descId = `${idPrefix}-desc`;
  const items = forecast.milestones;

  const chartLeft = 286;
  const chartRight = 834;
  const chartW = chartRight - chartLeft;
  const top = 74;
  const rowH = 54;
  const maxDay = Math.max(30, Math.ceil(forecast.total_days_p85 / 10) * 10);

  const dayToX = (day: number): number => chartLeft + (day / maxDay) * chartW;

  const tickStep = maxDay <= 60 ? 10 : 15;
  const ticks: number[] = [];
  for (let d = 0; d <= maxDay; d += tickStep) ticks.push(d);
  if (ticks[ticks.length - 1] !== maxDay) ticks.push(maxDay);

  const gridLines = ticks
    .map((d) => {
      const x = dayToX(d);
      return `
  <line class="svg-grid" x1="${x.toFixed(1)}" y1="${top - 10}" x2="${x.toFixed(1)}" y2="${top + items.length * rowH}"/>
  <text class="svg-axis-label" x="${x.toFixed(1)}" y="${top - 16}" text-anchor="middle">Day ${d}</text>`;
    })
    .join("");

  const rows = items
    .map((m, idx) => {
      const y = top + idx * rowH;
      const xStart50 = dayToX(m.start_day_p50);
      const xEngEnd50 = dayToX(m.start_day_p50 + m.eng_days_p50);
      const xExtEnd50 = dayToX(m.start_day_p50 + m.external_floor_days_p50);
      const xStart85 = dayToX(m.start_day_p85);
      const xEnd85 = dayToX(m.end_day_p85);

      const engW = Math.max(4, xEngEnd50 - xStart50);
      const extW = Math.max(4, xExtEnd50 - xStart50);
      const p85W = Math.max(4, xEnd85 - xStart85);
      const shortTitle =
        SHORT_MILESTONE_LABELS[m.id] ?? (m.title.length > 30 ? `${m.title.slice(0, 28)}…` : m.title);
      const isExt = m.bottleneck_p50 === "external_gate";

      return `
  <g>
    <line class="svg-divider" x1="28" y1="${y + rowH - 2}" x2="932" y2="${y + rowH - 2}"/>
    <text class="svg-node-title" x="28" y="${y + 20}">${esc(m.code)} · ${esc(shortTitle)}</text>
    <text class="svg-tiny" x="28" y="${y + 37}">${esc(`P50: ${m.end_date_p50} (${m.duration_days_p50}d) · P85: ${m.end_date_p85}`)}</text>

    <!-- Engineering track (P50) -->
    <rect class="svg-bar-accent" x="${xStart50.toFixed(1)}" y="${y + 8}" width="${engW.toFixed(1)}" height="12" rx="1"/>
    <!-- Exogenous physical/legal floor track (P50) -->
    <rect class="svg-bar-ext" x="${xStart50.toFixed(1)}" y="${y + 23}" width="${extW.toFixed(1)}" height="10" rx="1"/>
    <!-- P85 conservative horizon bar -->
    <rect class="svg-bar-p85" x="${xStart85.toFixed(1)}" y="${y + 36}" width="${p85W.toFixed(1)}" height="7" rx="1"/>

    <!-- Bottleneck bracket -->
    <rect class="${isExt ? "svg-pill-warn" : "svg-pill-info"}" x="846" y="${y + 12}" width="86" height="24" rx="2"/>
    <text class="${isExt ? "svg-pill-text-warn" : "svg-pill-text-info"}" x="889" y="${y + 28}" text-anchor="middle">${isExt ? "EXT GATE" : "ENG PRs"}</text>
  </g>`;
    })
    .join("");

  const svgH = top + items.length * rowH + 46;
  const footerText = `Calibrated velocity: P50 ${forecast.velocity_prs_per_cal_day_p50} PRs/cal day · P85 ${forecast.velocity_prs_per_cal_day_p85} PRs/cal day | Formula: Duration(Mi) = max(ceil(PRs / velocity), externalFloorDays) | P50 finish ${forecast.final_date_p50} · P85 finish ${forecast.final_date_p85}`;

  return `<svg class="diagram-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 ${svgH}" role="img" aria-labelledby="${esc(titleId)} ${esc(descId)}">
  <title id="${esc(titleId)}">P50 and P85 Dual-Track Projected Delivery Roadmap</title>
  <desc id="${esc(descId)}">Gantt projection from ${esc(forecast.anchor_date)} across M1-M5 separating engineering PR duration from exogenous physical and legal lead-time floors. P50 completion ${esc(forecast.final_date_p50)} (${forecast.total_days_p50} days), P85 completion ${esc(forecast.final_date_p85)} (${forecast.total_days_p85} days).</desc>

  <rect class="svg-canvas" x="1" y="1" width="958" height="${svgH - 2}" rx="2"/>
  <text class="svg-eyebrow" x="28" y="28">EMPIRICAL SCHEDULE PROJECTION (ANCHOR: ${esc(forecast.anchor_date)})</text>

  <!-- Legend -->
  <rect class="svg-bar-accent" x="456" y="17" width="12" height="10" rx="1"/>
  <text class="svg-tiny" x="473" y="26">Engineering PRs (P50)</text>
  <rect class="svg-bar-ext" x="606" y="17" width="12" height="10" rx="1"/>
  <text class="svg-tiny" x="623" y="26">Exogenous Floor (P50)</text>
  <rect class="svg-bar-p85" x="762" y="18" width="14" height="8" rx="1"/>
  <text class="svg-tiny" x="781" y="26">P85 Conservative Window</text>

  <text class="svg-tiny" x="28" y="${top - 16}">Milestone &amp; projected finish</text>
  <text class="svg-tiny" x="889" y="${top - 16}" text-anchor="middle">Bottleneck</text>

  ${gridLines}
  ${rows}

  <rect class="svg-strip" x="28" y="${svgH - 34}" width="904" height="24" rx="2"/>
  <text class="svg-tiny" x="480" y="${svgH - 18}" text-anchor="middle">${esc(footerText)}</text>
</svg>`;
}
