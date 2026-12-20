import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  auditClients,
  checkRepoGuardrails,
  checkToolIndexParity,
  compareSemver,
  parseSemver,
  runDoctor,
  type CommandRunner,
} from "../../../scripts/doctor-tools.ts";

const tempDirs: string[] = [];

async function makeTempDir(prefix = "public-sites-doctor-"): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function seedValidRepo(root: string): Promise<void> {
  await mkdir(path.join(root, ".trellis", "spec", "guides"), { recursive: true });
  await mkdir(path.join(root, "sites", "demo"), { recursive: true });
  await writeFile(
    path.join(root, "package.json"),
    JSON.stringify({ name: "fixture", devDependencies: { cf: "^1.2.0" } }),
    "utf8",
  );
  await writeFile(
    path.join(root, "sites", "demo", "package.json"),
    JSON.stringify({ name: "@fixture/demo" }),
    "utf8",
  );
  await writeFile(
    path.join(root, ".trellis", "spec", "guides", "index.md"),
    "# Guides\n- [Tool Index](./tool-index.md)\n",
    "utf8",
  );
  const fullGuide = [
    "# Tool Index",
    "See `.trellis/spec/guides/tool-index.md`.",
    "Use `cf`, `gh`, `resend`, `playwright`, and `ph`.",
    "Never use `wrangler` or ask for manual dashboard steps.",
  ].join("\n");
  await writeFile(path.join(root, ".trellis", "spec", "guides", "tool-index.md"), fullGuide, "utf8");
  await writeFile(path.join(root, "AGENTS.md"), fullGuide, "utf8");
  await writeFile(path.join(root, "CLAUDE.md"), fullGuide, "utf8");
}

