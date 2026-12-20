#!/usr/bin/env node
/**
 * Deterministic Tooling, Provider CLI, Index Parity & 4-Client Readiness Doctor (`pnpm doctor:tools`).
 *
 * Strictly read-only — never mutates configs, never reads credential files, and never emits tokens.
 *
 * Usage:
 *   node scripts/doctor-tools.ts [--json] [--ci] [--strict] [--clients] [--check-auth] [--root <dir>]
 */

import { spawnSync } from "node:child_process";
import { access, readdir, readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type CheckSeverity = "pass" | "warn" | "fail" | "skip";

export interface CheckResult {
  id: string;
  category: "cli" | "guardrail" | "index" | "client" | "auth";
  status: CheckSeverity;
  summary: string;
  detail?: string;
}

export interface Semver {
  major: number;
  minor: number;
  patch: number;
}

export interface CommandRunResult {
  status: number | null;
  stdout: string;
  stderr: string;
  errorCode?: string;
}

export type CommandRunner = (cmd: string, args: readonly string[], cwd: string) => CommandRunResult;

export interface ToolSpec {
  id: string;
  scope: "ci" | "host";
  bin: string;
  localBinRelPath?: string;
  versionArgs: readonly string[];
  minVersion?: Semver;
  ciNodeMajor?: number;
  installHint: string;
}

export interface ClientAuditReport {
  client: "antigravity" | "claude-code" | "codex" | "dsh";
  checks: CheckResult[];
}

export interface DoctorReport {
  ok: boolean;
  mode: "ci" | "host";
  strict: boolean;
  counts: {
    pass: number;
    warn: number;
    fail: number;
    skip: number;
  };
  checks: CheckResult[];
}

export interface RunDoctorOptions {
  repoRoot: string;
  homeDir?: string;
  ci?: boolean;
  strict?: boolean;
  clients?: boolean;
  checkAuth?: boolean;
  runner?: CommandRunner;
}

const HOST_ABS_PATH_RX =
  /(?:^|[^A-Za-z0-9_])(?:\/Users\/[A-Za-z0-9._-]+\/|\/home\/[A-Za-z0-9._-]+\/|[A-Za-z]:[\\/]Users[\\/][A-Za-z0-9._-]+[\\/])/; // oss-audit: allow-regex

const BANNED_MCP_SERVERS: ReadonlySet<string> = new Set([
  "rea",
  "stitch",
  "gdocs",
  "stripe",
  "terraform",
  "shopify",
  "slack",
  "figma",
  "linear",
  "notion",
  "asana",
  "atlassian",
  "intercom",
  "gmail",
  "googlecalendar",
]);

export const TOOL_SPECS: readonly ToolSpec[] = [
  {
    id: "node",
    scope: "ci",
    bin: "node",
    versionArgs: ["--version"],
    minVersion: { major: 24, minor: 0, patch: 0 },
    ciNodeMajor: 24,
    installHint: "Install Node.js 24+ (CI pins Node 24).",
  },
  {
    id: "pnpm",
    scope: "ci",
    bin: "pnpm",
    versionArgs: ["--version"],
    minVersion: { major: 11, minor: 0, patch: 0 },
    installHint: "Install pnpm 11.22.0 via corepack or pnpm self-update.",
  },
  {
    id: "cf",
    scope: "ci",
    bin: "cf",
    localBinRelPath: "node_modules/.bin/cf",
    versionArgs: ["--version"],
    minVersion: { major: 1, minor: 2, patch: 0 },
    installHint: "Run pnpm install (devDependency cf ^1.2.0) or npm install -g cf@latest.",
  },
  {
    id: "playwright",
    scope: "ci",
    bin: "playwright",
    localBinRelPath: "node_modules/.bin/playwright",
    versionArgs: ["--version"],
    minVersion: { major: 1, minor: 50, patch: 0 },
    installHint: "Run pnpm install && pnpm exec playwright install chromium.",
  },
  {
    id: "bash",
    scope: "ci",
    bin: "bash",
    versionArgs: ["--version"],
    installHint: "Install GNU Bash.",
  },
  {
    id: "curl",
    scope: "ci",
    bin: "curl",
    versionArgs: ["--version"],
    installHint: "Install curl.",
  },
  {
    id: "ph",
    scope: "host",
    bin: "ph",
    versionArgs: ["--version"],
    minVersion: { major: 0, minor: 2, patch: 0 },
    installHint: "Install or sync Personal Harness (`ph`).",
  },
  {
    id: "gh",
    scope: "host",
    bin: "gh",
    versionArgs: ["--version"],
    minVersion: { major: 2, minor: 50, patch: 0 },
    installHint: "brew install gh && gh auth login",
  },
  {
    id: "resend",
    scope: "host",
    bin: "resend",
    versionArgs: ["--version"],
    installHint: "brew install resend/cli/resend (or npm install -g resend-cli)",
  },
  {
    id: "actionlint",
    scope: "host",
    bin: "actionlint",
    versionArgs: ["-version"],
    installHint: "brew install actionlint",
  },
  {
    id: "shellcheck",
    scope: "host",
    bin: "shellcheck",
    versionArgs: ["--version"],
    installHint: "brew install shellcheck",
  },
  {
    id: "jq",
    scope: "host",
    bin: "jq",
    versionArgs: ["--version"],
    installHint: "brew install jq",
  },
  {
    id: "yq",
    scope: "host",
    bin: "yq",
    versionArgs: ["--version"],
    installHint: "brew install yq",
  },
  {
    id: "dig",
    scope: "host",
    bin: "dig",
    versionArgs: ["-v"],
    installHint: "Install bind/dig DNS utilities.",
  },
  {
    id: "openssl",
    scope: "host",
    bin: "openssl",
    versionArgs: ["version"],
    installHint: "brew install openssl",
  },
  {
    id: "rg",
    scope: "host",
    bin: "rg",
    versionArgs: ["--version"],
    installHint: "brew install ripgrep",
  },
];

export function parseSemver(raw: string): Semver | null {
  const match = raw.match(/\bv?(\d+)\.(\d+)(?:\.(\d+))?\b/);
  if (!match) return null;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = match[3] !== undefined ? Number(match[3]) : 0;
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    return null;
  }
  return { major, minor, patch };
}

