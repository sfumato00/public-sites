import { execFileSync } from "node:child_process";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertSanitizedText,
  sha256Hex,
  type AgentCommerceTelemetry,
  type CaseStudyBundleManifest,
  type DailyDistribution,
  type MilestonesConfig,
  type ProductionGapItem,
  type ShippedCapability,
  type TimelineMilestone,
  type WeeklyPoint,
} from "./schema.ts";

export interface ParsedGitCommit {
  sha: string;
  ts: number;
  date: string;
  subject: string;
  pr: number | null;
}

export interface ParsedGitSummary {
  first_date: string;
  snapshot_date: string;
  head_sha_short: string;
  span_days: number;
  git: AgentCommerceTelemetry["git"];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * q)));
  return sorted[idx]!;
}

function distribution(counts: number[]): DailyDistribution {
  if (counts.length === 0) return { p25: 0, median: 0, p75: 0, max: 0 };
  const sorted = [...counts].sort((a, b) => a - b);
  return {
    p25: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    p75: quantile(sorted, 0.75),
    max: sorted[sorted.length - 1]!,
  };
}

function isoWeekKey(epochSec: number): string {
  const d = new Date(epochSec * 1000);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function contiguousIsoWeeks(earliestTs: number, latestTs: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const startDay = Math.floor(earliestTs / 86400) * 86400;
  const endDay = Math.floor(latestTs / 86400) * 86400;
  for (let ts = startDay; ts <= endDay; ts += 86400) {
    const wk = isoWeekKey(ts);
    if (!seen.has(wk)) {
      seen.add(wk);
      out.push(wk);
    }
  }
  return out;
}

export function parseGitLog(rawLog: string): ParsedGitSummary {
  const lines = rawLog
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    throw new Error("git log is empty");
  }

  const commits: ParsedGitCommit[] = lines.map((line) => {
    const parts = line.split("|");
    const sha = parts[0] ?? "";
    const ts = Number(parts[1] ?? "0");
    const subject = parts.slice(2).join("|");
    if (!sha || !Number.isFinite(ts) || ts <= 0) {
      throw new Error(`invalid git log line: ${line.slice(0, 60)}`);
    }
    const prMatch = /\(#(\d+)\)\s*$/.exec(subject);
    return {
      sha,
      ts,
      date: new Date(ts * 1000).toISOString().slice(0, 10),
      subject,
      pr: prMatch ? Number(prMatch[1]) : null,
    };
  });

  commits.sort((a, b) => b.ts - a.ts);
  const latest = commits[0]!;
  const earliest = commits[commits.length - 1]!;
  const spanDays = Math.max(1, Math.round((latest.ts - earliest.ts) / 86400) + 1);

  const commitsByDay = new Map<string, number>();
  const prsByDay = new Map<string, number>();
  const weeklyMap = new Map<string, { commits: number; prs: number }>();

  let prCount = 0;
  let maxPr = 0;
  for (const c of commits) {
    commitsByDay.set(c.date, (commitsByDay.get(c.date) ?? 0) + 1);
    const wk = isoWeekKey(c.ts);
    const wkEntry = weeklyMap.get(wk) ?? { commits: 0, prs: 0 };
    wkEntry.commits += 1;
    if (c.pr !== null) {
      prCount += 1;
      if (c.pr > maxPr) maxPr = c.pr;
      prsByDay.set(c.date, (prsByDay.get(c.date) ?? 0) + 1);
      wkEntry.prs += 1;
    }
    weeklyMap.set(wk, wkEntry);
  }

  const activeDays = commitsByDay.size;
  const prActiveDays = Math.max(1, prsByDay.size);

  const windowStats = (days: number) => {
    const cutoff = latest.ts - days * 86400;
    const sub = commits.filter((c) => c.ts >= cutoff);
    const prs = sub.filter((c) => c.pr !== null).length;
    const actDays = new Set(sub.map((c) => c.date)).size;
    return {
      commits: sub.length,
      prs,
      active_days: actDays,
      per_cal_day: round2(sub.length / days),
      per_active_day: actDays > 0 ? round2(sub.length / actDays) : 0,
    };
  };

  const sortedWeeks = contiguousIsoWeeks(earliest.ts, latest.ts);
  let running = 0;
  const weeklySeries: WeeklyPoint[] = sortedWeeks.map((week) => {
    const w = weeklyMap.get(week) ?? { commits: 0, prs: 0 };
    running += w.commits;
    return {
      week,
      commits: w.commits,
      prs: w.prs,
      cumulative_commits: running,
    };
  });

  return {
    first_date: earliest.date,
    snapshot_date: latest.date,
    head_sha_short: latest.sha.slice(0, 8),
    span_days: spanDays,
    git: {
      total_commits: commits.length,
      pr_tagged_commits: prCount,
      max_pr_number: maxPr,
      active_days: activeDays,
      active_day_ratio: round3(activeDays / spanDays),
      all_time_commits_per_cal_day: round2(commits.length / spanDays),
      all_time_commits_per_active_day: round2(commits.length / activeDays),
      all_time_prs_per_cal_day: round2(prCount / spanDays),
      all_time_prs_per_active_day: round2(prCount / prActiveDays),
      commit_daily_distribution: distribution(Array.from(commitsByDay.values())),
      pr_daily_distribution: distribution(Array.from(prsByDay.values())),
      rolling_30d: windowStats(30),
      rolling_7d: windowStats(7),
      weekly_series: weeklySeries,
    },
  };
}

export const ANONYMIZED_MILESTONES_ACHIEVED: TimelineMilestone[] = [
  {
    date: "2026-09-15",
    phase: "Phase 0 · Foundation",
    title: "Monorepo, schema SSOT & provisioning",
    summary: "Initialized typed commerce schemas, OpenAPI conformance checks, and declarative catalog tooling.",
    evidence: "Repo bootstrap & test harness",
  },
  {
    date: "2026-10-14",
    phase: "Phase 1 · Edge Storefront & Compliance",
    title: "Edge SSR, DDP pricing & GDPR erasure",
    summary: "Shipped edge-cached SSR catalog within a strict 145 KB Brotli budget, landed-cost DDP pricing, and 30-day GDPR erasure pipeline.",
    evidence: "145 KB cap & erasure floor",
  },
  {
    date: "2026-12-17",
    phase: "Phase 2 · Independent Commerce Core",
    title: "Shopify-free Stripe & dual D1 checkout",
    summary: "Launched snapshot storefront with stateless cart pricing, Stripe Live manual pre-authorization, independent Orders D1 ledger, and 4-hourly expiry protection.",
    evidence: "Zero legacy prod API calls",
  },
  {
    date: "2026-12-18",
    phase: "Phase 3 · Owned Platform & Cloud Sandbox",
    title: "Zero-SDK OIDC BFF, R2 bus & Sandbox CI",
    summary: "Integrated external CIAM via pure Web Crypto OIDC BFF (0 B storefront JS), zero-PII R2 event streams, automated daily GDPR cron, and 1:1 Cloud Sandbox CI gating.",
    evidence: "sandbox-verified & <60s rollback",
  },
  {
    date: "2026-12-19",
    phase: "Phase 4 · Three-Plane Isolation & Monitoring",
    title: "Isolated read-only monitor & T1-T13",
    summary: "Merged independent 10-minute read-only production monitor Worker on a separate account with zero write credentials and ratified the v2 deterministic fulfillment contract.",
    evidence: "Read-only ops & GAP-0..8 audit",
  },
];

export const ANONYMIZED_SHIPPED_CAPABILITIES: ShippedCapability[] = [
  {
    layer: "Storefront & Edge",
    capability: "Edge SSR + 30-SKU Committed Catalog Snapshot",
    status: "live_production",
    detail: "Serves 30 active made-to-order fine jewelry SKUs with zero third-party commerce API calls and strict 145 KB Brotli entryScript budget.",
  },
  {
    layer: "Payments & Ledger",
    capability: "Stripe Live Manual Pre-Authorization + Independent Orders D1",
    status: "live_production",
    detail: "3-business-day supplier confirm window, HMAC-verified webhooks, read-back PI validation, and 4-hourly auto-release protection 24h before expiry.",
  },
  {
    layer: "Identity & Privacy",
    capability: "Zero-Frontend-SDK OIDC BFF + Automated Daily GDPR Erasure Cron",
    status: "live_production",
    detail: "Pure Web Crypto PKCE + JWKS session sealing (HttpOnly AES-256-GCM), OTP order lookup/claim, 48h erasure cooling-off, and 21-day encrypted R2 backups.",
  },
  {
    layer: "Telemetry & Events",
    capability: "Zero-PII First-Party R2 Event Streams + Domain Event Queue",
    status: "live_production",
    detail: "Anonymous visitor/session telemetry and versioned domain events written to R2 without storing PII in immutable archives.",
  },
  {
    layer: "Release Safety",
    capability: "Cloud Stripe Sandbox CI Gate + Automated E2E QA Inbox Worker",
    status: "live_sandbox",
    detail: "Isolated 1:1 Cloud Sandbox environment, agent-readable QA inbox Worker, <10s checkout pause switch, and <60s multi-env rollback.",
  },
  {
    layer: "Ops Plane",
    capability: "Physically Isolated Permanently Read-Only Monitor Worker",
    status: "code_merged_pending_ops",
    detail: "Probes production every 10 minutes from a separate Workers Free account holding zero production write credentials; awaits one-time KV/webhook binding.",
  },
];

export const ANONYMIZED_OPEN_GAPS: ProductionGapItem[] = [
  {
    id: "GAP-0",
    severity: "P0",
    area: "Transactional order email dispatch",
    status: "open_engineering",
    summary: "Local operator CLI lacks edge email bindings and can silently record terminal dry_run states without external API credentials.",
    mitigation: "Route post-capture and fulfillment emails through authenticated Worker-native email bindings and payment_intent.succeeded webhook flush.",
    milestone_ref: "M1",
  },
  {
    id: "GAP-1",
    severity: "P0",
    area: "FTC repeat-delay consent, multi-refund receipts & expiry pagination",
    status: "shipped_pending_merge",
    summary: "Repeat delay template contained silent-consent wording; refund receipts shared a static round key; authorization scan capped at 20 rows.",
    mitigation: "Implemented on hardening branch: explicit FTC affirmative consent for repeat/30d+ delays, per-event refund receipt keys, and expiry-ordered pagination.",
    milestone_ref: "M1",
  },
  {
    id: "GAP-8",
    severity: "P0",
    area: "Cloud monitor provisioning & off-workstation backup/reconciliation",
    status: "open_engineering",
    summary: "Read-only monitor awaits one-time isolated KV/webhook secrets; scheduled reconciliation and encrypted backups still trigger from local CLI.",
    mitigation: "Provision isolated monitor KV/secrets and migrate scheduled 4-way reconciliation and backup triggers into cloud cron jobs.",
    milestone_ref: "M1",
  },
  {
    id: "GAP-4a/b/c",
    severity: "P1",
    area: "Production shipment ledger, buyer tracking UI & E3 overdue cron",
    status: "open_engineering",
    summary: "Orders ledger tracks 6 payment states only; buyer order-status and account views do not yet render carrier tracking or FTC delay consent deadlines.",
    mitigation: "Add order_fulfillment tracking schema, render carrier/tracking state on lookup & account routes, and add 2-business-day overdue & FTC deadline sweeps.",
    milestone_ref: "M2",
  },
  {
    id: "GAP-3c",
    severity: "P1",
    area: "Structured supplier mobile intake & isolated factory API",
    status: "open_engineering",
    summary: "Supplier dispatch specs and QC photos currently pass manually through chat rather than structured per-work-order intake.",
    mitigation: "Deploy mobile operator intake and an isolated (supplier_id, work_order_id, dispatch_round) external factory submission API.",
    milestone_ref: "M2",
  },
  {
    id: "GAP-3b",
    severity: "P1",
    area: "D1 money-movement lease locks, action_intents & 4-way reconciliation",
    status: "open_engineering",
    summary: "Cross-system retries and concurrent CLI/cron money actions require single-entry D1 atomic leases and UNKNOWN_PENDING_VERIFY read-back convergence.",
    mitigation: "Implement T1-T13 Transactional Outbox, atomic budget reservations, 5 independent kill switches, and G1-G3 controlled-clock sandbox replay.",
    milestone_ref: "M3",
  },
  {
    id: "GAP-5",
    severity: "P1",
    area: "Exogenous DDP freight, jewelry transit insurance & Track A/B samples",
    status: "open_external_gate",
    summary: "Written insured DDP carrier contracts, per-shipment liability caps, and physical Track A vs Track B QC sample benchmarks remain pending.",
    mitigation: "Execute parallel Track A factory direct-QC sample audit and Track B independent regional 3PL underwriting before any volume scaling.",
    milestone_ref: "M3",
  },
  {
    id: "GAP-6",
    severity: "P1",
    area: "Catalog-accurate QC schema, OWASP buyer actions & G4-G6 replay",
    status: "open_engineering",
    summary: "Multi-stone fancy-color certification rules, fancy-shape cut='NG' handling, perceptual image-hash anti-reuse, and RMA/exchange state machine are in design.",
    mitigation: "Build catalog-accurate QC validator, GET-read/POST-confirm + OTP buyer action links, and full G4-G6 synthetic counterexample replay suite.",
    milestone_ref: "M3",
  },
  {
    id: "GAP-7",
    severity: "P2",
    area: "Post-delivery reviews, loyalty decoupling & DomainEventV1 consumers",
    status: "planned_phase_2",
    summary: "Production snapshot routes defer verified buyer review writes and loyalty ledgers until organic fulfillment volume begins; domain queue archives to R2.",
    mitigation: "Decouple review/loyalty models from legacy identifiers, wire idempotent DomainEventV1 consumers, and retire legacy staging after 30d + real fulfilled orders.",
    milestone_ref: "M4",
  },
];

export const DEFAULT_MILESTONES_CONFIG: MilestonesConfig = {
  schema_version: "agent-commerce-milestones.v1",
  milestones: [
    {
      id: "M1",
      code: "M1",
      title: "Pre-First-Order Production Hardening & Monitor Activation",
      scope: "GAP-0 Worker-native email flush, GAP-1 FTC/multi-refund/expiry batch merge, and GAP-8 isolated read-only monitor KV/webhook activation.",
      depends_on: [],
      engineering_prs_p50: 8,
      engineering_prs_p85: 13,
      external_floor_days_p50: 2,
      external_floor_days_p85: 4,
      external_gate_note: "Owner legal sign-off on FTC delay copy & one-time isolated monitor secret provisioning.",
    },
    {
      id: "M2",
      code: "M2",
      title: "Fulfillment Tracking Ledger, E3 Overdue Cron & Mobile Intake",
      scope: "GAP-4a/b/c order_fulfillment tracking schema + buyer tracking UI + FTC deadline sweep, plus GAP-3c structured supplier mobile intake.",
      depends_on: ["M1"],
      engineering_prs_p50: 14,
      engineering_prs_p85: 22,
      external_floor_days_p50: 4,
      external_floor_days_p85: 7,
      external_gate_note: "Operator workflow selection and isolated supplier endpoint sandbox verification.",
    },
    {
      id: "M3",
      code: "M3",
      title: "Stage 2 Synthetic Counterexample Replay (G1-G6) & Supply-Chain Contracts",
      scope: "GAP-3b/GAP-6 D1 atomic leases, action_intents outbox, 4-way recon, catalog-accurate QC + G1-G6 replay; GAP-5 Track A sample vs Track B 3PL contracts.",
      depends_on: ["M2"],
      engineering_prs_p50: 24,
      engineering_prs_p85: 36,
      external_floor_days_p50: 18,
      external_floor_days_p85: 28,
      external_gate_note: "Exogenous floor: physical jewelry sample fabrication, DDP carrier/insurance underwriting & written SLA contracts.",
    },
    {
      id: "M4",
      code: "M4",
      title: "Stage 3 Isolated Read-Only Shadow, Privacy Review & Legacy Retirement",
      scope: "De-identified live-order shadow comparison (zero write bindings), external model zero-retention privacy review, GAP-7 Phase 2 consumers, and legacy staging retirement.",
      depends_on: ["M3"],
      engineering_prs_p50: 16,
      engineering_prs_p85: 24,
      external_floor_days_p50: 14,
      external_floor_days_p85: 21,
      external_gate_note: "Exogenous floor: live cohort observation window, GDPR/privacy sign-off, and >=30d production soak gate.",
    },
    {
      id: "M5",
      code: "M5",
      title: "Stage 4 Per-Action Bounded Zero-HITL Progressive Rollout",
      scope: "Individually approved per-action autonomy enablement (capture, refund, insured label, settlement) under hard atomic caps and 5 independent kill switches.",
      depends_on: ["M4"],
      engineering_prs_p50: 10,
      engineering_prs_p85: 16,
      external_floor_days_p50: 10,
      external_floor_days_p85: 18,
      external_gate_note: "Exogenous floor: per-action owner risk/legal approval, emergency rollback drills, and bounded cohort audit.",
    },
  ],
};

function stripJsoncComments(input: string): string {
  return input
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

async function countDirEntries(dirPath: string): Promise<number | null> {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory() && e.name !== "archive").length;
  } catch {
    return null;
  }
}