function makeHealthyRunner(): CommandRunner {
  return (cmd) => {
    const base = path.basename(cmd);
    const versions: Record<string, string> = {
      node: "v24.12.0",
      pnpm: "11.22.0",
      cf: "1.2.0",
      playwright: "Version 1.64.1",
      bash: "GNU bash, version 5.2.37",
      curl: "curl 8.7.1",
      ph: "ph 0.2.0",
      gh: "gh version 2.81.0",
      resend: "resend 0.4.0",
      actionlint: "1.7.7",
      shellcheck: "version: 0.10.0",
      jq: "jq-1.7.1",
      yq: "yq v4.45.1",
      dig: "DiG 9.10.6",
      openssl: "OpenSSL 3.4.0",
      rg: "ripgrep 14.1.1",
    };
    const out = versions[base];
    if (!out) {
      return { status: 1, stdout: "", stderr: "not found", errorCode: "ENOENT" };
    }
    return { status: 0, stdout: out, stderr: "" };
  };
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("doctor-tools semver helpers", () => {
  it("parses and compares semantic versions cleanly", () => {
    expect(parseSemver("v24.12.1")).toEqual({ major: 24, minor: 12, patch: 1 });
    expect(parseSemver("cf 1.2.0")).toEqual({ major: 1, minor: 2, patch: 0 });
    expect(parseSemver("no version here")).toBeNull();
    expect(compareSemver({ major: 1, minor: 2, patch: 0 }, { major: 1, minor: 2, patch: 0 })).toBe(0);
    expect(compareSemver({ major: 1, minor: 1, patch: 9 }, { major: 1, minor: 2, patch: 0 })).toBeLessThan(0);
    expect(compareSemver({ major: 25, minor: 0, patch: 0 }, { major: 24, minor: 9, patch: 9 })).toBeGreaterThan(0);
  });
});

describe("doctor-tools repo guardrails & tool index parity", () => {
  it("passes on a clean repository and fails on planted wrangler or banned MCP servers", async () => {
    const root = await makeTempDir();
    await seedValidRepo(root);

    const clean = await checkRepoGuardrails(root);
    expect(clean.every((c) => c.status === "pass")).toBe(true);

    // Plant forbidden wrangler config, dependency, and banned .mcp.json entry
    await writeFile(path.join(root, "sites", "demo", "wrangler.jsonc"), "{}\n", "utf8");
    await writeFile(
      path.join(root, "package.json"),
      JSON.stringify({ name: "fixture", devDependencies: { wrangler: "^4.0.0" } }),
      "utf8",
    );
    await writeFile(
      path.join(root, ".mcp.json"),
      JSON.stringify({ mcpServers: { rea: { command: "npx" } } }),
      "utf8",
    );

    const dirty = await checkRepoGuardrails(root);
    expect(dirty.find((c) => c.id === "guardrail:no-wrangler-deps")?.status).toBe("fail");
    expect(dirty.find((c) => c.id === "guardrail:no-wrangler-configs")?.status).toBe("fail");
    expect(dirty.find((c) => c.id === "guardrail:repo-mcp-hygiene")?.status).toBe("fail");
  });

  it("detects missing CLAUDE.md, missing provider tokens, and host-absolute path leaks", async () => {
    const root = await makeTempDir();
    await seedValidRepo(root);

    const okChecks = await checkToolIndexParity(root);
    expect(okChecks.every((c) => c.status === "pass")).toBe(true);

    const plantedAbsPath = "/" + "Users" + "/alice/secret";
    await writeFile(
      path.join(root, "CLAUDE.md"),
      `Only mentions tool-index.md and ${plantedAbsPath}\n`,
      "utf8",
    );

    const drifted = await checkToolIndexParity(root);
    expect(drifted.find((c) => c.id === "index:parity:CLAUDE.md")?.status).toBe("fail");
    expect(drifted.find((c) => c.id === "index:no-host-abs-paths")?.status).toBe("fail");
  });
});

describe("doctor-tools 4-client audit & runDoctor modes", () => {
  it("audits Antigravity, Claude Code, Codex, and dsh fixtures cleanly", async () => {
    const root = await makeTempDir("doctor-repo-");
    const home = await makeTempDir("doctor-home-");
    await seedValidRepo(root);

    // Seed clean 4-client home fixture
    for (const rel of [
      ".agents/skills/personal-harness",
      ".agents/skills/website-taste-transfer",
      ".agents/skills/cf-cli",
      ".claude/skills/personal-harness",
      ".claude/skills/website-taste-transfer",
      ".claude/skills/cf-cli",
      ".codex/skills/website-taste-transfer",
      ".codex/skills/cf-cli",
      ".dsh/skills/personal-harness",
      ".dsh/skills/website-taste-transfer",
      ".dsh/skills/cf-cli",
      ".gemini/config/plugins/gdocs",
      ".gemini/config/plugins/stitch",
      ".gemini/config/plugins/cloudflare",
    ]) {
      await mkdir(path.join(home, rel), { recursive: true });
    }
    await writeFile(
      path.join(home, ".gemini", "config", "config.json"),
      JSON.stringify({
        plugins: {
          gdocs: { enabled: false },
          stitch: { enabled: false },
          cloudflare: { enabled: false },
        },
      }),
      "utf8",
    );
    await writeFile(path.join(home, ".claude.json"), JSON.stringify({ mcpServers: {} }), "utf8");
    await writeFile(
      path.join(home, ".claude", "settings.json"),
      JSON.stringify({ enabledPlugins: { "stripe@claude-plugins-official": true } }),
      "utf8",
    );
    await mkdir(path.join(root, ".claude"), { recursive: true });
    await writeFile(
      path.join(root, ".claude", "settings.local.json"),
      JSON.stringify({ enabledPlugins: { "stripe@claude-plugins-official": false } }),
      "utf8",
    );

    const reports = await auditClients({ repoRoot: root, homeDir: home });
    expect(reports.map((r) => r.client)).toEqual(["antigravity", "claude-code", "codex", "dsh"]);
    for (const report of reports) {
      expect(report.checks.every((c) => c.status === "pass")).toBe(true);
    }

    // Plant failures: wrangler in codex, missing cf-cli in dsh, rea MCP in claude
    await mkdir(path.join(home, ".codex", "skills", "wrangler"), { recursive: true });
    await rm(path.join(home, ".dsh", "skills", "cf-cli"), { recursive: true, force: true });
    await writeFile(
      path.join(home, ".claude.json"),
      JSON.stringify({ mcpServers: { rea: { command: "npx" } } }),
      "utf8",
    );

    const degraded = await auditClients({ repoRoot: root, homeDir: home });
    const flat = degraded.flatMap((r) => r.checks);
    expect(flat.find((c) => c.id === "client:codex:no-wrangler")?.status).toBe("fail");
    expect(flat.find((c) => c.id === "client:dsh:core-skills")?.status).toBe("fail");
    expect(flat.find((c) => c.id === "client:claude-code:unused-mcp")?.status).toBe("fail");
  });

  it("supports --ci mode skipping host-only CLIs and detects outdated cf version", async () => {
    const root = await makeTempDir();
    await seedValidRepo(root);

    const ciReport = await runDoctor({
      repoRoot: root,
      ci: true,
      strict: true,
      runner: (cmd, args, cwd) => {
        const base = path.basename(cmd);
        if (base === "resend" || base === "actionlint") {
          return { status: 1, stdout: "", stderr: "", errorCode: "ENOENT" };
        }
        return makeHealthyRunner()(cmd, args, cwd);
      },
    });
    expect(ciReport.ok).toBe(true);
    expect(ciReport.counts.skip).toBeGreaterThan(0);

    const badCfReport = await runDoctor({
      repoRoot: root,
      ci: true,
      strict: true,
      runner: (cmd, args, cwd) => {
        if (path.basename(cmd) === "cf") {
          return { status: 0, stdout: "1.0.0", stderr: "" };
        }
        return makeHealthyRunner()(cmd, args, cwd);
      },
    });
    expect(badCfReport.ok).toBe(false);
    expect(badCfReport.checks.find((c) => c.id === "cli:cf")?.status).toBe("fail");
  });
});
