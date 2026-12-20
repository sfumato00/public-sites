import { execFileSync, spawnSync } from "node:child_process";
import { access, constants, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  CliUsageError,
  classifyContentReleaseReadiness,
  discoverSites,
  normalizeSiteUrl,
  parseResolveArgs,
  resolveAffectedSites,
  type SiteDescriptor,
} from "../src/resolve-affected-sites.ts";
import {
  extractJsonObjects,
  normalizeCfUrl,
  parseCfOutput,
  parseCfOutputArgs,
  runParseCfOutputCli,
  stripAnsi,
} from "../src/parse-cf-output.ts";
import {
  evaluateSmokeResponse,
  isCloudflareAccessRedirect,
  parseSmokeArgs,
  runSmokeCli,
  runSmokeProbe,
} from "../src/smoke-live.ts";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEPLOY_DIR = path.resolve(TEST_DIR, "..");
const REPO_ROOT = path.resolve(DEPLOY_DIR, "../..");
const RESOLVE_CLI = path.join(DEPLOY_DIR, "src", "resolve-affected-sites.ts");
const PARSE_CF_CLI = path.join(DEPLOY_DIR, "src", "parse-cf-output.ts");
const SMOKE_CLI = path.join(DEPLOY_DIR, "src", "smoke-live.ts");
const DEPLOY_SH = path.join(DEPLOY_DIR, "deploy.sh");
const RESEND_DNS_SH = path.join(DEPLOY_DIR, "setup-resend-dns.sh");

const tempDirs: string[] = [];

