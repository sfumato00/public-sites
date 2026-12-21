/**
 * Pure-CSS, zero-inline-style inline SVG diagram generators for Design A
 * (`swiss-cobalt-ledger`) on `sites/sieve-banking/`.
 *
 * Invariants:
 *  - Zero `<style>` blocks, zero `style=` attributes, zero event handlers (`zero_js: true`).
 *  - All fills/strokes/typography bind to external `.svg-*` classes in `src/style.css`
 *    so light, dark (`prefers-color-scheme: dark`), and `@media print` polarities stay
 *    WCAG AA compliant.
 *  - Strictly public-policy compliant (no pricing, no real bank/competitor names, no
 *    internal gold benchmark counts or bank totals per OD-2 Option A).
 */

export function renderPositioningSpectrumSvg(): string {
  return `<svg class="diagram-svg diagram-spectrum" viewBox="0 0 1120 226" role="img" aria-labelledby="svg-spectrum-title svg-spectrum-desc">
  <title id="svg-spectrum-title">Statement verification category positioning spectrum</title>
  <desc id="svg-spectrum-desc">Horizontal spectrum placing Sieve deterministic core with bounded intranet fallback between manual review on the left and unconstrained vision language models on the right.</desc>
  <rect class="svg-canvas" x="1" y="1" width="1118" height="224" rx="2"/>
  <line class="svg-rule-muted" x1="64" y1="138" x2="1056" y2="138"/>
  <line class="svg-axis-strong" x1="64" y1="138" x2="520" y2="138"/>
  <line class="svg-axis-strong" x1="64" y1="122" x2="64" y2="154"/>
  <line class="svg-axis-strong" x1="1056" y1="122" x2="1056" y2="154"/>
  <line class="svg-rule-muted" x1="560" y1="129" x2="560" y2="147"/>
  <line class="svg-accent-dash" x1="520" y1="138" x2="520" y2="70"/>
  <rect class="svg-accent-plate" x="236" y="20" width="568" height="48" rx="2"/>
  <text class="svg-plate-text" x="520" y="50" text-anchor="middle">SIEVE · DETERMINISTIC CORE + BOUNDED FALLBACK</text>
  <circle class="svg-node-ring" cx="520" cy="138" r="15"/>
  <circle class="svg-node-core" cx="520" cy="138" r="6"/>
  <text class="svg-label-strong" x="64" y="186" text-anchor="start">Manual Review</text>
  <text class="svg-label-muted" x="64" y="207" text-anchor="start">Defensible sign-off · slow throughput</text>
  <text class="svg-label-mono" x="520" y="186" text-anchor="middle">RULES FIRST · ARITHMETIC PROOF</text>
  <text class="svg-label-strong" x="1056" y="186" text-anchor="end">Unconstrained Vision LLMs</text>
  <text class="svg-label-muted" x="1056" y="207" text-anchor="end">Fast first pass · no balance proof</text>
</svg>`;
}

export function renderDeterministicCoreSvg(): string {
  // 5 orbital nodes around (360, 270) with radius 182 at -90, -18, 54, 126, 198 deg
  return `<svg class="diagram-svg diagram-orbital" viewBox="0 0 720 540" role="img" aria-labelledby="svg-orbital-title svg-orbital-desc">
  <title id="svg-orbital-title">Sieve five-module deterministic core architecture</title>
  <desc id="svg-orbital-desc">Five processing modules orbiting the Deterministic Core emitting Schema 1.4: 01 Text and OCR Router, 02 Per-bank YAML Rules, 03 Explainable 0 to 100 Scorer, 04 Offline HK Address Check, and 05 Intranet Fallback.</desc>
  <rect class="svg-canvas" x="1" y="1" width="718" height="538" rx="2"/>
  <circle class="svg-orbit-outer" cx="360" cy="270" r="230"/>
  <circle class="svg-orbit-track" cx="360" cy="270" r="182"/>
  <line class="svg-spoke" x1="360" y1="176" x2="360" y2="88"/>
  <line class="svg-spoke" x1="449" y1="241" x2="533" y2="214"/>
  <line class="svg-spoke" x1="415" y1="346" x2="467" y2="417"/>
  <line class="svg-spoke" x1="305" y1="346" x2="253" y2="417"/>
  <line class="svg-spoke" x1="271" y1="241" x2="187" y2="214"/>
  <circle class="svg-core-aura" cx="360" cy="270" r="98"/>
  <circle class="svg-core-disc" cx="360" cy="270" r="84"/>
  <text class="svg-core-title" x="360" y="258" text-anchor="middle">Deterministic</text>
  <text class="svg-core-title" x="360" y="282" text-anchor="middle">Core</text>
  <text class="svg-label-mono" x="360" y="310" text-anchor="middle">SCHEMA 1.4</text>

  <g class="svg-orbit-node">
    <circle class="svg-node-disc" cx="360" cy="88" r="54"/>
    <text class="svg-node-index" x="360" y="70" text-anchor="middle">01</text>
    <text class="svg-node-name" x="360" y="92" text-anchor="middle">Text / OCR</text>
    <text class="svg-node-name" x="360" y="110" text-anchor="middle">Router</text>
  </g>
  <g class="svg-orbit-node">
    <circle class="svg-node-disc" cx="533" cy="214" r="54"/>
    <text class="svg-node-index" x="533" y="196" text-anchor="middle">02</text>
    <text class="svg-node-name" x="533" y="218" text-anchor="middle">Per-bank</text>
    <text class="svg-node-name" x="533" y="236" text-anchor="middle">YAML Rules</text>
  </g>
  <g class="svg-orbit-node">
    <circle class="svg-node-disc" cx="467" cy="417" r="54"/>
    <text class="svg-node-index" x="467" y="399" text-anchor="middle">03</text>
    <text class="svg-node-name" x="467" y="421" text-anchor="middle">Explainable</text>
    <text class="svg-node-name" x="467" y="439" text-anchor="middle">Scorer</text>
  </g>
  <g class="svg-orbit-node">
    <circle class="svg-node-disc" cx="253" cy="417" r="54"/>
    <text class="svg-node-index" x="253" y="399" text-anchor="middle">04</text>
    <text class="svg-node-name" x="253" y="421" text-anchor="middle">HK Address</text>
    <text class="svg-node-name" x="253" y="439" text-anchor="middle">Check</text>
  </g>
  <g class="svg-orbit-node">
    <circle class="svg-node-disc" cx="187" cy="214" r="54"/>
    <text class="svg-node-index" x="187" y="196" text-anchor="middle">05</text>
    <text class="svg-node-name" x="187" y="218" text-anchor="middle">Intranet</text>
    <text class="svg-node-name" x="187" y="236" text-anchor="middle">Fallback</text>
  </g>
</svg>`;
}

