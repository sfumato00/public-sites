import { renderArchitectureSvg } from "../svg/architecture.ts";
import { renderRoadmapSvg } from "../svg/roadmap.ts";
import { renderTimelineSvg } from "../svg/timeline.ts";
import { renderVelocitySvg } from "../svg/velocity.ts";
import type {
  AgentCommerceTelemetry,
  ForecastReport,
  ProductionGapItem,
  ShippedCapability,
} from "../telemetry/schema.ts";
import {
  ARROW_ICON_SVG,
  ARROW_LEFT_ICON_SVG,
  esc,
  renderContactBlock,
  renderPageShell,
  type NormalizedSiteContent,
} from "./layout.ts";

function statusLabelShipped(s: ShippedCapability["status"]): { cls: string; text: string } {
  switch (s) {
    case "live_production":
      return { cls: "status-ok", text: "LIVE PROD" };
    case "live_sandbox":
      return { cls: "status-info", text: "LIVE SANDBOX" };
    case "code_merged_pending_ops":
      return { cls: "status-warn", text: "MERGED · OPS GATE" };
  }
}

function statusLabelGap(s: ProductionGapItem["status"]): { cls: string; text: string } {
  switch (s) {
    case "resolved_on_main":
      return { cls: "status-ok", text: "RESOLVED ON MAIN" };
    case "shipped_pending_merge":
      return { cls: "status-info", text: "READY TO MERGE" };
    case "open_engineering":
      return { cls: "status-warn", text: "OPEN · ENGINEERING" };
    case "open_external_gate":
      return { cls: "status-err", text: "OPEN · EXTERNAL GATE" };
    case "planned_phase_2":
      return { cls: "status-muted", text: "PLANNED · PHASE 2" };
  }
}

const KERNEL_INVARIANTS: ReadonlyArray<{
  code: string;
  title: string;
  mechanism: string;
}> = [
  {
    code: "T1–T4",
    title: "Mathematically disjoint capture & release windows",
    mechanism:
      "Auto-capture ceiling = min(3 business days, capture_before - 25h); auto-release protection fires at capture_before - 24h. A single money entry point acquires a D1 atomic lease before calling Stripe so concurrent CLI and cron jobs can never race.",
  },
  {
    code: "Outbox",
    title: "Same-DB action_intents & UNKNOWN_PENDING_VERIFY",
    mechanism:
      "Every payment capture, refund, or carrier booking writes an IN_FLIGHT intent in Orders D1 first. Timeouts enter UNKNOWN_PENDING_VERIFY and must read back Stripe/carrier state before any retry or failover — defeating Stripe's 24h idempotency expiration and duplicate label risk.",
  },
  {
    code: "T5–T6",
    title: "FTC 16 CFR Part 435 delay termination & OWASP buyer links",
    mechanism:
      "Repeat or >30-day shipping delays require affirmative buyer consent or automatic cancellation and full refund (vouchers never substitute). Buyer links enforce GET read-only display, POST single-use token confirmation, and 6-digit OTP verification for address/refund changes.",
  },
  {
    code: "T7–T12",
    title: "Post-production QC, carrier acceptance E5 & refund ledger",
    mechanism:
      "Shipment notification (E5) fires strictly on physical carrier acceptance scan, not label generation. Refunds deduct from refundable_remaining across succeeded/pending/dispute holds with per-event receipt keys; disputes draft evidence for human submission only.",
  },
  {
    code: "4-Way",
    title: "4-way reconciliation, atomic budget caps & 5 kill switches",
    mechanism:
      "Reconciles Orders D1, Stripe, Supplier/QC, and Carrier tracking oldest_unresolved_drift_age_sec. Five independent switches (CHECKOUT_PAUSED plus 4 default-off automation flags) ensure expiry-release protection and reconciliation keep running even when new orders pause.",
  },
  {
    code: "T13",
    title: "Backup restore write-freeze & zero PII resurrection",
    mechanism:
      "Restoring D1 from 21-day encrypted R2 backups automatically freezes external writes until 4-way reconciliation completes and platform_erasure_requests replay verifies zero deleted customer PII resurrects.",
  },
];

