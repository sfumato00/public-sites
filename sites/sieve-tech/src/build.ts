import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import YAML from "yaml";
import { computeForecast } from "./telemetry/forecast.ts";
import { assertSanitizedText, verifyCaseStudyBundle } from "./telemetry/schema.ts";
import { renderCaseStudyCommerce } from "./templates/case-study-commerce.ts";
import {
  isTodo,
  type ContactEntry,
  type FounderEntry,
  type NormalizedSiteContent,
} from "./templates/layout.ts";
import { renderPortfolioHome } from "./templates/portfolio-home.ts";

export class BuildError extends Error {}
export class ContentError extends Error {}

interface RawSiteContent {
  site_url: string;
  stealth?: boolean;
  banking_site_url?: string;
  meta: {
    title: string;
    description: string;
    case_study_title: string;
    case_study_description: string;
  };
  contact?: ContactEntry;
  founders?: FounderEntry[];
}

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LINKEDIN_RX = /^https:\/\/www\.linkedin\.com\/[^\s"'<>]*$/;
const EMAIL_RX = /^[^@\s"'<>]+@[^@\s"'<>]+\.[^@\s"'<>]+$/;
const PHOTO_SIZE = 384;

function todoPaths(node: unknown, prefix = ""): string[] {
  if (Array.isArray(node)) {
    return node.flatMap((v, i) => todoPaths(v, `${prefix}${i}.`));
  }
  if (node !== null && typeof node === "object") {
    return Object.entries(node).flatMap(([k, v]) => todoPaths(v, `${prefix}${k}.`));
  }
  return isTodo(node) ? [prefix.replace(/\.$/, "")] : [];
}

export async function loadContent(
  contentPath: string,
  release: boolean,
): Promise<NormalizedSiteContent> {
  const c = YAML.parse(await readFile(contentPath, "utf8")) as RawSiteContent;
  const left = todoPaths(c);
  if (release && left.length > 0) {
    throw new ContentError(`release build refused: ${left.length} TODO: left (${left.join(", ")})`);
  }

  const url = String(c.site_url ?? "").replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+$/.test(url)) {
    throw new ContentError("site_url must be https://<host>");
  }

  const bankingUrl = String(c.banking_site_url ?? "https://banking.sieve-tech.com").replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+$/.test(bankingUrl)) {
    throw new ContentError("banking_site_url must be https://<host>");
  }

  const founders = c.founders ?? [];
  if (!Array.isArray(founders) || founders.length === 0) {
    throw new ContentError("founders must be a non-empty list");
  }

  for (let i = 0; i < founders.length; i += 1) {
    const f = founders[i]!;
    if (!f.name || !f.title) {
      throw new ContentError(`founders[${i}] must include name and title`);
    }
    if (f.linkedin && !isTodo(f.linkedin) && !LINKEDIN_RX.test(f.linkedin)) {
      throw new ContentError(`founders[${i}].linkedin must start with https://www.linkedin.com/`);
    }
    if (!Array.isArray(f.bio) || f.bio.length === 0) {
      throw new ContentError(`founders[${i}].bio must be a non-empty list of sentences`);
    }
    if (f.photo) {
      const photoAbs = path.resolve(path.dirname(contentPath), f.photo);
      try {
        const s = await stat(photoAbs);
        if (!s.isFile()) throw new Error("not a file");
        await sharp(photoAbs).metadata();
      } catch {
        throw new ContentError(`founders[${i}].photo: not a readable image file`);
      }
    }
  }

  const contact: ContactEntry = c.contact ?? { email: "" };
  if (!contact.email || (!isTodo(contact.email) && !EMAIL_RX.test(contact.email))) {
    throw new ContentError("contact.email is not a valid email address");
  }
  if (contact.linkedin && !isTodo(contact.linkedin) && !LINKEDIN_RX.test(contact.linkedin)) {
    throw new ContentError("contact.linkedin must start with https://www.linkedin.com/");
  }

  return {
    site_url: url,
    stealth: Boolean(c.stealth),
    banking_site_url: bankingUrl,
    meta: c.meta,
    contact,
    founders,
  };
}

async function renderFounderPhoto(srcPath: string, destPath: string): Promise<void> {
  await mkdir(path.dirname(destPath), { recursive: true });
  await sharp(srcPath)
    .rotate()
    .flatten({ background: { r: 255, g: 255, b: 255 } })
    .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover", position: "centre", kernel: "lanczos3" })
    .webp({ quality: 90, effort: 6 })
    .toFile(destPath);
}

