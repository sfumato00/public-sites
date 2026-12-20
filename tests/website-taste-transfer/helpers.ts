import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { Page } from "@playwright/test";

const execFileAsync = promisify(execFile);

export const REPO_ROOT = process.cwd();
export const SUITE_ROOT = path.join(REPO_ROOT, "tests/website-taste-transfer");
export const FIXTURES_DIR = path.join(SUITE_ROOT, "fixtures");
export const EVAL_RUNS_DIR = path.join(SUITE_ROOT, "eval-runs");

export const SKILL_DIR = path.join(
  process.env.CODEX_HOME || path.join(os.homedir(), ".codex"),
  "skills/website-taste-transfer",
);

export function fileUrl(absPath: string): string {
  return `file://${path.resolve(absPath)}`;
}

export async function sha256File(filePath: string): Promise<string> {
  const buf = await readFile(filePath);
  return createHash("sha256").update(buf).digest("hex");
}

export async function snapshotDirHashes(dirPath: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  async function walk(cur: string, relBase: string): Promise<void> {
    const entries = await readdir(cur, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(cur, entry.name);
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(full, rel);
      } else if (entry.isFile()) {
        out[rel] = await sha256File(full);
      }
    }
  }
  await walk(dirPath, "");
  return out;
}

export async function runSkillScript(
  scriptName:
    | "capture_evidence.mjs"
    | "diff_screenshots.mjs"
    | "inspect_screenshot.mjs"
    | "validate_skill.mjs",
  args: string[],
): Promise<{ stdout: string; stderr: string }> {
  const scriptPath = path.join(SKILL_DIR, "scripts", scriptName);
  return execFileAsync(process.execPath, [scriptPath, ...args], {
    cwd: REPO_ROOT,
    env: process.env,
    maxBuffer: 10 * 1024 * 1024,
  });
}

export function rgbToHex(raw: string): string {
  const m = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (!m) return raw.toUpperCase();
  return (
    "#" +
    [Number(m[1]), Number(m[2]), Number(m[3])]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export async function waitPageSettled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (const img of Array.from(document.images)) {
      img.loading = "eager";
    }
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  });
  await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete), null, {
    timeout: 10_000,
  });
}

export interface PageHealthTelemetry {
  clientWidth: number;
  scrollWidth: number;
  hasHorizontalOverflow: boolean;
  brokenImages: string[];
  clippedElements: string[];
  zeroBorderRadius: boolean;
  zeroBoxShadows: boolean;
  zeroGradients: boolean;
  bodyCanvasHex: string;
  bodyInkHex: string;
}

export async function collectPageHealth(page: Page): Promise<PageHealthTelemetry> {
  return page.evaluate(() => {
    function toHex(raw: string): string {
      const m = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (!m) return raw.toUpperCase();
      return (
        "#" +
        [Number(m[1]), Number(m[2]), Number(m[3])]
          .map((n) => n.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase()
      );
    }

    function hasScrollXAncestor(el: Element): boolean {
      let cur = el.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const ox = getComputedStyle(cur).overflowX;
        if (ox === "auto" || ox === "scroll") return true;
        cur = cur.parentElement;
      }
      return false;
    }

    const clientWidth = document.documentElement.clientWidth;
    const scrollWidth = document.documentElement.scrollWidth;
    const brokenImages = Array.from(document.images)
      .filter((i) => i.naturalWidth === 0)
      .map((i) => i.getAttribute("src") ?? "(empty)");

    const visible = Array.from(document.querySelectorAll("body *")).filter((el) => {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    });

    const clippedElements = visible
      .filter((el) => el.getBoundingClientRect().right > clientWidth + 0.5 && !hasScrollXAncestor(el))
      .slice(0, 8)
      .map((el) => `${el.tagName.toLowerCase()}.${typeof el.className === "string" ? el.className : ""}`);

    let zeroBorderRadius = true;
    let zeroBoxShadows = true;
    let zeroGradients = true;
    for (const el of visible) {
      const s = getComputedStyle(el);
      if (s.borderRadius.split(/\s+/).some((v) => (parseFloat(v) || 0) > 0)) zeroBorderRadius = false;
      if (s.boxShadow && s.boxShadow !== "none") zeroBoxShadows = false;
      if (s.backgroundImage && /gradient\(/i.test(s.backgroundImage)) zeroGradients = false;
    }

    return {
      clientWidth,
      scrollWidth,
      hasHorizontalOverflow: scrollWidth > clientWidth,
      brokenImages,
      clippedElements,
      zeroBorderRadius,
      zeroBoxShadows,
      zeroGradients,
      bodyCanvasHex: toHex(getComputedStyle(document.body).backgroundColor),
      bodyInkHex: toHex(getComputedStyle(document.body).color),
    };
  });
}

export async function findHostAbsolutePaths(dirPath: string): Promise<string[]> {
  const hits: string[] = [];
  const textExts = new Set([".md", ".json", ".html", ".css", ".svg", ".txt"]);
  async function walk(cur: string): Promise<void> {
    const entries = await readdir(cur, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.isFile() && textExts.has(path.extname(entry.name).toLowerCase())) {
        const content = await readFile(full, "utf8");
        if (content.includes("/Users/")) {
          hits.push(path.relative(REPO_ROOT, full));
        }
      }
    }
  }
  await walk(dirPath);
  return hits;
}
