import { execFileSync } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  auditGitHistory,
  auditTrackedTree,
  isApprovedEmail,
  isBinaryBuffer,
  isForbiddenPath,
  main as runAuditCli,
  runAudit,
  scanText,
} from "../../../scripts/audit-oss.ts";
import { hashNormalizedToken } from "../../../sites/sieve-tech/src/telemetry/schema.ts";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, "../../..");

const tempDirs: string[] = [];

async function makeTempDir(prefix = "public-sites-audit-oss-"): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function git(cwd: string, args: string[], env?: NodeJS.ProcessEnv): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      ...env,
    },
  }).trim();
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("audit:oss path, email, and binary helpers", () => {
  it("rejects forbidden .env, .trellis/tasks, .trellis/workspace, and policy.local.yaml paths", () => {
    expect(isForbiddenPath(".env")).toBeTruthy();
    expect(isForbiddenPath(".env.local")).toBeTruthy();
    expect(isForbiddenPath("sites/sieve-tech/.env.production")).toBeTruthy();
    expect(isForbiddenPath(".trellis/tasks/12-19-example/prd.md")).toBeTruthy();
    expect(isForbiddenPath(".trellis/workspace/dev/journal.md")).toBeTruthy();
    expect(isForbiddenPath("sites/sieve-tech/policy.local.yaml")).toBeTruthy();

    expect(isForbiddenPath(".trellis/spec/brand/sieve-design-system.md")).toBeNull();
    expect(isForbiddenPath(".trellis/policies/zero-routine-qa.md")).toBeNull();
    expect(isForbiddenPath("README.md")).toBeNull();
    expect(isForbiddenPath("LICENSE")).toBeNull();
  });

  it("enforces strict email allowlist", () => {
    expect(isApprovedEmail("contact@sieve-tech.com")).toBe(true);
    expect(isApprovedEmail("CONTACT@SIEVE-TECH.COM")).toBe(true);
    expect(isApprovedEmail("alex@sieve-tech.com")).toBe(true);
    expect(isApprovedEmail("hello@example.com")).toBe(true);
    expect(isApprovedEmail("bob@example.com")).toBe(true);
    expect(isApprovedEmail("ops@helios-telemetry.example")).toBe(true);
    expect(isApprovedEmail("123456+contributor@users.noreply.github.com")).toBe(true);

    expect(isApprovedEmail(["private.person", "gmail.com"].join("@"))).toBe(false);
    expect(isApprovedEmail(["someone", "sieve-tech.com"].join("@"))).toBe(false);
    expect(isApprovedEmail(["test", "example.org"].join("@"))).toBe(false);
    expect(isApprovedEmail(["user", "github.com"].join("@"))).toBe(false);
    expect(isApprovedEmail("")).toBe(false);
  });

  it("identifies binary buffers by NUL bytes", () => {
    expect(isBinaryBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))).toBe(true);
    expect(isBinaryBuffer(Buffer.from("plain utf8 text\n", "utf8"))).toBe(false);
  });
});

