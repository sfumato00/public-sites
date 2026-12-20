import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export interface DailyDistribution {
  p25: number;
  median: number;
  p75: number;
  max: number;
}

export interface WindowVelocity {
  commits: number;
  prs: number;
  active_days: number;
  per_cal_day: number;
  per_active_day: number;
}

export interface WeeklyPoint {
  week: string;
  commits: number;
  prs: number;
  cumulative_commits: number;
}

export interface TimelineMilestone {
  date: string;
  phase: string;
  title: string;
  summary: string;
  evidence: string;
}

export interface ProductionGapItem {
  id: string;
  severity: "P0" | "P1" | "P2";
  area: string;
  status:
    | "resolved_on_main"
    | "shipped_pending_merge"
    | "open_engineering"
    | "open_external_gate"
    | "planned_phase_2";
  summary: string;
  mitigation: string;
  milestone_ref: string;
}

export interface ShippedCapability {
  layer: string;
  capability: string;
  status: "live_production" | "live_sandbox" | "code_merged_pending_ops";
  detail: string;
}

export interface AgentCommerceTelemetry {
  schema_version: "agent-commerce-telemetry.v1";
  subject_label: string;
  snapshot_date: string;
  first_date: string;
  head_sha_short: string;
  span_days: number;
  git: {
    total_commits: number;
    pr_tagged_commits: number;
    max_pr_number: number;
    active_days: number;
    active_day_ratio: number;
    all_time_commits_per_cal_day: number;
    all_time_commits_per_active_day: number;
    all_time_prs_per_cal_day: number;
    all_time_prs_per_active_day: number;
    commit_daily_distribution: DailyDistribution;
    pr_daily_distribution: DailyDistribution;
    rolling_30d: WindowVelocity;
    rolling_7d: WindowVelocity;
    weekly_series: WeeklyPoint[];
  };
  inventory: {
    active_edge_workers: number;
    paused_legacy_workers: number;
    catalog_definitions: number;
    active_sellable_skus: number;
    test_files: number;
    verified_test_cases_min: number;
    perf_budget_brotli_bytes: {
      entry_script: number;
      entry_style: number;
      home_html: number;
    };
    tasks_source: "local_trellis" | "fallback";
    archived_tasks: number | null;
    active_tasks: number | null;
  };
  milestones_achieved: TimelineMilestone[];
  shipped_capabilities: ShippedCapability[];
  open_gaps: ProductionGapItem[];
}

export interface ForecastMilestoneSpec {
  id: string;
  code: string;
  title: string;
  scope: string;
  depends_on: string[];
  engineering_prs_p50: number;
  engineering_prs_p85: number;
  external_floor_days_p50: number;
  external_floor_days_p85: number;
  external_gate_note: string;
}

export interface MilestonesConfig {
  schema_version: "agent-commerce-milestones.v1";
  milestones: ForecastMilestoneSpec[];
}

export interface CaseStudyBundleManifest {
  schema_version: "case-study-bundle.v1";
  subject_label: string;
  snapshot_date: string;
  head_sha_short: string;
  anonymized: true;
  sanitization_checks_passed: true;
  files: Record<string, string>;
}

export interface MilestoneProjection {
  id: string;
  code: string;
  title: string;
  scope: string;
  depends_on: string[];
  engineering_prs_p50: number;
  engineering_prs_p85: number;
  external_floor_days_p50: number;
  external_floor_days_p85: number;
  external_gate_note: string;
  eng_days_p50: number;
  eng_days_p85: number;
  duration_days_p50: number;
  duration_days_p85: number;
  start_day_p50: number;
  end_day_p50: number;
  start_day_p85: number;
  end_day_p85: number;
  start_date_p50: string;
  end_date_p50: string;
  start_date_p85: string;
  end_date_p85: string;
  bottleneck_p50: "engineering" | "external_gate";
  bottleneck_p85: "engineering" | "external_gate";
}

export interface ForecastReport {
  anchor_date: string;
  velocity_prs_per_cal_day_p50: number;
  velocity_prs_per_cal_day_p85: number;
  velocity_basis: {
    all_time_prs_per_cal_day: number;
    rolling_30d_prs_per_cal_day: number;
    rolling_7d_prs_per_cal_day: number;
    active_day_ratio: number;
    pr_daily_median: number;
    pr_daily_p25: number;
  };
  total_days_p50: number;
  total_days_p85: number;
  final_date_p50: string;
  final_date_p85: string;
  milestones: MilestoneProjection[];
}

