function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * SVG 1: Three-Plane Agent-Native Architecture & Security Trust Boundaries.
 * Pure presentation attributes + external CSS classes (zero <style>, zero style=).
 */
export function renderArchitectureSvg(idPrefix = "arch"): string {
  const titleId = `${idPrefix}-title`;
  const descId = `${idPrefix}-desc`;

  return `<svg class="diagram-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 448" role="img" aria-labelledby="${esc(titleId)} ${esc(descId)}">
  <title id="${esc(titleId)}">Three-Plane Agent-Native Architecture and Trust Boundaries</title>
  <desc id="${esc(descId)}">Diagram separating Dev Plane (human-directed specs and CI sandbox gates), Ops Plane (physically isolated read-only monitoring with zero write credentials), and BizOps Plane (deterministic financial kernel isolated from a zero-tool quarantined agentic edge).</desc>

  <defs>
    <marker id="${esc(idPrefix)}-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path class="svg-arrow-head" d="M 0 1 L 10 5 L 0 9 z"/>
    </marker>
    <marker id="${esc(idPrefix)}-arrow-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path class="svg-arrow-head-warn" d="M 0 1 L 10 5 L 0 9 z"/>
    </marker>
  </defs>

  <rect class="svg-canvas" x="1" y="1" width="958" height="446" rx="2"/>

  <!-- Header bar -->
  <text class="svg-eyebrow" x="28" y="34">SYSTEM TOPOLOGY · PRIVILEGE &amp; RUNTIME ISOLATION</text>
  <text class="svg-caption" x="932" y="34" text-anchor="end">Real isolation = separate runtime identity, bindings &amp; server checks (never prompts)</text>
  <line class="svg-divider" x1="28" y1="48" x2="932" y2="48"/>

  <!-- Plane 1: Dev Plane -->
  <rect class="svg-panel" x="28" y="68" width="262" height="352" rx="2"/>
  <rect class="svg-band-accent" x="28" y="68" width="262" height="34" rx="2"/>
  <rect class="svg-band-accent" x="28" y="96" width="262" height="6"/>
  <text class="svg-band-title" x="44" y="90">1 · DEV PLANE (HUMAN-DIRECTED)</text>

  <rect class="svg-node" x="44" y="120" width="230" height="62" rx="2"/>
  <text class="svg-node-title" x="58" y="142">Human Strategy &amp; Specs</text>
  <text class="svg-node-sub" x="58" y="160">Legal/FTC rules, risk caps, pricing</text>
  <text class="svg-node-sub" x="58" y="174">SSOT contracts &amp; owner approvals</text>

  <line class="svg-connector" x1="159" y1="182" x2="159" y2="204" marker-end="url(#${esc(idPrefix)}-arrow)"/>

  <rect class="svg-node" x="44" y="208" width="230" height="62" rx="2"/>
  <text class="svg-node-title" x="58" y="230">Coding Agents + Harness</text>
  <text class="svg-node-sub" x="58" y="248">Typed verification gates, 260 test</text>
  <text class="svg-node-sub" x="58" y="262">suites, anti-cheating diff audit</text>

  <line class="svg-connector" x1="159" y1="270" x2="159" y2="292" marker-end="url(#${esc(idPrefix)}-arrow)"/>

  <rect class="svg-node-accent" x="44" y="296" width="230" height="62" rx="2"/>
  <text class="svg-node-title" x="58" y="318">Cloud Stripe Sandbox CI Gate</text>
  <text class="svg-node-sub" x="58" y="336">1:1 isolated sandbox E2E + QA inbox</text>
  <text class="svg-node-sub" x="58" y="350">sandbox-verified commit status</text>

  <rect class="svg-pill-ok" x="44" y="374" width="230" height="30" rx="2"/>
  <text class="svg-pill-text-ok" x="159" y="393" text-anchor="middle">Manual Production Release Gate</text>

  <!-- Arrow from Dev Plane to BizOps Kernel -->
  <line class="svg-connector" x1="290" y1="327" x2="320" y2="327" marker-end="url(#${esc(idPrefix)}-arrow)"/>

  <!-- Plane 2: Ops Plane (Top Right) -->
  <rect class="svg-panel" x="324" y="68" width="608" height="106" rx="2"/>
  <rect class="svg-band-ok" x="324" y="68" width="608" height="34" rx="2"/>
  <rect class="svg-band-ok" x="324" y="96" width="608" height="6"/>
  <text class="svg-band-title" x="340" y="90">2 · OPS PLANE (PHYSICALLY ISOLATED · PERMANENTLY READ-ONLY)</text>

  <rect class="svg-node" x="340" y="114" width="194" height="46" rx="2"/>
  <text class="svg-node-title" x="352" y="133">Isolated Monitor Worker</text>
  <text class="svg-node-sub" x="352" y="149">Separate acct · */10m probes</text>

  <rect class="svg-node" x="546" y="114" width="188" height="46" rx="2"/>
  <text class="svg-node-title" x="558" y="133">Incident Alerting</text>
  <text class="svg-node-sub" x="558" y="149">2-fail alert · 10-20m MTTD</text>

  <rect class="svg-pill-err" x="746" y="114" width="170" height="46" rx="2"/>
  <text class="svg-pill-text-err" x="831" y="133" text-anchor="middle">ZERO WRITE CREDS</text>
  <text class="svg-node-sub" x="831" y="149" text-anchor="middle">No deploy · No rollback</text>

  <!-- Read-only probe line from Ops Plane down to BizOps -->
  <line class="svg-connector-dashed" x1="442" y1="174" x2="442" y2="194" marker-end="url(#${esc(idPrefix)}-arrow)"/>
  <text class="svg-tiny" x="450" y="188">HTTP health / cron heartbeats (read-only)</text>

  <!-- Plane 3: BizOps Plane (Bottom Right) -->
  <rect class="svg-panel" x="324" y="198" width="608" height="222" rx="2"/>
  <rect class="svg-band-ink" x="324" y="198" width="608" height="34" rx="2"/>
  <rect class="svg-band-ink" x="324" y="226" width="608" height="6"/>
  <text class="svg-band-title" x="340" y="220">3 · BIZOPS PLANE (DETERMINISTIC KERNEL + QUARANTINED EDGE)</text>

  <!-- Sub-box A: Deterministic Kernel -->
  <rect class="svg-node-accent" x="340" y="246" width="332" height="158" rx="2"/>
  <text class="svg-node-title" x="354" y="268">Deterministic Financial &amp; Fulfillment Kernel</text>
  <text class="svg-node-sub" x="354" y="286">• T1-T13 state machine &amp; disjoint capture/release window</text>
  <text class="svg-node-sub" x="354" y="302">• Single money entry + D1 atomic lease + action_intents</text>
  <text class="svg-node-sub" x="354" y="318">• UNKNOWN_PENDING_VERIFY read-back convergence</text>
  <text class="svg-node-sub" x="354" y="334">• 4-way reconciliation (Orders / Stripe / Supplier / Carrier)</text>
  <text class="svg-node-sub" x="354" y="350">• 5 independent kill switches (4 automation flags off)</text>

  <rect class="svg-pill-info" x="354" y="364" width="144" height="28" rx="2"/>
  <text class="svg-pill-text-info" x="426" y="382" text-anchor="middle">Orders + Customer D1</text>

  <rect class="svg-pill-info" x="510" y="364" width="148" height="28" rx="2"/>
  <text class="svg-pill-text-info" x="584" y="382" text-anchor="middle">Stripe / DDP / Email</text>

  <!-- Trust Boundary Line -->
  <line class="svg-boundary" x1="688" y1="244" x2="688" y2="406"/>

  <!-- Sub-box B: Quarantined Agentic Edge -->
  <rect class="svg-node-warn" x="704" y="246" width="212" height="158" rx="2"/>
  <text class="svg-node-title" x="718" y="268">Quarantined Agentic Edge</text>
  <text class="svg-node-sub" x="718" y="286">• ZERO write tools or secrets</text>
  <text class="svg-node-sub" x="718" y="302">• Reads de-identified snapshots</text>
  <text class="svg-node-sub" x="718" y="318">• Emits typed recommendations</text>
  <text class="svg-node-sub" x="718" y="334">• OWASP untrusted input rule</text>

  <rect class="svg-pill-warn" x="718" y="354" width="184" height="38" rx="2"/>
  <text class="svg-pill-text-warn" x="810" y="370" text-anchor="middle">ADVISORY OUTPUT ONLY</text>
  <text class="svg-tiny" x="810" y="385" text-anchor="middle">Never authorizes money movement</text>

  <!-- Advisory arrow from Edge to Kernel -->
  <line class="svg-connector-warn" x1="704" y1="312" x2="676" y2="312" marker-end="url(#${esc(idPrefix)}-arrow-warn)"/>
</svg>`;
}
