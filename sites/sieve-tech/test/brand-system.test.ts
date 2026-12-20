import { existsSync, readdirSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { extractImageMetadata } from "@public-sites/check/image-meta";
import { assertSanitizedText } from "../src/telemetry/schema.ts";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = path.resolve(SITE_DIR, "..", "..");
const TASK_SLUG = "12-19-sieve-brand-taste-transfer";

/**
 * Resolves the optional local Trellis provenance archive when present on a developer workstation.
 * Returns `null` in clean public OSS checkouts where `.trellis/tasks/` is gitignored.
 */
function resolveOptionalLocalTaskDir(): string | null {
  const tasksRoot = path.join(REPO_ROOT, ".trellis", "tasks");
  const activeDir = path.join(tasksRoot, TASK_SLUG);
  if (existsSync(activeDir)) {
    return activeDir;
  }

  const archiveRoot = path.join(tasksRoot, "archive");
  const defaultArchivedDir = path.join(archiveRoot, "2026-12", TASK_SLUG);
  if (existsSync(defaultArchivedDir)) {
    return defaultArchivedDir;
  }

  if (existsSync(archiveRoot)) {
    for (const entry of readdirSync(archiveRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) {
        continue;
      }
      const candidate = path.join(archiveRoot, entry.name, TASK_SLUG);
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }

  return null;
}

const LOCAL_TASK_DIR = resolveOptionalLocalTaskDir();
const LOCAL_ARTIFACTS_DIR = LOCAL_TASK_DIR ? path.join(LOCAL_TASK_DIR, "artifacts") : null;
const HOST_ABS_PATH_RE = new RegExp(["", "Users", ""].join("/"));

async function listFilesRecursive(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFilesRecursive(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

describe("@public-sites/sieve-tech internalized brand design system contracts", () => {
  it("1. validates brand/DESIGN.md schema, all 4 provenance tags, zero third-party leaks, and zero host-absolute paths", async () => {
    const designMdPath = path.join(SITE_DIR, "brand", "DESIGN.md");
    const raw = await readFile(designMdPath, "utf8");

    expect(raw).toMatch(/^---\n[\s\S]*?schema:\s*website-taste-transfer\.design\.v1\b[\s\S]*?\n---/);
    for (const tag of ["Measured", "Inferred", "Target Decision", "Unknown"]) {
      expect(raw).toContain(tag);
    }
    expect(raw).toContain("external monochrome editorial reference");
    expect(raw).not.toMatch(HOST_ABS_PATH_RE);
    expect(assertSanitizedText(raw, "brand/DESIGN.md")).toEqual([]);
  });

  it("2. validates public viewport/state capture coverage in brand/DESIGN.md (plus local archive evidence when present)", async () => {
    const designMd = await readFile(path.join(SITE_DIR, "brand", "DESIGN.md"), "utf8");
    for (const vp of ["1440x900", "768x1024", "375x812", "320x568"]) {
      expect(designMd).toContain(vp);
    }
    expect(designMd).toContain("reduced-motion");

    if (!LOCAL_ARTIFACTS_DIR) return;
    const evidencePath = path.join(LOCAL_ARTIFACTS_DIR, "evidence", "evidence.json");
    const inventoryPath = path.join(LOCAL_ARTIFACTS_DIR, "evidence", "route-inventory.json");
    if (!existsSync(evidencePath) || !existsSync(inventoryPath)) return;

    const evidenceRaw = await readFile(evidencePath, "utf8");
    const inventoryRaw = await readFile(inventoryPath, "utf8");
    const evidence = JSON.parse(evidenceRaw) as {
      schema?: string;
      viewports?: Record<string, unknown>;
    };
    const inventory = JSON.parse(inventoryRaw) as {
      schema?: string;
      holdout?: {
        designated?: boolean;
        status?: string;
        sealedAt?: string;
      };
    };

    expect(evidence.schema).toBe("website-taste-transfer.evidence.v1");
    expect(Object.keys(evidence.viewports ?? {})).toEqual(
      expect.arrayContaining(["1440x900", "768x1024", "375x812"]),
    );
    expect(inventory.schema).toBe("website-taste-transfer.route-inventory.v1");
    expect(inventory.holdout?.designated).toBe(true);
    expect(inventory.holdout?.status).toBe("sealed-not-fetched");
    expect((inventory.holdout?.sealedAt ?? "").length).toBeGreaterThan(0);
    expect(evidenceRaw).not.toMatch(HOST_ABS_PATH_RE);
    expect(inventoryRaw).not.toMatch(HOST_ABS_PATH_RE);
  });

  it("3. proves measurable calibration convergence in brand/DESIGN.md (plus local diff JSONs when present)", async () => {
    const designMd = await readFile(path.join(SITE_DIR, "brand", "DESIGN.md"), "utf8");
    const v1Ratio = Number(/v1_mismatch_ratio:\s*([0-9.]+)/.exec(designMd)?.[1]);
    const v2Ratio = Number(/v2_mismatch_ratio:\s*([0-9.]+)/.exec(designMd)?.[1]);
    const v1Delta = Number(/v1_mean_abs_channel_delta:\s*([0-9.]+)/.exec(designMd)?.[1]);
    const v2Delta = Number(/v2_mean_abs_channel_delta:\s*([0-9.]+)/.exec(designMd)?.[1]);

    expect(Number.isFinite(v1Ratio) && Number.isFinite(v2Ratio)).toBe(true);
    expect(Number.isFinite(v1Delta) && Number.isFinite(v2Delta)).toBe(true);
    expect(v2Ratio).toBeLessThan(v1Ratio);
    expect(v2Delta).toBeLessThan(v1Delta);

    if (!LOCAL_ARTIFACTS_DIR) return;
    const diffV1Path = path.join(LOCAL_ARTIFACTS_DIR, "calibration", "diff-v1.json");
    const diffV2Path = path.join(LOCAL_ARTIFACTS_DIR, "calibration", "diff-v2.json");
    if (!existsSync(diffV1Path) || !existsSync(diffV2Path)) return;

    const diffV1 = JSON.parse(await readFile(diffV1Path, "utf8")) as {
      schema?: string;
      mismatchRatio: number;
      meanAbsChannelDelta: number;
    };
    const diffV2 = JSON.parse(await readFile(diffV2Path, "utf8")) as {
      schema?: string;
      mismatchRatio: number;
      meanAbsChannelDelta: number;
    };

    expect(diffV1.schema).toBe("website-taste-transfer.diff.v1");
    expect(diffV2.schema).toBe("website-taste-transfer.diff.v1");
    expect(diffV2.mismatchRatio).toBeLessThan(diffV1.mismatchRatio);
    expect(diffV2.meanAbsChannelDelta).toBeLessThan(diffV1.meanAbsChannelDelta);
  });

  it("4. verifies ratified direction record in brand/DESIGN.md (plus local canvas artifacts when present)", async () => {
    const designMd = await readFile(path.join(SITE_DIR, "brand", "DESIGN.md"), "utf8");
    expect(designMd).toContain("02 · Adapted");
    expect(designMd).toContain("Option A");
    expect(designMd).toContain("#05050A");
    expect(designMd).toContain("#F5F4F0");

    if (!LOCAL_ARTIFACTS_DIR) return;
    const contentMappingPath = path.join(LOCAL_ARTIFACTS_DIR, "content-mapping.md");
    const comparisonPath = path.join(LOCAL_ARTIFACTS_DIR, "directions", "comparison.md");
    const canvasHtmlPath = path.join(LOCAL_ARTIFACTS_DIR, "canvas", "index.html");
    const canvasOverviewPngPath = path.join(LOCAL_ARTIFACTS_DIR, "canvas", "canvas-overview-1440.png");
    if (!existsSync(canvasOverviewPngPath)) return;

    for (const textPath of [contentMappingPath, comparisonPath, canvasHtmlPath]) {
      const content = await readFile(textPath, "utf8");
      expect(content.length).toBeGreaterThan(0);
      expect(content).not.toMatch(HOST_ABS_PATH_RE);
    }

    const pngStats = await stat(canvasOverviewPngPath);
    expect(pngStats.isFile()).toBe(true);
    expect(pngStats.size).toBeGreaterThan(0);
    const pngMeta = await sharp(canvasOverviewPngPath).metadata();
    expect(pngMeta.format).toBe("png");
    expect(pngMeta.width).toBe(1440);
  });

  it("5. validates canonical Brand SSOT spec, guide index entry, dual polarities, deliberate omissions, and sieve-banking isolation", async () => {
    const specPath = path.join(REPO_ROOT, ".trellis", "spec", "brand", "sieve-design-system.md");
    const guidesIndexPath = path.join(REPO_ROOT, ".trellis", "spec", "guides", "index.md");

    const spec = await readFile(specPath, "utf8");
    const guidesIndex = await readFile(guidesIndexPath, "utf8");

    expect(spec).not.toMatch(HOST_ABS_PATH_RE);
    expect(assertSanitizedText(spec, "sieve-design-system.md")).toEqual([]);
    expect(guidesIndex).toContain("sieve-design-system.md");
    expect(spec).toContain("#05050A");
    expect(spec).toContain("#F5F4F0");
    expect(spec).toMatch(/Deliberate Omissions/i);
    expect(spec).toContain("box-shadow");
    expect(spec).toContain("sites/sieve-banking/");
    expect(spec).toContain("D-PS-1");
  });

  it("6. validates brand/sieve.css internalized semantic tokens, clean header comment, and zero confidential/reference leakage", async () => {
    const cssPath = path.join(SITE_DIR, "brand", "sieve.css");
    const css = await readFile(cssPath, "utf8");

    const requiredTokens = [
      "--sieve-bg",
      "--sieve-surface",
      "--sieve-accent",
      "--sieve-font-display",
      "--sieve-font-editorial",
      "--sieve-font-condensed",
      "--sieve-font-mono",
      "--sieve-radius-plate",
      "--sieve-grid-pitch",
    ];
    for (const token of requiredTokens) {
      expect(css).toContain(`${token}:`);
    }

    expect(css).toContain("#F5F4F0");
    expect(css).toContain("#05050A");
    expect(css).not.toContain("scripts/brand/build_tokens.py");
    expect(css).not.toContain("build_tokens.py");
    expect(css).not.toMatch(HOST_ABS_PATH_RE);
    expect(assertSanitizedText(css, "brand/sieve.css")).toEqual([]);
  });

  it("7. verifies brand/og.png is 1200x630 PNG with zero EXIF/XMP/ICC/text metadata", async () => {
    const ogPath = path.join(SITE_DIR, "brand", "og.png");
    const meta = await sharp(ogPath).metadata();

    expect(meta.format).toBe("png");
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
    expect(await extractImageMetadata(ogPath)).toEqual([]);
  });

  it("8. enforces zero confidential or third-party reference brand leakage across sites/sieve-tech/src/**", async () => {
    const srcDir = path.join(SITE_DIR, "src");
    const files = await listFilesRecursive(srcDir);
    expect(files.length).toBeGreaterThan(0);

    const violations: string[] = [];
    for (const file of files) {
      const content = await readFile(file, "utf8");
      const rel = path.relative(SITE_DIR, file);
      // schema.ts defines defensive regex patterns (annotated oss-audit: allow-regex); strip regex lines before scanning
      const scanText =
        rel === path.join("src", "telemetry", "schema.ts")
          ? content
              .split(/\r?\n/)
              .filter((line) => !line.includes("oss-audit: allow-regex"))
              .join("\n")
          : content;
      const problems = assertSanitizedText(scanText, rel);
      violations.push(...problems);
      if (HOST_ABS_PATH_RE.test(scanText)) {
        violations.push(`${rel}: host-absolute home path detected`);
      }
    }

    expect(violations).toEqual([]);
  });
});
