import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";

export interface BundleSampleEntry {
  stem: string;
  page: number;
  page_count: number;
  title: string;
  look_for: string;
  caption: string;
  json_file: string;
  image_file: string;
}

export interface ShowcaseBundleManifest {
  schema_version: "showcase-bundle.v1";
  producer_repo: string;
  producer_commit: string;
  tier_policy: {
    high_min: number;
    review_below: number;
  };
  samples: BundleSampleEntry[];
  required_evidences?: {
    recon_failed_stems?: string[];
    low_row_stems?: string[];
    layout_flag_stems?: string[];
    ocr_stems?: string[];
  };
  files: Record<string, string>;
  compliance_attestation: {
    ac4_passed: true;
    ac5_passed: true;
    ac5_rules_count: number;
  };
}

export interface BundleValidationResult {
  ok: boolean;
  manifest: ShowcaseBundleManifest | null;
  problems: string[];
  verifiedFiles: number;
}

const DEFAULT_SCHEMA_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../contracts/showcase-bundle.v1.schema.json",
);

export async function sha256File(filePath: string): Promise<string> {
  const buf = await readFile(filePath);
  return createHash("sha256").update(buf).digest("hex");
}

export async function walkFiles(dir: string, base: string = dir): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const out: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walkFiles(full, base)));
    } else if (entry.isFile()) {
      out.push(path.relative(base, full).split(path.sep).join("/"));
    }
  }
  return out.sort();
}

export async function verifyShowcaseBundle(
  bundleDir: string,
  schemaPath: string = DEFAULT_SCHEMA_PATH,
): Promise<BundleValidationResult> {
  const problems: string[] = [];
  const manifestPath = path.join(bundleDir, "manifest.json");
  let rawManifest: unknown;
  try {
    rawManifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (err) {
    return {
      ok: false,
      manifest: null,
      problems: [`manifest.json unreadable or invalid JSON: ${(err as Error).message}`],
      verifiedFiles: 0,
    };
  }

  const schema = JSON.parse(await readFile(schemaPath, "utf8")) as Record<string, unknown>;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  if (!validate(rawManifest)) {
    for (const e of validate.errors ?? []) {
      problems.push(`manifest schema ${e.instancePath || "/"}: ${e.message ?? "invalid"}`);
    }
    return { ok: false, manifest: null, problems, verifiedFiles: 0 };
  }

  const manifest = rawManifest as ShowcaseBundleManifest;
  if (manifest.tier_policy.review_below >= manifest.tier_policy.high_min) {
    problems.push("tier_policy.review_below must be strictly less than tier_policy.high_min");
  }

  const actualFiles = new Set((await walkFiles(bundleDir)).filter((f) => f !== "manifest.json"));
  const declaredFiles = new Set(Object.keys(manifest.files));

  for (const extra of actualFiles) {
    if (!declaredFiles.has(extra)) {
      problems.push(`undeclared file in bundle: ${extra}`);
    }
  }

  let verifiedFiles = 0;
  for (const [rel, expectedHash] of Object.entries(manifest.files)) {
    const abs = path.resolve(bundleDir, rel);
    if (!abs.startsWith(path.resolve(bundleDir) + path.sep)) {
      problems.push(`path traversal in manifest.files: ${rel}`);
      continue;
    }
    if (!actualFiles.has(rel)) {
      problems.push(`missing file declared in manifest: ${rel}`);
      continue;
    }
    const actualHash = await sha256File(abs);
    if (actualHash !== expectedHash) {
      problems.push(`SHA-256 mismatch for ${rel}`);
      continue;
    }
    verifiedFiles += 1;
  }

  for (const s of manifest.samples) {
    if (!declaredFiles.has(s.json_file)) {
      problems.push(`sample ${s.stem}: json_file not declared in manifest.files`);
    }
    if (!declaredFiles.has(s.image_file)) {
      problems.push(`sample ${s.stem}: image_file not declared in manifest.files`);
    }
    if (s.page > s.page_count) {
      problems.push(`sample ${s.stem}: page (${s.page}) exceeds page_count (${s.page_count})`);
    }
  }

  return {
    ok: problems.length === 0,
    manifest,
    problems,
    verifiedFiles,
  };
}

export async function verifyDeterminism(
  dirA: string,
  dirB: string,
): Promise<{ ok: boolean; files: number; problems: string[] }> {
  const filesA = await walkFiles(dirA);
  const filesB = await walkFiles(dirB);
  const problems: string[] = [];
  const setA = new Set(filesA);
  const setB = new Set(filesB);
  for (const f of filesA) {
    if (!setB.has(f)) problems.push(`only in build A: ${f}`);
  }
  for (const f of filesB) {
    if (!setA.has(f)) problems.push(`only in build B: ${f}`);
  }
  for (const f of filesA) {
    if (!setB.has(f)) continue;
    const [hA, hB] = await Promise.all([
      sha256File(path.join(dirA, f)),
      sha256File(path.join(dirB, f)),
    ]);
    if (hA !== hB) problems.push(`non-deterministic output: ${f}`);
  }
  return { ok: problems.length === 0, files: filesA.length, problems };
}