async function makeTempDir(prefix = "public-sites-deploy-"): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function seedFixtureSite(
  rootDir: string,
  id: string,
  opts: {
    packageName?: string;
    scripts?: Record<string, string>;
    contentYaml: string;
    includeCfConfig?: boolean;
  },
): Promise<void> {
  const siteDir = path.join(rootDir, "sites", id);
  await mkdir(siteDir, { recursive: true });
  await writeFile(
    path.join(siteDir, "package.json"),
    JSON.stringify(
      {
        name: opts.packageName ?? `@public-sites/${id}`,
        version: "0.1.0",
        private: true,
        type: "module",
        scripts: opts.scripts ?? {},
      },
      null,
      2,
    ),
  );
  await writeFile(path.join(siteDir, "content.yaml"), opts.contentYaml);
  if (opts.includeCfConfig !== false) {
    await writeFile(path.join(siteDir, "cloudflare.config.ts"), "export default {};\n");
  }
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("classifyContentReleaseReadiness & normalizeSiteUrl", () => {
  it("accepts clean content and normalizes site_url without trailing slash", () => {
    const res = classifyContentReleaseReadiness({
      site_url: "  https://Sieve-Tech.com///  ",
      stealth: true,
      contact: { email: "contact@sieve-tech.com", linkedin: "" },
      founders: [{ name: "John L.", bio: ["Deterministic kernels."], photo: "" }],
    });
    expect(res.releaseReady).toBe(true);
    expect(res.siteUrl).toBe("https://sieve-tech.com");
    expect(res.stealth).toBe(true);
    expect(res.placeholderPaths).toEqual([]);
  });

  it("marks releaseReady false when any nested leaf starts with TODO: or equals TBD", () => {
    const todoRes = classifyContentReleaseReadiness({
      site_url: "https://tlbb.example.com",
      stealth: false,
      contact: { email: "  TODO: add contact email" },
    });
    expect(todoRes.releaseReady).toBe(false);
    expect(todoRes.siteUrl).toBe("https://tlbb.example.com");
    expect(todoRes.placeholderPaths).toEqual(["contact.email"]);

    const tbdRes = classifyContentReleaseReadiness({
      site_url: "https://shopify.example.com",
      founders: [{ name: "TBD", bio: ["ok"] }],
    });
    expect(tbdRes.releaseReady).toBe(false);
    expect(tbdRes.placeholderPaths).toEqual(["founders[0].name"]);
  });

  it("rejects missing, non-http(s), or placeholder site_url values", () => {
    expect(normalizeSiteUrl(undefined)).toBeNull();
    expect(normalizeSiteUrl("")).toBeNull();
    expect(normalizeSiteUrl("ftp://example.com")).toBeNull();
    expect(normalizeSiteUrl("TODO: https://example.com")).toBeNull();
    expect(normalizeSiteUrl("https://TBD.example.com")).toBeNull();
    expect(normalizeSiteUrl("https://user:pass@example.com")).toBeNull();

    const missingUrl = classifyContentReleaseReadiness({ stealth: false, meta: { title: "Hi" } });
    expect(missingUrl.releaseReady).toBe(false);
    expect(missingUrl.siteUrl).toBeNull();
  });
});

describe("discoverSites & resolveAffectedSites", () => {
  it("discovers real repository sites (sieve-banking, sieve-tech) deterministically", async () => {
    const sites = await discoverSites(REPO_ROOT);
    expect(sites).toEqual([
      {
        id: "sieve-banking",
        packageName: "@public-sites/sieve-banking",
        releaseReady: true,
        hasScreensSmoke: true,
        hasDeckPdf: false,
        siteUrl: "https://banking.sieve-tech.com",
        stealth: true,
      },
      {
        id: "sieve-tech",
        packageName: "@public-sites/sieve-tech",
        releaseReady: true,
        hasScreensSmoke: false,
        hasDeckPdf: true,
        siteUrl: "https://sieve-tech.com",
        stealth: true,
      },
    ]);
  });

  it("classifies fixture release-ready and placeholder sites while ignoring incomplete dirs", async () => {
    const root = await makeTempDir();
    await seedFixtureSite(root, "alpha", {
      scripts: { "screens:smoke": "node src/smoke.ts", "deck:pdf": "node src/pdf.ts" },
      contentYaml: 'site_url: "https://alpha.example.com/"\nstealth: false\nmeta:\n  title: "Alpha"\n',
    });
    await seedFixtureSite(root, "tlbb", {
      contentYaml:
        'site_url: "https://tlbb.example.com"\nstealth: true\ncontact:\n  email: "TODO: owner email"\n',
    });
    await seedFixtureSite(root, "shopify", {
      contentYaml: 'site_url: "TBD"\nmeta:\n  title: "Shopify"\n',
    });
    await seedFixtureSite(root, "incomplete", {
      includeCfConfig: false,
      contentYaml: 'site_url: "https://incomplete.example.com"\n',
    });
    await writeFile(path.join(root, "sites", "README.md"), "# sites\n");

    const sites = await discoverSites(root);
    expect(sites.map((s) => s.id)).toEqual(["alpha", "shopify", "tlbb"]);
    expect(sites.find((s) => s.id === "alpha")).toEqual({
      id: "alpha",
      packageName: "@public-sites/alpha",
      releaseReady: true,
      hasScreensSmoke: true,
      hasDeckPdf: true,
      siteUrl: "https://alpha.example.com",
      stealth: false,
    });
    expect(sites.find((s) => s.id === "tlbb")?.releaseReady).toBe(false);
    expect(sites.find((s) => s.id === "tlbb")?.siteUrl).toBe("https://tlbb.example.com");
    expect(sites.find((s) => s.id === "shopify")?.releaseReady).toBe(false);
    expect(sites.find((s) => s.id === "shopify")?.siteUrl).toBeNull();
  });

  it("enforces strict D-PS-1 per-site isolation vs shared-package fan-out vs docs/workflow zero-impact", () => {
    const sites: SiteDescriptor[] = [
      {
        id: "sieve-banking",
        packageName: "@public-sites/sieve-banking",
        releaseReady: true,
        hasScreensSmoke: true,
        hasDeckPdf: false,
        siteUrl: "https://banking.sieve-tech.com",
        stealth: true,
      },
      {
        id: "sieve-tech",
        packageName: "@public-sites/sieve-tech",
        releaseReady: true,
        hasScreensSmoke: false,
        hasDeckPdf: true,
        siteUrl: "https://sieve-tech.com",
        stealth: true,
      },
      {
        id: "tlbb",
        packageName: "@public-sites/tlbb",
        releaseReady: false,
        hasScreensSmoke: false,
        hasDeckPdf: false,
        siteUrl: null,
        stealth: true,
      },
    ];

    const onlyTech = resolveAffectedSites(sites, ["sites/sieve-tech/content.yaml"]);
    expect(onlyTech.affectedAllSites).toEqual(["sieve-tech"]);
    expect(onlyTech.affectedReleaseSites).toEqual(["sieve-tech"]);
    expect(onlyTech.matrixAffectedRelease.map((s) => s.id)).toEqual(["sieve-tech"]);

    const onlyBanking = resolveAffectedSites(sites, ["./sites/sieve-banking/src/build.ts"]);
    expect(onlyBanking.affectedAllSites).toEqual(["sieve-banking"]);
    expect(onlyBanking.affectedReleaseSites).toEqual(["sieve-banking"]);

    const onlyPlaceholder = resolveAffectedSites(sites, ["sites/tlbb/content.yaml"]);
    expect(onlyPlaceholder.affectedAllSites).toEqual(["tlbb"]);
    expect(onlyPlaceholder.affectedReleaseSites).toEqual([]);
    expect(onlyPlaceholder.matrixAffectedRelease).toEqual([]);

    for (const sharedPath of [
      "packages/ui/base-a11y.css",
      "packages/deploy/src/smoke-live.ts",
      "contracts/showcase-bundle.v1.schema.json",
      "package.json",
      "pnpm-lock.yaml",
      "tsconfig.base.json",
      "pnpm-workspace.yaml",
    ]) {
      const shared = resolveAffectedSites(sites, [sharedPath]);
      expect(shared.affectedAllSites).toEqual(["sieve-banking", "sieve-tech", "tlbb"]);
      expect(shared.affectedReleaseSites).toEqual(["sieve-banking", "sieve-tech"]);
      expect(shared.matrixAffectedRelease.map((s) => s.id)).toEqual(["sieve-banking", "sieve-tech"]);
    }

    const metaOnly = resolveAffectedSites(sites, [
      ".github/workflows/ci.yml",
      ".trellis/tasks/12-19-github-actions-cicd/prd.md",
      "README.md",
      ".gitignore",
      "sites/removed-site/index.ts",
    ]);
    expect(metaOnly.affectedAllSites).toEqual([]);
    expect(metaOnly.affectedReleaseSites).toEqual([]);
    expect(metaOnly.matrixAffectedRelease).toEqual([]);

    const defaultAll = resolveAffectedSites(sites);
    expect(defaultAll.affectedAllSites).toEqual(["sieve-banking", "sieve-tech", "tlbb"]);
    expect(defaultAll.affectedReleaseSites).toEqual(["sieve-banking", "sieve-tech"]);
  });

  it("runs CLI natively with --json, --changed-files, and --base/--head including zero-SHA fallback", async () => {
    const out = execFileSync("node", [RESOLVE_CLI, "--json"], {
      cwd: REPO_ROOT,
      encoding: "utf8",
    }).trim();
    expect(out.includes("\n")).toBe(false);
    const parsed = JSON.parse(out) as Record<string, unknown>;
    expect(Object.keys(parsed)).toEqual([
      "allSites",
      "releaseReadySites",
      "affectedAllSites",
      "affectedReleaseSites",
      "sites",
      "matrixAll",
      "matrixReleaseReady",
      "matrixAffectedRelease",
    ]);
    expect(parsed.allSites).toEqual(["sieve-banking", "sieve-tech"]);
    expect(parsed.releaseReadySites).toEqual(["sieve-banking", "sieve-tech"]);

    const tmp = await makeTempDir();
    const changedFile = path.join(tmp, "changed.txt");
    await writeFile(changedFile, "\n.github/workflows/ci.yml\nsites/sieve-tech/content.yaml\n");
    const filteredOut = execFileSync(
      "node",
      [RESOLVE_CLI, "--changed-files", changedFile, "--json"],
      { cwd: REPO_ROOT, encoding: "utf8" },
    ).trim();
    const filtered = JSON.parse(filteredOut) as {
      affectedAllSites: string[];
      affectedReleaseSites: string[];
    };
    expect(filtered.affectedAllSites).toEqual(["sieve-tech"]);
    expect(filtered.affectedReleaseSites).toEqual(["sieve-tech"]);

    const zeroShaOut = execFileSync(
      "node",
      [RESOLVE_CLI, "--base", "0000000000000000000000000000000000000000", "--head", "HEAD", "--json"],
      { cwd: REPO_ROOT, encoding: "utf8" },
    ).trim();
    expect((JSON.parse(zeroShaOut) as { affectedReleaseSites: string[] }).affectedReleaseSites).toEqual([
      "sieve-banking",
      "sieve-tech",
    ]);

    const emptyBaseOut = execFileSync(
      "node",
      [RESOLVE_CLI, "--base", "", "--head", "HEAD", "--json"],
      { cwd: REPO_ROOT, encoding: "utf8" },
    ).trim();
    expect((JSON.parse(emptyBaseOut) as { affectedReleaseSites: string[] }).affectedReleaseSites).toEqual([
      "sieve-banking",
      "sieve-tech",
    ]);

    const gitRepo = await makeTempDir("public-sites-git-");
    await seedFixtureSite(gitRepo, "site-a", {
      contentYaml: 'site_url: "https://a.example.com"\n',
    });
    await seedFixtureSite(gitRepo, "site-b", {
      contentYaml: 'site_url: "https://b.example.com"\n',
    });
    execFileSync("git", ["init", "-q"], { cwd: gitRepo });
    execFileSync("git", ["config", "user.email", "test@ci.example"], { cwd: gitRepo });
    execFileSync("git", ["config", "user.name", "Test"], { cwd: gitRepo });
    execFileSync("git", ["add", "."], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "initial"], { cwd: gitRepo });
    const baseSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: gitRepo,
      encoding: "utf8",
    }).trim();

    await writeFile(path.join(gitRepo, "sites/site-a/content.yaml"), 'site_url: "https://a.example.com"\nstealth: true\n');
    execFileSync("git", ["add", "."], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "edit site-a"], { cwd: gitRepo });
    const headSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: gitRepo,
      encoding: "utf8",
    }).trim();

    const gitDiffOut = execFileSync(
      "node",
      [RESOLVE_CLI, "--root", gitRepo, "--base", baseSha, "--head", headSha, "--json"],
      { cwd: REPO_ROOT, encoding: "utf8" },
    ).trim();
    expect((JSON.parse(gitDiffOut) as { affectedReleaseSites: string[] }).affectedReleaseSites).toEqual([
      "site-a",
    ]);

    await writeFile(path.join(gitRepo, "README.md"), "# docs\n");
    execFileSync("git", ["add", "."], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "docs only"], { cwd: gitRepo });
    const docsSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: gitRepo,
      encoding: "utf8",
    }).trim();
    const docsDiffOut = execFileSync(
      "node",
      [RESOLVE_CLI, "--root", gitRepo, "--base", headSha, "--head", docsSha, "--json"],
      { cwd: REPO_ROOT, encoding: "utf8" },
    ).trim();
    expect((JSON.parse(docsDiffOut) as { affectedReleaseSites: string[] }).affectedReleaseSites).toEqual([]);

    const missingRefOut = execFileSync(
      "node",
      [RESOLVE_CLI, "--root", gitRepo, "--base", "deadbeefdeadbeefdeadbeefdeadbeefdeadbeef", "--head", docsSha, "--json"],
      { cwd: REPO_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ).trim();
    expect((JSON.parse(missingRefOut) as { affectedReleaseSites: string[] }).affectedReleaseSites).toEqual([
      "site-a",
      "site-b",
    ]);
  });

  it("uses three-dot --merge-base diff on PRs so advanced main commits never leak sibling sites (D-PS-1)", async () => {
    const gitRepo = await makeTempDir("public-sites-merge-base-");
    await seedFixtureSite(gitRepo, "site-a", {
      contentYaml: 'site_url: "https://a.example.com"\nmeta:\n  title: "A"\n',
    });
    await seedFixtureSite(gitRepo, "site-b", {
      contentYaml: 'site_url: "https://b.example.com"\nmeta:\n  title: "B"\n',
    });

    execFileSync("git", ["init", "-q", "-b", "main"], { cwd: gitRepo });
    execFileSync("git", ["config", "user.email", "test@ci.example"], { cwd: gitRepo });
    execFileSync("git", ["config", "user.name", "Test"], { cwd: gitRepo });
    execFileSync("git", ["add", "."], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "initial"], { cwd: gitRepo });

    // Branch a PR off initial main and edit ONLY site-a.
    execFileSync("git", ["checkout", "-q", "-b", "pr-site-a"], { cwd: gitRepo });
    await writeFile(
      path.join(gitRepo, "sites/site-a/content.yaml"),
      'site_url: "https://a.example.com"\nmeta:\n  title: "A updated in PR"\n',
    );
    execFileSync("git", ["add", "."], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "pr edit site-a"], { cwd: gitRepo });
    const prHeadSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: gitRepo,
      encoding: "utf8",
    }).trim();

    // Advance main with an unrelated sibling commit on site-b.
    execFileSync("git", ["checkout", "-q", "main"], { cwd: gitRepo });
    await writeFile(
      path.join(gitRepo, "sites/site-b/content.yaml"),
      'site_url: "https://b.example.com"\nmeta:\n  title: "B updated on main"\n',
    );
    execFileSync("git", ["add", "."], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "main edit site-b"], { cwd: gitRepo });
    const advancedMainSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: gitRepo,
      encoding: "utf8",
    }).trim();

    // Three-dot --merge-base MUST detect only the PR's site-a (never advanced main's site-b).
    const mergeBaseOut = execFileSync(
      "node",
      [
        RESOLVE_CLI,
        "--root",
        gitRepo,
        "--base",
        advancedMainSha,
        "--head",
        prHeadSha,
        "--merge-base",
        "--json",
      ],
      { cwd: REPO_ROOT, encoding: "utf8" },
    ).trim();
    const mergeBaseParsed = JSON.parse(mergeBaseOut) as {
      affectedAllSites: string[];
      affectedReleaseSites: string[];
    };
    expect(mergeBaseParsed.affectedAllSites).toEqual(["site-a"]);
    expect(mergeBaseParsed.affectedReleaseSites).toEqual(["site-a"]);

    // Two-dot diff (without --merge-base) leaks advanced main's site-b.
    const twoDotOut = execFileSync(
      "node",
      [RESOLVE_CLI, "--root", gitRepo, "--base", advancedMainSha, "--head", prHeadSha, "--json"],
      { cwd: REPO_ROOT, encoding: "utf8" },
    ).trim();
    const twoDotParsed = JSON.parse(twoDotOut) as {
      affectedAllSites: string[];
      affectedReleaseSites: string[];
    };
    expect(twoDotParsed.affectedAllSites).toEqual(["site-a", "site-b"]);
    expect(twoDotParsed.affectedReleaseSites).toEqual(["site-a", "site-b"]);

    // CLI rejects invalid --merge-base flag combinations with exit 2.
    const noRange = spawnSync("node", [RESOLVE_CLI, "--merge-base"], { encoding: "utf8" });
    expect(noRange.status).toBe(2);
    const withChangedFiles = spawnSync(
      "node",
      [RESOLVE_CLI, "--changed-files", "changed.txt", "--merge-base"],
      { encoding: "utf8" },
    );
    expect(withChangedFiles.status).toBe(2);
  });

  it("passes --no-renames in both two-dot and --merge-base diffs so cross-site moves affect both sites", async () => {
    const gitRepo = await makeTempDir("public-sites-no-renames-");
    await seedFixtureSite(gitRepo, "site-a", {
      contentYaml: 'site_url: "https://a.example.com"\n',
    });
    await seedFixtureSite(gitRepo, "site-b", {
      contentYaml: 'site_url: "https://b.example.com"\n',
    });

    const movableContent = Array.from({ length: 16 }, (_, idx) => `shared-line-${idx}`).join("\n") + "\n";
    await writeFile(path.join(gitRepo, "sites/site-a/moved.txt"), movableContent);

    execFileSync("git", ["init", "-q", "-b", "main"], { cwd: gitRepo });
    execFileSync("git", ["config", "user.email", "test@ci.example"], { cwd: gitRepo });
    execFileSync("git", ["config", "user.name", "Test"], { cwd: gitRepo });
    execFileSync("git", ["add", "."], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "initial"], { cwd: gitRepo });
    const baseSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: gitRepo,
      encoding: "utf8",
    }).trim();

    execFileSync("git", ["mv", "sites/site-a/moved.txt", "sites/site-b/moved.txt"], { cwd: gitRepo });
    execFileSync("git", ["commit", "-q", "-m", "move file from site-a to site-b"], { cwd: gitRepo });
    const headSha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: gitRepo,
      encoding: "utf8",
    }).trim();

    for (const extraArgs of [[], ["--merge-base"]]) {
      const out = execFileSync(
        "node",
        [RESOLVE_CLI, "--root", gitRepo, "--base", baseSha, "--head", headSha, ...extraArgs, "--json"],
        { cwd: REPO_ROOT, encoding: "utf8" },
      ).trim();
      expect((JSON.parse(out) as { affectedReleaseSites: string[] }).affectedReleaseSites).toEqual([
        "site-a",
        "site-b",
      ]);
    }
  });
});

