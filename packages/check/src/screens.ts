import { createServer, type Server } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { parseHeadersFile } from "./static-check.ts";

export interface ScreensOptions {
  distDir: string;
  outDir: string;
  viewports?: Array<[number, number]>;
  verifyFounderPhoto?: boolean;
  anchorSelectors?: string[];
}

export interface ScreensResult {
  ok: boolean;
  shots: string[];
  failures: string[];
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
};

function startStaticServer(distDir: string, headers: Record<string, string>): Promise<Server> {
  const absDist = path.resolve(distDir);
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.resolve(absDist, `.${rel}`);
    if (!file.startsWith(absDist + path.sep) && file !== absDist) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, {
        ...headers,
        "Content-Type": MIME_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
      });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

export async function runBrowserScreens(opts: ScreensOptions): Promise<ScreensResult> {
  const distDir = path.resolve(opts.distDir);
  const outDir = path.resolve(opts.outDir);
  const viewports = opts.viewports ?? [
    [320, 568],
    [375, 812],
    [768, 1024],
    [1440, 900],
  ];
  const failures: string[] = [];
  const shots: string[] = [];

  let headers: Record<string, string> = {};
  try {
    const rawHeaders = await readFile(path.join(distDir, "_headers"), "utf8");
    const parsed = parseHeadersFile(rawHeaders);
    const star = parsed["/*"] ?? {};
    for (const [k, v] of Object.entries(star)) {
      headers[k] = v;
    }
  } catch {
    failures.push("_headers missing or unreadable");
  }
  if (!headers["content-security-policy"]) {
    failures.push("_headers has no Content-Security-Policy");
  }

  await mkdir(outDir, { recursive: true });
  const server = await startStaticServer(distDir, headers);
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  const origin = `http://127.0.0.1:${port}`;

  const channel = process.env.PW_CHANNEL;
  const browser = channel
    ? await chromium.launch({ channel })
    : await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

  try {
    for (const [w, h] of viewports) {
      for (const scheme of ["light", "dark"] as const) {
        const tag = `${w}-${scheme}`;
        const context = await browser.newContext({
          viewport: { width: w, height: h },
          colorScheme: scheme,
          reducedMotion: w === 375 && scheme === "light" ? "reduce" : "no-preference",
        });
        const page = await context.newPage();
        page.on("request", (r) => {
          const u = r.url();
          if (!u.startsWith(`${origin}/`) && !u.startsWith("data:")) {
            failures.push(`${tag}: request off origin: ${u}`);
          }
        });
        page.on("console", (m) => {
          if (m.type() === "error") failures.push(`${tag}: console error: ${m.text()}`);
        });
        page.on("pageerror", (e) => failures.push(`${tag}: page error: ${e.message}`));

        const resp = await page.goto(`${origin}/`, { waitUntil: "load" });
        if (resp?.status() !== 200) failures.push(`${tag}: HTTP status ${resp?.status()}`);

        await page.evaluate(() => {
          for (const img of Array.from(document.images)) img.loading = "eager";
        });
        await page
          .waitForFunction(() => Array.from(document.images).every((i) => i.complete), null, {
            timeout: 10000,
          })
          .catch(() => failures.push(`${tag}: images still loading after 10s`));

        const broken = await page.evaluate(() =>
          Array.from(document.images)
            .filter((i) => i.naturalWidth === 0)
            .map((i) => i.getAttribute("src") ?? ""),
        );
        for (const src of broken) failures.push(`${tag}: broken image ${src}`);

        if (opts.verifyFounderPhoto) {
          const photo = await page.evaluate(() => {
            const el = document.querySelector<HTMLImageElement>("img.founder-photo");
            if (!el) return null;
            return { nw: el.naturalWidth, nh: el.naturalHeight };
          });
          if (!photo) {
            failures.push(`${tag}: img.founder-photo not found`);
          } else if (photo.nw === 0 || photo.nw !== photo.nh) {
            failures.push(
              `${tag}: img.founder-photo aspect mismatch (${photo.nw}x${photo.nh}, expected 1:1)`,
            );
          }
        }

        const sizes = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        if (sizes.scrollWidth > sizes.clientWidth) {
          failures.push(
            `${tag}: horizontal overflow (${sizes.scrollWidth} > ${sizes.clientWidth})`,
          );
        }

        const clipped = await page.evaluate(() => {
          const cw = document.documentElement.clientWidth;
          return Array.from(document.querySelectorAll("body *"))
            .filter((el) => {
              const style = getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden") return false;
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && r.right > cw + 0.5;
            })
            .slice(0, 5)
            .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
        });
        for (const el of clipped) failures.push(`${tag}: right-clipped element ${el}`);

        const axe = await new AxeBuilder({ page }).analyze();
        for (const v of axe.violations) {
          failures.push(`${tag}: axe ${v.id} (${v.nodes.length})`);
        }

        // Verify skip-link and all internal #anchor links bring target into view
        if (scheme === "light" && (w === 375 || w === 1440)) {
          const hashLinks = await page.evaluate(() =>
            Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'))
              .map((a) => a.getAttribute("href") ?? "")
              .filter((h) => h.length > 1),
          );
          const uniqueHashes = Array.from(new Set(hashLinks));
          for (const hash of uniqueHashes) {
            const targetId = hash.slice(1);
            const exists = await page.evaluate((id) => Boolean(document.getElementById(id)), targetId);
            if (!exists) {
              failures.push(`${tag}: anchor target missing for ${hash}`);
              continue;
            }
            await page.evaluate(() => window.scrollTo(0, 0));
            const link = page.locator(`a[href="${hash}"]`).first();
            if (hash === "#main") {
              await link.focus();
              await link.click({ force: true });
            } else {
              await link.click();
            }
            await page
              .waitForFunction(
                (id) => {
                  const el = document.getElementById(id);
                  if (!el) return false;
                  const r = el.getBoundingClientRect();
                  return r.top < window.innerHeight && r.bottom > 0;
                },
                targetId,
                { timeout: 3000 },
              )
              .catch(() => failures.push(`${tag}: anchor ${hash} did not bring target into view`));
          }
        }

        const file = path.join(outDir, `site-${tag}.png`);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: file, fullPage: true });
        shots.push(file);
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  return { ok: failures.length === 0, shots, failures };
}