describe("audit:oss scanText leak detection", () => {
  it("catches secrets, unapproved emails, host paths, cloudflareaccess hosts, and hashed confidential tokens without printing plaintext", () => {
    const plantedStripe = ["sk", "_live_", "PlantedKey987654"].join("");
    const plantedWebhook = ["whsec", "_", "PlantedWebhook456"].join("");
    const plantedGh = ["ghp", "_", "AbCdEfGhIjKlMnOpQrSt"].join("");
    const plantedPat = ["github", "_pat_", "11AABBCCDD_secret"].join("");
    const plantedAws = ["AKIA", "IOSFODNN7EXAMPLE"].join("");
    const plantedPem = ["-----BEGIN ", "RSA PRIVATE KEY-----"].join("");
    const plantedEmail = ["private", ".founder@", "personal-mail.org"].join("");
    const plantedMacPath = ["/", "Users", "/alice/repos/secret/file.ts"].join("");
    const plantedLinuxPath = ["/", "home", "/bob/work/file.ts"].join("");
    const plantedWinPath = ["C:", "\\", "Users", "\\carol\\src\\file.ts"].join("");
    const plantedAccessHost = ["https://", "acme-internal", ".cloudflareaccess.com/cdn-cgi/access/login"].join("");
    const syntheticBrand = "ZetaConfidentialBrand";
    const syntheticBigram = "opaque codename";

    const extraHashes = new Set([
      hashNormalizedToken(syntheticBrand),
      hashNormalizedToken(syntheticBigram),
    ]);

    const payload = [
      `stripe=${plantedStripe}`,
      `webhook=${plantedWebhook}`,
      `gh=${plantedGh}`,
      `pat=${plantedPat}`,
      `aws=${plantedAws}`,
      plantedPem,
      `contact: mailto:${plantedEmail}`,
      `mac=${plantedMacPath}`,
      `linux=${plantedLinuxPath}`,
      `win=${plantedWinPath}`,
      `access=${plantedAccessHost}`,
      `brand=${syntheticBrand} with ${syntheticBigram}`,
    ].join("\n");

    const findings = scanText(payload, {
      file: "src/leaky.ts",
      extraForbiddenHashes: extraHashes,
    });

    const secrets = findings.filter((f) => f.category === "secret");
    expect(secrets.length).toBe(6);
    expect(findings.filter((f) => f.category === "unapproved-email").length).toBe(1);
    expect(findings.filter((f) => f.category === "host-abs-path").length).toBe(3);
    expect(findings.filter((f) => f.category === "cloudflare-access-host").length).toBe(1);
    expect(findings.filter((f) => f.category === "forbidden-token-digest").length).toBe(2);

    // Ensure confidential plaintext, secrets, and personal emails are NEVER echoed in findings.
    const serialized = JSON.stringify(findings);
    expect(serialized).not.toContain(plantedStripe);
    expect(serialized).not.toContain(plantedWebhook);
    expect(serialized).not.toContain(plantedGh);
    expect(serialized).not.toContain(plantedPat);
    expect(serialized).not.toContain(plantedAws);
    expect(serialized).not.toContain(plantedEmail);
    expect(serialized).not.toContain("alice");
    expect(serialized).not.toContain("acme-internal");
    expect(serialized).not.toContain(syntheticBrand);
    expect(serialized).not.toContain(syntheticBigram);
  });

  it("honors explicit allow-regex, allow-test-fixture, and _test_fixture markers while NEVER bypassing forbidden-token-digest", () => {
    const syntheticBrand = "NeverBypassBrand";
    const extraHashes = new Set([hashNormalizedToken(syntheticBrand)]);
    const annotatedLines = [
      `const rx = /\\b${["sk", "_live_"].join("")}[A-Za-z0-9]+/; // oss-audit: allow-regex`,
      `const fixtureSecret = "${["sk", "_live_", "demo_test_fixture"].join("")}";`,
      `const barePrefix = "/Users/" + "placeholder";`,
      `const docPlaceholder = "/Users/<username>/repos/public-sites";`,
      `const wildcardAccess = "https://*.cloudflareaccess.com/login";`,
      `const basicAuthUrl = "https://user:pass@example.com/path";`,
      `const allowed = "contact@sieve-tech.com alex@sieve-tech.com hello@example.com bob@example.com ops@demo.example 42+bot@users.noreply.github.com";`,
    ].join("\n");

    expect(scanText(annotatedLines, { file: "clean.ts", extraForbiddenHashes: extraHashes })).toEqual([]);

    // Even with allow-regex, hashed confidential tokens MUST still fail!
    const bypassedAttempt = `const leaked = "${syntheticBrand}"; // oss-audit: allow-regex`;
    const hashFindings = scanText(bypassedAttempt, {
      file: "sneaky.ts",
      extraForbiddenHashes: extraHashes,
    });
    expect(hashFindings.some((f) => f.category === "forbidden-token-digest")).toBe(true);
  });
});

