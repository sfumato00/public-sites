import type { AgentCommerceTelemetry, ForecastReport } from "../telemetry/schema.ts";
import {
  ARROW_ICON_SVG,
  esc,
  renderContactBlock,
  renderFoundersBlock,
  renderPageShell,
  type FounderEntry,
  type NormalizedSiteContent,
} from "./layout.ts";

export function renderPortfolioHome(opts: {
  content: NormalizedSiteContent;
  telemetry: AgentCommerceTelemetry;
  forecast: ForecastReport;
  founders: Array<{ founder: FounderEntry; photoHref: string | null }>;
  buildMode: "preview" | "release";
}): string {
  const { content, telemetry, forecast, founders, buildMode } = opts;
  const openGapCount = telemetry.open_gaps.filter((g) => g.status !== "resolved_on_main").length;
  const resolvedGapCount = telemetry.open_gaps.filter((g) => g.status === "resolved_on_main").length;
  const minCases = telemetry.inventory.verified_test_cases_min.toLocaleString("en-US");

  const heroHtml = `  <section class="hero" aria-labelledby="hero-title">
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <p class="eyebrow">SIEVE TECHNOLOGY · ENGINEERING PORTFOLIO</p>
        <h1 id="hero-title" class="hero-title">Deterministic systems and <em>bounded-autonomy</em> engineering for regulated and high-stakes operations.</h1>
        <p class="lead">Sieve Technology builds audit-grade software where deterministic rules, explicit trust boundaries, and statistical verification govern financial and operational risk — never unverified black-box automation.</p>
        <p class="narrow-copy">Our work spans self-hosted institutional banking extraction and agent-native commerce operations. Every system exposes traceable evidence, reproducible verification gates, and honest operational limits.</p>
        <p class="actions">
          <a class="btn btn-primary" href="#portfolio"><span>Explore case studies</span>${ARROW_ICON_SVG}</a>
          <a class="btn" href="case-studies/agent-workforce-commerce/index.html"><span>Agent-native commerce study</span>${ARROW_ICON_SVG}</a>
          <a class="btn" href="#contact"><span>Contact</span></a>
        </p>
      </div>

      <aside class="hero-rail" aria-label="Verified portfolio telemetry">
        <p class="rail-heading">VERIFIED BASELINE</p>
        <dl class="rail-dl">
          <div><dt>Snapshot</dt><dd>${esc(telemetry.snapshot_date)}</dd></div>
          <div><dt>Commit</dt><dd>${esc(telemetry.head_sha_short)}</dd></div>
          <div><dt>History</dt><dd>${telemetry.git.total_commits} / PR #${telemetry.git.max_pr_number}</dd></div>
          <div><dt>Test Suite</dt><dd>${telemetry.inventory.test_files} (${minCases}+)</dd></div>
          <div><dt>Edge Fleet</dt><dd>${telemetry.inventory.active_edge_workers} Workers · ${telemetry.inventory.active_sellable_skus} SKUs</dd></div>
          <div><dt>Forecast P50</dt><dd>${esc(forecast.final_date_p50)}</dd></div>
          <div><dt>Runtime Policy</dt><dd>Zero-JS CSP</dd></div>
        </dl>
      </aside>
    </div>
  </section>`;

  const mainHtml = `  <section id="portfolio" class="section" aria-labelledby="portfolio-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">01 · PRODUCTION PROGRAMS</p>
          <h2 id="portfolio-title" class="section-title">Portfolio &amp; <em>case studies</em></h2>
        </div>
        <p class="purpose">Two production engineering programs demonstrating deterministic cores, strict data boundaries, and verifiable delivery.</p>
      </div>

      <div class="portfolio-grid">
        <article class="case-plate">
          <div class="plate-top">
            <div class="plate-id-row">
              <span class="plate-num">01</span>
              <span class="plate-kicker">CASE STUDY 01 · INSTITUTIONAL BANKING · SELF-HOSTED PRODUCT</span>
            </div>
            ${ARROW_ICON_SVG}
          </div>
          <h3>Hong Kong bank statement extraction</h3>
          <p class="card-summary">Converts text and degraded scanned Hong Kong bank statements into JSON and Excel with deterministic rules, per-value 0–100 confidence scores, explicit deduction reasons, and page provenance.</p>
          <dl class="metric-pairs">
            <div><dt>Audience</dt><dd>Hong Kong licensed banks &amp; FIs</dd></div>
            <div><dt>Deployment</dt><dd>Self-hosted · zero outbound calls</dd></div>
            <div><dt>Updates</dt><dd>Ed25519-signed packs · two-person review</dd></div>
            <div><dt>Data return</dt><dd>Masked structure outbox only</dd></div>
          </dl>
          <p class="card-note">Hosted on a dedicated isolated subdomain tailored strictly to institutional banking assessment teams.</p>
          <a class="plate-cta" href="${esc(content.banking_site_url)}">
            <span>Open institutional banking site</span>
            ${ARROW_ICON_SVG}
          </a>
        </article>

        <article class="case-plate case-plate--featured">
          <div class="plate-top">
            <div class="plate-id-row">
              <span class="plate-num">02</span>
              <span class="plate-kicker">CASE STUDY 02 · AGENT-NATIVE COMMERCE · LIVE TELEMETRY @ ${esc(telemetry.head_sha_short)}</span>
            </div>
            ${ARROW_ICON_SVG}
          </div>
          <h3>${esc(telemetry.subject_label)}</h3>
          <p class="card-summary">Anonymized flagship engineering study: a custom lab-grown fine jewelry D2C platform evolved over ${telemetry.span_days} days to 100% Shopify-independent edge commerce, structured around Dev/Ops/BizOps separation, a T1–T13 deterministic financial kernel, and a quarantined zero-tool agentic edge.</p>
          <dl class="metric-pairs">
            <div><dt>Empirical history</dt><dd>${telemetry.git.total_commits} commits · PR #${telemetry.git.max_pr_number}</dd></div>
            <div><dt>Runtime &amp; catalog</dt><dd>${telemetry.inventory.active_edge_workers} active edge Workers · ${telemetry.inventory.active_sellable_skus} SKUs</dd></div>
            <div><dt>Verification suite</dt><dd>${telemetry.inventory.test_files} test files (${minCases}+ cases)</dd></div>
            <div><dt>Honest ledger</dt><dd>${resolvedGapCount} P0 merged · ${openGapCount} open GAPs · P50 ${esc(forecast.final_date_p50)}</dd></div>
          </dl>
          <p class="card-note">Includes 4 data-driven vector diagrams: 3-plane topology, ${telemetry.span_days}-day timeline, weekly git velocity, and P50/P85 roadmap decoupling code speed from physical supply-chain gates.</p>
          <a class="plate-cta" href="case-studies/agent-workforce-commerce/index.html">
            <span>Read full case study</span>
            ${ARROW_ICON_SVG}
          </a>
        </article>
      </div>
    </div>
  </section>

  <section id="approach" class="section" aria-labelledby="approach-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">02 · ENGINEERING APPROACH</p>
          <h2 id="approach-title" class="section-title">Engineering <em>approach</em></h2>
        </div>
        <p class="purpose">How Sieve Technology designs systems that survive audits, outages, and high-value edge cases.</p>
      </div>
      <div class="pillar-grid">
        <article class="pillar">
          <p class="pillar-code">01 / DETERMINISTIC CORE</p>
          <h3>1. Deterministic core first</h3>
          <p>Financial balances, payment captures, refunds, reconciliation checks, and regulatory deadlines run on deterministic state machines and atomic database leases. Language models never hold unilateral authority to move funds or alter ledger truth.</p>
        </article>
        <article class="pillar">
          <p class="pillar-code">02 / PRIVILEGE ISOLATION</p>
          <h3>2. Physical &amp; privilege isolation</h3>
          <p>Security boundaries live in runtime identities, separate cloud accounts, read-only monitoring credentials, and strict CSP/network rules — never in prompts or informal conventions.</p>
        </article>
        <article class="pillar">
          <p class="pillar-code">03 / STATISTICAL HONESTY</p>
          <h3>3. Statistical &amp; operational honesty</h3>
          <p>We measure failure upper bounds with Clopper-Pearson confidence intervals, separate synthetic/shadow/live cohorts, publish open production gaps openly, and never compress physical or legal lead times behind software velocity.</p>
        </article>
      </div>
    </div>
  </section>

  <section id="founders" class="section" aria-labelledby="founders-title">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="section-index">03 · ACCOUNTABILITY</p>
          <h2 id="founders-title" class="section-title"><em>Founders</em></h2>
        </div>
        <p class="purpose">The engineers accountable for architecture, verification baselines, and deployment governance.</p>
      </div>
${renderFoundersBlock(founders)}
    </div>
  </section>

  <section id="contact" class="section section--seam" aria-labelledby="contact-title">
    <div class="wrap contact-row">
      <div>
        <p class="section-index">04 · INSTITUTIONAL INQUIRIES</p>
        <h2 id="contact-title" class="section-title"><em>Contact</em></h2>
        <p class="purpose">Reach out to discuss institutional extraction deployments, deterministic commerce architecture, or an engineering walkthrough.</p>
      </div>
${renderContactBlock(content.contact)}
    </div>
  </section>`;

  return renderPageShell({
    title: content.meta.title,
    description: content.meta.description.trim().replace(/\s+/g, " "),
    canonicalPath: "/",
    assetPrefix: "",
    homeHref: "#top",
    snapshotStamp: `SNAPSHOT ${telemetry.snapshot_date} · COMMIT ${telemetry.head_sha_short}`,
    navLinks: [
      { href: "#portfolio", label: "Portfolio" },
      { href: "case-studies/agent-workforce-commerce/index.html", label: "Commerce Study" },
      { href: "#approach", label: "Approach" },
      { href: "#founders", label: "Founders" },
      { href: "#contact", label: "Contact" },
    ],
    buildMode,
    stealth: content.stealth,
    siteUrl: content.site_url,
    ogAlt: "Sieve Technology: Deterministic systems and bounded-autonomy engineering",
    heroHtml,
    mainHtml,
    footerNote: `Sieve Technology. Consumer commerce study anonymized as "${telemetry.subject_label}" (snapshot ${telemetry.snapshot_date}, commit ${telemetry.head_sha_short}).`,
  });
}
