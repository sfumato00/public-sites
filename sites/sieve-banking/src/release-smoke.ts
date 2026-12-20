import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { runBrowserScreens } from "@public-sites/check/screens";
import { runStaticCheck } from "@public-sites/check/static-check";
import { buildSite } from "./build.ts";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = await mkdtemp(path.join(os.tmpdir(), "sieve-banking-release-smoke-"));

try {
  // 1. Verify actual stealth release build in sites/sieve-banking/dist
  const distScreens = await runBrowserScreens({
    distDir: path.join(SITE_DIR, "dist"),
    outDir: path.join(SITE_DIR, "out", "screens"),
  });
  console.log(
    `screens(dist): ${distScreens.shots.length} screenshots, ${distScreens.failures.length} failure(s)`,
  );
  for (const f of distScreens.failures) console.error(`  - ${f}`);
  if (!distScreens.ok) process.exit(1);

  // 2. Verify release-mode smoke with synthetic non-square RGBA founder photo
  const photoPath = path.join(tmp, "founder-src.png");
  await sharp({
    create: {
      width: 600,
      height: 400,
      channels: 4,
      background: { r: 36, g: 87, b: 214, alpha: 0.7 },
    },
  })
    .png()
    .toFile(photoPath);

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
    - "Builds deterministic document extraction pipelines with auditable confidence scoring."
    - "Focuses on reproducible rules and verifiable human review workflows."
  linkedin: "https://www.linkedin.com/in/alex-chan-example"
  email: "alex@sieve-tech.com"
  photo: "founder-src.png"
`,
    "utf8",
  );

  const releaseDist = path.join(tmp, "dist");
  await buildSite({
    outDir: releaseDist,
    contentPath,
    bundleDir: path.join(SITE_DIR, "bundles", "bank-proj"),
    release: true,
  });

  const staticRes = await runStaticCheck({
    distDir: releaseDist,
    policyPath: path.join(SITE_DIR, "policy.yaml"),
    bundleDir: path.join(SITE_DIR, "bundles", "bank-proj"),
    release: true,
  });
  console.log(
    `check(photo-smoke): ${staticRes.problems.length} problem(s), values ${staticRes.counts.values}, required ${staticRes.counts.required}`,
  );
  for (const p of staticRes.problems) console.error(`  - ${p}`);
  if (!staticRes.ok) process.exit(1);

  const releaseScreens = await runBrowserScreens({
    distDir: releaseDist,
    outDir: path.join(tmp, "screens"),
    verifyFounderPhoto: true,
  });
  console.log(
    `screens(photo-smoke): ${releaseScreens.shots.length} screenshots, ${releaseScreens.failures.length} failure(s)`,
  );
  for (const f of releaseScreens.failures) console.error(`  - ${f}`);
  if (!releaseScreens.ok) process.exit(1);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