export function compareSemver(a: Semver, b: Semver): number {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

export function formatSemver(v: Semver): string {
  return `${v.major}.${v.minor}.${v.patch}`;
}

export function defaultCommandRunner(
  cmd: string,
  args: readonly string[],
  cwd: string,
): CommandRunResult {
  const res = spawnSync(cmd, [...args], {
    cwd,
    encoding: "utf8",
    timeout: 15_000,
    env: { ...process.env, NO_COLOR: "1" },
  });
  const errCode = (res.error as NodeJS.ErrnoException | undefined)?.code;
  return {
    status: res.status,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
    ...(errCode ? { errorCode: errCode } : {}),
  };
}

async function pathExists(target: string): Promise<boolean> {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function readTextSafe(
  filePath: string,
): Promise<{ ok: true; text: string } | { ok: false; code: string }> {
  try {
    const text = await readFile(filePath, "utf8");
    return { ok: true, text };
  } catch (err) {
    return { ok: false, code: (err as NodeJS.ErrnoException).code ?? "ERR" };
  }
}

async function readDirSafe(
  dirPath: string,
): Promise<{ ok: true; entries: string[] } | { ok: false; code: string }> {
  try {
    const entries = await readdir(dirPath);
    return { ok: true, entries };
  } catch (err) {
    return { ok: false, code: (err as NodeJS.ErrnoException).code ?? "ERR" };
  }
}

function isSandboxPermissionError(text: string, code?: string): boolean {
  if (code === "EPERM" || code === "EACCES") return true;
  return /operation not permitted|permission denied/i.test(text);
}

export async function checkCliTools(opts: {
  repoRoot: string;
  ci: boolean;
  runner: CommandRunner;
}): Promise<CheckResult[]> {
  const results: CheckResult[] = [];

  for (const spec of TOOL_SPECS) {
    if (opts.ci && spec.scope === "host") {
      results.push({
        id: `cli:${spec.id}`,
        category: "cli",
        status: "skip",
        summary: `${spec.id} skipped in --ci mode`,
      });
      continue;
    }

    let executable = spec.bin;
    if (spec.localBinRelPath) {
      const candidate = path.join(opts.repoRoot, spec.localBinRelPath);
      if (await pathExists(candidate)) {
        executable = candidate;
      }
    }

    const res = opts.runner(executable, spec.versionArgs, opts.repoRoot);
    const combined = `${res.stdout}\n${res.stderr}`.trim();

    if (res.errorCode === "ENOENT") {
      results.push({
        id: `cli:${spec.id}`,
        category: "cli",
        status: "fail",
        summary: `${spec.id} not found`,
        detail: spec.installHint,
      });
      continue;
    }

    if (isSandboxPermissionError(combined, res.errorCode) && res.status !== 0) {
      // e.g. `gh --version` attempting to read ~/.config/gh/config.yml inside a strict sandbox
      const fallback = opts.runner("which", [spec.bin], opts.repoRoot);
      if (fallback.status === 0 && fallback.stdout.trim().length > 0) {
        results.push({
          id: `cli:${spec.id}`,
          category: "cli",
          status: "warn",
          summary: `${spec.id} binary present (version check blocked by sandbox config permissions)`,
          detail: "Re-run outside sandbox or with config read access to assert exact version.",
        });
        continue;
      }
    }

    if (res.status !== 0 && combined.length === 0) {
      results.push({
        id: `cli:${spec.id}`,
        category: "cli",
        status: "fail",
        summary: `${spec.id} exited with code ${res.status ?? "unknown"}`,
        detail: spec.installHint,
      });
      continue;
    }

    const parsed = parseSemver(combined);
    if (spec.minVersion) {
      if (!parsed) {
        results.push({
          id: `cli:${spec.id}`,
          category: "cli",
          status: "warn",
          summary: `${spec.id} present but version could not be parsed`,
          detail: combined.split("\n")[0]?.slice(0, 120) ?? "",
        });
        continue;
      }
      if (compareSemver(parsed, spec.minVersion) < 0) {
        results.push({
          id: `cli:${spec.id}`,
          category: "cli",
          status: "fail",
          summary: `${spec.id} v${formatSemver(parsed)} is below required v${formatSemver(spec.minVersion)}`,
          detail: spec.installHint,
        });
        continue;
      }
    }

    if (spec.ciNodeMajor !== undefined && parsed && parsed.major !== spec.ciNodeMajor) {
      results.push({
        id: `cli:${spec.id}`,
        category: "cli",
        status: "warn",
        summary: `${spec.id} v${formatSemver(parsed)} meets >=${spec.minVersion ? formatSemver(spec.minVersion) : ""} floor (CI pins Node ${spec.ciNodeMajor})`,
        detail: "Advisory parity notice: GitHub Actions runs on Node 24.",
      });
      continue;
    }

    results.push({
      id: `cli:${spec.id}`,
      category: "cli",
      status: "pass",
      summary: parsed ? `${spec.id} v${formatSemver(parsed)}` : `${spec.id} available`,
    });
  }

  return results;
}

export async function checkRepoGuardrails(repoRoot: string): Promise<CheckResult[]> {
  const results: CheckResult[] = [];

  // 1. Zero wrangler dependencies in root, packages/*, sites/*
  const packageJsonPaths: string[] = [path.join(repoRoot, "package.json")];
  for (const parent of ["packages", "sites"]) {
    const dir = path.join(repoRoot, parent);
    const listed = await readDirSafe(dir);
    if (listed.ok) {
      for (const entry of listed.entries.sort()) {
        const candidate = path.join(dir, entry, "package.json");
        if (await pathExists(candidate)) {
          packageJsonPaths.push(candidate);
        }
      }
    }
  }

  const wranglerDeps: string[] = [];
  for (const pkgPath of packageJsonPaths) {
    const raw = await readTextSafe(pkgPath);
    if (!raw.ok) continue;
    try {
      const pkg = JSON.parse(raw.text) as Record<string, unknown>;
      for (const field of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
        const section = pkg[field];
        if (section && typeof section === "object") {
          for (const depName of Object.keys(section as Record<string, unknown>)) {
            if (depName === "wrangler" || depName.startsWith("@cloudflare/wrangler")) {
              wranglerDeps.push(`${path.relative(repoRoot, pkgPath)}:${field}.${depName}`);
            }
          }
        }
      }
    } catch {
      wranglerDeps.push(`${path.relative(repoRoot, pkgPath)}:invalid-json`);
    }
  }

  results.push({
    id: "guardrail:no-wrangler-deps",
    category: "guardrail",
    status: wranglerDeps.length === 0 ? "pass" : "fail",
    summary:
      wranglerDeps.length === 0
        ? "Zero wrangler dependencies across workspace package.json files"
        : `Forbidden wrangler dependency found: ${wranglerDeps.join(", ")}`,
  });

  // 2. Zero wrangler.{toml,json,jsonc} files in root or sites/*
  const wranglerFiles: string[] = [];
  const checkRoots: string[] = [repoRoot];
  const sitesDir = path.join(repoRoot, "sites");
  const sitesList = await readDirSafe(sitesDir);
  if (sitesList.ok) {
    for (const site of sitesList.entries.sort()) {
      const sitePath = path.join(sitesDir, site);
      try {
        if ((await stat(sitePath)).isDirectory()) {
          checkRoots.push(sitePath);
        }
      } catch {
        // skip non-stat entries
      }
    }
  }

  for (const dir of checkRoots) {
    for (const fileName of ["wrangler.toml", "wrangler.json", "wrangler.jsonc"]) {
      const target = path.join(dir, fileName);
      if (await pathExists(target)) {
        wranglerFiles.push(path.relative(repoRoot, target));
      }
    }
  }

  results.push({
    id: "guardrail:no-wrangler-configs",
    category: "guardrail",
    status: wranglerFiles.length === 0 ? "pass" : "fail",
    summary:
      wranglerFiles.length === 0
        ? "Zero wrangler config files in root or sites/*"
        : `Forbidden wrangler config files found: ${wranglerFiles.join(", ")}`,
  });

  // 3. Repo-level .mcp.json hygiene (if present)
  const mcpPath = path.join(repoRoot, ".mcp.json");
  if (await pathExists(mcpPath)) {
    const raw = await readTextSafe(mcpPath);
    if (!raw.ok) {
      results.push({
        id: "guardrail:repo-mcp-hygiene",
        category: "guardrail",
        status: "fail",
        summary: "Unable to read repo .mcp.json",
      });
    } else {
      try {
        const parsed = JSON.parse(raw.text) as { mcpServers?: Record<string, unknown> };
        const servers = Object.keys(parsed.mcpServers ?? {});
        const disallowed = servers.filter((name) => BANNED_MCP_SERVERS.has(name.toLowerCase()));
        results.push({
          id: "guardrail:repo-mcp-hygiene",
          category: "guardrail",
          status: disallowed.length === 0 ? "pass" : "fail",
          summary:
            disallowed.length === 0
              ? `Repo .mcp.json contains no banned non-provider servers (${servers.length} configured)`
              : `Repo .mcp.json exposes banned/non-provider servers: ${disallowed.join(", ")}`,
        });
      } catch {
        results.push({
          id: "guardrail:repo-mcp-hygiene",
          category: "guardrail",
          status: "fail",
          summary: "Repo .mcp.json is invalid JSON",
        });
      }
    }
  } else {
    results.push({
      id: "guardrail:repo-mcp-hygiene",
      category: "guardrail",
      status: "pass",
      summary: "No unnecessary repo .mcp.json (CLI-first architecture)",
    });
  }

  return results;
}

export async function checkToolIndexParity(repoRoot: string): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const requiredDocs = [
    ".trellis/spec/guides/tool-index.md",
    ".trellis/spec/guides/index.md",
    "AGENTS.md",
    "CLAUDE.md",
  ] as const;

  const contents = new Map<string, string>();
  const missing: string[] = [];

  for (const rel of requiredDocs) {
    const res = await readTextSafe(path.join(repoRoot, rel));
    if (!res.ok) {
      missing.push(rel);
    } else {
      contents.set(rel, res.text);
    }
  }

  results.push({
    id: "index:required-files",
    category: "index",
    status: missing.length === 0 ? "pass" : "fail",
    summary:
      missing.length === 0
        ? "All 4 tool-index files exist (tool-index.md, guides/index.md, AGENTS.md, CLAUDE.md)"
        : `Missing required tool-index files: ${missing.join(", ")}`,
  });

  if (missing.length > 0) {
    return results;
  }

  const guidesIndex = contents.get(".trellis/spec/guides/index.md")!;
  const registered = guidesIndex.includes("tool-index.md");
  results.push({
    id: "index:guides-registration",
    category: "index",
    status: registered ? "pass" : "fail",
    summary: registered
      ? ".trellis/spec/guides/index.md registers tool-index.md"
      : ".trellis/spec/guides/index.md is missing link to tool-index.md",
  });

  const requiredSentinels = [
    { label: "tool-index SSOT reference", pattern: /tool-index\.md/i },
    { label: "Cloudflare cf CLI", pattern: /\bcf\b/ },
    { label: "GitHub gh CLI", pattern: /\bgh\b/ },
    { label: "Resend CLI", pattern: /\bresend\b/i },
    { label: "Playwright", pattern: /playwright/i },
    { label: "Personal Harness ph CLI", pattern: /\bph\b/ },
    { label: "Wrangler ban", pattern: /wrangler/i },
    { label: "Zero manual dashboard / autonomy rule", pattern: /dashboard|manual/i },
  ];

  for (const rel of ["AGENTS.md", "CLAUDE.md", ".trellis/spec/guides/tool-index.md"] as const) {
    const text = contents.get(rel)!;
    const missingSentinels = requiredSentinels
      .filter((s) => !s.pattern.test(text))
      .map((s) => s.label);
    results.push({
      id: `index:parity:${rel}`,
      category: "index",
      status: missingSentinels.length === 0 ? "pass" : "fail",
      summary:
        missingSentinels.length === 0
          ? `${rel} covers all required providers, wrangler ban, and autonomy rules`
          : `${rel} missing required sections: ${missingSentinels.join(", ")}`,
    });
  }

  const hostPathLeaks: string[] = [];
  for (const [rel, text] of contents.entries()) {
    if (HOST_ABS_PATH_RX.test(text)) {
      hostPathLeaks.push(rel);
    }
  }
  results.push({
    id: "index:no-host-abs-paths",
    category: "index",
    status: hostPathLeaks.length === 0 ? "pass" : "fail",
    summary:
      hostPathLeaks.length === 0
        ? "Zero host-absolute paths across all tool-index docs"
        : `Host-absolute path leak detected in: ${hostPathLeaks.join(", ")}`,
  });

  return results;
}

function skillSetHas(entries: readonly string[], name: string): boolean {
  return entries.includes(name);
}

export async function auditClients(opts: {
  repoRoot: string;
  homeDir: string;
}): Promise<ClientAuditReport[]> {
  const { repoRoot, homeDir } = opts;

  const agentsSkillsDir = path.join(homeDir, ".agents", "skills");
  const claudeSkillsDir = path.join(homeDir, ".claude", "skills");
  const codexSkillsDir = path.join(homeDir, ".codex", "skills");
  const dshSkillsDir = path.join(homeDir, ".dsh", "skills");

  const [agentsSkillsRes, claudeSkillsRes, codexSkillsRes, dshSkillsRes] = await Promise.all([
    readDirSafe(agentsSkillsDir),
    readDirSafe(claudeSkillsDir),
    readDirSafe(codexSkillsDir),
    readDirSafe(dshSkillsDir),
  ]);

  const agentsSkills = agentsSkillsRes.ok ? agentsSkillsRes.entries : [];

  // 1. Antigravity
  const agyChecks: CheckResult[] = [];
  if (!agentsSkillsRes.ok) {
    agyChecks.push({
      id: "client:antigravity:skills",
      category: "client",
      status: isSandboxPermissionError("", agentsSkillsRes.code) ? "warn" : "fail",
      summary: `Cannot inspect ~/.agents/skills (${agentsSkillsRes.code})`,
    });
  } else {
    const coreMissing = ["personal-harness", "website-taste-transfer", "cf-cli"].filter(
      (s) => !skillSetHas(agentsSkills, s),
    );
    // Also check if cloudflare plugin is still active (which provides cf-cli alongside wrangler)
    const agyConfigRes = await readTextSafe(path.join(homeDir, ".gemini", "config", "config.json"));
    const agyPluginsRes = await readDirSafe(path.join(homeDir, ".gemini", "config", "plugins"));

    let disabledPlugins = new Set<string>();
    let configBlocked = false;
    if (agyConfigRes.ok) {
      try {
        const cfg = JSON.parse(agyConfigRes.text) as {
          plugins?: Record<string, { enabled?: boolean }>;
        };
        for (const [pluginName, state] of Object.entries(cfg.plugins ?? {})) {
          if (state?.enabled === false) {
            disabledPlugins.add(pluginName);
          }
        }
      } catch {
        // leave empty
      }
    } else if (isSandboxPermissionError("", agyConfigRes.code)) {
      configBlocked = true;
    }

    const installedPlugins = agyPluginsRes.ok ? agyPluginsRes.entries : [];
    const cfPluginActive =
      installedPlugins.includes("cloudflare") && !disabledPlugins.has("cloudflare");

    const effectiveMissing = cfPluginActive
      ? coreMissing.filter((s) => s !== "cf-cli")
      : coreMissing;

    agyChecks.push({
      id: "client:antigravity:core-skills",
      category: "client",
      status: effectiveMissing.length === 0 ? "pass" : "fail",
      summary:
        effectiveMissing.length === 0
          ? "Antigravity core skills ready (personal-harness, website-taste-transfer, cf-cli)"
          : `Antigravity missing core skills: ${effectiveMissing.join(", ")}`,
    });

    const hasWranglerSkill = skillSetHas(agentsSkills, "wrangler");
    agyChecks.push({
      id: "client:antigravity:no-wrangler",
      category: "client",
      status: !hasWranglerSkill && !cfPluginActive ? "pass" : "warn",
      summary:
        !hasWranglerSkill && !cfPluginActive
          ? "Antigravity free of banned wrangler skill"
          : cfPluginActive && configBlocked
            ? "Antigravity plugin config unreadable in sandbox (verify cloudflare/gdocs/stitch disabled outside sandbox)"
            : cfPluginActive
              ? "Antigravity cloudflare plugin still active (exposes banned wrangler skill + 23 extra skills)"
              : "Antigravity ~/.agents/skills contains banned wrangler skill",
    });

    const firecrawlCount = agentsSkills.filter((s) => s.startsWith("firecrawl")).length;
    agyChecks.push({
      id: "client:antigravity:skill-noise",
      category: "client",
      status: firecrawlCount <= 1 ? "pass" : "warn",
      summary:
        firecrawlCount <= 1
          ? `Antigravity firecrawl skill footprint lean (${firecrawlCount})`
          : `Antigravity has ${firecrawlCount} firecrawl* skills (prune redundant sub-skills)`,
    });

    if (!configBlocked && agyPluginsRes.ok) {
      const activeUnused = ["gdocs", "stitch"].filter(
        (p) => installedPlugins.includes(p) && !disabledPlugins.has(p),
      );
      agyChecks.push({
        id: "client:antigravity:unused-plugins",
        category: "client",
        status: activeUnused.length === 0 ? "pass" : "fail",
        summary:
          activeUnused.length === 0
            ? "Antigravity disconnected plugins (gdocs, stitch) disabled or removed"
            : `Antigravity still has disconnected unused plugins enabled: ${activeUnused.join(", ")}`,
      });
    }
  }

  // 2. Claude Code
  const claudeChecks: CheckResult[] = [];
  if (!claudeSkillsRes.ok) {
    claudeChecks.push({
      id: "client:claude-code:skills",
      category: "client",
      status: isSandboxPermissionError("", claudeSkillsRes.code) ? "warn" : "fail",
      summary: `Cannot inspect ~/.claude/skills (${claudeSkillsRes.code})`,
    });
  } else {
    const claudeSkills = claudeSkillsRes.entries;
    const missing = ["personal-harness", "website-taste-transfer", "cf-cli"].filter(
      (s) => !skillSetHas(claudeSkills, s),
    );
    claudeChecks.push({
      id: "client:claude-code:core-skills",
      category: "client",
      status: missing.length === 0 ? "pass" : "fail",
      summary:
        missing.length === 0
          ? "Claude Code core skills ready (personal-harness, website-taste-transfer, cf-cli)"
          : `Claude Code missing core skills: ${missing.join(", ")}`,
    });

    claudeChecks.push({
      id: "client:claude-code:no-wrangler",
      category: "client",
      status: skillSetHas(claudeSkills, "wrangler") ? "fail" : "pass",
      summary: skillSetHas(claudeSkills, "wrangler")
        ? "Claude Code ~/.claude/skills contains banned wrangler skill"
        : "Claude Code free of banned wrangler skill",
    });
  }

  const claudeJsonRes = await readTextSafe(path.join(homeDir, ".claude.json"));
  if (claudeJsonRes.ok) {
    try {
      const cj = JSON.parse(claudeJsonRes.text) as { mcpServers?: Record<string, unknown> };
      const globalMcps = Object.keys(cj.mcpServers ?? {});
      const badMcps = globalMcps.filter((m) => BANNED_MCP_SERVERS.has(m.toLowerCase()));
      claudeChecks.push({
        id: "client:claude-code:unused-mcp",
        category: "client",
        status: badMcps.length === 0 ? "pass" : "fail",
        summary:
          badMcps.length === 0
            ? "Claude Code global ~/.claude.json free of unused/banned MCPs"
            : `Claude Code global ~/.claude.json still defines unused MCPs: ${badMcps.join(", ")}`,
      });
    } catch {
      claudeChecks.push({
        id: "client:claude-code:unused-mcp",
        category: "client",
        status: "warn",
        summary: "Could not parse ~/.claude.json",
      });
    }
  } else if (isSandboxPermissionError("", claudeJsonRes.code)) {
    claudeChecks.push({
      id: "client:claude-code:unused-mcp",
      category: "client",
      status: "warn",
      summary: "Cannot read ~/.claude.json inside sandbox",
    });
  }

  const claudeSettingsRes = await readTextSafe(path.join(homeDir, ".claude", "settings.json"));
  const repoClaudeLocalRes = await readTextSafe(
    path.join(repoRoot, ".claude", "settings.local.json"),
  );
  if (claudeSettingsRes.ok) {
    try {
      const globalSettings = JSON.parse(claudeSettingsRes.text) as {
        enabledPlugins?: Record<string, boolean>;
      };
      const localSettings = repoClaudeLocalRes.ok
        ? (JSON.parse(repoClaudeLocalRes.text) as { enabledPlugins?: Record<string, boolean> })
        : {};
      const globalStripe = globalSettings.enabledPlugins?.["stripe@claude-plugins-official"] === true;
      const localStripeDisabled =
        localSettings.enabledPlugins?.["stripe@claude-plugins-official"] === false;
      claudeChecks.push({
        id: "client:claude-code:project-scoping",
        category: "client",
        status: !globalStripe || localStripeDisabled ? "pass" : "fail",
        summary:
          !globalStripe || localStripeDisabled
            ? "Claude Code disables non-provider stripe plugin in public-sites"
            : "Global stripe@claude-plugins-official is enabled without public-sites .claude/settings.local.json override",
      });
    } catch {
      claudeChecks.push({
        id: "client:claude-code:project-scoping",
        category: "client",
        status: "warn",
        summary: "Could not parse Claude settings JSON",
      });
    }
  }

  // 3. Codex
  const codexChecks: CheckResult[] = [];
  if (!codexSkillsRes.ok) {
    codexChecks.push({
      id: "client:codex:skills",
      category: "client",
      status: isSandboxPermissionError("", codexSkillsRes.code) ? "warn" : "fail",
      summary: `Cannot inspect ~/.codex/skills (${codexSkillsRes.code})`,
    });
  } else {
    const codexSkills = codexSkillsRes.entries;
    const codexHasPersonalHarness =
      skillSetHas(codexSkills, "personal-harness") || skillSetHas(agentsSkills, "personal-harness");
    const missing: string[] = [];
    if (!codexHasPersonalHarness) missing.push("personal-harness");
    if (!skillSetHas(codexSkills, "website-taste-transfer")) missing.push("website-taste-transfer");
    if (!skillSetHas(codexSkills, "cf-cli")) missing.push("cf-cli");

    codexChecks.push({
      id: "client:codex:core-skills",
      category: "client",
      status: missing.length === 0 ? "pass" : "fail",
      summary:
        missing.length === 0
          ? "Codex core skills ready (personal-harness, website-taste-transfer, cf-cli)"
          : `Codex missing core skills: ${missing.join(", ")}`,
    });

    codexChecks.push({
      id: "client:codex:no-wrangler",
      category: "client",
      status: skillSetHas(codexSkills, "wrangler") ? "fail" : "pass",
      summary: skillSetHas(codexSkills, "wrangler")
        ? "Codex ~/.codex/skills contains banned wrangler skill"
        : "Codex free of banned wrangler skill",
    });
  }

  // 4. dsh
  const dshChecks: CheckResult[] = [];
  if (!dshSkillsRes.ok) {
    dshChecks.push({
      id: "client:dsh:skills",
      category: "client",
      status: isSandboxPermissionError("", dshSkillsRes.code) ? "warn" : "fail",
      summary: `Cannot inspect ~/.dsh/skills (${dshSkillsRes.code})`,
    });
  } else {
    const dshSkills = dshSkillsRes.entries;
    const missing = ["personal-harness", "website-taste-transfer", "cf-cli"].filter(
      (s) => !skillSetHas(dshSkills, s),
    );
    dshChecks.push({
      id: "client:dsh:core-skills",
      category: "client",
      status: missing.length === 0 ? "pass" : "fail",
      summary:
        missing.length === 0
          ? "dsh core skills ready (personal-harness, website-taste-transfer, cf-cli)"
          : `dsh missing core skills: ${missing.join(", ")}`,
    });

    dshChecks.push({
      id: "client:dsh:no-wrangler",
      category: "client",
      status: skillSetHas(dshSkills, "wrangler") ? "fail" : "pass",
      summary: skillSetHas(dshSkills, "wrangler")
        ? "dsh ~/.dsh/skills contains banned wrangler skill"
        : "dsh free of banned wrangler skill",
    });
  }

  return [
    { client: "antigravity", checks: agyChecks },
    { client: "claude-code", checks: claudeChecks },
    { client: "codex", checks: codexChecks },
    { client: "dsh", checks: dshChecks },
  ];
}

export async function checkAuthReadiness(opts: {
  repoRoot: string;
  runner: CommandRunner;
}): Promise<CheckResult[]> {
  const results: CheckResult[] = [];

  const cfLocal = path.join(opts.repoRoot, "node_modules", ".bin", "cf");
  const cfBin = (await pathExists(cfLocal)) ? cfLocal : "cf";

  const probes: readonly {
    id: string;
    label: string;
    cmd: string;
    args: readonly string[];
    loginHint: string;
  }[] = [
    {
      id: "auth:cf",
      label: "Cloudflare cf CLI",
      cmd: cfBin,
      args: ["auth", "whoami", "--quiet"],
      loginHint: "Run `cf auth login` in an isolated terminal.",
    },
    {
      id: "auth:gh",
      label: "GitHub gh CLI",
      cmd: "gh",
      args: ["auth", "status"],
      loginHint: "Run `gh auth login` in an isolated terminal.",
    },
    {
      id: "auth:resend",
      label: "Resend CLI",
      cmd: "resend",
      args: ["domains", "list", "--json"],
      loginHint: "Run `resend login` or export RESEND_API_KEY in an isolated terminal.",
    },
    {
      id: "auth:ph",
      label: "Personal Harness ph user sync",
      cmd: "ph",
      args: ["user", "status"],
      loginHint: "Run `ph user sync`.",
    },
  ];

  for (const probe of probes) {
    const res = opts.runner(probe.cmd, probe.args, opts.repoRoot);
    const combined = `${res.stdout}\n${res.stderr}`;

    if (res.errorCode === "ENOENT") {
      results.push({
        id: probe.id,
        category: "auth",
        status: "fail",
        summary: `${probe.label} not installed`,
        detail: probe.loginHint,
      });
      continue;
    }

    if (res.status === 0) {
      results.push({
        id: probe.id,
        category: "auth",
        status: "pass",
        summary: `${probe.label} authenticated and ready`,
      });
      continue;
    }

    if (isSandboxPermissionError(combined, res.errorCode) || /ENOTFOUND|EAI_AGAIN|network|connection/i.test(combined)) {
      results.push({
        id: probe.id,
        category: "auth",
        status: "warn",
        summary: `${probe.label} auth check blocked by sandbox or offline network`,
        detail: "Re-run `pnpm doctor:tools --check-auth` outside sandbox with network access.",
      });
      continue;
    }

    results.push({
      id: probe.id,
      category: "auth",
      status: "fail",
      summary: `${probe.label} not authenticated`,
      detail: probe.loginHint,
    });
  }

  return results;
}

export async function runDoctor(opts: RunDoctorOptions): Promise<DoctorReport> {
  const ci = opts.ci ?? false;
  const strict = opts.strict ?? false;
  const includeClients = (opts.clients ?? false) && !ci;
  const includeAuth = (opts.checkAuth ?? false) && !ci;
  const runner = opts.runner ?? defaultCommandRunner;
  const homeDir = opts.homeDir ?? os.homedir();

  const checks: CheckResult[] = [];
  checks.push(...(await checkCliTools({ repoRoot: opts.repoRoot, ci, runner })));
  checks.push(...(await checkRepoGuardrails(opts.repoRoot)));
  checks.push(...(await checkToolIndexParity(opts.repoRoot)));

  if (includeClients) {
    const clientReports = await auditClients({ repoRoot: opts.repoRoot, homeDir });
    for (const report of clientReports) {
      checks.push(...report.checks);
    }
  }

  if (includeAuth) {
    checks.push(...(await checkAuthReadiness({ repoRoot: opts.repoRoot, runner })));
  }

  const counts = {
    pass: checks.filter((c) => c.status === "pass").length,
    warn: checks.filter((c) => c.status === "warn").length,
    fail: checks.filter((c) => c.status === "fail").length,
    skip: checks.filter((c) => c.status === "skip").length,
  };

  return {
    ok: counts.fail === 0,
    mode: ci ? "ci" : "host",
    strict,
    counts,
    checks,
  };
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  let jsonOutput = false;
  let ci = false;
  let strict = false;
  let clients = false;
  let checkAuth = false;
  let repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--json") {
      jsonOutput = true;
    } else if (arg === "--ci") {
      ci = true;
    } else if (arg === "--strict") {
      strict = true;
    } else if (arg === "--clients") {
      clients = true;
    } else if (arg === "--check-auth") {
      checkAuth = true;
    } else if ((arg === "--root" || arg === "--repo") && argv[i + 1]) {
      repoRoot = path.resolve(argv[i + 1]!);
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        "Usage: node scripts/doctor-tools.ts [--json] [--ci] [--strict] [--clients] [--check-auth] [--root <dir>]",
      );
      return 0;
    } else {
      console.error(`Unknown argument: ${arg}`);
      return 2;
    }
  }

  const report = await runDoctor({
    repoRoot,
    ci,
    strict,
    clients,
    checkAuth,
  });

  if (jsonOutput) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const badge: Record<CheckSeverity, string> = {
      pass: "PASS",
      warn: "WARN",
      fail: "FAIL",
      skip: "SKIP",
    };
    console.log(
      `doctor-tools (${report.mode}${report.strict ? ", strict" : ""}): pass=${report.counts.pass} warn=${report.counts.warn} fail=${report.counts.fail} skip=${report.counts.skip}`,
    );
    for (const check of report.checks) {
      if (check.status === "skip") continue;
      const suffix = check.detail ? ` — ${check.detail}` : "";
      console.log(`  [${badge[check.status]}] ${check.id}: ${check.summary}${suffix}`);
    }
  }

  if (!report.ok && (strict || !jsonOutput)) {
    return 1;
  }
  return report.ok ? 0 : 1;
}

const isDirectEntry =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectEntry) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err: unknown) => {
      console.error(`doctor-tools fatal error: ${(err as Error).message}`);
      process.exitCode = 2;
    },
  );
}
