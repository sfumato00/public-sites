import { spawnSync } from "node:child_process";
import { access, mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import YAML from "yaml";
import { discoverSites, type SiteDescriptor } from "../src/resolve-affected-sites.ts";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEPLOY_DIR = path.resolve(TEST_DIR, "..");
const REPO_ROOT = path.resolve(DEPLOY_DIR, "../..");
const WORKFLOWS_DIR = path.join(REPO_ROOT, ".github", "workflows");

const EXPECTED_WORKFLOWS = ["ci.yml", "cd-preview.yml", "cd-release.yml"] as const;

const DOC_PATHS = {
  runbook: path.join(REPO_ROOT, ".trellis", "spec", "guides", "cicd-github-actions.md"),
  guidesIndex: path.join(REPO_ROOT, ".trellis", "spec", "guides", "index.md"),
  readme: path.join(REPO_ROOT, "README.md"),
} as const;

interface WorkflowStep {
  id?: string;
  name?: string;
  uses?: string;
  if?: string | boolean;
  env?: Record<string, unknown>;
  with?: Record<string, unknown>;
  run?: string;
}

interface WorkflowConcurrency {
  group?: string;
  "cancel-in-progress"?: boolean | string;
}

interface WorkflowJob {
  name?: string;
  "runs-on"?: unknown;
  needs?: string | string[];
  if?: string | boolean;
  environment?: string | { name?: string; url?: string };
  permissions?: string | Record<string, string>;
  concurrency?: string | WorkflowConcurrency;
  env?: Record<string, unknown>;
  strategy?: {
    "fail-fast"?: boolean;
    matrix?: Record<string, unknown>;
  };
  steps?: WorkflowStep[];
}

interface WorkflowDocument {
  name?: unknown;
  on?: unknown;
  permissions?: unknown;
  concurrency?: string | WorkflowConcurrency;
  env?: Record<string, unknown>;
  jobs?: Record<string, WorkflowJob>;
}

interface LoadedWorkflow {
  fileName: string;
  filePath: string;
  raw: string;
  parsed: WorkflowDocument;
}

interface PackageJsonShape {
  name?: string;
  packageManager?: string;
  scripts?: Record<string, string>;
}

interface ExtractedPnpmScriptCall {
  workflow: string;
  jobId: string;
  stepName: string;
  stepIf: string;
  filter: string | null;
  scriptName: string;
  rawLine: string;
}

const HOST_ABSOLUTE_PATH_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: "Unix user-home absolute path", pattern: /(?:^|[^A-Za-z0-9_])\/(?:Users|home)\// },
  { label: "Windows drive absolute path", pattern: /(?:^|[\s"'(`])[A-Za-z]:\\/ },
];

const HARDCODED_SECRET_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: "GitHub classic/OAuth token prefix", pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{10,}\b/ },
  { label: "GitHub fine-grained PAT prefix", pattern: /\bgithub_pat_[A-Za-z0-9_]{10,}\b/ },
  { label: "AWS access key ID", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "Live API secret key prefix", pattern: /\bsk_live_[A-Za-z0-9]{10,}\b/ },
  { label: "PEM private key header", pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  {
    label: "Literal CLOUDFLARE_API_TOKEN assignment",
    pattern:
      /\bCLOUDFLARE_API_TOKEN\s*[:=]\s*["']?(?!\$\{\{\s*secrets\.CLOUDFLARE_API_TOKEN\s*\}\}|\$|<|\(|[\s"']*$)[A-Za-z0-9._-]{8,}/,
  },
];

const PNPM_BUILTINS = new Set([
  "add",
  "audit",
  "config",
  "create",
  "dlx",
  "env",
  "exec",
  "fetch",
  "i",
  "import",
  "init",
  "install",
  "link",
  "list",
  "ls",
  "outdated",
  "pack",
  "patch",
  "prune",
  "publish",
  "rebuild",
  "remove",
  "rm",
  "root",
  "setup",
  "store",
  "uninstall",
  "unlink",
  "up",
  "update",
  "version",
  "why",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeNeeds(needs: string | string[] | undefined): string[] {
  if (typeof needs === "string") return [needs];
  if (Array.isArray(needs)) return needs;
  return [];
}

function getEnvironmentName(env: WorkflowJob["environment"]): string | undefined {
  if (typeof env === "string") return env;
  if (isRecord(env) && typeof env.name === "string") return env.name;
  return undefined;
}

function getOnTriggers(onField: unknown): Record<string, unknown> {
  if (typeof onField === "string") {
    return { [onField]: {} };
  }
  if (Array.isArray(onField)) {
    const out: Record<string, unknown> = {};
    for (const item of onField) {
      if (typeof item === "string") out[item] = {};
    }
    return out;
  }
  if (isRecord(onField)) {
    return onField;
  }
  return {};
}

function tokenizeShellSegment(segment: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < segment.length; i += 1) {
    const ch = segment[i]!;
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else if (ch === "\\" && quote === '"' && i + 1 < segment.length) {
        i += 1;
        current += segment[i]!;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
      continue;
    }
    if (ch === "#") {
      break;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }

  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

function extractShellLinesExcludingHeredocs(script: string): string[] {
  const lines = script.split(/\r?\n/);
  const result: string[] = [];
  let activeHeredocDelimiter: string | null = null;

  for (const line of lines) {
    if (activeHeredocDelimiter !== null) {
      if (line.trim() === activeHeredocDelimiter) {
        activeHeredocDelimiter = null;
      }
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    result.push(trimmed);

    const heredocMatch = /<<-?\s*['"]?([A-Za-z_][A-Za-z0-9_]*)['"]?/.exec(trimmed);
    if (heredocMatch?.[1]) {
      activeHeredocDelimiter = heredocMatch[1];
    }
  }

  return result;
}

function extractPnpmScriptCalls(
  workflow: string,
  jobId: string,
  step: WorkflowStep,
): ExtractedPnpmScriptCall[] {
  if (typeof step.run !== "string") return [];
  const stepName = step.name ?? step.id ?? "(unnamed step)";
  const stepIf = typeof step.if === "string" ? step.if : "";
  const calls: ExtractedPnpmScriptCall[] = [];

  for (const line of extractShellLinesExcludingHeredocs(step.run)) {
    for (const segment of line.split(/\s*(?:&&|\|\||;|\|)\s*/)) {
      const tokens = tokenizeShellSegment(segment);
      if (tokens[0] !== "pnpm") continue;

      let filter: string | null = null;
      let idx = 1;
      while (idx < tokens.length) {
        const tok = tokens[idx]!;
        if (tok === "--filter" || tok === "-F") {
          filter = tokens[idx + 1] ?? null;
          idx += 2;
          continue;
        }
        if (tok.startsWith("--filter=")) {
          filter = tok.slice("--filter=".length);
          idx += 1;
          continue;
        }
        if (tok === "--dir" || tok === "-C") {
          idx += 2;
          continue;
        }
        if (tok.startsWith("--dir=")) {
          idx += 1;
          continue;
        }
        if (tok.startsWith("-")) {
          idx += 1;
          continue;
        }
        break;
      }

      const subcmd = tokens[idx];
      if (!subcmd || PNPM_BUILTINS.has(subcmd)) {
        continue;
      }

      const scriptName = subcmd === "run" ? tokens[idx + 1] : subcmd;
      if (!scriptName) continue;

      calls.push({
        workflow,
        jobId,
        stepName,
        stepIf,
        filter,
        scriptName,
        rawLine: line,
      });
    }
  }

  return calls;
}

function assertCleanText(label: string, content: string): void {
  for (const { label: patLabel, pattern } of HOST_ABSOLUTE_PATH_PATTERNS) {
    expect(content, `${label} must not contain ${patLabel}`).not.toMatch(pattern);
  }
  for (const { label: secretLabel, pattern } of HARDCODED_SECRET_PATTERNS) {
    expect(content, `${label} must not contain ${secretLabel}`).not.toMatch(pattern);
  }
}

let workflows: LoadedWorkflow[] = [];
let workflowsByName = new Map<string, LoadedWorkflow>();
let rootPkg: PackageJsonShape = {};
let pinnedPnpmVersion = "";
let workspaceScriptsByPkg = new Map<string, Record<string, string>>();
let discoveredSites: SiteDescriptor[] = [];
const tempDirs: string[] = [];

async function makeTempDir(prefix = "public-sites-wf-"): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

beforeAll(async () => {
  const rootPkgRaw = await readFile(path.join(REPO_ROOT, "package.json"), "utf8");
  rootPkg = JSON.parse(rootPkgRaw) as PackageJsonShape;

  const pmMatch = /^pnpm@([0-9]+\.[0-9]+\.[0-9]+)$/.exec(rootPkg.packageManager ?? "");
  if (!pmMatch?.[1]) {
    throw new Error(`Root package.json packageManager must pin pnpm@x.y.z, got '${rootPkg.packageManager ?? ""}'`);
  }
  pinnedPnpmVersion = pmMatch[1];

  const entries = await readdir(WORKFLOWS_DIR, { withFileTypes: true });
  const ymlFiles = entries
    .filter((entry) => entry.isFile() && /\.(?:yml|yaml)$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort();

  const loaded: LoadedWorkflow[] = [];
  for (const fileName of ymlFiles) {
    const filePath = path.join(WORKFLOWS_DIR, fileName);
    const raw = await readFile(filePath, "utf8");
    const doc = YAML.parseDocument(raw);
    expect(doc.errors, `${fileName} has YAML syntax errors`).toEqual([]);
    const parsed = doc.toJS() as WorkflowDocument;
    loaded.push({ fileName, filePath, raw, parsed });
  }
  workflows = loaded;
  workflowsByName = new Map(loaded.map((wf) => [wf.fileName, wf]));

  discoveredSites = await discoverSites(REPO_ROOT);

  for (const workspaceGroup of ["packages", "sites"]) {
    const groupDir = path.join(REPO_ROOT, workspaceGroup);
    const dirs = await readdir(groupDir, { withFileTypes: true });
    for (const dir of dirs) {
      if (!dir.isDirectory()) continue;
      const pkgPath = path.join(groupDir, dir.name, "package.json");
      try {
        const pkg = JSON.parse(await readFile(pkgPath, "utf8")) as PackageJsonShape;
        if (pkg.name) {
          workspaceScriptsByPkg.set(pkg.name, pkg.scripts ?? {});
        }
      } catch {
        // Ignore directories without package.json
      }
    }
  }
});

describe("GitHub Actions workflow global contracts", () => {
  it("contains all three required workflow files (ci.yml, cd-preview.yml, cd-release.yml)", () => {
    const names = workflows.map((wf) => wf.fileName);
    for (const expected of EXPECTED_WORKFLOWS) {
      expect(names, `Missing required workflow ${expected}`).toContain(expected);
    }
  });

  it("enforces valid schema, ubuntu-latest runners, pinned pnpm & Node 24, and least-privilege permissions on every workflow", () => {
    const ALLOWED_JOB_WRITE_SCOPES = new Set(["deployments", "pull-requests"]);

    for (const wf of workflows) {
      const { fileName, parsed } = wf;

      expect(typeof parsed.name, `${fileName}: name must be a non-empty string`).toBe("string");
      expect((parsed.name as string).trim().length, `${fileName}: name must not be empty`).toBeGreaterThan(0);
      expect(parsed.on, `${fileName}: missing 'on' trigger block`).toBeTruthy();

      expect(isRecord(parsed.permissions), `${fileName}: workflow-level permissions must be a mapping`).toBe(true);
      const topPerms = parsed.permissions as Record<string, unknown>;
      expect(topPerms.contents, `${fileName}: workflow-level permissions.contents must be 'read'`).toBe("read");
      for (const [scope, level] of Object.entries(topPerms)) {
        expect(level, `${fileName}: workflow-level permission '${scope}' must not grant write`).not.toBe("write");
        expect(level, `${fileName}: workflow-level permission must not be write-all`).not.toBe("write-all");
      }

      expect(isRecord(parsed.jobs), `${fileName}: missing jobs block`).toBe(true);
      const jobs = parsed.jobs as Record<string, WorkflowJob>;
      const jobEntries = Object.entries(jobs);
      expect(jobEntries.length, `${fileName}: must define at least one job`).toBeGreaterThan(0);

      let pnpmSetupSteps = 0;
      let nodeSetupSteps = 0;

      for (const [jobId, job] of jobEntries) {
        expect(job["runs-on"], `${fileName}:${jobId} must use runs-on: ubuntu-latest`).toBe("ubuntu-latest");

        if (job.permissions !== undefined) {
          expect(
            isRecord(job.permissions),
            `${fileName}:${jobId} job permissions must be an explicit mapping (never write-all)`,
          ).toBe(true);
          const jobPerms = job.permissions as Record<string, string>;
          expect(jobPerms.contents, `${fileName}:${jobId} must keep contents: read`).toBe("read");
          for (const [scope, level] of Object.entries(jobPerms)) {
            if (level === "write") {
              expect(
                ALLOWED_JOB_WRITE_SCOPES.has(scope),
                `${fileName}:${jobId} grants disallowed write scope '${scope}'`,
              ).toBe(true);
            }
            expect(level).not.toBe("write-all");
          }
        }

        const checkEnvBlock = (env: Record<string, unknown> | undefined, loc: string) => {
          if (!env) return;
          if ("CLOUDFLARE_API_TOKEN" in env) {
            expect(
              String(env.CLOUDFLARE_API_TOKEN),
              `${loc}: CLOUDFLARE_API_TOKEN must come exclusively from secrets.CLOUDFLARE_API_TOKEN`,
            ).toMatch(/^\$\{\{\s*secrets\.CLOUDFLARE_API_TOKEN\s*\}\}$/);
          }
        };

        checkEnvBlock(parsed.env, `${fileName}:workflow.env`);
        checkEnvBlock(job.env, `${fileName}:${jobId}.env`);

        for (const step of job.steps ?? []) {
          checkEnvBlock(step.env, `${fileName}:${jobId}:${step.name ?? "step"}.env`);

          if (typeof step.uses === "string" && step.uses.startsWith("pnpm/action-setup@")) {
            pnpmSetupSteps += 1;
            const version = step.with?.version;
            expect(
              String(version ?? ""),
              `${fileName}:${jobId} pnpm/action-setup must pin version ${pinnedPnpmVersion} matching root packageManager`,
            ).toBe(pinnedPnpmVersion);
          }

          if (typeof step.uses === "string" && step.uses.startsWith("actions/setup-node@")) {
            nodeSetupSteps += 1;
            const nodeVersion = step.with?.["node-version"];
            expect(
              String(nodeVersion ?? ""),
              `${fileName}:${jobId} actions/setup-node must pin node-version 24`,
            ).toBe("24");
            expect(
              step.with?.cache,
              `${fileName}:${jobId} actions/setup-node must enable cache: 'pnpm'`,
            ).toBe("pnpm");
          }
        }
      }

      expect(pnpmSetupSteps, `${fileName}: expected pnpm/action-setup step`).toBeGreaterThan(0);
      expect(nodeSetupSteps, `${fileName}: expected actions/setup-node step`).toBeGreaterThan(0);
    }
  });

  it("forbids wrangler, pull_request_target, hardcoded secrets, host-absolute paths, and inline expression injection", () => {
    for (const wf of workflows) {
      const { fileName, raw, parsed } = wf;

      expect(raw, `${fileName} must not reference wrangler`).not.toMatch(/wrangler/i);
      expect(raw, `${fileName} must never use pull_request_target`).not.toMatch(/pull_request_target/i);
      expect(raw, `${fileName} must not use write-all permissions`).not.toMatch(/write-all/i);

      const triggers = getOnTriggers(parsed.on);
      expect("pull_request_target" in triggers, `${fileName} trigger must not include pull_request_target`).toBe(false);

      assertCleanText(fileName, raw);

      for (const [jobId, job] of Object.entries(parsed.jobs ?? {})) {
        for (const step of job.steps ?? []) {
          const stepLabel = `${fileName}:${jobId}:${step.name ?? step.id ?? "step"}`;
          if (typeof step.run === "string") {
            expect(
              step.run,
              `${stepLabel}: unsafe GitHub expression interpolation inside run: block; pass via env: instead`,
            ).not.toMatch(/\$\{\{[\s\S]*?\}\}/);
          }
          if (
            typeof step.uses === "string" &&
            step.uses.startsWith("actions/github-script@") &&
            typeof step.with?.script === "string"
          ) {
            expect(
              step.with.script,
              `${stepLabel}: unsafe GitHub expression interpolation inside github-script script: block; pass via env: instead`,
            ).not.toMatch(/\$\{\{[\s\S]*?\}\}/);
          }
        }
      }
    }
  });

  it("verifies every pnpm script and deploy helper file referenced in workflow run steps exists", async () => {
    expect(discoveredSites.length).toBeGreaterThan(0);
    const allCalls: ExtractedPnpmScriptCall[] = [];
    const referencedDeployPaths = new Set<string>();

    for (const wf of workflows) {
      for (const [jobId, job] of Object.entries(wf.parsed.jobs ?? {})) {
        for (const step of job.steps ?? []) {
          allCalls.push(...extractPnpmScriptCalls(wf.fileName, jobId, step));

          if (typeof step.run === "string") {
            for (const match of step.run.matchAll(/\b(packages\/deploy\/[A-Za-z0-9._/-]+\.(?:ts|sh))\b/g)) {
              if (match[1]) referencedDeployPaths.add(match[1]);
            }
          }
        }
      }
    }

    expect(allCalls.length, "Expected to extract pnpm script references across workflows").toBeGreaterThanOrEqual(15);
    expect(referencedDeployPaths.size, "Expected to extract packages/deploy script references").toBeGreaterThan(0);

    const extractedNames = new Set(allCalls.map((call) => call.scriptName));
    for (const expectedScript of [
      "typecheck",
      "test",
      "test:e2e",
      "verify:determinism",
      "build",
      "check",
      "build:release",
      "check:release",
      "screens:smoke",
      "screens",
      "deck:pdf",
    ]) {
      expect(extractedNames, `Expected workflow pnpm extractor to verify '${expectedScript}'`).toContain(
        expectedScript,
      );
    }

    for (const relPath of referencedDeployPaths) {
      await expect(access(path.join(REPO_ROOT, relPath)), `Missing referenced file ${relPath}`).resolves.toBeUndefined();
    }

    const rootScripts = rootPkg.scripts ?? {};

    for (const call of allCalls) {
      const ctx = `${call.workflow}:${call.jobId}:${call.stepName} -> '${call.rawLine}'`;

      if (call.filter === null) {
        expect(
          typeof rootScripts[call.scriptName] === "string" && rootScripts[call.scriptName]!.trim().length > 0,
          `${ctx}: root package.json is missing script '${call.scriptName}'`,
        ).toBe(true);
        continue;
      }

      if (call.filter.includes("${SITE_ID}") || call.filter.includes("$SITE_ID")) {
        let targetSites: SiteDescriptor[];
        if (call.stepIf.includes("hasScreensSmoke == true")) {
          targetSites = discoveredSites.filter((site) => site.hasScreensSmoke);
        } else if (call.stepIf.includes("hasScreensSmoke != true")) {
          targetSites = discoveredSites.filter((site) => !site.hasScreensSmoke);
        } else if (call.stepIf.includes("hasDeckPdf == true")) {
          targetSites = discoveredSites.filter((site) => site.hasDeckPdf);
        } else if (
          call.stepIf.includes("releaseReady == true") ||
          call.scriptName === "build:release" ||
          call.scriptName === "check:release"
        ) {
          targetSites = discoveredSites.filter((site) => site.releaseReady);
        } else {
          targetSites = discoveredSites;
        }

        expect(targetSites.length, `${ctx}: no matching discovered sites for script '${call.scriptName}'`).toBeGreaterThan(0);

        for (const site of targetSites) {
          const siteScripts = workspaceScriptsByPkg.get(site.packageName);
          expect(siteScripts, `${ctx}: missing workspace package.json for ${site.packageName}`).toBeDefined();
          expect(
            typeof siteScripts?.[call.scriptName] === "string" && siteScripts[call.scriptName]!.trim().length > 0,
            `${ctx}: ${site.packageName} is missing script '${call.scriptName}'`,
          ).toBe(true);
        }
        continue;
      }

      const pkgScripts = workspaceScriptsByPkg.get(call.filter);
      expect(pkgScripts, `${ctx}: unknown pnpm --filter target '${call.filter}'`).toBeDefined();
      expect(
        typeof pkgScripts?.[call.scriptName] === "string" && pkgScripts[call.scriptName]!.trim().length > 0,
        `${ctx}: package '${call.filter}' is missing script '${call.scriptName}'`,
      ).toBe(true);
    }
  });
});

describe("ci.yml workflow contract", () => {
  it("defines foundation, verify-site, and ci-gate with Playwright cache, bash -n checks, and fail-closed gating", () => {
    const wf = workflowsByName.get("ci.yml");
    expect(wf).toBeDefined();
    const { parsed, raw } = wf!;

    const triggers = getOnTriggers(parsed.on);
    expect("push" in triggers).toBe(true);
    expect("pull_request" in triggers).toBe(true);
    expect(isRecord(parsed.concurrency), "ci.yml must define concurrency").toBe(true);
    expect((parsed.concurrency as WorkflowConcurrency)["cancel-in-progress"]).toBe(true);

    const jobs = parsed.jobs ?? {};
    expect(Object.keys(jobs)).toEqual(expect.arrayContaining(["foundation", "verify-site", "ci-gate"]));

    const foundation = jobs.foundation!;
    const verifySite = jobs["verify-site"]!;
    const ciGate = jobs["ci-gate"]!;

    expect(String(ciGate.if ?? "").replace(/\s+/g, "")).toMatch(/^(?:\$\{\{)?always\(\)(?:\}\})?$/);
    expect(normalizeNeeds(ciGate.needs)).toEqual(expect.arrayContaining(["foundation", "verify-site"]));
    const ciGateRunText = (ciGate.steps ?? []).map((s) => s.run ?? "").join("\n");
    expect(ciGateRunText).toContain("FOUNDATION_RESULT");
    expect(ciGateRunText).toContain("VERIFY_SITE_RESULT");
    expect(ciGateRunText).toContain("exit 1");

    for (const [name, job] of [
      ["foundation", foundation],
      ["verify-site", verifySite],
    ] as const) {
      const pwCacheStep = (job.steps ?? []).find(
        (step) =>
          typeof step.uses === "string" &&
          step.uses.startsWith("actions/cache@") &&
          String(step.with?.path ?? "").includes("~/.cache/ms-playwright"),
      );
      expect(pwCacheStep, `ci.yml:${name} must cache ~/.cache/ms-playwright`).toBeDefined();
      expect(
        String(pwCacheStep?.with?.key ?? ""),
        `ci.yml:${name} Playwright cache key must hash pnpm-lock.yaml`,
      ).toContain("pnpm-lock.yaml");
    }

    const foundationRunText = (foundation.steps ?? [])
      .map((s) => s.run ?? "")
      .join("\n");
    expect(foundationRunText).toMatch(/bash\s+-n\b.*packages\/deploy\/deploy\.sh/);
    expect(foundationRunText).toContain("packages/deploy/setup-resend-dns.sh");
    expect(foundationRunText).toContain("packages/deploy/src/resolve-affected-sites.ts");

    expect(verifySite.strategy?.["fail-fast"]).toBe(false);
    expect(String(verifySite.strategy?.matrix?.site ?? "")).toContain("needs.foundation.outputs.matrix");

    const verifyRunText = (verifySite.steps ?? [])
      .map((s) => s.run ?? "")
      .join("\n");
    expect(verifyRunText).toContain("verify:determinism");
    expect(verifyRunText).toContain("build:release");
    expect(verifyRunText).toContain("check:release");
    expect(verifyRunText).toContain("screens:smoke");
    expect(verifyRunText).toContain("deck:pdf");

    const failureUpload = (verifySite.steps ?? []).find(
      (step) =>
        typeof step.uses === "string" &&
        step.uses.startsWith("actions/upload-artifact@") &&
        String(step.if ?? "").includes("failure()"),
    );
    expect(failureUpload, "ci.yml:verify-site must upload failure screenshots").toBeDefined();
    expect(raw).not.toContain("secrets.CLOUDFLARE_API_TOKEN");
  });
});

describe("cd-preview.yml workflow contract", () => {
  it("enforces pull_request trigger, same-repo fork guard on every job, preview environment, live smoke, and secret-isolated sticky comment", () => {
    const wf = workflowsByName.get("cd-preview.yml");
    expect(wf).toBeDefined();
    const { parsed } = wf!;

    const triggers = getOnTriggers(parsed.on);
    expect("pull_request" in triggers).toBe(true);
    expect("pull_request_target" in triggers).toBe(false);
    expect(isRecord(parsed.concurrency), "cd-preview.yml must define per-PR concurrency").toBe(true);
    const previewConcurrency = parsed.concurrency as WorkflowConcurrency;
    expect(previewConcurrency["cancel-in-progress"]).toBe(true);
    expect(String(previewConcurrency.group ?? "")).toContain("github.event.pull_request.number");

    const jobs = parsed.jobs ?? {};
    const jobEntries = Object.entries(jobs);
    expect(jobEntries.length).toBeGreaterThanOrEqual(3);

    const FORK_GUARD = "github.event.pull_request.head.repo.full_name == github.repository";
    for (const [jobId, job] of jobEntries) {
      expect(
        String(job.if ?? ""),
        `cd-preview.yml:${jobId} must enforce same-repo fork guard`,
      ).toContain(FORK_GUARD);
    }

    const detectJob = jobs["detect-affected"];
    expect(detectJob, "cd-preview.yml must define detect-affected job").toBeDefined();
    const detectRunText = (detectJob?.steps ?? []).map((s) => s.run ?? "").join("\n");
    expect(detectRunText).toContain("packages/deploy/src/resolve-affected-sites.ts");
    expect(
      detectRunText,
      "cd-preview.yml:detect-affected must pass --merge-base for three-dot PR diff isolation",
    ).toContain("--merge-base");

    const deployJob = jobs["deploy-preview"];
    expect(deployJob, "cd-preview.yml must define deploy-preview job").toBeDefined();
    expect(getEnvironmentName(deployJob?.environment)).toBe("preview");

    const deployPerms = isRecord(deployJob?.permissions) ? deployJob.permissions : {};
    expect(deployPerms["pull-requests"]).not.toBe("write");

    const deploySteps = deployJob?.steps ?? [];
    const deployStepIdx = deploySteps.findIndex((s) => (s.run ?? "").includes("packages/deploy/deploy.sh"));
    const smokeStepIdx = deploySteps.findIndex((s) =>
      (s.run ?? "").includes("packages/deploy/src/smoke-live.ts"),
    );
    expect(deployStepIdx, "deploy-preview must run packages/deploy/deploy.sh").toBeGreaterThanOrEqual(0);
    expect(smokeStepIdx, "deploy-preview must run smoke-live.ts after deploy.sh").toBeGreaterThan(
      deployStepIdx,
    );
    expect(deploySteps[deployStepIdx]?.run ?? "").toContain("preview");
    expect(
      deploySteps[deployStepIdx]?.run ?? "",
      "deploy-preview must parse cf output via shared parse-cf-output.ts helper",
    ).toContain("packages/deploy/src/parse-cf-output.ts");
    expect(deploySteps[smokeStepIdx]?.run ?? "").toContain("--mode preview");

    const commentJobEntry = jobEntries.find(([, job]) => {
      const perms = isRecord(job.permissions) ? job.permissions : {};
      return perms["pull-requests"] === "write";
    });
    expect(commentJobEntry, "cd-preview.yml must define a dedicated job with pull-requests: write").toBeDefined();
    const [commentJobId, commentJob] = commentJobEntry!;
    expect(commentJobId).not.toBe("deploy-preview");
    expect(getEnvironmentName(commentJob.environment)).toBeUndefined();
    expect(normalizeNeeds(commentJob.needs)).toEqual(
      expect.arrayContaining(["detect-affected", "deploy-preview"]),
    );

    const serializedCommentJob = JSON.stringify(commentJob);
    expect(
      serializedCommentJob,
      `cd-preview.yml:${commentJobId} must never receive CLOUDFLARE_API_TOKEN`,
    ).not.toContain("CLOUDFLARE_API_TOKEN");
    expect(
      serializedCommentJob,
      `cd-preview.yml:${commentJobId} must not reference secrets.*`,
    ).not.toContain("secrets.");
    expect(serializedCommentJob).toContain("<!-- public-sites-preview -->");
    expect(serializedCommentJob).toContain("listComments");
    expect(serializedCommentJob).toContain("updateComment");
    expect(serializedCommentJob).toContain("createComment");
    expect(serializedCommentJob).toContain("&amp;");
    expect(serializedCommentJob).toContain("&lt;");
    expect(serializedCommentJob).toContain("&gt;");
    expect(serializedCommentJob).toContain("%29");
    expect(serializedCommentJob).toContain("%28");
    expect(serializedCommentJob).toContain("%20");
  });

  it("escapes GFM/HTML hazards and encodes Markdown link targets in comment-preview runtime output", async () => {
    const wf = workflowsByName.get("cd-preview.yml")!;
    const commentStep = (wf.parsed.jobs?.["comment-preview"]?.steps ?? []).find(
      (step) => typeof step.uses === "string" && step.uses.startsWith("actions/github-script@"),
    );
    const script = String(commentStep?.with?.script ?? "");
    expect(script.length).toBeGreaterThan(0);

    const tmp = await makeTempDir("public-sites-comment-escape-");
    const receiptsDir = path.join(tmp, "receipts");
    const summaryPath = path.join(tmp, "summary.md");
    await mkdir(receiptsDir, { recursive: true });
    await writeFile(
      path.join(receiptsDir, "preview-receipt-sieve-tech.json"),
      JSON.stringify({
        site: "sieve-tech",
        previewUrl: "https://pr-12-sieve-tech-site.sieve-acct.workers.dev/a(b)c d",
        versionId: "22222222-2222-4222-8222-222222222222",
        sha: "abcdef1234567890",
        status: "smoke-failed",
        smoke: {
          ok: false,
          status: 200,
          outcome: "failed",
          failures: [
            "expected X-Content-Type-Options: nosniff, got '<missing>'",
            "evil `backtick` | pipe & <script>alert(1)</script>\nnewline",
          ],
        },
      }),
    );

    let createdBody = "";
    const prevEnv = {
      AFFECTED_MATRIX: process.env.AFFECTED_MATRIX,
      DEPLOY_RESULT: process.env.DEPLOY_RESULT,
      PR_HEAD_SHA: process.env.PR_HEAD_SHA,
      RECEIPTS_DIR: process.env.RECEIPTS_DIR,
      GITHUB_STEP_SUMMARY: process.env.GITHUB_STEP_SUMMARY,
    };

    try {
      process.env.AFFECTED_MATRIX = JSON.stringify([{ id: "sieve-tech" }]);
      process.env.DEPLOY_RESULT = "failure";
      process.env.PR_HEAD_SHA = "abcdef1234567890";
      process.env.RECEIPTS_DIR = receiptsDir;
      process.env.GITHUB_STEP_SUMMARY = summaryPath;

      const runner = new Function(
        "require",
        "github",
        "context",
        "core",
        `return (async () => {\n${script}\n})();`,
      ) as (
        req: NodeRequire,
        gh: unknown,
        ctx: unknown,
        core: unknown,
      ) => Promise<void>;

      const { createRequire } = await import("node:module");
      const req = createRequire(import.meta.url);
      await runner(
        req,
        {
          paginate: async () => [],
          rest: {
            issues: {
              listComments: () => {},
              updateComment: async () => {},
              createComment: async (args: { body: string }) => {
                createdBody = args.body;
                return { data: { id: 1 } };
              },
            },
          },
        },
        {
          sha: "abcdef1234567890",
          serverUrl: "https://github.com",
          runId: 123,
          repo: { owner: "org", repo: "public-sites" },
          issue: { number: 12 },
        },
        { info: () => {}, warning: () => {} },
      );
    } finally {
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }

    expect(createdBody).toContain("&lt;missing&gt;");
    expect(createdBody).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(createdBody).toContain("&amp;");
    expect(createdBody).toContain("\\`backtick\\`");
    expect(createdBody).toContain("\\| pipe");
    expect(createdBody).toContain("/a%28b%29c%20d)");
    expect(createdBody).not.toContain("<missing>");
    expect(createdBody).not.toContain("<script>");
  });
});

describe("cd-release.yml workflow contract", () => {
  it("enforces main push & workflow_dispatch inputs, production environment, non-cancelling concurrency, pre/post gates, isolation probes, and step summary", () => {
    const wf = workflowsByName.get("cd-release.yml");
    expect(wf).toBeDefined();
    const { parsed } = wf!;

    const triggers = getOnTriggers(parsed.on);
    expect("push" in triggers).toBe(true);
    const pushTrigger = triggers.push as { branches?: string[] } | undefined;
    expect(pushTrigger?.branches).toContain("main");

    expect("workflow_dispatch" in triggers).toBe(true);
    const dispatch = triggers.workflow_dispatch as {
      inputs?: Record<string, { options?: string[]; type?: string }>;
    };
    expect(dispatch.inputs?.site).toBeDefined();
    expect(dispatch.inputs?.mode).toBeDefined();
    expect(dispatch.inputs?.mode?.options).toEqual(expect.arrayContaining(["dry-run", "preview", "release"]));
    expect(dispatch.inputs?.site?.options).toEqual(expect.arrayContaining(["auto", "all"]));
    for (const site of discoveredSites.filter((s) => s.releaseReady)) {
      expect(dispatch.inputs?.site?.options).toContain(site.id);
    }

    const planRunText = (parsed.jobs?.["plan-release"]?.steps ?? [])
      .map((s) => s.run ?? "")
      .join("\n");
    expect(planRunText).toContain("packages/deploy/src/resolve-affected-sites.ts");
    expect(
      planRunText,
      "cd-release.yml:plan-release must keep two-dot diff on main pushes (no --merge-base)",
    ).not.toContain("--merge-base");

    const releaseJob = parsed.jobs?.["release-site"];
    expect(releaseJob, "cd-release.yml must define release-site job").toBeDefined();
    expect(getEnvironmentName(releaseJob?.environment)).toBe("production");

    expect(isRecord(releaseJob?.concurrency), "release-site must configure per-site concurrency").toBe(true);
    const concurrency = releaseJob?.concurrency as WorkflowConcurrency;
    expect(concurrency["cancel-in-progress"]).toBe(false);
    expect(String(concurrency.group ?? "")).toContain("matrix.site.id");

    const releaseSteps = releaseJob?.steps ?? [];
    const preDeployIdx = releaseSteps.findIndex(
      (s) =>
        (s.run ?? "").includes("verify:determinism") &&
        (s.run ?? "").includes("build:release") &&
        (s.run ?? "").includes("check:release"),
    );
    const deployIdx = releaseSteps.findIndex((s) => (s.run ?? "").includes("packages/deploy/deploy.sh"));
    const smokeIdx = releaseSteps.findIndex((s) =>
      (s.run ?? "").includes("packages/deploy/src/smoke-live.ts"),
    );
    const summaryIdx = releaseSteps.findIndex((s) => (s.run ?? "").includes("GITHUB_STEP_SUMMARY"));

    expect(preDeployIdx, "release-site must run pre-deploy determinism + build:release + check:release").toBeGreaterThanOrEqual(0);
    expect(deployIdx, "release-site must run deploy.sh after pre-deploy verification").toBeGreaterThan(
      preDeployIdx,
    );
    expect(
      releaseSteps[deployIdx]?.run ?? "",
      "release-site must parse cf output via shared parse-cf-output.ts helper",
    ).toContain("packages/deploy/src/parse-cf-output.ts");
    expect(smokeIdx, "release-site must run smoke-live.ts after deploy.sh").toBeGreaterThan(deployIdx);
    expect(summaryIdx, "release-site must write $GITHUB_STEP_SUMMARY after smoke verification").toBeGreaterThan(
      smokeIdx,
    );
    expect(releaseSteps[smokeIdx]?.run ?? "").toContain("allReleaseSites");
    expect(releaseSteps[smokeIdx]?.run ?? "").toContain("siblings");

    const summaryScript = releaseSteps[summaryIdx]?.run ?? "";
    expect(summaryScript).toContain("&amp;");
    expect(summaryScript).toContain("&lt;");
    expect(summaryScript).toContain("&gt;");
    expect(summaryScript).toContain("%29");
    expect(summaryScript).toContain("%28");
    expect(summaryScript).toContain("%20");
    expect(summaryScript).not.toContain("`${r.location}`");
    expect(summaryScript).not.toContain("${r.failures.join");
  });

  it("escapes GFM/HTML in cd-release.yml deployment receipt summary (including r.location, r.failures, and link URLs)", async () => {
    const wf = workflowsByName.get("cd-release.yml")!;
    const summaryStep = (wf.parsed.jobs?.["release-site"]?.steps ?? []).find((step) =>
      (step.run ?? "").includes("GITHUB_STEP_SUMMARY"),
    );
    const runScript = String(summaryStep?.run ?? "");
    expect(runScript.length).toBeGreaterThan(0);

    const tmp = await makeTempDir("public-sites-release-summary-");
    const summaryPath = path.join(tmp, "summary.md");
    await writeFile(
      path.join(tmp, "smoke-report-sieve-tech.json"),
      JSON.stringify({
        mode: "release",
        skipped: false,
        primary: {
          ok: false,
          url: "https://sieve-tech.com/path(1) 2",
          receipt: {
            status: 302,
            outcome: "failed",
            attempts: 3,
            location: "https://evil.test/`breakout`|<img src=x>&x\nsecond",
            failures: [
              "expected X-Robots-Tag containing 'noindex', got '<missing>'",
              "redirect target `<script>bad()</script>` | pipe",
            ],
          },
        },
        siblings: [
          {
            id: "sieve-banking",
            ok: true,
            url: "https://banking.sieve-tech.com/check(a) b",
            receipt: { status: 302, outcome: "access-gate-302" },
          },
        ],
      }),
    );

    const proc = spawnSync("bash", ["-c", runScript], {
      cwd: REPO_ROOT,
      encoding: "utf8",
      env: {
        ...process.env,
        RUNNER_TEMP: tmp,
        GITHUB_STEP_SUMMARY: summaryPath,
        SITE_ID: "sieve-tech",
        SITE_URL: "https://sieve-tech.com/path(1) 2",
        DEPLOY_MODE: "release",
        COMMIT_SHA: "0123456789abcdef",
        VERSION_ID: "33333333-3333-4333-8333-333333333333",
        DEPLOYED_URL: "",
        DEPLOY_OUTCOME: "success",
        SMOKE_OUTCOME: "failure",
      },
    });
    expect(proc.status, proc.stderr).toBe(0);

    const rendered = await readFile(summaryPath, "utf8");
    expect(rendered).toContain("&lt;missing&gt;");
    expect(rendered).toContain("&lt;img src=x&gt;&amp;x");
    expect(rendered).toContain("&lt;script&gt;bad()&lt;/script&gt;");
    expect(rendered).toContain("\\`breakout\\`\\|");
    expect(rendered).toContain("https://sieve-tech.com/path%281%29%202)");
    expect(rendered).toContain("https://banking.sieve-tech.com/check%28a%29%20b)");
    expect(rendered).not.toContain("<missing>");
    expect(rendered).not.toContain("<img");
    expect(rendered).not.toContain("<script>");
  });
});

describe("CI/CD documentation contracts & hygiene", () => {
  it("verifies hygiene detectors reject synthetic host-absolute paths and hardcoded tokens", () => {
    const syntheticUnixPath = ["/", "Users", "/dev/repo"].join("");
    const syntheticLinuxPath = ["/", "home", "/runner/repo"].join("");
    const syntheticWinPath = ["C", ":", "\\", "Users\\dev"].join("");
    const syntheticCfToken = ["CLOUDFLARE_API_TOKEN", "=", "cf_literal_token_123456"].join("");
    const syntheticGhToken = ["ghp", "_", "AbCdEfGhIjKlMnOpQrSt"].join("");

    expect(() => assertCleanText("synthetic", syntheticUnixPath)).toThrow();
    expect(() => assertCleanText("synthetic", syntheticLinuxPath)).toThrow();
    expect(() => assertCleanText("synthetic", syntheticWinPath)).toThrow();
    expect(() => assertCleanText("synthetic", syntheticCfToken)).toThrow();
    expect(() => assertCleanText("synthetic", syntheticGhToken)).toThrow();
  });

  it("verifies runbook, guides index, and README exist, cross-link cleanly, and contain zero host-absolute paths or hardcoded secrets", async () => {
    const [runbook, guidesIndex, readme] = await Promise.all([
      readFile(DOC_PATHS.runbook, "utf8"),
      readFile(DOC_PATHS.guidesIndex, "utf8"),
      readFile(DOC_PATHS.readme, "utf8"),
    ]);

    for (const [label, content] of [
      [".trellis/spec/guides/cicd-github-actions.md", runbook],
      [".trellis/spec/guides/index.md", guidesIndex],
      ["README.md", readme],
    ] as const) {
      expect(content.trim().length, `${label} must not be empty`).toBeGreaterThan(0);
      assertCleanText(label, content);
    }

    expect(guidesIndex).toContain("cicd-github-actions.md");
    expect(readme).toContain(".trellis/spec/guides/cicd-github-actions.md");
    expect(readme).toContain("ci-gate");
    expect(readme).toContain("CLOUDFLARE_API_TOKEN");
    expect(readme).toContain("tests/website-taste-transfer/");
    expect(readme.toLowerCase()).toContain("rollback");

    expect(runbook).toContain("ci.yml");
    expect(runbook).toContain("cd-preview.yml");
    expect(runbook).toContain("cd-release.yml");
    expect(runbook).toContain("preview");
    expect(runbook).toContain("production");
    expect(runbook).toContain("CLOUDFLARE_API_TOKEN");
    expect(runbook).toContain("Workers Scripts: Edit");
    expect(runbook).toContain("Workers Routes: Edit");
    expect(runbook).toContain("ci-gate");
    expect(runbook).toContain("tests/website-taste-transfer/");
    expect(runbook.toLowerCase()).toContain("rollback");
  });
});