const REPLAY_SUITES: ReadonlyArray<{ id: string; title: string; assertion: string }> = [
  {
    id: "G1",
    title: "Multi-line & supplier switch race",
    assertion:
      "2-line order with 1 line out-of-stock forbids partial capture; stale supplier dispatch round returns 409; cancel vs confirm races cannot trigger duplicate production.",
  },
  {
    id: "G2",
    title: "Expiry boundary & >20-row backlog",
    assertion:
      "25h / 24h / 18h windows never issue opposing money commands; NULL capture_before blocks auto-capture while keeping 6d release; 35-order backlog prioritizes expiring orders without starvation.",
  },
  {
    id: "G3",
    title: "Cross-system crash, >24h retry & cap contention",
    assertion:
      "External success + local crash converges via UNKNOWN_PENDING_VERIFY with zero duplicates; out-of-order webhooks never regress terminal states; concurrent orders respect atomic budget locks.",
  },
  {
    id: "G4",
    title: "FTC repeat delay, link prefetch, partial refund & disputes",
    assertion:
      "Unanswered repeat delay auto-cancels and refunds at deadline; email-scanner GET prefetch causes zero mutations; multi-refund orders emit distinct receipts; active disputes freeze conflicting refunds.",
  },
  {
    id: "G5",
    title: "Catalog QC counterexamples, anti-reuse & erasure replay",
    assertion:
      "Fancy-shape cut='NG' passes when polish/symmetry >= EX; paired fancy-color studs require exact color and per-stone >=0.50 ct certs; dual-model consensus errors blocked by ground truth; duplicate seal/image hashes rejected; cross-supplier read returns 403.",
  },
  {
    id: "G6",
    title: "Monitor privilege boundary, third-party outage & owner offline",
    assertion:
      "Read-only monitor cannot mutate production; single transient blip does not page; third-party downtime never triggers rollback; CHECKOUT_PAUSED preserves expiry-release sweeps.",
  },
];