async function safeReset(outDir: string): Promise<void> {
  try {
    const entries = await readdir(outDir);
    if (entries.length > 0 && !entries.includes("index.html")) {
      throw new BuildError(`${outDir}: not empty and not a site build; refusing to delete`);
    }
    await rm(outDir, { recursive: true, force: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
  }
  await mkdir(outDir, { recursive: true });
}

export async function buildSite(opts: {
  outDir: string;
  contentPath: string;
  bundleDir: string;
  release: boolean;
}): Promise<{ files: number }> {
  const content = await loadContent(opts.contentPath, opts.release);
  const bundleRes = await verifyCaseStudyBundle(opts.bundleDir);
  if (!bundleRes.ok || !bundleRes.telemetry || !bundleRes.milestones) {
    throw new BuildError(`case-study-bundle invalid: ${bundleRes.problems.join("; ")}`);
  }

  const forecast = computeForecast(bundleRes.telemetry, bundleRes.milestones.milestones);
  const buildMode: "preview" | "release" = opts.release ? "release" : "preview";

  await safeReset(opts.outDir);
  await mkdir(path.join(opts.outDir, "brand"), { recursive: true });
  await mkdir(path.join(opts.outDir, "case-studies", "agent-workforce-commerce"), {
    recursive: true,
  });

  const renderedFounders: Array<{ founder: FounderEntry; photoHref: string | null }> = [];
  for (let i = 0; i < content.founders.length; i += 1) {
    const f = content.founders[i]!;
    let photoHref: string | null = null;
    if (f.photo) {
      photoHref = content.founders.length === 1 ? "img/founder.webp" : `img/founder-${i + 1}.webp`;
      const srcPhoto = path.resolve(path.dirname(opts.contentPath), f.photo);
      await renderFounderPhoto(srcPhoto, path.join(opts.outDir, photoHref));
    }
    renderedFounders.push({ founder: f, photoHref });
  }

  const homeHtml = renderPortfolioHome({
    content,
    telemetry: bundleRes.telemetry,
    forecast,
    founders: renderedFounders,
    buildMode,
  });

  const caseStudyHtml = renderCaseStudyCommerce({
    content,
    telemetry: bundleRes.telemetry,
    forecast,
    buildMode,
  });

  const sanitizeProblems = [
    ...assertSanitizedText(homeHtml, "index.html"),
    ...assertSanitizedText(caseStudyHtml, "case-studies/agent-workforce-commerce/index.html"),
  ];
  if (sanitizeProblems.length > 0) {
    throw new BuildError(`sanitization gate failed: ${sanitizeProblems.join("; ")}`);
  }

  await writeFile(path.join(opts.outDir, "index.html"), homeHtml, "utf8");
  await writeFile(
    path.join(opts.outDir, "case-studies", "agent-workforce-commerce", "index.html"),
    caseStudyHtml,
    "utf8",
  );
  await copyFile(path.join(SITE_DIR, "src", "style.css"), path.join(opts.outDir, "style.css"));

  let headersText = await readFile(path.join(SITE_DIR, "_headers"), "utf8");
  if (!opts.release || content.stealth) {
    headersText = `${headersText.trimEnd()}\n  X-Robots-Tag: noindex, nofollow\n`;
  }
  await writeFile(path.join(opts.outDir, "_headers"), headersText, "utf8");

  const brandDir = path.join(SITE_DIR, "brand");
  const brandCopies: Array<[string, string]> = [
    ["sieve.css", "brand/sieve.css"],
    ["sieve-lockup-color.svg", "brand/sieve-lockup-color.svg"],
    ["sieve-lockup-reverse.svg", "brand/sieve-lockup-reverse.svg"],
    ["apple-touch-icon-180.png", "brand/apple-touch-icon-180.png"],
    ["favicon.ico", "favicon.ico"],
    ["og.png", "og.png"],
  ];
  for (const [srcRel, dstRel] of brandCopies) {
    await copyFile(path.join(brandDir, srcRel), path.join(opts.outDir, dstRel));
  }

  let fileCount = 0;
  const countFiles = async (dir: string): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.isDirectory()) await countFiles(path.join(dir, e.name));
      else if (e.isFile()) fileCount += 1;
    }
  };
  await countFiles(opts.outDir);
  return { files: fileCount };
}

function argVal(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const release = args.includes("--release");
  const outDir = path.resolve(argVal(args, "--out") ?? path.join(SITE_DIR, "dist"));
  const contentPath = path.resolve(
    argVal(args, "--content") ?? path.join(SITE_DIR, "content.yaml"),
  );
  const bundleDir = path.resolve(
    argVal(args, "--bundle") ?? path.join(SITE_DIR, "bundles", "agent-commerce"),
  );
  try {
    const res = await buildSite({ outDir, contentPath, bundleDir, release });
    console.log(
      `site-build: ${release ? "release" : "preview"} build, ${res.files} files in ${outDir}`,
    );
  } catch (err) {
    if (err instanceof ContentError) {
      console.error(`site-build: ${err.message}`);
      process.exit(2);
    }
    console.error(`site-build: ${(err as Error).message}`);
    process.exit(1);
  }
}
