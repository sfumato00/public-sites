import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_MILESTONES_CONFIG,
  parseGitLog,
  writeSanitizedBundle,
} from "../src/telemetry/collect.ts";
import { computeForecast } from "../src/telemetry/forecast.ts";
import {
  assertSanitizedText,
  extractCandidateTokens,
  FORBIDDEN_TOKEN_HASHES,
  hashNormalizedToken,
  SIEVE_ANON_HASH_SALT,
  verifyCaseStudyBundle,
  type AgentCommerceTelemetry,
} from "../src/telemetry/schema.ts";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUNDLE_DIR = path.join(SITE_DIR, "bundles", "agent-commerce");
const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "sieve-tech-tel-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("@public-sites/sieve-tech telemetry & forecast", () => {
  it("parses synthetic git log into accurate velocity, distributions, and weekly series", () => {
    const base = Math.floor(Date.UTC(2026, 9, 1, 12, 0, 0) / 1000);
    const lines = [
      `aaaa1111bbbb2222|${base + 20 * 86400}|feat(api): add monitor (#105)`,
      `aaaa1111bbbb2223|${base + 20 * 86400 - 100}|fix(api): guard cron (#104)`,
      `aaaa1111bbbb2224|${base + 18 * 86400}|feat(ci): sandbox gate (#103)`,
      `aaaa1111bbbb2225|${base + 10 * 86400}|feat(web): edge ssr (#102)`,
      `aaaa1111bbbb2226|${base + 10 * 86400 - 50}|feat(web): perf budget (#101)`,
      `aaaa1111bbbb2227|${base}|chore: init repo`,
    ].join("\n");

    const parsed = parseGitLog(lines);
    expect(parsed.head_sha_short).toBe("aaaa1111");
    expect(parsed.first_date).toBe("2026-10-01");
    expect(parsed.snapshot_date).toBe("2026-10-21");
    expect(parsed.span_days).toBe(21);
    expect(parsed.git.total_commits).toBe(6);
    expect(parsed.git.pr_tagged_commits).toBe(5);
    expect(parsed.git.max_pr_number).toBe(105);
    expect(parsed.git.active_days).toBe(4);
    expect(parsed.git.rolling_7d.commits).toBe(3);
    expect(parsed.git.rolling_7d.prs).toBe(3);
    expect(parsed.git.weekly_series.at(-1)?.cumulative_commits).toBe(6);
  });

  it("never compresses exogenous supply-chain/contract floors even under extreme coding velocity", () => {
    const ultraFastTelemetry: AgentCommerceTelemetry = {
      schema_version: "agent-commerce-telemetry.v1",
      subject_label: "US Custom Fine Jewelry D2C Platform",
      snapshot_date: "2026-12-19",
      first_date: "2026-09-16",
      head_sha_short: "deadbeef",
      span_days: 96,
      git: {
        total_commits: 5000,
        pr_tagged_commits: 4800,
        max_pr_number: 4800,
        active_days: 96,
        active_day_ratio: 1,
        all_time_commits_per_cal_day: 52.08,
        all_time_commits_per_active_day: 52.08,
        all_time_prs_per_cal_day: 50,
        all_time_prs_per_active_day: 50,
        commit_daily_distribution: { p25: 40, median: 50, p75: 60, max: 90 },
        pr_daily_distribution: { p25: 40, median: 50, p75: 60, max: 90 },
        rolling_30d: { commits: 1500, prs: 1500, active_days: 30, per_cal_day: 50, per_active_day: 50 },
        rolling_7d: { commits: 350, prs: 350, active_days: 7, per_cal_day: 50, per_active_day: 50 },
        weekly_series: [],
      },
      inventory: {
        active_edge_workers: 5,
        paused_legacy_workers: 1,
        catalog_definitions: 32,
        active_sellable_skus: 30,
        test_files: 259,
        verified_test_cases_min: 4468,
        perf_budget_brotli_bytes: { entry_script: 145000, entry_style: 11500, home_html: 8500 },
        tasks_source: "fallback",
        archived_tasks: null,
        active_tasks: null,
      },
      milestones_achieved: [],
      shipped_capabilities: [],
      open_gaps: [],
    };

    const report = computeForecast(ultraFastTelemetry, DEFAULT_MILESTONES_CONFIG.milestones);
    const m3 = report.milestones.find((m) => m.id === "M3")!;
    expect(m3.duration_days_p50).toBeGreaterThanOrEqual(m3.external_floor_days_p50);
    expect(m3.duration_days_p85).toBeGreaterThanOrEqual(m3.external_floor_days_p85);
    expect(m3.bottleneck_p50).toBe("external_gate");
    expect(m3.bottleneck_p85).toBe("external_gate");
    expect(report.total_days_p85).toBeGreaterThanOrEqual(report.total_days_p50);
  });

  it("blocks secrets, PII emails, host paths, exaggerated claims, and salted SHA-256 forbidden digests", () => {
    const syntheticHostPath = path.posix.join("/", "Users", "alice", "repos", "secret");
    const syntheticSecret = ["sk", "live", "test", "fixture", "123"].join("_");
    const leaky = [
      `SyntheticConfidentialBrand operates www.confidential-store.example with synthetic brand tagline`,
      `Order ref ZZ-20261219 and secret ${syntheticSecret} for user bob@example.com`,
      `Local path ${syntheticHostPath}`,
      "Achieves P99.99999 and 1000% guarantee with $0 net loss and seven nines",
    ].join("\n");

    const brandHash = hashNormalizedToken("SyntheticConfidentialBrand");
    const domainHash = hashNormalizedToken("confidential-store.example");
    const bigramHash = hashNormalizedToken("synthetic brand");
    const orderHash = hashNormalizedToken("zz-########");
    const syntheticHashes = new Set([brandHash, domainHash, bigramHash, orderHash]);

    const problems = assertSanitizedText(leaky, "test-input", syntheticHashes);
    expect(problems.some((p) => p.includes(`forbidden-token-digest:${brandHash.slice(0, 12)}`))).toBe(true);
    expect(problems.some((p) => p.includes(`forbidden-token-digest:${domainHash.slice(0, 12)}`))).toBe(true);
    expect(problems.some((p) => p.includes(`forbidden-token-digest:${bigramHash.slice(0, 12)}`))).toBe(true);
    expect(problems.some((p) => p.includes(`forbidden-token-digest:${orderHash.slice(0, 12)}`))).toBe(true);
    expect(problems.filter((p) => p.includes("forbidden-token-digest:")).length).toBe(4);
    expect(problems.some((p) => p.includes("SyntheticConfidentialBrand"))).toBe(false);
    expect(problems.some((p) => p.includes("stripe-secret"))).toBe(true);
    expect(problems.some((p) => p.includes("non-public email"))).toBe(true);
    expect(problems.some((p) => p.includes("host-abs-path"))).toBe(true);
    expect(problems.some((p) => p.includes("exaggerated-p99"))).toBe(true);
    expect(problems.some((p) => p.includes("exaggerated-1000pct"))).toBe(true);
    expect(problems.some((p) => p.includes("exaggerated-zero-loss"))).toBe(true);
    expect(problems.some((p) => p.includes("exaggerated-seven-nines"))).toBe(true);

    expect(assertSanitizedText("Reach Sieve Technology at contact@sieve-tech.com.", "clean")).toEqual([]);
  });

  it("extracts normalized unigrams, subdomains, order shapes, UUIDs, and bigrams for salted SHA-256 matching", () => {
    expect(SIEVE_ANON_HASH_SALT).toBe("sieve-anon-v1:");
    expect(FORBIDDEN_TOKEN_HASHES.size).toBeGreaterThanOrEqual(40);
    for (const digest of FORBIDDEN_TOKEN_HASHES) {
      expect(digest).toMatch(/^[0-9a-f]{64}$/);
    }

    // Normalization determinism across case, extra whitespace, and zero-width characters
    expect(hashNormalizedToken("Synthetic\u200B   Brand")).toBe(hashNormalizedToken("synthetic brand"));

    const tokens = new Set(
      extractCandidateTokens(
        "Visit https://www.confidential-store.example/cart for Synthetic\u200BBrand (Ref: AB-20261219) id=11111111-2222-4333-8444-555555555555",
      ),
    );
    expect(tokens.has("confidential-store.example")).toBe(true);
    expect(tokens.has("syntheticbrand")).toBe(true);
    expect(tokens.has("ab-########")).toBe(true);
    expect(tokens.has("11111111-2222-4333-8444-555555555555")).toBe(true);
    expect(tokens.has("confidential store")).toBe(true);

    // Optional SIEVE_EXTRA_FORBIDDEN_WORDS env augmentation
    const prev = process.env.SIEVE_EXTRA_FORBIDDEN_WORDS;
    process.env.SIEVE_EXTRA_FORBIDDEN_WORDS = "Acme Secret Token, private-codename";
    try {
      const envProblems = assertSanitizedText(
        "Mentions private-codename and Acme Secret Token in notes",
        "env-test",
      );
      expect(envProblems.filter((p) => p.includes("forbidden-token-digest:")).length).toBe(2);
    } finally {
      if (prev === undefined) delete process.env.SIEVE_EXTRA_FORBIDDEN_WORDS;
      else process.env.SIEVE_EXTRA_FORBIDDEN_WORDS = prev;
    }
  });

  it("verifies committed bundles/agent-commerce manifest SHA-256 and detects tampering", async () => {
    const verified = await verifyCaseStudyBundle(BUNDLE_DIR);
    expect(verified.problems).toEqual([]);
    expect(verified.ok).toBe(true);
    expect(verified.telemetry?.subject_label).toBe("US Custom Fine Jewelry D2C Platform");
    expect(verified.telemetry?.git.total_commits).toBeGreaterThanOrEqual(800);

    // Tamper copy in temp dir and verify SHA-256 mismatch is caught
    const tmp = await makeTempDir();
    await writeSanitizedBundle(tmp, verified.telemetry!, verified.milestones!);
    const telPath = path.join(tmp, "telemetry.json");
    const orig = await readFile(telPath, "utf8");
    await writeFile(telPath, orig.replace("US Custom Fine Jewelry", "Tampered Jewelry"), "utf8");

    const tamperedRes = await verifyCaseStudyBundle(tmp);
    expect(tamperedRes.ok).toBe(false);
    expect(tamperedRes.problems.some((p) => p.includes("SHA-256 mismatch"))).toBe(true);
  });
});