describe("audit:oss temp git repo working-tree and full git-history integration", () => {
  it("catches historical leaks in commits, trees, and blobs even after HEAD is cleaned", async () => {
    const repo = await makeTempDir("audit-oss-dirty-");
    git(repo, ["init", "-q", "-b", "main"]);

    const privateEmail = ["private", ".author@", "leaked-domain.org"].join("");
    const syntheticSecret = ["ghp", "_", "HistoricalToken1234567890"].join("");
    const syntheticMacPath = ["/", "Users", "/devuser/private-code/app.ts"].join("");
    const syntheticAccess = ["https://", "corp-gate", ".cloudflareaccess.com/cdn-cgi/access/login"].join("");
    const syntheticConfidential = "HiddenHistoryBrand";
    const syntheticCommitSecret = "SecretCommitCodename";
    const extraHashes = new Set([
      hashNormalizedToken(syntheticConfidential),
      hashNormalizedToken(syntheticCommitSecret),
    ]);

    // Commit 1: contaminated history with forbidden paths, personal author email, secret, hashed token, host path, cf-access.
    await writeFile(path.join(repo, ".env"), "API_KEY=placeholder\n", "utf8");
    await mkdir(path.join(repo, ".trellis", "tasks", "01-internal"), { recursive: true });
    await writeFile(path.join(repo, ".trellis", "tasks", "01-internal", "prd.md"), "# Internal note\n", "utf8");
    await mkdir(path.join(repo, "src"), { recursive: true });
    await writeFile(
      path.join(repo, "src", "app.ts"),
      [
        `export const token = "${syntheticSecret}";`,
        `export const brand = "${syntheticConfidential}";`,
        `export const local = "${syntheticMacPath}";`,
        `export const gate = "${syntheticAccess}";`,
        `export const email = "${privateEmail}";`,
      ].join("\n"),
      "utf8",
    );

    git(repo, ["add", "-f", ".env", ".trellis/tasks/01-internal/prd.md", "src/app.ts"]);
    git(
      repo,
      ["commit", "-q", "-m", `feat: initial import for ${syntheticCommitSecret}`],
      {
        GIT_AUTHOR_NAME: "Private Dev",
        GIT_AUTHOR_EMAIL: privateEmail,
        GIT_COMMITTER_NAME: "Private Dev",
        GIT_COMMITTER_EMAIL: privateEmail,
      },
    );

    // Commit 2: sanitize HEAD completely and use approved GitHub noreply email.
    git(repo, ["rm", "-q", ".env"]);
    git(repo, ["rm", "-q", "-r", ".trellis/tasks"]);
    await writeFile(
      path.join(repo, "src", "app.ts"),
      'export const contact = "contact@sieve-tech.com";\n',
      "utf8",
    );
    git(repo, ["add", "src/app.ts"]);
    git(repo, ["commit", "-q", "-m", "chore: sanitize repository"], {
      GIT_AUTHOR_NAME: "Sieve Maintainer",
      GIT_AUTHOR_EMAIL: "10001+maintainer@users.noreply.github.com",
      GIT_COMMITTER_NAME: "Sieve Maintainer",
      GIT_COMMITTER_EMAIL: "10001+maintainer@users.noreply.github.com",
    });

    // Working tree / HEAD is clean now.
    const treeReport = await auditTrackedTree(repo, extraHashes);
    expect(treeReport.ok).toBe(true);
    expect(treeReport.findings).toEqual([]);

    // Full git history MUST catch every single planted historical leak!
    const historyReport = await auditGitHistory(repo, extraHashes);
    expect(historyReport.ok).toBe(false);
    expect(historyReport.commitsScanned).toBe(2);
    expect(historyReport.blobsScanned).toBeGreaterThanOrEqual(4);

    const categories = new Set(historyReport.findings.map((f) => f.category));
    expect(categories.has("unapproved-email")).toBe(true);
    expect(categories.has("forbidden-path")).toBe(true);
    expect(categories.has("secret")).toBe(true);
    expect(categories.has("forbidden-token-digest")).toBe(true);
    expect(categories.has("host-abs-path")).toBe(true);
    expect(categories.has("cloudflare-access-host")).toBe(true);

    const sources = new Set(historyReport.findings.map((f) => f.source));
    expect(sources.has("git-commit")).toBe(true);
    expect(sources.has("git-tree")).toBe(true);
    expect(sources.has("git-blob")).toBe(true);

    expect(
      historyReport.findings.some((f) => f.category === "forbidden-path" && f.file.endsWith(":.env")),
    ).toBe(true);
    expect(
      historyReport.findings.some(
        (f) => f.category === "forbidden-path" && f.file.includes(".trellis/tasks/01-internal/prd.md"),
      ),
    ).toBe(true);

    // Ensure confidential plaintext never leaks in history audit output.
    const serialized = JSON.stringify(historyReport.findings);
    expect(serialized).not.toContain(syntheticConfidential);
    expect(serialized).not.toContain(syntheticCommitSecret);
    expect(serialized).not.toContain(privateEmail);
    expect(serialized).not.toContain(syntheticSecret);

    // Also verify untracked non-ignored files & force-tracked .trellis/workspace in working tree are caught.
    await mkdir(path.join(repo, ".trellis", "workspace", "dev"), { recursive: true });
    await writeFile(path.join(repo, ".trellis", "workspace", "dev", "notes.md"), "internal\n", "utf8");
    await writeFile(path.join(repo, "untracked-leak.txt"), `leak=${syntheticSecret}\n`, "utf8");
    const dirtyTree = await auditTrackedTree(repo, extraHashes);
    expect(dirtyTree.ok).toBe(false);
    expect(
      dirtyTree.findings.some(
        (f) => f.category === "forbidden-path" && f.file === ".trellis/workspace/dev/notes.md",
      ),
    ).toBe(true);
    expect(
      dirtyTree.findings.some((f) => f.category === "secret" && f.file === "untracked-leak.txt"),
    ).toBe(true);
  });

  it("passes with 0 findings on a clean synthetic git repository (both working tree and --git-history CLI)", async () => {
    const repo = await makeTempDir("audit-oss-clean-");
    git(repo, ["init", "-q", "-b", "main"]);

    await writeFile(path.join(repo, "README.md"), "# Clean OSS Repo\nContact: contact@sieve-tech.com\n", "utf8");
    await writeFile(
      path.join(repo, "binary.png"),
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]),
    );
    git(repo, ["add", "README.md", "binary.png"]);
    git(repo, ["commit", "-q", "-m", "chore: initial clean OSS release"], {
      GIT_AUTHOR_NAME: "Sieve Engineering",
      GIT_AUTHOR_EMAIL: "99999+sieve-eng@users.noreply.github.com",
      GIT_COMMITTER_NAME: "Sieve Engineering",
      GIT_COMMITTER_EMAIL: "99999+sieve-eng@users.noreply.github.com",
    });

    const report = await runAudit({ repoRoot: repo, gitHistory: true });
    expect(report.ok).toBe(true);
    expect(report.findings).toEqual([]);
    expect(report.tree.filesScanned).toBe(2);
    expect(report.history?.commitsScanned).toBe(1);

    const exitCode = await runAuditCli(["--git-history", "--root", repo]);
    expect(exitCode).toBe(0);
  });
});