describe("parse-cf-output", () => {
  const PREVIEW_UUID = "11111111-1111-4111-8111-111111111111";
  const DEPLOYMENT_UUID = "22222222-2222-4222-8222-222222222222";
  const VERSION_UUID = "33333333-3333-4333-8333-333333333333";

  it("extracts stable preview_urls[0] and deployment_id from real cf@1.2.0 previews deploy JSON", () => {
    const cfPreviewJson = JSON.stringify(
      {
        type: "preview",
        version: 1,
        preview_id: PREVIEW_UUID,
        preview_name: "pr-42",
        preview_slug: "pr-42",
        preview_urls: ["https://pr-42-sieve-tech-site.sieve-acct.workers.dev"],
        deployment_id: DEPLOYMENT_UUID,
        deployment_urls: ["https://deadbeef-sieve-tech-site.sieve-acct.workers.dev"],
      },
      null,
      2,
    );

    const parsed = parseCfOutput(cfPreviewJson, "preview");
    expect(parsed).toEqual({
      url: "https://pr-42-sieve-tech-site.sieve-acct.workers.dev",
      versionId: DEPLOYMENT_UUID,
      previewId: PREVIEW_UUID,
      deploymentId: DEPLOYMENT_UUID,
      source: "json",
    });

    // Falls back to deployment_urls[0] and preview_id when preview_urls / deployment_id are absent.
    const fallbackJson = JSON.stringify({
      type: "preview",
      version: 1,
      preview_id: PREVIEW_UUID,
      preview_urls: [],
      deployment_urls: ["https://deadbeef-sieve-tech-site.sieve-acct.workers.dev/"],
    });
    const parsedFallback = parseCfOutput(fallbackJson, "preview");
    expect(parsedFallback.url).toBe("https://deadbeef-sieve-tech-site.sieve-acct.workers.dev");
    expect(parsedFallback.versionId).toBe(PREVIEW_UUID);
    expect(parsedFallback.source).toBe("json");
  });

  it("handles multiline cf@1.2.0 JSON mixed with pnpm build stdout, ANSI codes, stray braces, and unrelated JSON", () => {
    const mixedLog = [
      "> @public-sites/sieve-tech@0.1.0 build /workspace/sites/sieve-tech",
      "> node src/build.ts",
      '{"builtFiles": 14, "url": "https://sieve-tech.com"}',
      "warning: unmatched { brace in css comment",
      "\u001B[32m✓\u001B[0m Build passed",
      "{",
      '  \u001B[36m"type"\u001B[0m: \u001B[32m"preview"\u001B[0m,',
      '  \u001B[36m"version"\u001B[0m: \u001B[33m1\u001B[0m,',
      `  \u001B[36m"preview_id"\u001B[0m: \u001B[32m"${PREVIEW_UUID}"\u001B[0m,`,
      '  \u001B[36m"preview_name"\u001B[0m: \u001B[32m"pr-77"\u001B[0m,',
      '  \u001B[36m"preview_slug"\u001B[0m: \u001B[32m"pr-77"\u001B[0m,',
      '  \u001B[36m"preview_urls"\u001B[0m: [',
      '    \u001B[32m"https://pr-77-sieve-banking-site.sieve-acct.workers.dev"\u001B[0m',
      "  ],",
      `  \u001B[36m"deployment_id"\u001B[0m: \u001B[32m"${DEPLOYMENT_UUID}"\u001B[0m,`,
      '  \u001B[36m"deployment_urls"\u001B[0m: [',
      '    \u001B[32m"https://abcd1234-sieve-banking-site.sieve-acct.workers.dev"\u001B[0m',
      "  ]",
      "}",
    ].join("\n");

    expect(extractJsonObjects(stripAnsi(mixedLog)).length).toBe(2);
    const parsed = parseCfOutput(mixedLog, "preview");
    expect(parsed.url).toBe("https://pr-77-sieve-banking-site.sieve-acct.workers.dev");
    expect(parsed.versionId).toBe(DEPLOYMENT_UUID);
    expect(parsed.previewId).toBe(PREVIEW_UUID);
    expect(parsed.source).toBe("json");
  });

  it("falls back to ANSI-stripped labeled text regexes and skips placeholder URLs", () => {
    const labeledText = [
      "Note: preview URLs look like https://<VERSION_PREFIX>-sieve-tech.<YOUR_SUBDOMAIN>.workers.dev",
      "Docs: https://example.workers.dev",
      `\u001B[34mVersion Preview URL:\u001B[0m https://abcd1234-sieve-tech-site.sieve-acct.workers.dev`,
      `\u001B[32mPreview Alias URL:\u001B[0m https://pr-9-sieve-tech-site.sieve-acct.workers.dev`,
      `Request ID: ${PREVIEW_UUID}`,
      `\u001B[1mCurrent Version ID:\u001B[0m ${VERSION_UUID}`,
    ].join("\n");

    const parsedLabeled = parseCfOutput(labeledText, "preview");
    expect(parsedLabeled.url).toBe("https://pr-9-sieve-tech-site.sieve-acct.workers.dev");
    expect(parsedLabeled.versionId).toBe(VERSION_UUID);
    expect(parsedLabeled.source).toBe("text");

    // Unlabeled text fallback prefers allUrls[0] after skipping placeholder URLs.
    const unlabeledText = [
      "Example: https://example.workers.dev",
      "Template: https://pr-1.example.workers.dev",
      "Placeholder: https://<VERSION_PREFIX>.sieve-acct.workers.dev",
      "Primary: https://pr-10-sieve-tech-site.sieve-acct.workers.dev",
      "Secondary: https://ffff0000-sieve-tech-site.sieve-acct.workers.dev",
      `Uploaded ${DEPLOYMENT_UUID}`,
    ].join("\n");

    const parsedUnlabeled = parseCfOutput(unlabeledText, "preview");
    expect(parsedUnlabeled.url).toBe("https://pr-10-sieve-tech-site.sieve-acct.workers.dev");
    expect(parsedUnlabeled.versionId).toBe(DEPLOYMENT_UUID);
    expect(parsedUnlabeled.source).toBe("text");

    // Release text output from cf deploy.
    const releaseText = [
      "Deployed sieve-tech-site triggers (1.2s)",
      "  sieve-tech.com (custom domain)",
      `Current Version ID: ${VERSION_UUID}`,
    ].join("\n");
    const parsedRelease = parseCfOutput(releaseText, "release");
    expect(parsedRelease.url).toBe("");
    expect(parsedRelease.versionId).toBe(VERSION_UUID);
    expect(parsedRelease.source).toBe("text");
  });

  it("rejects missing and placeholder URLs and enforces CLI exit codes and GITHUB_OUTPUT writing", async () => {
    for (const bad of [
      "https://example.workers.dev",
      "https://pr-12.example.workers.dev",
      "https://<VERSION_PREFIX>-sieve-tech.<YOUR_SUBDOMAIN>.workers.dev",
      "https://sieve-tech.your-subdomain.workers.dev",
      "http://pr-12-sieve-tech-site.sieve-acct.workers.dev",
      "https://user:pass@pr-12-sieve-tech-site.sieve-acct.workers.dev",
      "https://pr-12-sieve-tech-site.sieve-acct.workers.dev:8443",
    ]) {
      expect(normalizeCfUrl(bad, { requireWorkersDev: true })).toBeNull();
    }

    const placeholderJson = JSON.stringify({
      type: "preview",
      preview_id: PREVIEW_UUID,
      preview_urls: ["https://example.workers.dev"],
      deployment_id: DEPLOYMENT_UUID,
      deployment_urls: ["https://<VERSION_PREFIX>-site.<YOUR_SUBDOMAIN>.workers.dev"],
    });
    const parsedPlaceholder = parseCfOutput(placeholderJson, "preview");
    expect(parsedPlaceholder.url).toBe("");

    const tmp = await makeTempDir("public-sites-parse-cf-");
    const badLog = path.join(tmp, "bad.log");
    const goodLog = path.join(tmp, "good.log");
    const ghOutput = path.join(tmp, "github-output.txt");

    await writeFile(badLog, placeholderJson);
    await writeFile(
      goodLog,
      JSON.stringify(
        {
          type: "preview",
          version: 1,
          preview_id: PREVIEW_UUID,
          preview_urls: ["https://pr-55-sieve-tech-site.sieve-acct.workers.dev"],
          deployment_id: DEPLOYMENT_UUID,
          deployment_urls: ["https://beef1234-sieve-tech-site.sieve-acct.workers.dev"],
        },
        null,
        2,
      ),
    );

    // Preview mode fails closed (exit 1) when no valid non-placeholder preview URL exists.
    const failPreview = spawnSync("node", [PARSE_CF_CLI, "--file", badLog, "--mode", "preview"], {
      encoding: "utf8",
    });
    expect(failPreview.status).toBe(1);

    // Release and dry-run modes exit 0 even when URL is absent.
    const okRelease = spawnSync("node", [PARSE_CF_CLI, "--file", badLog, "--mode", "release", "--json"], {
      encoding: "utf8",
    });
    expect(okRelease.status).toBe(0);
    expect((JSON.parse(okRelease.stdout.trim()) as { versionId: string }).versionId).toBe(DEPLOYMENT_UUID);

    const okDryRun = spawnSync("node", [PARSE_CF_CLI, "--file", badLog, "--mode", "dry-run", "--json"], {
      encoding: "utf8",
    });
    expect(okDryRun.status).toBe(0);

    // Writes exact key=value pairs to --github-output.
    const okPreview = spawnSync(
      "node",
      [
        PARSE_CF_CLI,
        "--file",
        goodLog,
        "--mode",
        "preview",
        "--github-output",
        ghOutput,
        "--url-key",
        "preview_url",
      ],
      { encoding: "utf8" },
    );
    expect(okPreview.status).toBe(0);
    const written = await readFile(ghOutput, "utf8");
    expect(written).toBe(
      `preview_url=https://pr-55-sieve-tech-site.sieve-acct.workers.dev\nversion_id=${DEPLOYMENT_UUID}\n`,
    );

    // Invalid CLI args & missing file exit 2.
    expect(() => parseCfOutputArgs(["--file", goodLog, "--mode", "bogus"])).toThrow();
    expect(await runParseCfOutputCli(["--mode", "preview"])).toBe(2);
    expect(
      await runParseCfOutputCli(["--file", path.join(tmp, "missing.log"), "--mode", "preview"]),
    ).toBe(2);
    expect(
      await runParseCfOutputCli(["--file", goodLog, "--mode", "preview", "--url-key", "bad-key!"]),
    ).toBe(2);
  });
});

