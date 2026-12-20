import { createServer, type Server } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "@playwright/test";
import { parseHeadersFile } from "@public-sites/check/static-check";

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

const ROUTES: ReadonlyArray<{ slug: string; path: string }> = [
  { slug: "home", path: "/" },
  { slug: "case-study", path: "/case-studies/agent-workforce-commerce/index.html" },
];

const VIEWPORTS: ReadonlyArray<[number, number]> = [
  [320, 568],
  [375, 812],
  [768, 1024],
  [1440, 900],
];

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

export async function runPortfolioScreens(opts: {
  distDir: string;
  outDir: string;
}): Promise<{ ok: boolean; shots: string[]; failures: string[] }> {
  const distDir = path.resolve(opts.distDir);
  const outDir = path.resolve(opts.outDir);
  const failures: string[] = [];
  const shots: string[] = [];

  const headers: Record<string, string> = {};
  try {
    const rawHeaders = await readFile(path.join(distDir, "_headers"), "utf8");
    const parsed = parseHeadersFile(rawHeaders);
    const star = parsed["/*"] ?? {};
    for (const [k, v] of Object.entries(star)) headers[k] = v;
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
    for (const route of ROUTES) {
      for (const [w, h] of VIEWPORTS) {
        for (const scheme of ["light", "dark"] as const) {
          const tag = `${route.slug}-${w}-${scheme}`;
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

          const resp = await page.goto(`${origin}${route.path}`, { waitUntil: "load" });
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

          if (route.slug === "case-study") {
            const svgCount = await page.locator("svg.diagram-svg").count();
            if (svgCount < 4) {
              failures.push(`${tag}: expected 4 inline vector SVGs, found ${svgCount}`);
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
                if (el.namespaceURI === "http://www.w3.org/2000/svg" && el.tagName !== "svg") {
                  return false;
                }
                const style = getComputedStyle(el);
                if (style.display === "none" || style.visibility === "hidden") return false;
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0 && r.right > cw + 0.5;
              })
              .slice(0, 5)
              .map((el) => `${el.tagName.toLowerCase()}.${String(el.className)}`);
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
            for (const hash of Array.from(new Set(hashLinks))) {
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

          // Verify cross-page link navigation from home -> case study -> home on 1440 light
          if (route.slug === "home" && w === 1440 && scheme === "light") {
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.locator('a[href="case-studies/agent-workforce-commerce/index.html"]').first().click();
            await page.waitForLoadState("load");
            if (!page.url().includes("/case-studies/agent-workforce-commerce/index.html")) {
              failures.push(`${tag}: cross-page nav to case study failed (${page.url()})`);
            }
            await page.locator('a[href="../../index.html"]').first().click();
            await page.waitForLoadState("load");
            if (!page.url().endsWith("/index.html") && !page.url().endsWith("/")) {
              failures.push(`${tag}: cross-page nav back to home failed (${page.url()})`);
            }
          }

          const file = path.join(outDir, `site-${tag}.png`);
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({ path: file, fullPage: true });
          shots.push(file);
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  return { ok: failures.length === 0, shots, failures };
}

function argVal(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const args = process.argv.slice(2);
  const distDir = path.resolve(args[0] ?? path.join(SITE_DIR, "dist"));
  const outDir = path.resolve(argVal(args, "--out") ?? path.join(SITE_DIR, "out", "screens"));
  const res = await runPortfolioScreens({ distDir, outDir });
  console.log(`site-screens: ${res.shots.length} screenshots, ${res.failures.length} failure(s)`);
  for (const f of res.failures) console.error(`  - ${f}`);
  process.exit(res.ok ? 0 : 1);
}