async function countArchivedTasks(archiveRoot: string): Promise<number | null> {
  try {
    const months = await readdir(archiveRoot, { withFileTypes: true });
    let total = 0;
    for (const m of months) {
      if (!m.isDirectory()) continue;
      const children = await readdir(path.join(archiveRoot, m.name), { withFileTypes: true });
      total += children.filter((c) => c.isDirectory()).length;
    }
    return total;
  } catch {
    return null;
  }
}

export async function collectFromUpstreamRepo(
  repoPath: string,
  opts: { includeTasks?: boolean } = {},
): Promise<{ telemetry: AgentCommerceTelemetry; milestones: MilestonesConfig }> {
  const absRepo = path.resolve(repoPath);
  const rawLog = execFileSync("git", ["-C", absRepo, "log", "--format=%H|%ct|%s", "origin/main"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  const parsedGit = parseGitLog(rawLog);

  const treeRaw = execFileSync("git", ["-C", absRepo, "ls-tree", "-r", "--name-only", "origin/main"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  const files = treeRaw.split(/\r?\n/).filter(Boolean);

  const workerConfigs = files.filter((f) => f.endsWith("cloudflare.config.ts"));
  const pausedLegacy = workerConfigs.filter((f) => f.includes("customer-data")).length;
  const activeWorkers = Math.max(0, workerConfigs.length - pausedLegacy);
  const testFiles = files.filter((f) => /\.test\.(ts|tsx|js|mjs)$/.test(f)).length;
  const catalogDefs = files.filter((f) => /^stores\/[^/]+\/catalog\/.*\.jsonc$/.test(f)).length;

  let activeSellableSkus = 30;
  const sellableFile = files.find((f) => f.endsWith("/sellable-set.jsonc"));
  if (sellableFile) {
    const rawSellable = execFileSync("git", ["-C", absRepo, "show", `origin/main:${sellableFile}`], {
      encoding: "utf8",
    });
    const parsed = JSON.parse(stripJsoncComments(rawSellable)) as unknown;
    if (Array.isArray(parsed)) activeSellableSkus = parsed.length;
  }

  let perfBudget = { entry_script: 145000, entry_style: 11500, home_html: 8500 };
  if (files.includes("tools/budget/budget.json")) {
    const rawBudget = execFileSync("git", ["-C", absRepo, "show", "origin/main:tools/budget/budget.json"], {
      encoding: "utf8",
    });
    const parsed = JSON.parse(rawBudget) as Record<string, unknown>;
    perfBudget = {
      entry_script: Number(parsed.entryScript ?? 145000),
      entry_style: Number(parsed.entryStyle ?? 11500),
      home_html: Number(parsed.homeHtml ?? 8500),
    };
  }

  let tasksSource: "local_trellis" | "fallback" = "fallback";
  let activeTasks: number | null = null;
  let archivedTasks: number | null = null;
  if (opts.includeTasks !== false) {
    const tasksDir = path.join(absRepo, ".trellis", "tasks");
    const active = await countDirEntries(tasksDir);
    const archived = await countArchivedTasks(path.join(tasksDir, "archive"));
    if (active !== null && archived !== null) {
      tasksSource = "local_trellis";
      activeTasks = active;
      archivedTasks = archived;
    }
  }

  const hasProdCommsHardening = rawLog.includes("eliminate prod CLI dry_run deadlock") || parsedGit.git.max_pr_number >= 603;
  const openGaps: ProductionGapItem[] = ANONYMIZED_OPEN_GAPS.map((gap) => {
    if (hasProdCommsHardening && (gap.id === "GAP-0" || gap.id === "GAP-1")) {
      return {
        ...gap,
        status: "resolved_on_main",
        mitigation:
          gap.id === "GAP-0"
            ? "Resolved on main: Worker-native email bindings and payment_intent.succeeded flush eliminate local CLI dry_run deadlocks."
            : "Resolved on main: explicit FTC repeat-delay consent, per-event refund receipt keys, and expiry-ordered pagination merged.",
      };
    }
    return gap;
  });

  const milestonesConfig: MilestonesConfig = {
    schema_version: "agent-commerce-milestones.v1",
    milestones: DEFAULT_MILESTONES_CONFIG.milestones.map((m) =>
      hasProdCommsHardening && m.id === "M1"
        ? {
            ...m,
            title: "Monitor Activation & Off-Workstation Ops Cutover",
            scope: "GAP-0/GAP-1 resolved on main; remaining M1 work covers GAP-8 isolated read-only monitor KV/webhook activation and off-workstation backup/reconciliation cron.",
            engineering_prs_p50: 4,
            engineering_prs_p85: 7,
            external_floor_days_p50: 2,
            external_floor_days_p85: 4,
          }
        : m,
    ),
  };

  const telemetry: AgentCommerceTelemetry = {
    schema_version: "agent-commerce-telemetry.v1",
    subject_label: "US Custom Fine Jewelry D2C Platform",
    snapshot_date: parsedGit.snapshot_date,
    first_date: parsedGit.first_date,
    head_sha_short: parsedGit.head_sha_short,
    span_days: parsedGit.span_days,
    git: parsedGit.git,
    inventory: {
      active_edge_workers: activeWorkers,
      paused_legacy_workers: pausedLegacy,
      catalog_definitions: catalogDefs,
      active_sellable_skus: activeSellableSkus,
      test_files: testFiles,
      verified_test_cases_min: 4468,
      perf_budget_brotli_bytes: perfBudget,
      tasks_source: tasksSource,
      archived_tasks: archivedTasks,
      active_tasks: activeTasks,
    },
    milestones_achieved: ANONYMIZED_MILESTONES_ACHIEVED,
    shipped_capabilities: ANONYMIZED_SHIPPED_CAPABILITIES,
    open_gaps: openGaps,
  };

  return {
    telemetry,
    milestones: milestonesConfig,
  };
}

export async function writeSanitizedBundle(
  outDir: string,
  telemetry: AgentCommerceTelemetry,
  milestones: MilestonesConfig,
): Promise<CaseStudyBundleManifest> {
  const telemetryJson = `${JSON.stringify(telemetry, null, 2)}\n`;
  const milestonesJson = `${JSON.stringify(milestones, null, 2)}\n`;

  const problems = [
    ...assertSanitizedText(telemetryJson, "telemetry.json"),
    ...assertSanitizedText(milestonesJson, "milestones.json"),
  ];
  if (problems.length > 0) {
    throw new Error(`refusing to write unsanitized bundle:\n${problems.join("\n")}`);
  }

  const manifest: CaseStudyBundleManifest = {
    schema_version: "case-study-bundle.v1",
    subject_label: telemetry.subject_label,
    snapshot_date: telemetry.snapshot_date,
    head_sha_short: telemetry.head_sha_short,
    anonymized: true,
    sanitization_checks_passed: true,
    files: {
      "milestones.json": sha256Hex(milestonesJson),
      "telemetry.json": sha256Hex(telemetryJson),
    },
  };
  const manifestJson = `${JSON.stringify(manifest, null, 2)}\n`;
  const manifestProblems = assertSanitizedText(manifestJson, "manifest.json");
  if (manifestProblems.length > 0) {
    throw new Error(`refusing to write unsanitized manifest:\n${manifestProblems.join("\n")}`);
  }

  const absOut = path.resolve(outDir);
  await mkdir(absOut, { recursive: true });
  await writeFile(path.join(absOut, "telemetry.json"), telemetryJson, "utf8");
  await writeFile(path.join(absOut, "milestones.json"), milestonesJson, "utf8");
  await writeFile(path.join(absOut, "manifest.json"), manifestJson, "utf8");
  return manifest;
}

function argVal(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const args = process.argv.slice(2);
  const repo = argVal(args, "--repo");
  const out = argVal(args, "--out") ?? path.join(SITE_DIR, "bundles", "agent-commerce");
  const includeTasks = !args.includes("--no-tasks");
  if (!repo) {
    console.error("usage: node src/telemetry/collect.ts --repo <upstream-repo-path> [--out <bundle-dir>] [--no-tasks]");
    process.exit(2);
  }
  const { telemetry, milestones } = await collectFromUpstreamRepo(repo, { includeTasks });
  const manifest = await writeSanitizedBundle(out, telemetry, milestones);
  const checkRaw = await readFile(path.join(out, "manifest.json"), "utf8");
  console.log(
    `bundle:refresh ok — ${manifest.subject_label} @ ${manifest.head_sha_short} (${manifest.snapshot_date}, ${telemetry.git.total_commits} commits, ${telemetry.inventory.test_files} test files, ${checkRaw.length}B manifest)`,
  );
}