export function renderCaseStudyCommerce(opts: {
  content: NormalizedSiteContent;
  telemetry: AgentCommerceTelemetry;
  forecast: ForecastReport;
  buildMode: "preview" | "release";
}): string {
  const { content, telemetry, forecast, buildMode } = opts;
  const g = telemetry.git;
  const inv = telemetry.inventory;
  const activePct = Math.round(g.active_day_ratio * 1000) / 10;
  const brotliKb = Math.round(inv.perf_budget_brotli_bytes.entry_script / 1000);

  const shippedCards = telemetry.shipped_capabilities
    .map((item) => {
      const st = statusLabelShipped(item.status);
      return `        <article class="ledger-card">
          <div class="ledger-card-top">
            <span class="ledger-layer">${esc(item.layer)}</span>
            <span class="status-rule ${st.cls}">${st.text}</span>
          </div>
          <h4>${esc(item.capability)}</h4>
          <p>${esc(item.detail)}</p>
        </article>`;
    })
    .join("\n");

  const gapRows = telemetry.open_gaps
    .map((gap) => {
      const st = statusLabelGap(gap.status);
      const sevCls =
        gap.severity === "P0"
          ? "gap-sev gap-sev--p0"
          : gap.severity === "P1"
            ? "gap-sev gap-sev--p1"
            : "gap-sev";
      return `        <article class="gap-row">
          <div class="gap-meta">
            <div class="gap-id-bar">
              <span class="gap-id">${esc(gap.id)}</span>
              <span class="${sevCls}">${esc(gap.severity)}</span>
              <span class="gap-sev">Target ${esc(gap.milestone_ref)}</span>
            </div>
            <span class="status-rule ${st.cls}">${st.text}</span>
          </div>
          <div class="gap-content">
            <h4>${esc(gap.area)}</h4>
            <p><strong>Observed state:</strong> ${esc(gap.summary)}</p>
            <p class="gap-mitigation"><strong>Engineering path:</strong> ${esc(gap.mitigation)}</p>
          </div>
        </article>`;
    })
    .join("\n");

  const kernelCards = KERNEL_INVARIANTS.map(
    (k) => `        <article class="ledger-card">
          <div class="ledger-card-top">
            <span class="ledger-code">${esc(k.code)}</span>
          </div>
          <h3>${esc(k.title)}</h3>
          <p>${esc(k.mechanism)}</p>
        </article>`,
  ).join("\n");

  const replayCards = REPLAY_SUITES.map(
    (r) => `        <article class="ledger-card">
          <div class="ledger-card-top">
            <span class="ledger-code">${esc(r.id)}</span>
          </div>
          <h4>${esc(r.title)}</h4>
          <p>${esc(r.assertion)}</p>
        </article>`,
  ).join("\n");

  const milestoneRows = forecast.milestones
    .map((m) => {
      const isExt = m.bottleneck_p50 === "external_gate";
      return `        <article class="gap-row milestone-row">
          <div class="gap-meta">
            <div class="gap-id-bar">
              <span class="gap-id">${esc(m.code)}</span>
            </div>
            <span class="status-rule ${isExt ? "status-warn" : "status-info"}">${isExt ? "BOTTLENECK: EXTERNAL GATE" : "BOTTLENECK: ENGINEERING PRs"}</span>
            <div class="milestone-dates">
              <span>P50: ${esc(m.start_date_p50)} -> ${esc(m.end_date_p50)} (${m.duration_days_p50}d)</span>
              <span>P85: ${esc(m.end_date_p85)} (${m.duration_days_p85}d)</span>
            </div>
          </div>
          <div class="gap-content">
            <h3>${esc(m.title)}</h3>
            <p>${esc(m.scope)}</p>
            <dl class="inline-facts">
              <div><dt>Engineering estimate</dt><dd>${m.engineering_prs_p50}–${m.engineering_prs_p85} PRs (${m.eng_days_p50}d P50 / ${m.eng_days_p85}d P85)</dd></div>
              <div><dt>Exogenous floor</dt><dd>${m.external_floor_days_p50}d P50 / ${m.external_floor_days_p85}d P85 — ${esc(m.external_gate_note)}</dd></div>
            </dl>
          </div>
        </article>`;
    })
    .join("\n");

  const tasksFact =
    inv.tasks_source === "local_trellis" && inv.archived_tasks !== null && inv.active_tasks !== null
      ? `${inv.archived_tasks} archived / ${inv.active_tasks} active tracked tasks`
      : "tracked via declarative milestones";

  const heroHtml = `  <section class="hero hero-study" aria-labelledby="study-title">
    <div class="wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../../index.html">Portfolio</a><span class="breadcrumb-sep" aria-hidden="true">/</span><span>Case Study 02</span></nav>
      <p class="eyebrow">SIEVE TECHNOLOGY CASE STUDY · ANONYMIZED SNAPSHOT ${esc(telemetry.snapshot_date)} · COMMIT ${esc(telemetry.head_sha_short)}</p>
      <h1 id="study-title" class="hero-title hero-title--study"><em>Agent-Native</em> Commerce Architecture: ${esc(telemetry.subject_label)}</h1>
      <p class="lead">How a human-directed engineering core paired with deterministic financial kernels, isolated read-only monitoring, and quarantined edge agents evolved from zero code to 100% Shopify-independent edge production in ${telemetry.span_days} days.</p>

      <dl class="kpi-strip" aria-label="Empirical baseline metrics">
        <div class="kpi-tile"><dt>Delivery Span</dt><dd>${telemetry.span_days} days</dd><dd class="kpi-sub">${esc(telemetry.first_date)} to ${esc(telemetry.snapshot_date)}</dd></div>
        <div class="kpi-tile"><dt>Main History</dt><dd>${g.total_commits} commits</dd><dd class="kpi-sub">PR #${g.max_pr_number} · ${g.active_days} active days (${activePct}%)</dd></div>
        <div class="kpi-tile"><dt>Verification</dt><dd>${inv.test_files} test files</dd><dd class="kpi-sub">${inv.verified_test_cases_min.toLocaleString("en-US")}+ automated cases</dd></div>
        <div class="kpi-tile"><dt>Edge Runtime</dt><dd>${inv.active_edge_workers} active Workers</dd><dd class="kpi-sub">${inv.active_sellable_skus} SKUs · ${brotliKb} KB Brotli cap</dd></div>
        <div class="kpi-tile"><dt>Forecast Horizon</dt><dd>P50 ${esc(forecast.final_date_p50)}</dd><dd class="kpi-sub">P85 ${esc(forecast.final_date_p85)} (${forecast.total_days_p50}d–${forecast.total_days_p85}d)</dd></div>
      </dl>
    </div>
  </section>`;

  const mainHtml = `  <section id="thesis" class="section" aria-labelledby="thesis-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">01 · EXECUTIVE THESIS</p>
          <h2 id="thesis-title" class="section-title">1. Executive thesis &amp; why fine jewelry is the <em>hardest stress test</em></h2>
        </div>
        <p class="purpose">If bounded agentic operations survive high-ticket custom fine jewelry under US federal commerce and privacy law, the architecture transfers cleanly to lower-friction verticals.</p>
      </div>
      <div class="prose-column">
        <p>Conventional e-commerce scales headcount linearly with operational complexity: customer support, supplier dispatch, QC verification, exception handling, and reconciliation. This case study documents a different operating model: <strong>humans set strategy, legal boundaries, and typed contracts; coding agents accelerate engineering behind automated verification gates; and runtime operations evolve progressively toward zero routine human-in-the-loop (Zero-HITL) strictly inside deterministic safety rails.</strong></p>
        <p>To keep B2B and consumer brands strictly separated, the underlying production merchant is anonymized here as <strong>${esc(telemetry.subject_label)}</strong>. Every complexity constraint is real:</p>
        <ul class="constraint-list">
          <li><strong>High-value made-to-order customization:</strong> ${inv.active_sellable_skus} active customizable fine-jewelry SKUs (${inv.catalog_definitions} catalog definitions) spanning solitaire rings, paired fancy-color studs, tennis pieces, laser engraving (15-char laser-safe character set), and independent IGI/GIA certification rules on stones &gt;= 0.50 ct.</li>
          <li><strong>Cross-border DDP economics:</strong> All-in US Delivered Duty Paid pricing with free insured US shipping, 3-business-day supplier confirmation window, 15-business-day dispatch ceiling, 30-day insured US returns, and 12-month workmanship warranty.</li>
          <li><strong>Strict legal &amp; privacy compliance:</strong> FTC 16 CFR Part 435 Mail/Internet Order shipping-delay consent rules (forbidding silent consent on repeat or &gt;30-day delays) and GDPR Art. 12(3) 30-day erasure across dual D1 ledgers, Stripe, external CIAM, and 21-day encrypted R2 backups.</li>
        </ul>
      </div>
    </div>
  </section>

  <section id="architecture" class="section" aria-labelledby="arch-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">02 · SYSTEM TOPOLOGY</p>
          <h2 id="arch-title" class="section-title">2. Three-plane architecture &amp; <em>hard trust boundaries</em></h2>
        </div>
        <p class="purpose">Privilege isolation is enforced through separate cloud accounts, Worker bindings, and database leases — never through model prompts.</p>
      </div>
      <figure class="diagram-figure">
        ${renderArchitectureSvg("web-arch")}
        <figcaption>Figure 1 — Dev, Ops, and BizOps runtime planes. The Ops monitor runs on a physically separate account with zero write credentials; the Agentic Edge has zero write tools and emits untrusted advisory outputs only.</figcaption>
      </figure>
      <div class="pillar-grid">
        <article class="pillar">
          <p class="pillar-code">01 / DEV PLANE</p>
          <h3>Dev Plane (Human-Directed)</h3>
          <p>Humans own specs, pricing, legal policies, and production release approvals. Agents execute against deterministic typechecks, ${inv.test_files} test suites, OpenAPI conformance checks, and a 1:1 Cloud Stripe Sandbox E2E gate (<code>sandbox-verified</code>).</p>
        </article>
        <article class="pillar">
          <p class="pillar-code">02 / OPS PLANE</p>
          <h3>Ops Plane (Permanently Read-Only)</h3>
          <p>An isolated monitoring Worker probes production every 10 minutes (2 consecutive failures alert, 10–20 min detection latency) from a separate Workers Free account holding zero deploy, secret-mutation, rollback, or DLQ-replay rights.</p>
        </article>
        <article class="pillar">
          <p class="pillar-code">03 / BIZOPS PLANE</p>
          <h3>BizOps Plane (Kernel vs Edge)</h3>
          <p>All financial transitions run inside the deterministic T1–T13 kernel on Orders D1. Edge models hold zero write tools, read de-identified snapshots only, and cannot move money or generate shipping labels even under multi-model agreement.</p>
        </article>
      </div>
    </div>
  </section>

  <section id="evolution" class="section" aria-labelledby="evolution-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">03 · EMPIRICAL PROOF</p>
          <h2 id="evolution-title" class="section-title">3. ${telemetry.span_days}-day empirical proof: bootstrap to <em>Shopify-free production</em></h2>
        </div>
        <p class="purpose">Key architectural milestones verified directly against <code>origin/main</code> (${esc(telemetry.first_date)} to ${esc(telemetry.snapshot_date)}, ${esc(tasksFact)}).</p>
      </div>
      <figure class="diagram-figure">
        ${renderTimelineSvg(telemetry, "web-tl")}
        <figcaption>Figure 2 — Five verified delivery phases across ${g.total_commits} commits, culminating in zero third-party storefront dependencies in production and physically isolated monitoring.</figcaption>
      </figure>
    </div>
  </section>

  <section id="progress" class="section" aria-labelledby="progress-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">04 · SHIPPED REALITY VS OPEN GAPS</p>
          <h2 id="progress-title" class="section-title">4. Live production status vs <em>honest production GAP ledger</em></h2>
        </div>
        <p class="purpose">Every number and status below comes from deterministic repository inspection and code-level auditing — distinguishing shipped production reality from open gaps.</p>
      </div>

      <h3 class="subhead">Shipped capabilities (verified on origin/main @ ${esc(telemetry.head_sha_short)})</h3>
      <div class="ledger-grid">
${shippedCards}
      </div>

      <h3 class="subhead">Code-audited production GAP ledger (GAP-0 to GAP-8)</h3>
      <p class="narrow-copy">Legacy third-party staging code (1 paused mirror Worker, 0 production traffic) is excluded from this list and scheduled for clean Layer A/B retirement after a 30-day production soak and verified fulfilled orders.</p>
      <div class="gap-ledger">
${gapRows}
      </div>
    </div>
  </section>

  <section id="kernel" class="section" aria-labelledby="kernel-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">05 · FINANCIAL KERNEL &amp; ATOM BOUNDARY</p>
          <h2 id="kernel-title" class="section-title">5. Deterministic financial kernel &amp; <em>physical atom boundary</em></h2>
        </div>
        <p class="purpose">Zero-hallucination money movement (T1–T13) paired with verifiable physical fulfillment without owned warehouse headcount.</p>
      </div>
      <div class="ledger-grid">
${kernelCards}
      </div>

      <div class="atoms-box">
        <p class="atoms-kicker">PHYSICAL FULFILLMENT · ZERO OWNED WAREHOUSE HEADCOUNT</p>
        <h3>Solving the physical &quot;atom boundary&quot; with zero owned fulfillment staff</h3>
        <div class="pillar-grid">
          <article class="pillar">
            <p class="pillar-code">TRACK A / TRACK B</p>
            <h4>Dual-track empirical benchmark (A vs B)</h4>
            <p>Compares Factory Direct-QC &amp; Dispatch samples (Track A) against Independent Regional QC 3PL quotes (Track B) on defect escape rate, landed cost, lead time, and legal recourse — holding high-value/bespoke orders under independent review until verified.</p>
          </article>
          <article class="pillar">
            <p class="pillar-code">SCHEMA VALIDATION</p>
            <h4>Catalog-accurate QC schema</h4>
            <p>Validates per order line, stone group, quantity, and total carat weight. Separates cut applicability (exempting fancy shapes where <code>cut="NG"</code> while requiring <code>polish/symmetry &gt;= EX</code>), enforces exact fancy-color matching on paired studs, and demands per-stone certificates at &gt;= 0.50 ct.</p>
          </article>
          <article class="pillar">
            <p class="pillar-code">ANTI-REUSE &amp; PRIVACY</p>
            <h4>Honest anti-fraud &amp; privacy controls</h4>
            <p>Acknowledges that OTP handshakes, girdle laser codes, seals, and carrier scans each prove only partial facts. Layers cross-order perceptual image-hash and seal-reuse tables, per-work-order supplier ACLs, independent random physical audits, and GDPR media TTLs.</p>
          </article>
        </div>
      </div>
    </div>
  </section>

  <section id="velocity" class="section" aria-labelledby="velocity-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">06 · EMPIRICAL THROUGHPUT</p>
          <h2 id="velocity-title" class="section-title">6. Empirical engineering <em>velocity</em> (origin/main)</h2>
        </div>
        <p class="purpose">Real throughput across ${g.weekly_series.length} contiguous ISO weeks, including zero-commit pause weeks so long-term planning never extrapolates short sprint bursts.</p>
      </div>
      <figure class="diagram-figure">
        ${renderVelocitySvg(telemetry, "web-vel")}
        <figcaption>Figure 3 — Weekly commit volume, PR-tagged squash merges, and cumulative commit curve. All-time pace is ${g.all_time_prs_per_cal_day} PRs/calendar day (${g.all_time_commits_per_cal_day} total commits/day); rolling 30d is ${g.rolling_30d.per_cal_day}/day vs rolling 7d sprint ${g.rolling_7d.per_cal_day}/day.</figcaption>
      </figure>
    </div>
  </section>

  <section id="roadmap" class="section" aria-labelledby="roadmap-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">07 · PROJECTED SCHEDULE</p>
          <h2 id="roadmap-title" class="section-title">7. P50 / P85 projected delivery roadmap (<em>engineering vs exogenous gates</em>)</h2>
        </div>
        <p class="purpose">Separates coding-agent PR velocity from real-world physical, contractual, and legal lead-time floors: <code>Duration(Mi) = max(ceil(PRs / velocity), externalFloorDays)</code>.</p>
      </div>
      <figure class="diagram-figure">
        ${renderRoadmapSvg(forecast, "web-rm")}
        <figcaption>Figure 4 — Dual-track Gantt chart anchored at ${esc(forecast.anchor_date)}. Calibrated steady-state velocity is ${forecast.velocity_prs_per_cal_day_p50} PRs/cal day (P50) and ${forecast.velocity_prs_per_cal_day_p85} PRs/cal day (P85). While M1–M2 are engineering-bound, M3–M5 are governed strictly by physical samples, DDP/insurance contracts, and live soak windows.</figcaption>
      </figure>
      <div class="gap-ledger milestone-ledger">
${milestoneRows}
      </div>
    </div>
  </section>

  <section id="governance" class="section" aria-labelledby="gov-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">08 · VERIFICATION GOVERNANCE</p>
          <h2 id="gov-title" class="section-title">8. Statistical honesty, denominator KPIs &amp; <em>Stage 1–4 gates</em></h2>
        </div>
        <p class="purpose">Explicitly rejects inflated reliability slogans in favor of finite-sample confidence bounds and progressive authorization.</p>
      </div>

      <div class="pillar-grid">
        <article class="pillar">
          <p class="pillar-code">01 / FINITE-SAMPLE BOUNDS</p>
          <h3>Clopper-Pearson sample bounds</h3>
          <p>Zero failures in <em>n</em> independent orders yields a one-sided 95% upper failure-rate bound of <code>1 - 0.05^(1/n)</code>: <strong>25.89%</strong> at <em>n</em> = 10 and <strong>9.50%</strong> at <em>n</em> = 30. Reaching a 10<sup>-7</sup> bound would require ~29.96M zero-failure orders. Synthetic, friends-and-family, and organic cohorts are never pooled.</p>
        </article>
        <article class="pillar">
          <p class="pillar-code">02 / DENOMINATOR DISCIPLINE</p>
          <h3>4 denominator-disciplined KPI families</h3>
          <p>(1) Zero-tolerance safety incidents (single mis-capture, over-refund, duplicate shipment, or cross-supplier leak halts that action immediately); (2) Independent-denominator QC FN/FP rates (no defect samples = no &quot;zero miss&quot; claim); (3) Cohort-bounded STP rate; (4) Oldest unresolved drift age plus separate MTTD vs mitigation latency.</p>
        </article>
        <article class="pillar">
          <p class="pillar-code">03 / PROGRESSIVE AUTHORITY</p>
          <h3>Stage 1 to Stage 4 progression</h3>
          <p><strong>Stage 1:</strong> Unified T1–T13 contract (complete) · <strong>Stage 2:</strong> Controlled-clock synthetic counterexample replay (G1–G6) · <strong>Stage 3:</strong> Isolated read-only de-identified shadow after privacy/model review · <strong>Stage 4:</strong> Individual per-action owner approval under hard atomic caps.</p>
        </article>
      </div>

      <h3 class="subhead">Stage 2 mandatory counterexample replay matrix (G1–G6)</h3>
      <div class="ledger-grid">
${replayCards}
      </div>
    </div>
  </section>

  <section id="study-contact" class="section section--seam" aria-labelledby="study-contact-title">
    <div class="wrap">
      <div class="contact-row">
        <div>
          <p class="section-index">BRIEFING &amp; WALKTHROUGH</p>
          <h2 id="study-contact-title" class="section-title">Discuss this <em>architecture</em></h2>
          <p class="purpose">Request the 12-slide offline executive PDF briefing or schedule an architecture walkthrough with Sieve Technology.</p>
        </div>
${renderContactBlock(content.contact)}
      </div>
      <p class="actions study-closing-actions">
        <a class="btn" href="../../index.html">${ARROW_LEFT_ICON_SVG}<span>Back to Sieve portfolio</span></a>
        <a class="btn" href="${esc(content.banking_site_url)}"><span>View Hong Kong institutional banking site</span>${ARROW_ICON_SVG}</a>
      </p>
    </div>
  </section>`;

  return renderPageShell({
    title: content.meta.case_study_title,
    description: content.meta.case_study_description.trim().replace(/\s+/g, " "),
    canonicalPath: "/case-studies/agent-workforce-commerce/index.html",
    assetPrefix: "../../",
    homeHref: "../../index.html",
    snapshotStamp: `SNAPSHOT ${telemetry.snapshot_date} · COMMIT ${telemetry.head_sha_short}`,
    navLinks: [
      { href: "../../index.html", label: "Portfolio" },
      { href: "#thesis", label: "Thesis" },
      { href: "#architecture", label: "Architecture" },
      { href: "#progress", label: "GAP Ledger" },
      { href: "#kernel", label: "Kernel" },
      { href: "#velocity", label: "Velocity" },
      { href: "#roadmap", label: "Roadmap" },
      { href: "#governance", label: "Governance" },
    ],
    buildMode,
    stealth: content.stealth,
    siteUrl: content.site_url,
    ogAlt: "Sieve Technology Case Study: Agent-Native Commerce Platform",
    heroHtml,
    mainHtml,
    footerNote: `Sieve Technology · Anonymized case study (${telemetry.subject_label}) · Snapshot ${telemetry.snapshot_date} @ ${telemetry.head_sha_short}.`,
  });
}
