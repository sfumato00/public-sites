import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { verifyDeterminism } from "@public-sites/check/bundle";
import { buildSite, ContentError } from "../src/build.ts";
import { runSiteChecks } from "../src/check-site.ts";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUNDLE_DIR = path.join(SITE_DIR, "bundles", "agent-commerce");
const POLICY_PATH = path.join(SITE_DIR, "policy.yaml");
const CONTENT_PATH = path.join(SITE_DIR, "content.yaml");

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "sieve-tech-build-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("@public-sites/sieve-tech site build & policy", () => {
  it("builds stealth portfolio + anonymized case study and passes multi-page static + CSP + policy checks", async () => {
    const tmp = await makeTempDir();
    const outDir = path.join(tmp, "dist");
    const built = await buildSite({
      outDir,
      contentPath: CONTENT_PATH,
      bundleDir: BUNDLE_DIR,
      release: true,
    });
    expect(built.files).toBe(10);

    const homeHtml = await readFile(path.join(outDir, "index.html"), "utf8");
    const studyHtml = await readFile(
      path.join(outDir, "case-studies", "agent-workforce-commerce", "index.html"),
      "utf8",
    );
    const headers = await readFile(path.join(outDir, "_headers"), "utf8");

    expect(homeHtml).toContain("https://banking.sieve-tech.com");
    expect(homeHtml).toContain("case-studies/agent-workforce-commerce/index.html");
    expect(homeHtml).toContain("US Custom Fine Jewelry D2C Platform");
    expect(homeHtml).toContain("John L.");
    expect(homeHtml).toContain("Stephanie L.");
    expect(homeHtml).toContain('name="robots" content="noindex, nofollow"');
    expect(headers).toContain("X-Robots-Tag: noindex, nofollow");

    expect(studyHtml).toContain("Three-Plane Agent-Native Architecture");
    expect(studyHtml).toContain("Empirical Weekly Git Throughput");
    expect(studyHtml).toContain("Dual-Track Projected Delivery Roadmap");
    expect(studyHtml).toContain("Clopper-Pearson");
    expect(studyHtml.match(/<svg class="diagram-svg"/g)?.length).toBe(4);

    const check = await runSiteChecks({
      distDir: outDir,
      policyPath: POLICY_PATH,
      bundleDir: BUNDLE_DIR,
      release: true,
    });
    expect(check.problems).toEqual([]);
    expect(check.ok).toBe(true);
    expect(check.pagesChecked.sort()).toEqual([
      "case-studies/agent-workforce-commerce/index.html",
      "index.html",
    ]);
  });

  it("produces byte-identical output across two consecutive release builds", async () => {
    const tmp = await makeTempDir();
    const a = path.join(tmp, "a");
    const b = path.join(tmp, "b");
    await buildSite({ outDir: a, contentPath: CONTENT_PATH, bundleDir: BUNDLE_DIR, release: true });
    await buildSite({ outDir: b, contentPath: CONTENT_PATH, bundleDir: BUNDLE_DIR, release: true });
    const det = await verifyDeterminism(a, b);
    expect(det.ok).toBe(true);
    expect(det.files).toBe(10);
  });

  it("refuses --release when TODO: placeholders remain in content.yaml", async () => {
    const tmp = await makeTempDir();
    const todoContent = path.join(tmp, "content.yaml");
    await writeFile(
      todoContent,
      `site_url: "https://sieve-tech.com"
meta:
  title: "Sieve Technology"
  description: "Test"
  case_study_title: "Case Study"
  case_study_description: "Test"
contact:
  email: "TODO: email"
founders:
  - name: "TODO: name"
    title: "Co-founder"
    bio: ["Deterministic rules."]
`,
    );
    await expect(
      buildSite({
        outDir: path.join(tmp, "dist"),
        contentPath: todoContent,
        bundleDir: BUNDLE_DIR,
        release: true,
      }),
    ).rejects.toThrow(ContentError);
  });

  it("rejects injected forbidden token digests, secrets, and exaggerated reliability claims across built HTML and CSS", async () => {
    const tmp = await makeTempDir();
    const outDir = path.join(tmp, "dist");
    await buildSite({ outDir, contentPath: CONTENT_PATH, bundleDir: BUNDLE_DIR, release: true });

    const studyPath = path.join(outDir, "case-studies", "agent-workforce-commerce", "index.html");
    const origStudy = await readFile(studyPath, "utf8");
    const syntheticSecret = ["sk", "live", "test", "fixture", "123"].join("_");
    await writeFile(
      studyPath,
      origStudy.replace(
        "Clopper-Pearson",
        `SyntheticConfidentialBrand P99.99999 1000% $0 net loss ${syntheticSecret} bob@example.com`,
      ),
      "utf8",
    );

    const cssPath = path.join(outDir, "style.css");
    const origCss = await readFile(cssPath, "utf8");
    await writeFile(cssPath, `${origCss}\n/* synthetic secret leak */\n`, "utf8");

    const prevExtra = process.env.SIEVE_EXTRA_FORBIDDEN_WORDS;
    process.env.SIEVE_EXTRA_FORBIDDEN_WORDS = "SyntheticConfidentialBrand, synthetic secret";
    try {
      const check = await runSiteChecks({
        distDir: outDir,
        policyPath: POLICY_PATH,
        bundleDir: BUNDLE_DIR,
        release: true,
      });
      expect(check.ok).toBe(false);
      expect(
        check.problems.some(
          (p) =>
            p.includes("case-studies/agent-workforce-commerce/index.html") &&
            p.includes("forbidden-token-digest:"),
        ),
      ).toBe(true);
      expect(
        check.problems.some((p) => p.includes("style.css") && p.includes("forbidden-token-digest:")),
      ).toBe(true);
      expect(check.problems.some((p) => p.includes("P99.99999") || p.includes("exaggerated-p99"))).toBe(true);
      expect(check.problems.some((p) => p.includes("stripe-secret"))).toBe(true);
      expect(check.problems.some((p) => p.includes("non-public email"))).toBe(true);
    } finally {
      if (prevExtra === undefined) delete process.env.SIEVE_EXTRA_FORBIDDEN_WORDS;
      else process.env.SIEVE_EXTRA_FORBIDDEN_WORDS = prevExtra;
    }
  });
});