describe("smoke-live", () => {
  const STRICT_HEADERS: Record<string, string> = {
    "content-security-policy":
      "default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
  };

  it("validates Cloudflare Access redirect locations strictly", () => {
    expect(
      isCloudflareAccessRedirect(
        "https://sieve.cloudflareaccess.com/cdn-cgi/access/login/sieve-tech.com?kid=abc", // oss-audit: allow-test-fixture
      ),
    ).toBe(true);
    expect(
      isCloudflareAccessRedirect(
        "https://sieve.cloudflareaccess.com:443/cdn-cgi/access/login/sieve-tech.com", // oss-audit: allow-test-fixture
      ),
    ).toBe(true);
    expect(
      isCloudflareAccessRedirect(
        "https://team.cloudflareaccess.com:8443/cdn-cgi/access/login/sieve-tech.com", // oss-audit: allow-test-fixture
      ),
    ).toBe(false);
    expect(isCloudflareAccessRedirect("http://sieve.cloudflareaccess.com/login")).toBe(false); // oss-audit: allow-test-fixture
    expect(isCloudflareAccessRedirect("https://evil.example.com/cloudflareaccess.com")).toBe(false);
    expect(isCloudflareAccessRedirect("https://evilcloudflareaccess.com/login")).toBe(false);
    expect(isCloudflareAccessRedirect("https://cloudflareaccess.com/login")).toBe(false);
    expect(isCloudflareAccessRedirect("https://sieve.cloudflareaccess.com@evil.example.com/")).toBe( // oss-audit: allow-test-fixture
      false,
    );
    expect(isCloudflareAccessRedirect("/relative/login")).toBe(false);
    expect(isCloudflareAccessRedirect(null)).toBe(false);
  });

  it("evaluates preview 200 pass and header failures", () => {
    const ok = evaluateSmokeResponse(
      {
        status: 200,
        headers: { ...STRICT_HEADERS, "x-robots-tag": "noindex, nofollow" },
      },
      { mode: "preview", stealth: false },
    );
    expect(ok.ok).toBe(true);
    expect(ok.outcome).toBe("ok-200");

    const missingCsp = evaluateSmokeResponse(
      {
        status: 200,
        headers: {
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          "x-robots-tag": "noindex",
        },
      },
      { mode: "preview", stealth: false },
    );
    expect(missingCsp.ok).toBe(false);
    expect(missingCsp.failures.some((f) => f.includes("Content-Security-Policy"))).toBe(true);

    const missingNosniffAndNoindex = evaluateSmokeResponse(
      {
        status: 200,
        headers: {
          "content-security-policy": STRICT_HEADERS["content-security-policy"],
          "referrer-policy": "no-referrer",
        },
      },
      { mode: "preview", stealth: false },
    );
    expect(missingNosniffAndNoindex.ok).toBe(false);
    expect(missingNosniffAndNoindex.failures.some((f) => f.includes("X-Content-Type-Options"))).toBe(
      true,
    );
    expect(missingNosniffAndNoindex.failures.some((f) => f.includes("X-Robots-Tag"))).toBe(true);

    const previewRedirect = evaluateSmokeResponse(
      {
        status: 302,
        headers: { location: "https://sieve.cloudflareaccess.com/cdn-cgi/access/login/x" }, // oss-audit: allow-test-fixture
      },
      { mode: "preview", stealth: true },
    );
    expect(previewRedirect.ok).toBe(false);

    // Case-insensitive CSP directives and keywords per W3C CSP3 spec.
    const uppercaseCspOk = evaluateSmokeResponse(
      {
        status: 200,
        headers: {
          "content-security-policy":
            "DEFAULT-SRC 'SELF'; IMG-SRC 'SELF' DATA:; STYLE-SRC 'SELF'; FRAME-ANCESTORS 'NONE'",
          "x-content-type-options": "NOSNIFF",
          "referrer-policy": "NO-REFERRER",
          "x-robots-tag": "NOINDEX, NOFOLLOW",
        },
      },
      { mode: "preview", stealth: false },
    );
    expect(uppercaseCspOk.ok).toBe(true);

    const uppercaseUnsafeCspFail = evaluateSmokeResponse(
      {
        status: 200,
        headers: {
          "content-security-policy":
            "DEFAULT-SRC 'SELF' 'UNSAFE-INLINE'; STYLE-SRC 'SELF'; FRAME-ANCESTORS 'NONE'",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
          "x-robots-tag": "noindex",
        },
      },
      { mode: "preview", stealth: false },
    );
    expect(uppercaseUnsafeCspFail.ok).toBe(false);
    expect(uppercaseUnsafeCspFail.failures.some((f) => f.includes("unsafe"))).toBe(true);
  });

  it("evaluates public release and stealth release (302 Access gate & 200 noindex)", () => {
    const publicOk = evaluateSmokeResponse(
      { status: 200, headers: STRICT_HEADERS },
      { mode: "release", stealth: false },
    );
    expect(publicOk.ok).toBe(true);

    const publicRedirectFail = evaluateSmokeResponse(
      {
        status: 302,
        headers: { location: "https://sieve.cloudflareaccess.com/cdn-cgi/access/login/x" }, // oss-audit: allow-test-fixture
      },
      { mode: "release", stealth: false },
    );
    expect(publicRedirectFail.ok).toBe(false);

    const stealthAccessOk = evaluateSmokeResponse(
      {
        status: 302,
        headers: { location: "https://sieve.cloudflareaccess.com/cdn-cgi/access/login/sieve-tech.com" }, // oss-audit: allow-test-fixture
      },
      { mode: "release", stealth: true },
    );
    expect(stealthAccessOk.ok).toBe(true);
    expect(stealthAccessOk.outcome).toBe("access-gate-302");

    const stealthEvilRedirect = evaluateSmokeResponse(
      {
        status: 302,
        headers: { location: "https://evil.example.com/cloudflareaccess.com" },
      },
      { mode: "release", stealth: true },
    );
    expect(stealthEvilRedirect.ok).toBe(false);

    const stealthNonDefaultPortRedirect = evaluateSmokeResponse(
      {
        status: 302,
        headers: { location: "https://team.cloudflareaccess.com:8443/cdn-cgi/access/login/sieve-tech.com" }, // oss-audit: allow-test-fixture
      },
      { mode: "release", stealth: true },
    );
    expect(stealthNonDefaultPortRedirect.ok).toBe(false);

    const stealth200Ok = evaluateSmokeResponse(
      {
        status: 200,
        headers: { ...STRICT_HEADERS, "x-robots-tag": "noindex, nofollow" },
      },
      { mode: "release", stealth: true },
    );
    expect(stealth200Ok.ok).toBe(true);
    expect(stealth200Ok.outcome).toBe("ok-200");

    const stealth200NoRobots = evaluateSmokeResponse(
      { status: 200, headers: STRICT_HEADERS },
      { mode: "release", stealth: true },
    );
    expect(stealth200NoRobots.ok).toBe(false);
    expect(stealth200NoRobots.failures.some((f) => f.includes("X-Robots-Tag"))).toBe(true);

    const stealth502 = evaluateSmokeResponse(
      { status: 502, headers: {} },
      { mode: "release", stealth: true },
    );
    expect(stealth502.ok).toBe(false);
  });

  it("handles retry recovery and retry exhaustion using redirect: manual", async () => {
    const calls: RequestInit[] = [];
    const sleeps: number[] = [];
    let attempt = 0;

    const recoveringFetch: typeof globalThis.fetch = async (_input, init) => {
      calls.push(init ?? {});
      attempt += 1;
      if (attempt === 1) throw new Error("ECONNRESET");
      if (attempt === 2) return new Response("starting", { status: 503 });
      return new Response("ok", {
        status: 200,
        headers: { ...STRICT_HEADERS, "x-robots-tag": "noindex, nofollow" },
      });
    };

    const recovered = await runSmokeProbe({
      url: "https://pr-12-sieve-tech-site.workers.dev",
      mode: "preview",
      retries: 3,
      retryDelayMs: 50,
      fetchImpl: recoveringFetch,
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
    });
    expect(recovered.ok).toBe(true);
    expect(recovered.attempts).toBe(3);
    expect(sleeps).toEqual([50, 50]);
    expect(calls.every((init) => init.redirect === "manual")).toBe(true);

    const exhausted = await runSmokeProbe({
      url: "https://sieve-tech.com",
      mode: "release",
      stealth: true,
      retries: 3,
      retryDelayMs: 0,
      fetchImpl: async () => new Response("bad gateway", { status: 502 }),
    });
    expect(exhausted.ok).toBe(false);
    expect(exhausted.attempts).toBe(3);
    expect(exhausted.status).toBe(502);
    expect(exhausted.failures[0]).toContain("502");
  });

  it("validates CLI args and exit codes (0 pass, 1 fail, 2 invalid args)", async () => {
    expect(() => parseSmokeArgs(["--url", "https://sieve-tech.com", "--mode", "preview", "--expected-csp-self"])).not.toThrow();
    expect(await runSmokeCli(["--mode", "preview"])).toBe(2);
    expect(await runSmokeCli(["--url", "https://sieve-tech.com", "--mode", "invalid"])).toBe(2);
    expect(
      await runSmokeCli(["--url", "https://sieve-tech.com", "--mode", "release", "--stealth", "yes"]),
    ).toBe(2);

    const passCode = await runSmokeCli(
      ["--url", "https://sieve-tech.com", "--mode", "release", "--stealth", "true", "--retries", "1"],
      {
        fetchImpl: async () =>
          new Response(null, {
            status: 302,
            headers: { location: "https://sieve.cloudflareaccess.com/cdn-cgi/access/login/sieve-tech.com" }, // oss-audit: allow-test-fixture
          }),
      },
    );
    expect(passCode).toBe(0);

    const failCode = await runSmokeCli(
      ["--url", "https://sieve-tech.com", "--mode", "preview", "--retries", "1", "--retry-delay-ms", "0"],
      {
        fetchImpl: async () => new Response("err", { status: 500 }),
      },
    );
    expect(failCode).toBe(1);

    const proc = spawnSync("node", [SMOKE_CLI, "--url", "ftp://bad.example.com", "--mode", "preview"], {
      encoding: "utf8",
    });
    expect(proc.status).toBe(2);
  });
});

