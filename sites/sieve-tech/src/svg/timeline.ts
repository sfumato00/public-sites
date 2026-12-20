import type { AgentCommerceTelemetry } from "../telemetry/schema.ts";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

/**
 * SVG 2: Empirical 96-Day Execution Milestone Timeline driven by telemetry.json.
 */
export function renderTimelineSvg(telemetry: AgentCommerceTelemetry, idPrefix = "tl"): string {
  const titleId = `${idPrefix}-title`;
  const descId = `${idPrefix}-desc`;
  const items = telemetry.milestones_achieved.slice(0, 5);
  const count = Math.max(1, items.length);
  const cardW = 172;
  const gap = 12;
  const startX = 28;
  const spineY = 86;

  const nodes = items
    .map((m, i) => {
      const x = startX + i * (cardW + gap);
      const cx = x + cardW / 2;
      const titleLines = wrapLines(m.title, 22, 3);
      const evLines = wrapLines(m.evidence, 24, 2);
      const isLast = i === count - 1;
      return `
  <g>
    <circle class="${isLast ? "svg-dot-ok" : "svg-dot-accent"}" cx="${cx}" cy="${spineY}" r="6.5"/>
    <rect class="${isLast ? "svg-pill-ok" : "svg-pill-info"}" x="${cx - 46}" y="${spineY - 34}" width="92" height="22" rx="2"/>
    <text class="${isLast ? "svg-pill-text-ok" : "svg-pill-text-info"}" x="${cx}" y="${spineY - 19}" text-anchor="middle">${esc(m.date)}</text>
    <line class="svg-divider" x1="${cx}" y1="${spineY + 7}" x2="${cx}" y2="${spineY + 24}"/>
    <rect class="${isLast ? "svg-node-accent" : "svg-node"}" x="${x}" y="${spineY + 24}" width="${cardW}" height="128" rx="2"/>
    <text class="svg-eyebrow" x="${x + 10}" y="${spineY + 42}">${esc(m.phase.split("·")[0]?.trim() ?? m.phase)}</text>
    ${titleLines.map((ln, li) => `<text class="svg-node-title" x="${x + 10}" y="${spineY + 60 + li * 16}">${esc(ln)}</text>`).join("\n    ")}
    <line class="svg-divider" x1="${x + 10}" y1="${spineY + 114}" x2="${x + cardW - 10}" y2="${spineY + 114}"/>
    ${evLines.map((ln, li) => `<text class="svg-tiny" x="${x + 10}" y="${spineY + 129 + li * 13}">${esc(ln)}</text>`).join("\n    ")}
  </g>`;
    })
    .join("");

  const footerText = `${telemetry.span_days}-day span (${telemetry.first_date} -> ${telemetry.snapshot_date}) · ${telemetry.git.total_commits} commits · PR #${telemetry.git.max_pr_number} · ${telemetry.inventory.test_files} test files · ${telemetry.inventory.active_edge_workers} active edge Workers`;

  return `<svg class="diagram-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 284" role="img" aria-labelledby="${esc(titleId)} ${esc(descId)}">
  <title id="${esc(titleId)}">96-Day Empirical Milestone Timeline from Bootstrap to Shopify-Free Edge Production</title>
  <desc id="${esc(descId)}">Five verified engineering milestones spanning ${esc(telemetry.first_date)} to ${esc(telemetry.snapshot_date)} across ${telemetry.git.total_commits} commits.</desc>

  <rect class="svg-canvas" x="1" y="1" width="958" height="282" rx="2"/>
  <text class="svg-eyebrow" x="28" y="30">EMPIRICAL DELIVERY TIMELINE · ORIGIN/MAIN @ ${esc(telemetry.head_sha_short)}</text>
  <line class="svg-spine" x1="${startX + cardW / 2}" y1="${spineY}" x2="${startX + (count - 1) * (cardW + gap) + cardW / 2}" y2="${spineY}"/>
  ${nodes}
  <rect class="svg-strip" x="28" y="248" width="904" height="24" rx="2"/>
  <text class="svg-tiny" x="480" y="264" text-anchor="middle">${esc(footerText)}</text>
</svg>`;
}
