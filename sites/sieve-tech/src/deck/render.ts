import { renderArchitectureSvg } from "../svg/architecture.ts";
import { renderRoadmapSvg } from "../svg/roadmap.ts";
import { renderTimelineSvg } from "../svg/timeline.ts";
import { renderVelocitySvg } from "../svg/velocity.ts";
import type { AgentCommerceTelemetry, ForecastReport } from "../telemetry/schema.ts";
import { esc } from "../templates/layout.ts";

export interface DeckRenderInput {
  telemetry: AgentCommerceTelemetry;
  forecast: ForecastReport;
  sieveCss: string;
  lockupSvg: string;
  contactEmail: string;
  siteUrl: string;
}

function slideChrome(
  pageNum: number,
  section: string,
  titleHtml: string,
  subtitle: string,
  bodyHtml: string,
  footerLeft: string,
): string {
  const numStr = String(pageNum).padStart(2, "0");
  return `  <section class="slide" data-slide="${pageNum}">
    <header class="slide-head">
      <div class="slide-head-text">
        <p class="slide-kicker">${esc(section)}</p>
        <h1>${titleHtml}</h1>
        ${subtitle ? `<p class="slide-sub">${esc(subtitle)}</p>` : ""}
      </div>
      <div class="slide-num" aria-label="Slide ${pageNum} of 12"><span class="slide-num-cur">${numStr}</span><span class="slide-num-sep"> / 12</span></div>
    </header>
    <div class="slide-body">
${bodyHtml}
    </div>
    <footer class="slide-foot">
      <span>${esc(footerLeft)}</span>
      <span>Sieve Technology · Confidential Executive Briefing</span>
    </footer>
  </section>`;
}

