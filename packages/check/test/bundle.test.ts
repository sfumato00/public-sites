import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { verifyDeterminism, verifyShowcaseBundle } from "../src/bundle.ts";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "public-sites-bundle-"));
  tempDirs.push(dir);
  return dir;
}

function sha(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

async function seedValidBundle(dir: string): Promise<void> {
  await mkdir(path.join(dir, "samples"), { recursive: true });
  await mkdir(path.join(dir, "derived"), { recursive: true });
  await mkdir(path.join(dir, "img"), { recursive: true });
  const sample = JSON.stringify({ bank: { value: "Harbourline Demo Bank" } });
  const cardModel = JSON.stringify({ tier_policy: { high_min: 90, review_below: 70 }, samples: {} });
  const img = Buffer.from("RIFF\x0c\x00\x00\x00WEBPVP8 \x00\x00\x00\x00", "latin1");
  await writeFile(path.join(dir, "samples/harbourline-demo-2026-04.json"), sample);
  await writeFile(path.join(dir, "derived/card-model.json"), cardModel);
  await writeFile(path.join(dir, "img/harbourline-demo-2026-04-p1.webp"), img);

  const manifest = {
    schema_version: "showcase-bundle.v1",
    producer_repo: "bank-proj",
    producer_commit: "2accf2e",
    tier_policy: { high_min: 90, review_below: 70 },
    samples: [
      {
        stem: "harbourline-demo-2026-04",
        page: 1,
        page_count: 2,
        title: "Clean statement",
        look_for: "Reconciles cleanly.",
        caption: "Page 1 of 2 of the synthetic Harbourline Demo Bank statement.",
        json_file: "samples/harbourline-demo-2026-04.json",
        image_file: "img/harbourline-demo-2026-04-p1.webp",
      },
    ],
    files: {
      "samples/harbourline-demo-2026-04.json": sha(sample),
      "derived/card-model.json": sha(cardModel),
      "img/harbourline-demo-2026-04-p1.webp": sha(img),
    },
    compliance_attestation: {
      ac4_passed: true,
      ac5_passed: true,
      ac5_rules_count: 175,
    },
  };
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("verifyShowcaseBundle", () => {
  it("accepts a valid showcase-bundle.v1 fixture", async () => {
    const dir = await makeTempDir();
    await seedValidBundle(dir);
    const res = await verifyShowcaseBundle(dir);
    expect(res.ok).toBe(true);
    expect(res.verifiedFiles).toBe(3);
    expect(res.problems).toEqual([]);
  });

  it("rejects tampered file SHA-256 digests", async () => {
    const dir = await makeTempDir();
    await seedValidBundle(dir);
    await writeFile(path.join(dir, "samples/harbourline-demo-2026-04.json"), '{"tampered":true}');
    const res = await verifyShowcaseBundle(dir);
    expect(res.ok).toBe(false);
    expect(res.problems.some((p) => p.includes("SHA-256 mismatch"))).toBe(true);
  });

  it("rejects undeclared extra files in bundle", async () => {
    const dir = await makeTempDir();
    await seedValidBundle(dir);
    await writeFile(path.join(dir, "leak.txt"), "secret");
    const res = await verifyShowcaseBundle(dir);
    expect(res.ok).toBe(false);
    expect(res.problems.some((p) => p.includes("undeclared file"))).toBe(true);
  });

  it("rejects missing compliance_attestation", async () => {
    const dir = await makeTempDir();
    await seedValidBundle(dir);
    const manifestPath = path.join(dir, "manifest.json");
    const raw = JSON.parse(await import("node:fs/promises").then((m) => m.readFile(manifestPath, "utf8")));
    delete raw.compliance_attestation;
    await writeFile(manifestPath, JSON.stringify(raw));
    const res = await verifyShowcaseBundle(dir);
    expect(res.ok).toBe(false);
    expect(res.problems.some((p) => p.includes("compliance_attestation"))).toBe(true);
  });
});

describe("verifyDeterminism", () => {
  it("passes on byte-identical directories and fails on drift", async () => {
    const a = await makeTempDir();
    const b = await makeTempDir();
    await writeFile(path.join(a, "index.html"), "<h1>ok</h1>");
    await writeFile(path.join(b, "index.html"), "<h1>ok</h1>");
    expect((await verifyDeterminism(a, b)).ok).toBe(true);

    await writeFile(path.join(b, "index.html"), "<h1>changed</h1>");
    const diff = await verifyDeterminism(a, b);
    expect(diff.ok).toBe(false);
    expect(diff.problems[0]).toContain("non-deterministic output");
  });
});
