import path from "node:path";
import { verifyDeterminism, verifyShowcaseBundle } from "./bundle.ts";
import { runBrowserScreens } from "./screens.ts";
import { runStaticCheck } from "./static-check.ts";

function argVal(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

async function main(): Promise<number> {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "verify-bundle") {
    const bundleDir = rest[0];
    if (!bundleDir) {
      console.error("usage: cli.ts verify-bundle <bundleDir>");
      return 2;
    }
    const res = await verifyShowcaseBundle(path.resolve(bundleDir));
    if (!res.ok) {
      for (const p of res.problems) console.error(`verify-bundle: ${p}`);
      return 1;
    }
    console.log(`verify-bundle: ok (${res.verifiedFiles} files verified)`);
    return 0;
  }

  if (cmd === "verify-determinism") {
    const [dirA, dirB] = rest;
    if (!dirA || !dirB) {
      console.error("usage: cli.ts verify-determinism <dirA> <dirB>");
      return 2;
    }
    const res = await verifyDeterminism(path.resolve(dirA), path.resolve(dirB));
    if (!res.ok) {
      for (const p of res.problems) console.error(`verify-determinism: ${p}`);
      return 1;
    }
    console.log(`verify-determinism: ok (${res.files} files byte-identical)`);
    return 0;
  }

  if (cmd === "check") {
    const distDir = rest[0];
    const policyPath = argVal(rest, "--policy");
    const bundleDir = argVal(rest, "--bundle");
    const release = rest.includes("--release");
    if (!distDir || !policyPath) {
      console.error("usage: cli.ts check <distDir> --policy <policy.yaml> [--bundle <dir>] [--release]");
      return 2;
    }
    const res = await runStaticCheck({ distDir, policyPath, bundleDir, release });
    const c = res.counts;
    console.log(
      `site-check: ${res.mode ?? "unknown"} build; values ${c.values} ok, required ${c.required}, numbers ${c.numbers} ok, forbidden ${c.forbidden} (${c.rules} rules), refs ${c.refs} (${c.badRefs} bad), TODO: ${c.todos}; ${res.problems.length} problem(s)`,
    );
    for (const p of res.problems) console.error(`  - ${p}`);
    return res.ok ? 0 : 1;
  }

  if (cmd === "screens") {
    const distDir = rest[0];
    const outDir = argVal(rest, "--out") ?? path.resolve("out/screens");
    const verifyFounderPhoto = rest.includes("--verify-founder-photo");
    if (!distDir) {
      console.error("usage: cli.ts screens <distDir> [--out <dir>] [--verify-founder-photo]");
      return 2;
    }
    const res = await runBrowserScreens({ distDir, outDir, verifyFounderPhoto });
    console.log(`site-screens: ${res.shots.length} screenshots, ${res.failures.length} failure(s)`);
    for (const f of res.failures) console.error(`  - ${f}`);
    return res.ok ? 0 : 1;
  }

  console.error("usage: cli.ts <verify-bundle|verify-determinism|check|screens> ...");
  return 2;
}

process.exit(await main());
