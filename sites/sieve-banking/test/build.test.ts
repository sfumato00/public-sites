import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { verifyDeterminism } from "@public-sites/check/bundle";
import { extractImageMetadata } from "@public-sites/check/image-meta";
import { runStaticCheck } from "@public-sites/check/static-check";
import { buildSite, ContentError } from "../src/build.ts";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUNDLE_DIR = path.join(SITE_DIR, "bundles", "bank-proj");
const POLICY_PATH = path.join(SITE_DIR, "policy.yaml");
const CONTENT_PATH = path.join(SITE_DIR, "content.yaml");

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "sieve-banking-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("@public-sites/sieve-banking", () => {
  it("builds stealth co-founder release cleanly and passes AC4/AC5/AC7 check", async () => {
    const tmp = await makeTempDir();
    const outDir = path.join(tmp, "dist");
    const built = await buildSite({
      outDir,
      contentPath: CONTENT_PATH,
      bundleDir: BUNDLE_DIR,
      release: true,
    });
    expect(built.files).toBe(15);

    const html = await readFile(path.join(outDir, "index.html"), "utf8");
    const headers = await readFile(path.join(outDir, "_headers"), "utf8");
    expect(html).toContain("John L.");
    expect(html).toContain("Stephanie L.");
    expect(html.indexOf("John L.")).toBeLessThan(html.indexOf("Stephanie L."));
    expect(html).toContain("mailto:contact@sieve-tech.com");
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(headers).toContain("X-Robots-Tag: noindex, nofollow");

    // Design A (swiss-cobalt-ledger) diagrams, masked outbox, and OD-2 Option A invariants
    expect(html).toContain("diagram-spectrum");
    expect(html).toContain("diagram-orbital");
    expect(html).toContain("diagram-topology");
    expect(html).toContain("diagram-matrix");
    expect(html).toContain("canary_leak_check: 0 hits");
    expect(html).not.toContain("99.85%");
    expect(html).not.toContain("96.42%");
    expect(html).not.toContain("Docsintel");

    // Architectural WebP plates exist, match 1600x900, and contain zero image metadata
    for (const plate of ["cover-cobalt-hk.webp", "vault-cobalt-seal.webp"]) {
      const platePath = path.join(outDir, "img", plate);
      const plateMeta = await sharp(platePath).metadata();
      expect(plateMeta.width).toBe(1600);
      expect(plateMeta.height).toBe(900);
      expect(await extractImageMetadata(platePath)).toEqual([]);
    }

    const res = await runStaticCheck({
      distDir: outDir,
      policyPath: POLICY_PATH,
      bundleDir: BUNDLE_DIR,
      release: true,
    });
    expect(res.problems).toEqual([]);
    expect(res.ok).toBe(true);
    expect(res.counts.values).toBeGreaterThanOrEqual(200);
    expect(res.counts.required).toBeGreaterThanOrEqual(5);
    expect(res.counts.numbers).toBeGreaterThanOrEqual(19);
  });

  it("produces byte-identical output across two consecutive release builds", async () => {
    const tmp = await makeTempDir();
    const a = path.join(tmp, "a");
    const b = path.join(tmp, "b");
    await buildSite({ outDir: a, contentPath: CONTENT_PATH, bundleDir: BUNDLE_DIR, release: true });
    await buildSite({ outDir: b, contentPath: CONTENT_PATH, bundleDir: BUNDLE_DIR, release: true });
    const det = await verifyDeterminism(a, b);
    expect(det.ok).toBe(true);
    expect(det.files).toBe(15);
  });

  it("refuses --release when TODO: placeholders remain in content.yaml", async () => {
    const tmp = await makeTempDir();
    const todoContent = path.join(tmp, "content.yaml");
    await writeFile(
      todoContent,
      `site_url: "https://banking.sieve-tech.com"
meta:
  title: "Sieve Technology"
  description: "Test"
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

  it("center-crops non-square RGBA founder photo to 384x384 metadata-free WebP on release", async () => {
    const tmp = await makeTempDir();
    const photoSrc = path.join(tmp, "portrait.png");
    await sharp({
      create: { width: 500, height: 300, channels: 4, background: { r: 20, g: 50, b: 120, alpha: 0.5 } },
    })
      .png()
      .toFile(photoSrc);

    const contentPath = path.join(tmp, "content.yaml");
    await writeFile(
      contentPath,
      `site_url: "https://banking.sieve-tech.com"
meta:
  title: "Sieve Technology: Hong Kong bank statements to JSON and Excel"
  description: "Sieve reads Hong Kong bank statements, text or scanned PDF, into JSON and Excel."
founder:
  name: "Alex Chan"
  title: "Founder, Sieve Technology"
  bio:
    - "Deterministic rules first, explainable confidence scores, auditable change trail."
  linkedin: "https://www.linkedin.com/in/alex-chan-example"
  email: "alex@sieve-tech.com"
  photo: "portrait.png"
`,
    );
    const outDir = path.join(tmp, "dist");
    await buildSite({ outDir, contentPath, bundleDir: BUNDLE_DIR, release: true });

    const photoDest = path.join(outDir, "img", "founder.webp");
    const meta = await sharp(photoDest).metadata();
    expect(meta.width).toBe(384);
    expect(meta.height).toBe(384);
    expect(await extractImageMetadata(photoDest)).toEqual([]);

    const check = await runStaticCheck({
      distDir: outDir,
      policyPath: POLICY_PATH,
      bundleDir: BUNDLE_DIR,
      release: true,
    });
    expect(check.problems).toEqual([]);
    expect(check.ok).toBe(true);
  });

  it("catches tampered data-v and injected real bank names in built HTML", async () => {
    const tmp = await makeTempDir();
    const outDir = path.join(tmp, "dist");
    await buildSite({ outDir, contentPath: CONTENT_PATH, bundleDir: BUNDLE_DIR, release: true });
    const idxPath = path.join(outDir, "index.html");
    const html = await readFile(idxPath, "utf8");
    const tampered = html
      .replace('data-v="failed"', 'data-v="reconciled"')
      .replace("All statements on this page are synthetic.", "HSBC demo pricing HK$500.");
    await writeFile(idxPath, tampered, "utf8");

    const check = await runStaticCheck({
      distDir: outDir,
      policyPath: POLICY_PATH,
      bundleDir: BUNDLE_DIR,
      release: true,
    });
    expect(check.ok).toBe(false);
    expect(check.problems.some((p) => p.includes("data-v differs"))).toBe(true);
    expect(check.counts.forbidden).toBeGreaterThanOrEqual(2);
  });
});