export function renderPitchDeckHtml(input: DeckRenderInput): string {
  const { telemetry, forecast, sieveCss, lockupSvg, contactEmail, siteUrl } = input;
  const g = telemetry.git;
  const inv = telemetry.inventory;
  const activePct = Math.round(g.active_day_ratio * 1000) / 10;
  const brotliKb = Math.round(inv.perf_budget_brotli_bytes.entry_script / 1000);
  const foot = `${telemetry.subject_label} · Snapshot ${telemetry.snapshot_date} @ ${telemetry.head_sha_short}`;
  const cleanLockup = lockupSvg
    .replace(/<svg\b/, '<svg class="cover-lockup"')
    .replace(/\swidth="[^"]*"/, "")
    .replace(/\sheight="[^"]*"/, "");

  const slide1 = `  <section class="slide slide-cover" data-slide="1">
    <div class="cover-bar"></div>
    <div class="cover-inner">
      <div class="cover-top">
        ${cleanLockup}
        <div class="cover-top-meta">
          <span class="status-bracket status-bracket--accent">CASE STUDY &amp; PITCH BRIEFING · ${esc(telemetry.snapshot_date)}</span>
          <span class="slide-num" aria-label="Slide 1 of 12"><span class="slide-num-cur">01</span><span class="slide-num-sep"> / 12</span></span>
        </div>
      </div>
      <div class="cover-hero">
        <p class="slide-kicker">SIEVE TECHNOLOGY PORTFOLIO · CASE STUDY 02</p>
        <h1 class="cover-title"><em>Agent-Native</em> Commerce Architecture:<br>${esc(telemetry.subject_label)}</h1>
        <p class="cover-lead">Human-directed engineering paired with deterministic financial kernels, physically isolated read-only monitoring, honest production GAP reporting, and empirical Git-velocity forecasting.</p>
      </div>
      <div class="cover-kpis">
        <div class="kpi"><span class="kpi-k">Span</span><span class="kpi-v">${telemetry.span_days} Days</span><span class="kpi-s">${esc(telemetry.first_date)} – ${esc(telemetry.snapshot_date)}</span></div>
        <div class="kpi"><span class="kpi-k">Repository</span><span class="kpi-v">${g.total_commits} Commits</span><span class="kpi-s">PR #${g.max_pr_number} · ${g.active_days} active days</span></div>
        <div class="kpi"><span class="kpi-k">Verification</span><span class="kpi-v">${inv.test_files} Suites</span><span class="kpi-s">${inv.verified_test_cases_min.toLocaleString("en-US")}+ automated cases</span></div>
        <div class="kpi"><span class="kpi-k">Production</span><span class="kpi-v">${inv.active_edge_workers} Workers</span><span class="kpi-s">100% Shopify-free · ${inv.active_sellable_skus} SKUs</span></div>
        <div class="kpi"><span class="kpi-k">Forecast</span><span class="kpi-v">P50 ${esc(forecast.final_date_p50)}</span><span class="kpi-s">P85 ${esc(forecast.final_date_p85)}</span></div>
      </div>
      <footer class="slide-foot">
        <span>Snapshot origin/main @ ${esc(telemetry.head_sha_short)} · Anonymized B2B Portfolio Edition</span>
        <span>${esc(siteUrl.replace(/^https:\/\//, ""))}</span>
      </footer>
    </div>
  </section>`;

  const slide2 = slideChrome(
    2,
    "02 · THESIS & OPERATING MODEL",
    "From linear headcount scaling to <em>bounded</em> Zero-HITL commerce",
    "Humans set strategy, legal boundaries, and typed contracts; deterministic code governs money; edge agents stay tool-free.",
    `      <div class="cols-2">
        <div class="card">
          <div class="plate-head">
            <span class="plate-idx">01</span>
            <h2>Conventional D2C Operations</h2>
          </div>
          <ul class="tight-list">
            <li><strong>Linear headcount growth:</strong> Every order-volume step requires manual support, supplier dispatch coordination, QC follow-ups, and spreadsheet reconciliation.</li>
            <li><strong>Third-party SaaS lock-in:</strong> Storefront themes, customer identity, and order state remain trapped inside rigid third-party ecosystems.</li>
            <li><strong>Ad-hoc AI risk:</strong> Giving general LLMs direct payment, refund, or email tools creates unquantified prompt-injection and double-execution exposure.</li>
          </ul>
        </div>
        <div class="card card-accent">
          <div class="plate-head">
            <span class="plate-idx plate-idx--accent">02</span>
            <h2>Sieve Bounded-Autonomy Architecture</h2>
          </div>
          <ul class="tight-list">
            <li><strong>Human-directed Dev Plane:</strong> Humans define invariants, risk caps, legal rules, and release gates; coding agents ship behind automated verification harnesses.</li>
            <li><strong>Deterministic Financial Kernel:</strong> Payments, leases, outbox intents, FTC deadlines, and 4-way reconciliation run as auditable state machines.</li>
            <li><strong>Quarantined Agentic Edge:</strong> Edge models hold zero write credentials and output typed recommendations validated strictly by deterministic rules.</li>
          </ul>
        </div>
      </div>
      <div class="callout-strip">
        <strong>Core Design Principle:</strong> Automation authority expands strictly across 4 measurable stages (Contract -> Synthetic Replay -> Read-Only Shadow -> Per-Action Approval), never via optimistic "set and forget" deployment.
      </div>`,
    foot,
  );

  const slide3 = slideChrome(
    3,
    "03 · SYSTEM ARCHITECTURE",
    "Three-plane <em>runtime isolation</em> (Dev / Ops / BizOps)",
    "Real privilege isolation lives in separate cloud accounts, Worker bindings, and database leases — never in prompts.",
    `      <div class="svg-fit svg-fit-arch">${renderArchitectureSvg("pdf-arch")}</div>`,
    foot,
  );

  const slide4 = slideChrome(
    4,
    "04 · DOMAIN STRESS TEST",
    "Why custom lab-grown fine jewelry is the <em>hardest</em> proving ground",
    "An architecture proven on high-ticket made-to-order jewelry transfers cleanly to lower-friction commerce categories.",
    `      <div class="grid-2x2">
        <div class="card">
          <div class="plate-head plate-head--compact"><span class="plate-idx">01</span><h3>Made-to-Order Specification Complexity</h3></div>
          <p>${inv.active_sellable_skus} active sellable SKUs (${inv.catalog_definitions} catalog definitions) covering solitaires, paired fancy-color studs, tennis bracelets/necklaces, 15-char laser engraving, and independent IGI/GIA certification rules on center stones &gt;= 0.50 ct.</p>
        </div>
        <div class="card">
          <div class="plate-head plate-head--compact"><span class="plate-idx">02</span><h3>Cross-Border DDP Unit Economics</h3></div>
          <p>All-in US Delivered Duty Paid pricing with insured US transit, 3-business-day supplier confirm window, 15-business-day dispatch ceiling, 30-day insured US returns, 1 complimentary size exchange, and 12-month workmanship warranty.</p>
        </div>
        <div class="card">
          <div class="plate-head plate-head--compact"><span class="plate-idx">03</span><h3>Strict Federal Commerce Compliance</h3></div>
          <p>FTC 16 CFR Part 435 Mail/Internet Order shipping-delay consent rules prohibit silent consent on repeat or &gt;30-day delays — requiring explicit affirmative buyer consent or automatic cancellation and full refund.</p>
        </div>
        <div class="card">
          <div class="plate-head plate-head--compact"><span class="plate-idx">04</span><h3>End-to-End Privacy &amp; Erasure Discipline</h3></div>
          <p>GDPR Art. 12(3) 30-day erasure spans dual D1 ledgers, Stripe customers, external CIAM accounts, and 21-day encrypted R2 backups inside a 30-day Time Travel window — with zero PII stored in immutable analytics archives.</p>
        </div>
      </div>`,
    foot,
  );

  const slide5 = slideChrome(
    5,
    "05 · EMPIRICAL EXECUTION PROOF",
    `${telemetry.span_days}-day evolution: bootstrap to <em>Shopify-free</em> production`,
    `Verified directly from origin/main (${telemetry.first_date} -> ${telemetry.snapshot_date}): ${g.total_commits} commits, PR #${g.max_pr_number}, ${inv.test_files} test suites.`,
    `      <div class="svg-fit svg-fit-tl">${renderTimelineSvg(telemetry, "pdf-tl")}</div>
      <div class="cols-3 compact-cards">
        <div class="mini-card"><strong>Edge Performance</strong><span>${brotliKb} KB Brotli entryScript cap · zero cookie pollution on edge SSR cache</span></div>
        <div class="mini-card"><strong>Zero-SDK Auth</strong><span>Pure Web Crypto OIDC PKCE BFF · AES-256-GCM HttpOnly session cookie</span></div>
        <div class="mini-card"><strong>Release Safety</strong><span>1:1 Cloud Stripe Sandbox CI gate · &lt;10s checkout pause · &lt;60s rollback</span></div>
      </div>`,
    foot,
  );

  const resolvedGaps = telemetry.open_gaps.filter((x) => x.status === "resolved_on_main");
  const openGaps = telemetry.open_gaps.filter((x) => x.status !== "resolved_on_main");

  const slide6 = slideChrome(
    6,
    "06 · LIVE PROGRESS & HONEST GAP RADAR",
    "Shipped production capabilities vs <em>code-audited</em> GAP ledger",
    "Transparently separates verified live capabilities from open engineering and physical supply-chain gaps.",
    `      <div class="cols-2">
        <div class="card card-accent">
          <div class="plate-head">
            <span class="plate-idx plate-idx--accent">01</span>
            <h2>Shipped &amp; Verified (${telemetry.shipped_capabilities.length} Core Layers)</h2>
          </div>
          <ul class="tight-list small-list">
            ${telemetry.shipped_capabilities
              .map((c) => {
                const tagClass =
                  c.status === "live_production"
                    ? "tag-inline tag-inline--ok"
                    : c.status === "live_sandbox"
                      ? "tag-inline tag-inline--info"
                      : "tag-inline tag-inline--neutral";
                const tagLabel =
                  c.status === "live_production"
                    ? "LIVE"
                    : c.status === "live_sandbox"
                      ? "SANDBOX"
                      : "MERGED";
                return `<li><strong>${esc(c.layer)}:</strong> ${esc(c.capability)} <span class="${tagClass}">${tagLabel}</span></li>`;
              })
              .join("\n            ")}
          </ul>
          <p class="foot-note">Recently closed on main (${resolvedGaps.length}): ${resolvedGaps.map((r) => `${esc(r.id)} (${esc(r.area)})`).join("; ")}.</p>
        </div>
        <div class="card">
          <div class="plate-head">
            <span class="plate-idx">02</span>
            <h2>Open Production Gaps (${openGaps.length} Active Items)</h2>
          </div>
          <ul class="tight-list small-list">
            ${openGaps
              .map((gap) => {
                const gapStatusText =
                  gap.status === "open_external_gate"
                    ? "Exogenous contract/sample gate"
                    : gap.status === "planned_phase_2"
                      ? "Deferred to Phase 2"
                      : "Engineering queued";
                const gapTagClass =
                  gap.status === "open_external_gate"
                    ? "tag-inline tag-inline--err"
                    : gap.status === "planned_phase_2"
                      ? "tag-inline tag-inline--neutral"
                      : "tag-inline tag-inline--warn";
                const gapTagLabel =
                  gap.status === "open_external_gate"
                    ? "EXT GATE"
                    : gap.status === "planned_phase_2"
                      ? "PHASE 2"
                      : "ENG";
                return `<li><strong class="mono-id">${esc(gap.id)}</strong> <span class="mono-meta">(${esc(gap.severity)} · ${esc(gap.milestone_ref)})</span>: ${esc(gap.area)} — ${esc(gapStatusText)} <span class="${gapTagClass}">${gapTagLabel}</span></li>`;
              })
              .join("\n            ")}
          </ul>
        </div>
      </div>`,
    foot,
  );

  const slide7 = slideChrome(
    7,
    "07 · DETERMINISTIC FINANCIAL KERNEL",
    "<em>Zero-hallucination</em> money movement &amp; T1-T13 state machine",
    "Every capture, release, refund, and carrier booking obeys atomic database invariants and read-back convergence.",
    `      <div class="grid-3x2">
        <div class="card"><div class="plate-head plate-head--compact"><span class="plate-idx">01</span><h3>Disjoint Time Windows</h3></div><p>Auto-capture ceiling = min(3 biz days, capture_before - 25h); auto-release fires at capture_before - 24h. Opposing commands are mathematically impossible.</p></div>
        <div class="card"><div class="plate-head plate-head--compact"><span class="plate-idx">02</span><h3>Atomic Lease + Outbox</h3></div><p>Single money entry point acquires a D1 exclusive lease and writes action_intents(IN_FLIGHT) before calling external payment or carrier APIs.</p></div>
        <div class="card"><div class="plate-head plate-head--compact"><span class="plate-idx">03</span><h3>UNKNOWN_PENDING_VERIFY</h3></div><p>Timeouts never blindly retry or switch carriers. State converges by reading back Stripe/carrier status, defeating 24h idempotency expiration.</p></div>
        <div class="card"><div class="plate-head plate-head--compact"><span class="plate-idx">04</span><h3>FTC &amp; OWASP Flows</h3></div><p>Repeat delays require affirmative buyer consent or auto-refund. Buyer links use GET read-only + POST single-use token + 6-digit OTP for sensitive edits.</p></div>
        <div class="card"><div class="plate-head plate-head--compact"><span class="plate-idx">05</span><h3>4-Way Reconciliation</h3></div><p>Cross-checks Orders D1, Stripe, Supplier/QC, and Carrier, measuring oldest_unresolved_drift_age_sec. Auto-repair converges read-only facts only.</p></div>
        <div class="card"><div class="plate-head plate-head--compact"><span class="plate-idx">06</span><h3>5 Independent Kill Switches</h3></div><p>CHECKOUT_PAUSED plus 4 default-off automation flags. Pausing new checkout preserves expiry-release sweeps, deadline alerts, and reconciliation.</p></div>
      </div>`,
    foot,
  );

  const slide8 = slideChrome(
    8,
    "08 · PHYSICAL ATOM BOUNDARY",
    "Zero owned fulfillment headcount with <em>verifiable</em> jewelry QC",
    "Bridges digital software precision to physical diamond inspection, insured cross-border shipping, and anti-fraud controls.",
    `      <div class="cols-3">
        <div class="card">
          <div class="plate-head plate-head--compact"><span class="plate-idx">01</span><h3>Track A vs Track B Benchmark</h3></div>
          <ul class="tight-list small-list">
            <li><strong>Track A (Factory Direct-QC):</strong> Parallel physical sample benchmark evaluating defect escape, packaging fidelity, and turnaround.</li>
            <li><strong>Track B (Independent QC 3PL):</strong> Regional third-party inspection warehouse quotes benchmarked on unit cost, SLA, and legal recourse.</li>
            <li><strong>Gated Adoption:</strong> High-value and bespoke pieces remain under independent review until empirical data validates automation.</li>
          </ul>
        </div>
        <div class="card">
          <div class="plate-head plate-head--compact"><span class="plate-idx">02</span><h3>Catalog-Accurate QC Schema</h3></div>
          <ul class="tight-list small-list">
            <li>Validates per order line, stone group, quantity, and total carat weight.</li>
            <li>Separates cut applicability: fancy shapes (e.g., pear with cut="NG") exempt cut grade while enforcing polish/symmetry &gt;= EX.</li>
            <li>Paired fancy-color studs require exact color match and per-stone certs at &gt;= 0.50 ct.</li>
          </ul>
        </div>
        <div class="card">
          <div class="plate-head plate-head--compact"><span class="plate-idx">03</span><h3>Anti-Reuse &amp; Privacy Guardrails</h3></div>
          <ul class="tight-list small-list">
            <li>Cross-order perceptual image-hash and tamper-seal reuse tables block photo/seal recycling.</li>
            <li>External supplier API isolates access strictly by (supplier_id, work_order_id, dispatch_round).</li>
            <li>Random physical spot audits + GDPR TTLs on engraving/packing media before any external AI use.</li>
          </ul>
        </div>
      </div>`,
    foot,
  );

  const slide9 = slideChrome(
    9,
    "09 · EMPIRICAL GIT VELOCITY",
    "Observed engineering throughput across <em>contiguous</em> ISO weeks",
    `All-time ${g.all_time_prs_per_cal_day} PRs/cal day · Active ratio ${activePct}% (${g.active_days}/${telemetry.span_days} days) · Zero-commit pause weeks shown explicitly.`,
    `      <div class="svg-fit svg-fit-vel">${renderVelocitySvg(telemetry, "pdf-vel")}</div>`,
    foot,
  );

  const slide10 = slideChrome(
    10,
    "10 · PROJECTED DELIVERY SCHEDULE (P50 / P85)",
    "Dual-track roadmap: code velocity vs <em>exogenous</em> physical gates",
    `Calibrated P50 ${forecast.velocity_prs_per_cal_day_p50} PRs/cal day · P85 ${forecast.velocity_prs_per_cal_day_p85} PRs/cal day — physical & legal floors are never compressed by coding speed.`,
    `      <div class="svg-fit svg-fit-rm">${renderRoadmapSvg(forecast, "pdf-rm")}</div>`,
    foot,
  );

  const slide11 = slideChrome(
    11,
    "11 · STATISTICAL DISCIPLINE & STAGE 1-4 GATES",
    "Denominator-disciplined KPIs and <em>Clopper-Pearson</em> humility",
    "Zero hype slogans: finite-sample confidence bounds and counterexample suites govern every autonomy upgrade.",
    `      <div class="cols-2">
        <div class="card">
          <div class="plate-head">
            <span class="plate-idx">01</span>
            <h2>Finite-Sample Reality (Clopper-Pearson)</h2>
          </div>
          <p class="small-p">Zero failures in <em>n</em> independent orders implies a one-sided 95% upper failure-rate bound of <code>1 - 0.05^(1/n)</code>:</p>
          <ul class="tight-list small-list">
            <li><strong>n = 10 zero-error orders:</strong> 95% upper failure bound = <strong>25.89%</strong></li>
            <li><strong>n = 30 zero-error orders:</strong> 95% upper failure bound = <strong>9.50%</strong></li>
            <li><strong>10<sup>-7</sup> bound:</strong> requires ~29.96M zero-failure trials (never claimed on small cohorts).</li>
            <li>Synthetic sandbox, friends-and-family, and organic cohorts are <strong>never pooled</strong>.</li>
          </ul>
        </div>
        <div class="card card-accent">
          <div class="plate-head">
            <span class="plate-idx plate-idx--accent">02</span>
            <h2>4 Forced KPIs &amp; Stage 1–4 Autonomy Gates</h2>
          </div>
          <ul class="tight-list small-list">
            <li><strong>Zero-Tolerance Safety Events:</strong> Single mis-capture, over-refund, duplicate shipment, or cross-supplier leak immediately halts that automated action.</li>
            <li><strong>Independent-Denominator QC FN/FP:</strong> No defect samples = no "zero miss" claim.</li>
            <li><strong>Cohort-Bounded STP &amp; Drift Age:</strong> Separate MTTD vs mitigation latency.</li>
            <li><strong>Stage 1 -> 4 Progression:</strong> Contract (done) -> G1-G6 Synthetic Replay -> Isolated Read-Only Shadow -> Per-Action Owner Approval.</li>
          </ul>
        </div>
      </div>`,
    foot,
  );

  const nextM1 = forecast.milestones[0];
  const nextM2 = forecast.milestones[1];
  const nextM3 = forecast.milestones[2];

  const slide12 = slideChrome(
    12,
    "12 · NEXT 14 DAYS & SIEVE PORTFOLIO SUMMARY",
    "Immediate execution priorities &amp; <em>architecture</em> engagement",
    "Concrete engineering milestones paired with non-compressible external supply-chain gates.",
    `      <div class="cols-2">
        <div class="card card-accent">
          <div class="plate-head">
            <span class="plate-idx plate-idx--accent">01</span>
            <h2>Immediate Engineering &amp; Replay Sprint</h2>
          </div>
          <ul class="tight-list small-list">
            ${nextM1 ? `<li><strong class="mono-id">${esc(nextM1.code)} (${esc(nextM1.end_date_p50)} P50):</strong> ${esc(nextM1.title)} — ${esc(nextM1.scope)}</li>` : ""}
            ${nextM2 ? `<li><strong class="mono-id">${esc(nextM2.code)} (${esc(nextM2.end_date_p50)} P50):</strong> ${esc(nextM2.title)} — ${esc(nextM2.scope)}</li>` : ""}
            ${nextM3 ? `<li><strong class="mono-id">${esc(nextM3.code)} (${esc(nextM3.end_date_p50)} P50):</strong> Launch G1–G6 controlled-clock synthetic counterexample replay in Cloud Sandbox.</li>` : ""}
          </ul>
        </div>
        <div class="card">
          <div class="plate-head">
            <span class="plate-idx">02</span>
            <h2>Parallel Exogenous Track &amp; Contact</h2>
          </div>
          <ul class="tight-list small-list">
            <li><strong>Supply-Chain Underwriting:</strong> Written insured DDP freight terms, liability caps, and Track A sample vs Track B 3PL comparison.</li>
            <li><strong>Privacy &amp; Model Review:</strong> Complete GDPR media TTL and zero-retention external model review before Stage 3 shadow.</li>
            <li><strong>Sieve Technology Portfolio:</strong> Institutional HK bank statement extraction (<code>banking.sieve-tech.com</code>) &amp; bounded-autonomy commerce architecture (<code>${esc(siteUrl.replace(/^https:\/\//, ""))}</code>).</li>
            <li><strong>Contact:</strong> <span class="editorial-contact">${esc(contactEmail)}</span></li>
          </ul>
        </div>
      </div>`,
    foot,
  );

  const slides = [
    slide1,
    slide2,
    slide3,
    slide4,
    slide5,
    slide6,
    slide7,
    slide8,
    slide9,
    slide10,
    slide11,
    slide12,
  ].join("\n");

  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<title>Sieve Technology Case Study: ${esc(telemetry.subject_label)} (${esc(telemetry.snapshot_date)})</title>
<style>
${sieveCss}
@page {
  size: 13.333in 7.5in;
  margin: 0;
}
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--sieve-bg);
  color: var(--sieve-ink-body);
  font-family: var(--sieve-font-body);
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
  -webkit-font-smoothing: antialiased;
}
.slide {
  width: 13.333in;
  height: 7.5in;
  padding: 0.42in 0.56in 0.34in;
  background: var(--sieve-bg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  break-after: page;
  page-break-after: always;
  position: relative;
}
.slide:last-child {
  break-after: auto;
  page-break-after: auto;
}
.slide-cover {
  padding: 0;
  background: var(--sieve-bg);
}
.cover-bar {
  height: 3px;
  background: var(--sieve-accent);
  flex: 0 0 auto;
}
.cover-inner {
  flex: 1 1 auto;
  padding: 0.44in 0.6in 0.34in;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.cover-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--sieve-border);
  position: relative;
}
.cover-top::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -1px;
  width: 40px;
  height: 2px;
  background: var(--sieve-accent);
}
.cover-top-meta {
  display: flex;
  align-items: center;
  gap: 16px;
}
.cover-lockup {
  height: 34px;
  width: auto;
  display: block;
}
.cover-hero {
  max-width: 10.6in;
  padding: 4px 0;
}
.cover-title {
  margin: 12px 0 16px;
  font-family: var(--sieve-font-display);
  font-size: 38px;
  line-height: 1.12;
  letter-spacing: -0.028em;
  font-weight: 600;
  color: var(--sieve-ink-peak);
}
.cover-title em,
.slide-head h1 em {
  font-family: var(--sieve-font-editorial);
  font-style: italic;
  font-weight: 400;
  letter-spacing: -0.015em;
}
.cover-lead {
  margin: 0;
  max-width: 68ch;
  font-size: 16.5px;
  line-height: 1.54;
  color: var(--sieve-ink-body);
}
.cover-kpis {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0;
  background: var(--sieve-surface);
  border: 1px solid var(--sieve-border);
  border-top: 2px solid var(--sieve-border-peak);
  border-radius: var(--sieve-radius-chrome);
  box-shadow: var(--sieve-shadow-none);
}
.kpi {
  padding: 15px 16px;
  border-right: 1px solid var(--sieve-border);
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.kpi:last-child {
  border-right: none;
}
.kpi-k {
  font-family: var(--sieve-font-mono);
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: var(--sieve-text-muted);
  font-weight: 600;
}
.kpi-v {
  font-family: var(--sieve-font-display);
  font-size: 19.5px;
  line-height: 1.16;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--sieve-ink-peak);
  font-variant-numeric: tabular-nums;
}
.kpi-s {
  font-family: var(--sieve-font-mono);
  font-size: 10.5px;
  color: var(--sieve-text-muted);
  font-variant-numeric: tabular-nums;
}
.status-bracket {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border: 1px solid var(--sieve-border-strong);
  border-radius: var(--sieve-radius-chrome);
  background: var(--sieve-surface);
  color: var(--sieve-text);
  font-family: var(--sieve-font-mono);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  font-variant-numeric: tabular-nums;
}
.status-bracket::before {
  content: "";
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  background: var(--sieve-text);
}
.status-bracket--accent {
  border-color: var(--sieve-accent);
  color: var(--sieve-accent);
}
.status-bracket--accent::before {
  background: var(--sieve-accent);
}
.slide-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding-bottom: 11px;
  border-bottom: 1px solid var(--sieve-border-rule);
  flex: 0 0 auto;
  position: relative;
}
.slide-head::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -1px;
  width: 32px;
  height: 2px;
  background: var(--sieve-accent);
}
.slide-head-text {
  min-width: 0;
}
.slide-kicker {
  margin: 0 0 4px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-family: var(--sieve-font-condensed);
  font-size: 12.5px;
  font-weight: 700;
  font-style: italic;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--sieve-accent);
}
.slide-kicker::before {
  content: "";
  width: 16px;
  height: 1px;
  flex: 0 0 auto;
  background: var(--sieve-accent);
}
.slide-head h1 {
  margin: 0;
  font-family: var(--sieve-font-display);
  font-size: 23.5px;
  line-height: 1.2;
  letter-spacing: -0.024em;
  font-weight: 600;
  color: var(--sieve-ink-peak);
}
.slide-sub {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.42;
  color: var(--sieve-text-muted);
}
.slide-num {
  font-family: var(--sieve-font-mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--sieve-text-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  padding: 3px 8px;
  border: 1px solid var(--sieve-border);
  border-radius: var(--sieve-radius-chrome);
  background: var(--sieve-surface);
}
.slide-num-cur {
  color: var(--sieve-ink-peak);
}
.slide-num-sep {
  color: var(--sieve-text-muted);
}
.slide-body {
  flex: 1 1 auto;
  padding: 15px 0 12px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  min-height: 0;
}
.slide-foot {
  flex: 0 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding-top: 8px;
  border-top: 1px solid var(--sieve-border);
  font-family: var(--sieve-font-mono);
  font-size: 10px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--sieve-text-muted);
  font-variant-numeric: tabular-nums;
}
.cols-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.cols-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.grid-2x2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.grid-3x2 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.card {
  background: var(--sieve-surface);
  border: 1px solid var(--sieve-border);
  border-top: 2px solid var(--sieve-border-strong);
  border-radius: var(--sieve-radius-plate);
  box-shadow: var(--sieve-shadow-none);
  padding: 15px 18px;
  min-width: 0;
}
.card-accent {
  border-color: var(--sieve-border-rule);
  border-top: 2px solid var(--sieve-accent);
}
.plate-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-bottom: 9px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--sieve-border);
}
.plate-head--compact {
  padding-bottom: 7px;
  margin-bottom: 8px;
}
.plate-idx {
  font-family: var(--sieve-font-mono);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--sieve-text-muted);
  font-variant-numeric: tabular-nums;
  flex: 0 0 auto;
}
.plate-idx--accent {
  color: var(--sieve-accent);
}
.card h2 {
  margin: 0;
  font-family: var(--sieve-font-display);
  font-size: 15.5px;
  line-height: 1.24;
  letter-spacing: -0.015em;
  font-weight: 600;
  color: var(--sieve-ink-peak);
}
.card h3 {
  margin: 0;
  font-family: var(--sieve-font-display);
  font-size: 14px;
  line-height: 1.26;
  letter-spacing: -0.012em;
  font-weight: 600;
  color: var(--sieve-ink-peak);
}
.card p {
  margin: 0;
  font-size: 12.8px;
  line-height: 1.5;
  color: var(--sieve-ink-body);
}
.small-p {
  margin-bottom: 8px !important;
}
.tight-list {
  margin: 0;
  padding-left: 16px;
  list-style-type: square;
  font-size: 13px;
  line-height: 1.48;
  color: var(--sieve-ink-body);
}
.tight-list li::marker {
  color: var(--sieve-border-strong);
}
.card-accent .tight-list li::marker {
  color: var(--sieve-accent);
}
.tight-list li strong {
  color: var(--sieve-ink-peak);
}
.tight-list li + li {
  margin-top: 8px;
}
.small-list {
  font-size: 11.9px;
  line-height: 1.42;
}
.small-list li + li {
  margin-top: 5px;
}
.mono-id {
  font-family: var(--sieve-font-mono);
  font-size: 0.94em;
  font-variant-numeric: tabular-nums;
}
.mono-meta {
  font-family: var(--sieve-font-mono);
  font-size: 0.9em;
  color: var(--sieve-text-muted);
  font-variant-numeric: tabular-nums;
}
.editorial-contact {
  font-family: var(--sieve-font-editorial);
  font-style: italic;
  font-size: 14px;
  color: var(--sieve-accent);
}
.tag-inline {
  display: inline-block;
  margin-left: 4px;
  padding: 1px 5px;
  border-radius: var(--sieve-radius-chrome);
  border: 1px solid var(--sieve-border-strong);
  background: var(--sieve-surface-2);
  color: var(--sieve-text-muted);
  font-family: var(--sieve-font-mono);
  font-size: 9.2px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  vertical-align: 1px;
  white-space: nowrap;
}
.tag-inline--ok {
  background: var(--sieve-success-bg);
  color: var(--sieve-success-fg);
  border-color: var(--sieve-success-fg);
}
.tag-inline--info {
  background: var(--sieve-info-bg);
  color: var(--sieve-info-fg);
  border-color: var(--sieve-info-fg);
}
.tag-inline--warn {
  background: var(--sieve-warning-bg);
  color: var(--sieve-warning-fg);
  border-color: var(--sieve-warning-fg);
}
.tag-inline--err {
  background: var(--sieve-error-bg);
  color: var(--sieve-error-fg);
  border-color: var(--sieve-error-fg);
}
.tag-inline--neutral {
  background: var(--sieve-surface-2);
  color: var(--sieve-text-muted);
  border-color: var(--sieve-border-strong);
}
.foot-note {
  margin-top: 9px !important;
  padding-top: 8px;
  border-top: 1px solid var(--sieve-border);
  font-family: var(--sieve-font-mono);
  font-size: 10.5px !important;
  line-height: 1.4 !important;
  color: var(--sieve-success-fg) !important;
  font-variant-numeric: tabular-nums;
}
.callout-strip {
  background: var(--sieve-surface);
  border: 1px solid var(--sieve-border);
  border-left: 3px solid var(--sieve-accent);
  border-radius: var(--sieve-radius-plate);
  box-shadow: var(--sieve-shadow-none);
  padding: 11px 16px;
  font-size: 12.8px;
  line-height: 1.46;
  color: var(--sieve-ink-body);
}
.callout-strip strong {
  color: var(--sieve-ink-peak);
}
.compact-cards {
  margin-top: 2px;
}
.mini-card {
  background: var(--sieve-surface);
  border: 1px solid var(--sieve-border);
  border-top: 2px solid var(--sieve-border-strong);
  border-radius: var(--sieve-radius-plate);
  box-shadow: var(--sieve-shadow-none);
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
}
.mini-card strong {
  font-family: var(--sieve-font-mono);
  font-size: 10.5px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--sieve-ink-peak);
}
.mini-card span {
  color: var(--sieve-ink-body);
  line-height: 1.4;
}
code {
  font-family: var(--sieve-font-mono);
  font-size: 0.88em;
  background: var(--sieve-surface-2);
  color: var(--sieve-text);
  border: 1px solid var(--sieve-border);
  padding: 0 4px;
  border-radius: var(--sieve-radius-plate);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.svg-fit {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 0;
}
.svg-fit svg {
  width: 100%;
  height: auto;
  max-height: 5.2in;
  display: block;
}
.svg-fit-tl svg {
  max-height: 3.85in;
}
/* Inline vector diagram grammar harmonized with 02 · Adapted archival light polarity */
.svg-canvas { fill: var(--sieve-surface); stroke: var(--sieve-border); stroke-width: 1; }
.svg-panel { fill: var(--sieve-bg); stroke: var(--sieve-border); stroke-width: 1; }
.svg-node { fill: var(--sieve-surface); stroke: var(--sieve-border); stroke-width: 1; }
.svg-node-accent { fill: var(--sieve-surface); stroke: var(--sieve-accent); stroke-width: 1.25; }
.svg-node-warn { fill: var(--sieve-warning-bg); stroke: var(--sieve-warning-fg); stroke-width: 1.25; }
.svg-band-accent { fill: var(--sieve-accent); }
.svg-band-ok { fill: var(--sieve-success-fg); }
.svg-band-ink { fill: var(--sieve-ink-950); }
.svg-band-title { fill: var(--sieve-white); font-family: var(--sieve-font-mono); font-size: 10.5px; font-weight: 600; letter-spacing: 0.06em; }
.svg-eyebrow { fill: var(--sieve-accent); font-family: var(--sieve-font-mono); font-size: 10.5px; font-weight: 600; letter-spacing: 0.07em; }
.svg-caption { fill: var(--sieve-text-muted); font-family: var(--sieve-font-body); font-size: 11px; }
.svg-node-title { fill: var(--sieve-ink-peak); font-family: var(--sieve-font-display); font-size: 12.5px; font-weight: 600; }
.svg-node-sub { fill: var(--sieve-ink-body); font-family: var(--sieve-font-body); font-size: 11px; }
.svg-tiny { fill: var(--sieve-text-muted); font-family: var(--sieve-font-body); font-size: 10.5px; font-variant-numeric: tabular-nums; }
.svg-axis-label { fill: var(--sieve-text-muted); font-family: var(--sieve-font-mono); font-size: 10px; font-variant-numeric: tabular-nums; }
.svg-bar-val { fill: var(--sieve-ink-peak); font-family: var(--sieve-font-mono); font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
.svg-divider { stroke: var(--sieve-border); stroke-width: 1; }
.svg-grid { stroke: var(--sieve-border); stroke-width: 1; stroke-dasharray: 2 3; }
.svg-axis { stroke: var(--sieve-border-strong); stroke-width: 1.25; }
.svg-spine { stroke: var(--sieve-accent); stroke-width: 2; }
.svg-connector { stroke: var(--sieve-accent); stroke-width: 1.5; }
.svg-connector-dashed { stroke: var(--sieve-success-fg); stroke-width: 1.5; stroke-dasharray: 5 4; }
.svg-connector-warn { stroke: var(--sieve-warning-fg); stroke-width: 1.5; stroke-dasharray: 4 3; }
.svg-boundary { stroke: var(--sieve-error-fg); stroke-width: 1.75; stroke-dasharray: 6 4; }
.svg-arrow-head { fill: var(--sieve-accent); }
.svg-arrow-head-warn { fill: var(--sieve-warning-fg); }
.svg-dot-accent { fill: var(--sieve-accent); stroke: var(--sieve-surface); stroke-width: 2.5; }
.svg-dot-ok { fill: var(--sieve-success-fg); stroke: var(--sieve-surface); stroke-width: 2.5; }
.svg-strip { fill: var(--sieve-surface-2); stroke: var(--sieve-border); stroke-width: 1; }
.svg-bar-soft { fill: var(--sieve-accent-soft); stroke: var(--sieve-accent); stroke-width: 1; }
.svg-bar-accent { fill: var(--sieve-accent); }
.svg-bar-ext { fill: var(--sieve-warning-fg); }
.svg-bar-p85 { fill: var(--sieve-border-strong); }
.svg-line-cum { stroke: var(--sieve-success-fg); stroke-width: 2.25; }
.svg-line-dot { fill: var(--sieve-success-fg); stroke: var(--sieve-surface); stroke-width: 1.5; }
.svg-pill-ok { fill: var(--sieve-success-bg); stroke: var(--sieve-success-fg); stroke-width: 1; }
.svg-pill-text-ok { fill: var(--sieve-success-fg); font-family: var(--sieve-font-mono); font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
.svg-pill-info { fill: var(--sieve-info-bg); stroke: var(--sieve-info-fg); stroke-width: 1; }
.svg-pill-text-info { fill: var(--sieve-info-fg); font-family: var(--sieve-font-mono); font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
.svg-pill-warn { fill: var(--sieve-warning-bg); stroke: var(--sieve-warning-fg); stroke-width: 1; }
.svg-pill-text-warn { fill: var(--sieve-warning-fg); font-family: var(--sieve-font-mono); font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
.svg-pill-err { fill: var(--sieve-error-bg); stroke: var(--sieve-error-fg); stroke-width: 1; }
.svg-pill-text-err { fill: var(--sieve-error-fg); font-family: var(--sieve-font-mono); font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
${slides}
</body>
</html>
`;
}
