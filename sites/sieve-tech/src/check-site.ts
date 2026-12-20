import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { walkFiles } from "@public-sites/check/bundle";
import {
  isRelativeUrl,
  parseHtmlPage,
  runStaticCheck,
  type SitePolicy,
} from "@public-sites/check/static-check";
import { assertSanitizedText, verifyCaseStudyBundle } from "./telemetry/schema.ts";

export interface MultiPageCheckResult {
  ok: boolean;
  pagesChecked: string[];
  problems: string[];
}

const SANITIZED_TEXT_SUFFIXES = new Set([
  ".html",
  ".css",
  ".svg",
  ".txt",
  ".xml",
  ".json",
  ".webmanifest",
  ".js",
]);
const MARKUP_SUFFIXES = new Set([".html", ".svg", ".xml"]);

function checkSanitizedArtifact(text: string, where: string, isMarkup: boolean): string[] {
  const views = isMarkup
    ? [text, text.replace(/<[^>]*>/g, ""), text.replace(/<[^>]*>/g, " ")]
    : [text];
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const view of views) {
    for (const problem of assertSanitizedText(view, where)) {
      if (!seen.has(problem)) {
        seen.add(problem);
        problems.push(problem);
      }
    }
  }
  return problems;
}

export async function runSiteChecks(opts: {
  distDir: string;
  policyPath: string;
  bundleDir: string;
  release: boolean;
}): Promise<MultiPageCheckResult> {
  const problems: string[] = [];
  const distDir = path.resolve(opts.distDir);

  // 1. Run locked shared @public-sites/check verifier (scans index.html + ALL dist files for policy/CSP/headers/image-meta/TODOs)
  const shared = await runStaticCheck({
    distDir,
    policyPath: opts.policyPath,
    release: opts.release,
  });
  problems.push(...shared.problems);

  // 2. Verify committed case-study-bundle.v1 manifest SHA-256 & sanitization rules
  const bundle = await verifyCaseStudyBundle(opts.bundleDir);
  if (!bundle.ok) {
    for (const p of bundle.problems) problems.push(`bundle ${p}`);
  }

  // 3. Full dist/ sanitization gate (HTML, CSS, SVG, JSON, _headers, filenames, og_lines)
  //    using salted one-way SHA-256 digests + generic secret/PII/exaggeration rules
  const allFiles = await walkFiles(distDir);
  const fileSet = new Set(allFiles);
  const policy = YAML.parse(await readFile(opts.policyPath, "utf8")) as SitePolicy;
  const allowedPrefixes = policy.allowed_external_href_prefixes ?? [];
  const htmlFiles = allFiles.filter((f) => f.endsWith(".html"));

  for (const rel of allFiles) {
    const ext = path.extname(rel).toLowerCase();
    const base = path.basename(rel);
    if (!SANITIZED_TEXT_SUFFIXES.has(ext) && base !== "_headers") continue;
    const text = await readFile(path.join(distDir, rel), "utf8");
    problems.push(...checkSanitizedArtifact(text, rel, MARKUP_SUFFIXES.has(ext)));
  }
  problems.push(...assertSanitizedText(allFiles.join("\n"), "file names"));
  if (policy.og_lines && policy.og_lines.length > 0) {
    problems.push(...assertSanitizedText(policy.og_lines.join("\n"), "og.png text"));
  }

  // 4. Multi-page HTML audit across every secondary HTML page in dist/
  for (const relHtml of htmlFiles) {
    if (relHtml === "index.html") continue; // already audited by shared runStaticCheck

    const html = await readFile(path.join(distDir, relHtml), "utf8");
    const page = parseHtmlPage(html);
    const parentDir = path.posix.dirname(relHtml);

    if (policy.zero_js !== false) {
      for (const item of page.inline) {
        problems.push(`AC7 ${relHtml}: ${item} violates zero-JS CSP`);
      }
    }

    for (const ref of page.refs) {
      if (!ref.url || !isRelativeUrl(ref.url)) {
        problems.push(`AC7 ${relHtml} ${ref.where}: off-origin or non-relative URL (${ref.url})`);
        continue;
      }
      const clean = ref.url.split("#")[0]!.split("?")[0]!;
      if (!clean) continue;
      const resolved = path.posix.normalize(
        clean.startsWith("/") ? clean.slice(1) : path.posix.join(parentDir, clean),
      );
      if (resolved.startsWith("..") || !fileSet.has(resolved)) {
        problems.push(`AC7 ${relHtml} ${ref.where}: missing target (${resolved})`);
      }
    }

    for (const href of page.links) {
      if (href.startsWith("#")) {
        const targetId = href.slice(1);
        if (!targetId || !page.ids.has(targetId)) {
          problems.push(`AC7 ${relHtml} <a href>: missing fragment target #${targetId}`);
        }
        continue;
      }
      if (isRelativeUrl(href)) {
        const clean = href.split("#")[0]!.split("?")[0]!;
        const resolved = path.posix.normalize(
          clean.startsWith("/") ? clean.slice(1) : path.posix.join(parentDir, clean),
        );
        if (resolved && (resolved.startsWith("..") || !fileSet.has(resolved))) {
          problems.push(`AC7 ${relHtml} <a href>: missing local target (${resolved})`);
        }
        continue;
      }
      if (!allowedPrefixes.some((p) => href.startsWith(p))) {
        problems.push(`AC7 ${relHtml} <a href>: disallowed external link (${href})`);
      }
    }

    if (opts.release && page.mode !== "release") {
      problems.push(`AC9 ${relHtml}: --release requires release build mode`);
    }
    if (opts.release && page.banner) {
      problems.push(`AC9 ${relHtml}: release build must not display preview banner`);
    }
  }

  return {
    ok: problems.length === 0,
    pagesChecked: htmlFiles,
    problems,
  };
}

function argVal(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const args = process.argv.slice(2);
  const distDir = path.resolve(args[0] ?? path.join(SITE_DIR, "dist"));
  const policyPath = path.resolve(argVal(args, "--policy") ?? path.join(SITE_DIR, "policy.yaml"));
  const bundleDir = path.resolve(
    argVal(args, "--bundle") ?? path.join(SITE_DIR, "bundles", "agent-commerce"),
  );
  const release = args.includes("--release");

  const res = await runSiteChecks({ distDir, policyPath, bundleDir, release });
  console.log(
    `sieve-tech check: ${res.pagesChecked.length} page(s) (${res.pagesChecked.join(", ")}), ${res.problems.length} problem(s)`,
  );
  for (const p of res.problems) console.error(`  - ${p}`);
  process.exit(res.ok ? 0 : 1);
}