export function renderAirGapTopologySvg(): string {
  return `<svg class="diagram-svg diagram-topology" viewBox="0 0 760 612" role="img" aria-labelledby="svg-topology-title svg-topology-desc">
  <title id="svg-topology-title">Self-hosted bank-production VPC and B-channel b-1.1 runtime topology</title>
  <desc id="svg-topology-desc">Air-gapped institutional enclave showing independent Channel A vision reader and Channel B Sieve pure-rule core feeding a deterministic verdict envelope, optional pinned intranet model gateway, fail-closed governance bar, and blocked public internet boundary.</desc>
  <rect class="svg-vault-bg" x="0" y="0" width="760" height="612" rx="2"/>
  <rect class="svg-vault-cap" x="0" y="0" width="760" height="3"/>

  <text class="svg-vault-kicker" x="28" y="38">BANK-PRODUCTION RUNTIME TOPOLOGY · ADR-001</text>
  <rect class="svg-vault-status-box" x="536" y="18" width="196" height="28" rx="2"/>
  <text class="svg-vault-status-text" x="634" y="36" text-anchor="middle">ZERO OUTBOUND DEFAULT</text>

  <rect class="svg-enclave-frame" x="24" y="68" width="712" height="456" rx="2"/>
  <rect class="svg-enclave-tag-bg" x="40" y="58" width="332" height="20"/>
  <text class="svg-enclave-tag" x="48" y="72">INSTITUTIONAL VPC / AIR-GAPPED ENCLAVE</text>

  <rect class="svg-vault-card" x="44" y="98" width="324" height="114" rx="2"/>
  <text class="svg-vault-eyebrow" x="62" y="124">CHANNEL A · EXISTING KYC READER</text>
  <text class="svg-vault-title" x="62" y="150">Vision-LLM KYC Extractor</text>
  <text class="svg-vault-body" x="62" y="176">Reads holder name, address, and statement</text>
  <text class="svg-vault-body" x="62" y="196">date independently on your intranet.</text>

  <rect class="svg-vault-card" x="392" y="98" width="324" height="114" rx="2"/>
  <rect class="svg-vault-card-accent" x="392" y="98" width="4" height="114"/>
  <text class="svg-vault-eyebrow" x="412" y="124">CHANNEL B · SIEVE (b-1.1 CONTRACT)</text>
  <text class="svg-vault-title" x="412" y="150">Pure-Rule Deterministic Core</text>
  <text class="svg-vault-body" x="412" y="176">Per-bank YAML rules + exact Decimal math.</text>
  <text class="svg-vault-body" x="412" y="196">KYC fields never merge LLM output.</text>

  <line class="svg-vault-flow" x1="206" y1="212" x2="206" y2="262"/>
  <polygon class="svg-vault-arrow" points="200,256 212,256 206,266"/>
  <text class="svg-vault-flow-lbl" x="220" y="244">INDEPENDENT CROSS-VALIDATION</text>

  <line class="svg-vault-flow" x1="554" y1="212" x2="554" y2="262"/>
  <polygon class="svg-vault-arrow" points="548,256 560,256 554,266"/>
  <text class="svg-vault-flow-lbl" x="568" y="244">OPTIONAL INTRANET FALLBACK</text>

  <rect class="svg-vault-card" x="44" y="268" width="324" height="114" rx="2"/>
  <text class="svg-vault-eyebrow" x="62" y="294">ROUTER VERDICT ENVELOPE</text>
  <text class="svg-vault-title" x="62" y="320">consistent · needs_review · unparsed</text>
  <text class="svg-vault-body" x="62" y="346">Deterministic verdicts + SHA-256 fingerprint</text>
  <text class="svg-vault-body" x="62" y="366">+ Schema 1.4 JSON and audit Excel export.</text>

  <rect class="svg-vault-card" x="392" y="268" width="324" height="114" rx="2"/>
  <text class="svg-vault-eyebrow" x="412" y="294">INTRANET MODEL GATEWAY</text>
  <text class="svg-vault-title" x="412" y="320">shared-llm-config · Pinned Version</text>
  <text class="svg-vault-body" x="412" y="346">Optional self-hosted Vision / OCR server</text>
  <text class="svg-vault-body" x="412" y="366">pinned by model ID, fingerprint, and quota.</text>

  <rect class="svg-vault-card" x="44" y="406" width="672" height="96" rx="2"/>
  <text class="svg-vault-eyebrow" x="62" y="432">FAIL-CLOSED GOVERNANCE &amp; AUDIT TRAIL</text>
  <text class="svg-vault-title" x="62" y="458">RBAC · Neutral Filenames (u&lt;id&gt;.pdf) · audit.jsonl · signed-only</text>
  <text class="svg-vault-body" x="62" y="484">Unsigned local auto-learning refused at startup (exit 2); caller identity verified; retention sweep purges expired jobs.</text>

  <line class="svg-firewall-rule" x1="24" y1="548" x2="736" y2="548"/>
  <text class="svg-firewall-blocked" x="28" y="578">× PUBLIC INTERNET BLOCKED</text>
  <text class="svg-vault-footnote" x="732" y="578" text-anchor="end">Maintenance only: Zero-PII masked skeletons &amp; Ed25519 packs</text>
</svg>`;
}