export const SIEVE_ANON_HASH_SALT = "sieve-anon-v1:";

/**
 * One-way salted SHA-256 digests (`sha256("sieve-anon-v1:" + normalizedToken)`) enforcing
 * D-PORT-2 consumer brand anonymization, personal/workstation hygiene, Cloudflare infrastructure
 * ID protection, private sibling repo hygiene, and third-party visual reference isolation without
 * storing plaintext confidential strings in public source control.
 */
export const FORBIDDEN_TOKEN_HASHES: ReadonlySet<string> = new Set([
  // Consumer storefront anonymization (D-PORT-2: brand, domain, tagline, mark, cookies, order shape, staging)
  "18bc1cf2a954c6b972e8187606a9d08a11474ddc58968248c4280cfecd1e1adb",
  "0e6902568e0400cc517eee03b8659f0fc8951b7acf9e29221dc31ba98dadf2e4",
  "caf8bb5282f946683c9810858cd094eb2b4e4111c9aaf1d9b9033254d766d3f5",
  "f15b8c8b8323fa0d0f2052cc1901b4b8f72668588ce2b6b9b86f852ca18db7c4",
  "d1af7aa6c7b1de2ffb5f05bc5b4ec79aeaeb51f9bb989a71592a4e584a0470b9",
  "8843d9efab80ac563631965c72095fd96eebdd881b81aa8fb9a23d88bf40a8cd",
  "4f64376763d50183bc42c04394d6738d7b9f284bb1934d379c5a174cbc71a539",
  "d5b5afb9df99d3ab4a1709a2f59cf878032ff5731655c28bae37c10107bdf0b0",
  "15d411b5a9fa6748485752e9ea1762c804a2d6df46dce65424381b92e1c1017b",
  "a26b4d0595530c085fb0a02bb2bc74db1b94a66a0048190bc99622dffd3568e3",
  "72a231732493225f505ef600450cab0623433ccf9f54a7a2041a6904e7358588",
  "d3ce11b56ea42917982e8ccc44b7029ac666c7a4749a74aebbfc7bcdf3d543ab",
  "a869299ddf5102ca074c1fc71b0ef24e5512e4409bd586f8e36988f58b82cf01",
  // Personal handles, private email & internal workstation hostnames
  "90af2d9f292ecbfecaa589a400ac4aa4c509ea55edda6e7118a8d747da86b49e",
  "5fcd2eb7e756e67ff0d561d2841a1b222c96c139e2ad0779f9efa031b48b6df2",
  "76eab2ffb1212b2a9a4fb4786a247211430b78e514c5a5bd6f27fbdf02f66857",
  "55b983b2c233909f576ff323298c502afb4f68926b0ee9581eff8f60bd59008d",
  // Cloudflare infrastructure identifiers (accounts, zone, Access app/policy/host, rulesets, deployments)
  "abbad20635074d67d601ac3a1da39e442be3b7bcba5871885221b06c5722403f",
  "d2ddc285c7406f8542c17f5ce0c69e178388009d50944fa635891357c855d5ac",
  "7c0128c043f742a97a2d8a5f2742b2ac29b836f5d3cbeff32dcccc4d14d42ada",
  "e07d9bdf2d14cf680efffcb7adf0d59833985a4cbb828e7e483ed1ee891f1efa",
  "8b50dd5f6bf51d26dc63f66ce62d493413ab741d3e4178a9158e1aca97df7ac3",
  "9cbbbed8a06ee633232a65423713d03030f776a47c525754ee4c14b3ce423a0c",
  "7662e6b4d535365dfb4799b492a9e45be0789818fe8d5fdc5164d3ce29a6d2e1",
  "eb75d5c05cb16e8fac829ee62c3f90a42a317c9826b7fe7ce5513e41d8346f8b",
  "afc93c0c06d653b4558ea42449606eb17ff2b78c8baff383c0bca6ea25a22eb7",
  "da2c2e46b04454dbe4e446706a2d9fb72721a8f594abfb51b79269b7e8b32151",
  "4ffc2c0379c4f022b3b019d2041a77c8471d5397cf0bb54e89674ce5e0e05c86",
  "2f321c6540d7da0d36470163c865fd81272b00666555993b51a8d19fa75975f9",
  "c9d6f4fa566b5c337e2b60c556683b239423616c0d5ac75f79a32725b4964507",
  "71b4d01fcc1b935be6909ecb4884713aaf0c1dac867e78d618afc70e1ec3e5f3",
  "6362b4406e2c728fc7132adf9bc15cd8be2b16d42486a815286a25512df4ce5c",
  "05826a756f17df739ca984c3a1d9692073daa696c0e4db4d49d670f2340287c6",
  // Private upstream sibling repository identifiers
  "be97c3b885dbdcf0166e1c81b19b10469692ec674dd537edb526c0f6c7d4db50",
  "be287034ca98812b33604a42c109746d48c5c808508056746096873adfb05bd6",
  "a1346fae5b68c02f6971d1b9918e2f175408ba2bfe42fe143174d9a4c9edb83f",
  "b28bafbcf4da5ec4ce2aeb9748326436224e28e4cb46d0338d09bc0517c32416",
  // Third-party visual reference brand isolation
  "ebbe65696be79a7aa2b13dba17e78da00692687432674fad6f9855c60121b8f7",
  "37e0d6f4a80e765afcd58bd371af7cf61e209a681138f07458caae6e360e814f",
  "a14b1b3dd0339df70c810b0e7f4987d344302ecd9e4537a6d291f6ceb810e72a",
  "aaefb0e99f320ff9ccf6342dd616ef7ff19f4f8cf38ea23156e79a581ee312d2",
  "7558f1ad9bcea6fe0b94dddcd668831764894b75c2a1b9c780ea554b4afa3947",
  "780596c9c9128315c38586bc4844a2f2502a441f8a373a5a9ef22cd92bce7f49",
]);