describe("deploy.sh hardening", () => {
  it("passes bash -n, keeps executable permission, and has zero wrangler references", async () => {
    const syntax = spawnSync("bash", ["-n", DEPLOY_SH, RESEND_DNS_SH], { encoding: "utf8" });
    expect(syntax.status).toBe(0);

    await expect(access(DEPLOY_SH, constants.X_OK)).resolves.toBeUndefined();

    const source = await readFile(DEPLOY_SH, "utf8");
    expect(source.toLowerCase()).not.toContain("wrangler");
  });

  it("sanitizes preview names deterministically (lowercase, collapse hyphens, <=48 chars, strip edge hyphens)", () => {
    const sanitize = (input: string): string => {
      const res = spawnSync(
        "bash",
        ["-c", 'source "$1" && sanitize_preview_name "$2"', "bash", DEPLOY_SH, input],
        { encoding: "utf8" },
      );
      expect(res.status).toBe(0);
      return res.stdout.trim();
    };

    expect(sanitize("PR_123/Fix--Upper")).toBe("pr-123-fix-upper");
    expect(sanitize("  --pr-42--  ")).toBe("pr-42");
    expect(sanitize(`${"a".repeat(47)}-bbbbbbbb`)).toBe("a".repeat(47));
    expect(sanitize("x".repeat(60))).toBe("x".repeat(48));
    expect(sanitize("---")).toBe("");
    expect(sanitize("///___")).toBe("");
    expect(sanitize("")).toBe("");
  });

  it("rejects empty sanitized preview slugs, invalid site IDs, and missing CI CLOUDFLARE_API_TOKEN with exit 2", () => {
    const emptySlug = spawnSync(DEPLOY_SH, ["sieve-tech", "preview", "---"], {
      encoding: "utf8",
      env: { ...process.env, CI: "", CLOUDFLARE_API_TOKEN: "dummy-token" },
    });
    expect(emptySlug.status).toBe(2);
    expect(emptySlug.stderr).toContain("invalid preview name");

    const explicitEmptyArg = spawnSync(DEPLOY_SH, ["sieve-tech", "preview", ""], {
      encoding: "utf8",
      env: { ...process.env, CI: "", CLOUDFLARE_API_TOKEN: "dummy-token" },
    });
    expect(explicitEmptyArg.status).toBe(2);
    expect(explicitEmptyArg.stderr).toContain("invalid preview name");

    for (const badSite of ["../sieve-tech", "Sieve-Tech", "sieve_tech", "a/b"]) {
      const res = spawnSync(DEPLOY_SH, [badSite, "dry-run"], { encoding: "utf8" });
      expect(res.status).toBe(2);
      expect(res.stderr).toContain("invalid site id");
    }

    for (const ciVal of ["true", "1"]) {
      for (const mode of ["preview", "release"]) {
        const envWithoutToken: NodeJS.ProcessEnv = { ...process.env, CI: ciVal };
        delete envWithoutToken.CLOUDFLARE_API_TOKEN;
        const res = spawnSync(DEPLOY_SH, ["sieve-tech", mode, "pr-7"], {
          encoding: "utf8",
          env: envWithoutToken,
        });
        expect(res.status).toBe(2);
        expect(res.stderr).toContain("CLOUDFLARE_API_TOKEN");

        const resEmpty = spawnSync(DEPLOY_SH, ["sieve-tech", mode, "pr-7"], {
          encoding: "utf8",
          env: { ...process.env, CI: ciVal, CLOUDFLARE_API_TOKEN: "" },
        });
        expect(resEmpty.status).toBe(2);
        expect(resEmpty.stderr).toContain("CLOUDFLARE_API_TOKEN");
      }
    }
  });

  it("validates release readiness via --check-release (passes real sites with TODO comments, blocks placeholder values)", async () => {
    for (const realSite of ["sieve-tech", "sieve-banking"]) {
      const ok = spawnSync("node", [RESOLVE_CLI, "--root", REPO_ROOT, "--check-release", realSite], {
        encoding: "utf8",
      });
      expect(ok.status).toBe(0);
    }

    const tmp = await makeTempDir();
    await seedFixtureSite(tmp, "placeholder-site", {
      contentYaml: 'site_url: "https://ok.example.com"\ncontact:\n  email: "TODO: fill"\n',
    });
    const blocked = spawnSync(
      "node",
      [RESOLVE_CLI, "--root", tmp, "--check-release", "placeholder-site"],
      { encoding: "utf8" },
    );
    expect(blocked.status).toBe(2);
    expect(blocked.stderr).toContain("placeholder-site");

    // Reject path traversal and non-[a-z0-9-] site IDs in --check-release with exit 2.
    for (const badSite of ["../sieve-tech", "../../etc", "Sieve-Tech", "sieve_tech", "a/b", ""]) {
      expect(() => parseResolveArgs(["--check-release", badSite])).toThrow(CliUsageError);
      const invalid = spawnSync(
        "node",
        [RESOLVE_CLI, "--root", REPO_ROOT, "--check-release", badSite],
        { encoding: "utf8" },
      );
      expect(invalid.status).toBe(2);
      expect(invalid.stderr).toContain("invalid site id");
    }
  });
});