export function renderDifferentiationMatrixSvg(): string {
  return `<svg class="diagram-svg diagram-matrix" viewBox="0 0 760 520" role="img" aria-labelledby="svg-matrix-title svg-matrix-desc">
  <title id="svg-matrix-title">Two-by-two institutional differentiation matrix</title>
  <desc id="svg-matrix-desc">Coordinate plane plotting Deterministic Arithmetic Proof horizontally against Air-Gapped and Signed Governance vertically. Sieve Technology occupies the upper-right Institutional Audit Standard quadrant, separated from ad-hoc internal scripts, generic vision LLMs, and hosted cloud OCR.</desc>
  <rect class="svg-canvas" x="1" y="1" width="758" height="518" rx="2"/>
  <rect class="svg-quadrant-highlight" x="380" y="56" width="320" height="202"/>
  <rect class="svg-rule-box" x="60" y="56" width="640" height="404"/>
  <line class="svg-axis-strong" x1="60" y1="258" x2="700" y2="258"/>
  <line class="svg-axis-strong" x1="380" y1="56" x2="380" y2="460"/>

  <text class="svg-axis-title" x="380" y="36" text-anchor="middle">↑ AIR-GAPPED &amp; SIGNED GOVERNANCE</text>
  <text class="svg-label-muted" x="380" y="492" text-anchor="middle">↓ EXTERNAL CLOUD / MANUAL OPS</text>
  <text class="svg-label-muted" x="74" y="246" text-anchor="start">Probabilistic / Manual Fix</text>
  <text class="svg-axis-title" x="686" y="246" text-anchor="end">Deterministic Arithmetic Proof →</text>

  <text class="svg-quadrant-tag" x="76" y="80" text-anchor="start">SECURE BUT OPAQUE</text>
  <text class="svg-quadrant-tag-accent" x="684" y="80" text-anchor="end">INSTITUTIONAL AUDIT STANDARD</text>
  <text class="svg-quadrant-tag" x="76" y="444" text-anchor="start">MANUAL / CLOUD EXPOSURE</text>
  <text class="svg-quadrant-tag" x="684" y="444" text-anchor="end">BRITTLE INTERNAL SCRIPTS</text>

  <circle class="svg-hero-halo" cx="624" cy="116" r="22"/>
  <circle class="svg-hero-dot" cx="624" cy="116" r="10"/>
  <text class="svg-label-strong" x="598" y="122" text-anchor="end">Sieve Technology</text>

  <circle class="svg-peer-dot" cx="468" cy="206" r="6"/>
  <text class="svg-label-peer" x="482" y="211" text-anchor="start">Ad-hoc internal scripts</text>

  <circle class="svg-peer-dot" cx="176" cy="316" r="6"/>
  <text class="svg-label-peer" x="190" y="321" text-anchor="start">Generic vision LLMs</text>

  <circle class="svg-peer-dot" cx="192" cy="384" r="6"/>
  <text class="svg-label-peer" x="206" y="389" text-anchor="start">Hosted cloud OCR</text>
</svg>`;
}