export const BANNED_SANITIZATION_PATTERNS: ReadonlyArray<{ label: string; rx: RegExp }> = [
  // Host-local absolute filesystem paths
  { label: "host-abs-path", rx: /(?:\/Users\/[A-Za-z0-9._-]+\/|C:\\Users\\[A-Za-z0-9._-]+\\|\/home\/[A-Za-z0-9._-]+\/)/u }, // oss-audit: allow-regex
  // Generic secrets & credentials
  { label: "stripe-secret", rx: /\b(?:sk_live_|sk_test_|rk_live_|whsec_)[A-Za-z0-9_]+\b/u }, // oss-audit: allow-regex
  { label: "github-token", rx: /\b(?:ghp_|github_pat_)[A-Za-z0-9_]+\b/u }, // oss-audit: allow-regex
  { label: "private-key", rx: /-----BEGIN [A-Z ]+ PRIVATE KEY-----/u }, // oss-audit: allow-regex
  // Exaggerated reliability claims forbidden by technical review
  { label: "exaggerated-p99", rx: /P99\.99999|99\.99999%/iu }, // oss-audit: allow-regex
  { label: "exaggerated-1000pct", rx: /\b1000%/u }, // oss-audit: allow-regex
  { label: "exaggerated-zero-loss", rx: /(?:\$\s*0|zero)\s+net\s+loss/iu }, // oss-audit: allow-regex
  { label: "exaggerated-seven-nines", rx: /\bseven\s+nines\b/iu }, // oss-audit: allow-regex
];

const EMAIL_RX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const ALLOWED_EMAILS = new Set(["contact@sieve-tech.com"]);
const ZERO_WIDTH_RX = /[\u200B-\u200D\u2060\uFEFF]|\p{Cf}/gu;
const COMPOUND_TOKEN_RX = /[a-z0-9][a-z0-9._:@-]{1,}/g;
const WORD_TOKEN_RX = /[a-z0-9]+/g;
const ORDER_PREFIX_8_RX = /^([a-z]{2,6})-(\d{8})(?:-|$)/;

function decodeNumericEntities(input: string): string {
  return input.replace(/&(?:#x([0-9a-fA-F]+)|#([0-9]+));/g, (m, hex: string | undefined, dec: string | undefined) => {
    const cp = hex ? parseInt(hex, 16) : parseInt(dec ?? "", 10);
    return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
  });
}