describe("setup-resend-dns.sh CLI automation", () => {
  it("preserves legacy positional mode and --dry-run with exact JSON DNS bodies", async () => {
    const tmp = await makeTempDir("public-sites-resend-legacy-");
    const logFile = path.join(tmp, "cf-calls.log");
    const fakeCf = path.join(tmp, "fake-cf");
    await writeFile(
      fakeCf,
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "${logFile}"\n`,
      { encoding: "utf8", mode: 0o755 },
    );

    const res = spawnSync(
      RESEND_DNS_SH,
      ["zone-123", "example.com", "p=MIGfMA0TestKey", "eu-west-1", "--dry-run"],
      {
        encoding: "utf8",
        env: { ...process.env, CF_BIN: fakeCf },
      },
    );
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("done for example.com (region=eu-west-1)");

    const calls = (await readFile(logFile, "utf8")).trim().split("\n");
    expect(calls).toHaveLength(3);
    expect(calls[0]).toContain("dns records create -z zone-123 --dry-run --body");
    expect(calls[0]).toContain('"type":"MX"');
    expect(calls[0]).toContain("feedback-smtp.eu-west-1.amazonses.com");
    expect(calls[1]).toContain('"type":"TXT"');
    expect(calls[1]).toContain("v=spf1 include:amazonses.com ~all");
    expect(calls[2]).toContain('"name":"resend._domainkey.example.com"');
    expect(calls[2]).toContain('"content":"p=MIGfMA0TestKey"');
  });

  it("supports --from-resend automated discovery, DNS provisioning, and --verify", async () => {
    const tmp = await makeTempDir("public-sites-resend-auto-");
    const cfLog = path.join(tmp, "cf-calls.log");
    const resendLog = path.join(tmp, "resend-calls.log");
    const fakeCf = path.join(tmp, "fake-cf");
    const fakeResend = path.join(tmp, "fake-resend");

    await writeFile(
      fakeCf,
      `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "${cfLog}"\n`,
      { encoding: "utf8", mode: 0o755 },
    );
    await writeFile(
      fakeResend,
      `#!/usr/bin/env bash
printf '%s\\n' "$*" >> "${resendLog}"
if [[ "$1" == "domains" && "$2" == "list" ]]; then
  printf '%s' '{"object":"list","data":[{"id":"dom-99","name":"example.com","status":"not_started"}]}'
elif [[ "$1" == "domains" && "$2" == "get" ]]; then
  printf '%s' '{"id":"dom-99","name":"example.com","region":"us-east-1","records":[{"record":"SPF","name":"send","type":"MX","value":"feedback-smtp.us-east-1.amazonses.com","priority":10},{"record":"SPF","name":"send","type":"TXT","value":"v=spf1 include:amazonses.com ~all"},{"record":"DKIM","name":"resend._domainkey","type":"TXT","value":"p=AutoFetchedDkimKey"}]}'
elif [[ "$1" == "domains" && "$2" == "verify" ]]; then
  printf '%s' '{"object":"domain","id":"dom-99"}'
else
  exit 1
fi
`,
      { encoding: "utf8", mode: 0o755 },
    );

    const res = spawnSync(
      RESEND_DNS_SH,
      ["--from-resend", "zone-456", "example.com", "us-east-1", "--verify"],
      {
        encoding: "utf8",
        env: { ...process.env, CF_BIN: fakeCf, RESEND_BIN: fakeResend },
      },
    );
    expect(res.status).toBe(0);
    expect(res.stdout).toContain("triggered resend domains verify for example.com (id=dom-99)");

    const cfCalls = (await readFile(cfLog, "utf8")).trim().split("\n");
    expect(cfCalls).toHaveLength(3);
    expect(cfCalls[2]).toContain('"name":"resend._domainkey.example.com"');
    expect(cfCalls[2]).toContain('"content":"p=AutoFetchedDkimKey"');

    const resendCalls = (await readFile(resendLog, "utf8")).trim().split("\n");
    expect(resendCalls[0]).toContain("domains list --limit 100 --json");
    expect(resendCalls[1]).toContain("domains get dom-99 --json");
    expect(resendCalls[2]).toContain("domains verify dom-99 --json");
  });

  it("rejects unknown flags and missing required args with exit code 2", () => {
    const unknown = spawnSync(RESEND_DNS_SH, ["--bogus"], { encoding: "utf8" });
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toContain("unknown option");

    const missing = spawnSync(RESEND_DNS_SH, ["--from-resend", "zone-1"], { encoding: "utf8" });
    expect(missing.status).toBe(2);
  });
});