describe("repository OSS governance and CI wiring contracts", () => {
  it("contains LICENSE, NOTICE, SECURITY.md, CONTRIBUTING.md, Apache-2.0 licenses, CI audit:oss step, and 0 tracked-tree findings", async () => {
    for (const rel of ["LICENSE", "NOTICE", "SECURITY.md", "CONTRIBUTING.md", "scripts/audit-oss.ts"]) {
      await expect(access(path.join(REPO_ROOT, rel)), `Missing required OSS file ${rel}`).resolves.toBeUndefined();
    }

    const [license, notice, security, contributing, ciYml, rootPkgRaw] = await Promise.all([
      readFile(path.join(REPO_ROOT, "LICENSE"), "utf8"),
      readFile(path.join(REPO_ROOT, "NOTICE"), "utf8"),
      readFile(path.join(REPO_ROOT, "SECURITY.md"), "utf8"),
      readFile(path.join(REPO_ROOT, "CONTRIBUTING.md"), "utf8"),
      readFile(path.join(REPO_ROOT, ".github", "workflows", "ci.yml"), "utf8"),
      readFile(path.join(REPO_ROOT, "package.json"), "utf8"),
    ]);

    expect(license).toContain("Apache License");
    expect(license).toContain("Version 2.0, January 2004");
    expect(license).toContain("Copyright 2026 Sieve Technology");

    expect(notice).toContain("Copyright 2026 Sieve Technology");
    expect(notice).toContain("sieve-lockup-color.svg");
    expect(notice).toContain("sieve-lockup-reverse.svg");
    expect(notice).toContain("og.png");
    expect(notice).toContain("Section 6");

    expect(security).toContain("contact@sieve-tech.com");
    expect(contributing).toContain("pnpm verify:all");
    expect(contributing).toContain("pnpm audit:oss");

    expect(ciYml).toContain("pnpm audit:oss");

    const rootPkg = JSON.parse(rootPkgRaw) as {
      private?: boolean;
      license?: string;
      scripts?: Record<string, string>;
    };
    expect(rootPkg.private).toBe(true);
    expect(rootPkg.license).toBe("Apache-2.0");
    expect(rootPkg.scripts?.["audit:oss"]).toBe("node scripts/audit-oss.ts");

    const treeReport = await auditTrackedTree(REPO_ROOT);
    expect(treeReport.findings).toEqual([]);
    expect(treeReport.ok).toBe(true);
  });
});