export function sha256Hex(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

export function normalizeToken(token: string): string {
  return decodeNumericEntities(token)
    .normalize("NFKC")
    .replace(ZERO_WIDTH_RX, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function hashNormalizedToken(token: string): string {
  return sha256Hex(`${SIEVE_ANON_HASH_SALT}${normalizeToken(token)}`);
}

export function extractCandidateTokens(text: string): string[] {
  const normalized = decodeNumericEntities(text)
    .normalize("NFKC")
    .replace(ZERO_WIDTH_RX, "")
    .toLowerCase();

  const candidates = new Set<string>();

  for (const match of normalized.matchAll(COMPOUND_TOKEN_RX)) {
    const cleaned = match[0].replace(/^[._:@-]+|[._:@-]+$/g, "");
    if (cleaned.length < 2) continue;
    candidates.add(cleaned);

    const orderMatch = ORDER_PREFIX_8_RX.exec(cleaned);
    if (orderMatch) {
      candidates.add(`${orderMatch[1]}-########`);
    }

    if (cleaned.includes("@")) {
      for (const part of cleaned.split("@")) {
        const trimmed = part.replace(/^[._:-]+|[._:-]+$/g, "");
        if (trimmed.length >= 2) candidates.add(trimmed);
      }
    }

    if (cleaned.includes(".")) {
      const dotParts = cleaned.split(".").filter(Boolean);
      for (let i = 1; i < dotParts.length - 1; i += 1) {
        const suffix = dotParts.slice(i).join(".");
        if (suffix.length >= 3) candidates.add(suffix);
      }
      if (dotParts.length >= 2) {
        const tail2 = dotParts.slice(-2).join(".");
        if (tail2.length >= 3) candidates.add(tail2);
      }
    }

    for (const part of cleaned.split(/[._:@]+/)) {
      const trimmed = part.replace(/^-+|-+$/g, "");
      if (trimmed.length >= 2) {
        candidates.add(trimmed);
        const subOrderMatch = ORDER_PREFIX_8_RX.exec(trimmed);
        if (subOrderMatch) {
          candidates.add(`${subOrderMatch[1]}-########`);
        }
      }
    }

    for (const sub of cleaned.split(/[._:@-]+/)) {
      if (sub.length >= 2) candidates.add(sub);
    }
  }

  const words = normalized.match(WORD_TOKEN_RX) ?? [];
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i]!;
    if (w.length >= 2) candidates.add(w);
    if (i + 1 < words.length) {
      candidates.add(`${w} ${words[i + 1]!}`);
    }
  }

  return Array.from(candidates);
}

export function assertSanitizedText(
  text: string,
  where: string,
  extraForbiddenHashes?: ReadonlySet<string>,
): string[] {
  const problems: string[] = [];
  for (const rule of BANNED_SANITIZATION_PATTERNS) {
    if (rule.rx.test(text)) {
      problems.push(`${where}: violates sanitization rule (${rule.label})`);
    }
  }
  for (const match of text.matchAll(EMAIL_RX)) {
    const email = match[0].toLowerCase();
    if (!ALLOWED_EMAILS.has(email)) {
      problems.push(`${where}: non-public email detected (${email})`);
    }
  }

  const envExtraRaw = process.env.SIEVE_EXTRA_FORBIDDEN_WORDS ?? "";
  const envWords = envExtraRaw
    .split(",")
    .map((w) => normalizeToken(w))
    .filter(Boolean);

  const activeHashes =
    extraForbiddenHashes || envWords.length > 0
      ? new Set<string>([
          ...FORBIDDEN_TOKEN_HASHES,
          ...(extraForbiddenHashes ?? []),
          ...envWords.map((w) => sha256Hex(`${SIEVE_ANON_HASH_SALT}${w}`)),
        ])
      : FORBIDDEN_TOKEN_HASHES;

  const matchedDigests = new Set<string>();
  for (const candidate of extractCandidateTokens(text)) {
    const digest = sha256Hex(`${SIEVE_ANON_HASH_SALT}${candidate}`);
    if (activeHashes.has(digest) && !matchedDigests.has(digest)) {
      matchedDigests.add(digest);
      problems.push(`${where}: violates sanitization rule (forbidden-token-digest:${digest.slice(0, 12)})`);
    }
  }

  if (envWords.length > 0) {
    const normalizedText = normalizeToken(text);
    for (const phrase of envWords) {
      if (phrase.split(" ").length >= 3 && normalizedText.includes(phrase)) {
        const digest = sha256Hex(`${SIEVE_ANON_HASH_SALT}${phrase}`);
        if (!matchedDigests.has(digest)) {
          matchedDigests.add(digest);
          problems.push(`${where}: violates sanitization rule (forbidden-token-digest:${digest.slice(0, 12)})`);
        }
      }
    }
  }

  return problems;
}

export interface BundleVerificationResult {
  ok: boolean;
  manifest: CaseStudyBundleManifest | null;
  telemetry: AgentCommerceTelemetry | null;
  milestones: MilestonesConfig | null;
  problems: string[];
}

export async function verifyCaseStudyBundle(bundleDir: string): Promise<BundleVerificationResult> {
  const problems: string[] = [];
  const absDir = path.resolve(bundleDir);
  const manifestPath = path.join(absDir, "manifest.json");

  let manifestRaw: string;
  try {
    manifestRaw = await readFile(manifestPath, "utf8");
  } catch (err) {
    return {
      ok: false,
      manifest: null,
      telemetry: null,
      milestones: null,
      problems: [`manifest.json unreadable: ${(err as Error).message}`],
    };
  }

  problems.push(...assertSanitizedText(manifestRaw, "manifest.json"));

  let manifest: CaseStudyBundleManifest;
  try {
    manifest = JSON.parse(manifestRaw) as CaseStudyBundleManifest;
  } catch (err) {
    return {
      ok: false,
      manifest: null,
      telemetry: null,
      milestones: null,
      problems: [`manifest.json invalid JSON: ${(err as Error).message}`],
    };
  }

  if (manifest.schema_version !== "case-study-bundle.v1") {
    problems.push(`manifest.json: unexpected schema_version (${String(manifest.schema_version)})`);
  }
  if (manifest.anonymized !== true || manifest.sanitization_checks_passed !== true) {
    problems.push("manifest.json: anonymized and sanitization_checks_passed must both be true");
  }
  if (!manifest.files || typeof manifest.files !== "object") {
    problems.push("manifest.json: missing files digest map");
  }

  const requiredFiles = ["telemetry.json", "milestones.json"];
  for (const rel of requiredFiles) {
    if (!manifest.files?.[rel]) {
      problems.push(`manifest.json: missing required digest entry for ${rel}`);
    }
  }

  const rawByFile = new Map<string, string>();
  for (const [rel, expectedHash] of Object.entries(manifest.files ?? {})) {
    if (rel.includes("..") || path.isAbsolute(rel)) {
      problems.push(`manifest.json: unsafe relative path (${rel})`);
      continue;
    }
    const target = path.join(absDir, rel);
    try {
      const buf = await readFile(target);
      const actual = sha256Hex(buf);
      if (actual !== expectedHash) {
        problems.push(`${rel}: SHA-256 mismatch (expected ${expectedHash.slice(0, 12)}, got ${actual.slice(0, 12)})`);
      }
      const text = buf.toString("utf8");
      rawByFile.set(rel, text);
      problems.push(...assertSanitizedText(text, rel));
    } catch (err) {
      problems.push(`${rel}: unreadable (${(err as Error).message})`);
    }
  }

  let telemetry: AgentCommerceTelemetry | null = null;
  let milestones: MilestonesConfig | null = null;

  const telRaw = rawByFile.get("telemetry.json");
  if (telRaw) {
    try {
      const parsed = JSON.parse(telRaw) as AgentCommerceTelemetry;
      if (parsed.schema_version !== "agent-commerce-telemetry.v1") {
        problems.push("telemetry.json: invalid schema_version");
      } else {
        telemetry = parsed;
      }
    } catch (err) {
      problems.push(`telemetry.json: invalid JSON (${(err as Error).message})`);
    }
  }

  const msRaw = rawByFile.get("milestones.json");
  if (msRaw) {
    try {
      const parsed = JSON.parse(msRaw) as MilestonesConfig;
      if (parsed.schema_version !== "agent-commerce-milestones.v1" || !Array.isArray(parsed.milestones)) {
        problems.push("milestones.json: invalid schema_version or milestones list");
      } else {
        milestones = parsed;
      }
    } catch (err) {
      problems.push(`milestones.json: invalid JSON (${(err as Error).message})`);
    }
  }

  if (telemetry && manifest.head_sha_short !== telemetry.head_sha_short) {
    problems.push("manifest.json: head_sha_short differs from telemetry.json");
  }
  if (telemetry && manifest.snapshot_date !== telemetry.snapshot_date) {
    problems.push("manifest.json: snapshot_date differs from telemetry.json");
  }

  return {
    ok: problems.length === 0,
    manifest,
    telemetry,
    milestones,
    problems,
  };
}
