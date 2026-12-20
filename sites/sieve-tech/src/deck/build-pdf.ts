import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { loadContent } from "../build.ts";
import { computeForecast } from "../telemetry/forecast.ts";
import { assertSanitizedText, verifyCaseStudyBundle } from "../telemetry/schema.ts";
import { renderPitchDeckHtml } from "./render.ts";

export interface PdfBuildResult {
  pdfPath: string;
  htmlPath: string;
  pageCount: number;
  bytes: number;
  slidesVerified: number;
  slideShots: string[];
}

export function countPdfPages(pdfBuffer: Buffer): number {
  const latin = pdfBuffer.toString("latin1");
  const matches = latin.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

export function hasVectorPdfTextMarkers(pdfBuffer: Buffer): boolean {
  const latin = pdfBuffer.toString("latin1");
  return /\/Type\s*\/Font\b/.test(latin) && /\/Subtype\s*\/(?:Type0|TrueType|Type1|CIDFontType)/.test(latin);
}

export async function buildPitchDeckPdf(opts: {
  siteDir: string;
  outDir: string;
}): Promise<PdfBuildResult> {
  const siteDir = path.resolve(opts.siteDir);
  const outDir = path.resolve(opts.outDir);
  const slidesDir = path.join(outDir, "slides");
  await mkdir(slidesDir, { recursive: true });

  const content = await loadContent(path.join(siteDir, "content.yaml"), false);
  const bundle = await verifyCaseStudyBundle(path.join(siteDir, "bundles", "agent-commerce"));
  if (!bundle.ok || !bundle.telemetry || !bundle.milestones) {
    throw new Error(`case-study-bundle invalid: ${bundle.problems.join("; ")}`);
  }

  const forecast = computeForecast(bundle.telemetry, bundle.milestones.milestones);
  const sieveCss = await readFile(path.join(siteDir, "brand", "sieve.css"), "utf8");
  const lockupSvg = await readFile(path.join(siteDir, "brand", "sieve-lockup-color.svg"), "utf8");

  const html = renderPitchDeckHtml({
    telemetry: bundle.telemetry,
    forecast,
    sieveCss,
    lockupSvg,
    contactEmail: content.contact.email,
    siteUrl: content.site_url,
  });

  const sanitizeProblems = assertSanitizedText(html, "pitch-deck.html");
  if (sanitizeProblems.length > 0) {
    throw new Error(`pitch deck sanitization failed:\n${sanitizeProblems.join("\n")}`);
  }
  if (/TODO:|TBD/.test(html)) {
    throw new Error("pitch deck contains unresolved TODO:/TBD placeholder");
  }

  const htmlPath = path.join(outDir, "deck.html");
  const pdfPath = path.join(outDir, "sieve-agent-workforce-case-study-pitch.pdf");
  await writeFile(htmlPath, html, "utf8");

  const channel = process.env.PW_CHANNEL;
  const browser = channel
    ? await chromium.launch({ channel })
    : await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

  const slideShots: string[] = [];
  let slidesVerified = 0;

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 2,
      colorScheme: "light",
    });
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: "load" });

    const slideMetrics = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>("section.slide"));
      return nodes.map((el, idx) => ({
        index: idx + 1,
        clientWidth: el.clientWidth,
        scrollWidth: el.scrollWidth,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      }));
    });

    if (slideMetrics.length !== 12) {
      throw new Error(`expected exactly 12 slides, got ${slideMetrics.length}`);
    }

    const overflows: string[] = [];
    for (const m of slideMetrics) {
      if (m.scrollWidth > m.clientWidth + 1 || m.scrollHeight > m.clientHeight + 1) {
        overflows.push(
          `slide ${m.index}: overflow (${m.scrollWidth}x${m.scrollHeight} > ${m.clientWidth}x${m.clientHeight})`,
        );
      }
      const loc = page.locator(`section.slide[data-slide="${m.index}"]`);
      const shotPath = path.join(slidesDir, `slide-${String(m.index).padStart(2, "0")}.png`);
      await loc.screenshot({ path: shotPath });
      slideShots.push(shotPath);
      slidesVerified += 1;
    }

    if (overflows.length > 0) {
      throw new Error(`slide DOM overflow detected:\n${overflows.join("\n")}`);
    }

    const pdfBuf = await page.pdf({
      width: "13.333in",
      height: "7.5in",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });

    await writeFile(pdfPath, pdfBuf);
    const pageCount = countPdfPages(pdfBuf);
    if (pageCount !== 12) {
      throw new Error(`expected 12 PDF pages, detected ${pageCount}`);
    }
    if (!hasVectorPdfTextMarkers(pdfBuf)) {
      throw new Error("exported PDF lacks vector font/text markers");
    }

    await context.close();
    return {
      pdfPath,
      htmlPath,
      pageCount,
      bytes: pdfBuf.byteLength,
      slidesVerified,
      slideShots,
    };
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const outDir = path.join(SITE_DIR, "out", "pitch-deck");
  const res = await buildPitchDeckPdf({ siteDir: SITE_DIR, outDir });
  console.log(
    `deck:pdf ok — ${res.pageCount} pages (${Math.round(res.bytes / 1024)} KB, vector text verified), ${res.slidesVerified} zero-overflow slides -> ${res.pdfPath}`,
  );
}
