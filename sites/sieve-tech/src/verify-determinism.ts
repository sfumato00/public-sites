import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyDeterminism } from "@public-sites/check/bundle";
import { buildSite } from "./build.ts";

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = await mkdtemp(path.join(os.tmpdir(), "sieve-tech-det-"));
try {
  const dirA = path.join(tmp, "a");
  const dirB = path.join(tmp, "b");
  const common = {
    contentPath: path.join(SITE_DIR, "content.yaml"),
    bundleDir: path.join(SITE_DIR, "bundles", "agent-commerce"),
    release: false,
  };
  await buildSite({ ...common, outDir: dirA });
  await buildSite({ ...common, outDir: dirB });
  const res = await verifyDeterminism(dirA, dirB);
  if (!res.ok) {
    for (const p of res.problems) console.error(`verify-determinism: ${p}`);
    process.exit(1);
  }
  console.log(`verify-determinism: ok (${res.files} files byte-identical)`);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
