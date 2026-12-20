import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { runBrowserScreens } from "../src/screens.ts";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "public-sites-e2e-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("runBrowserScreens (Playwright + axe-core)", () => {
  it("passes 320/375/768/1440 light/dark, reduced-motion, anchors, founder photo, and axe on fixture", async () => {
    const root = await makeTempDir();
    const distDir = path.join(root, "dist");
    const outDir = path.join(root, "screens");
    await mkdir(path.join(distDir, "img"), { recursive: true });

    // Generate clean 1:1 384x384 WebP fixture founder photo + favicon.ico
    await sharp({
      create: { width: 384, height: 384, channels: 3, background: { r: 36, g: 87, b: 214 } },
    })
      .webp({ quality: 90 })
      .toFile(path.join(distDir, "img/founder.webp"));
    const png16 = await sharp({
      create: { width: 16, height: 16, channels: 4, background: { r: 36, g: 87, b: 214, alpha: 1 } },
    })
      .png()
      .toBuffer();
    const icoHeader = Buffer.alloc(22);
    icoHeader.writeUInt16LE(0, 0);
    icoHeader.writeUInt16LE(1, 2);
    icoHeader.writeUInt16LE(1, 4);
    icoHeader[6] = 16;
    icoHeader[7] = 16;
    icoHeader.writeUInt16LE(1, 10);
    icoHeader.writeUInt16LE(32, 12);
    icoHeader.writeUInt32LE(png16.length, 14);
    icoHeader.writeUInt32LE(22, 18);
    await writeFile(path.join(distDir, "favicon.ico"), Buffer.concat([icoHeader, png16]));

    await writeFile(
      path.join(distDir, "_headers"),
      `/*
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`,
    );

    await writeFile(
      path.join(distDir, "style.css"),
      `html, body { margin: 0; font-family: system-ui, sans-serif; background: #fff; color: #0e1726; }
@media (prefers-color-scheme: dark) {
  html, body { background: #0e1726; color: #f8fafc; }
  a { color: #93c5fd; }
}
.skip-link { position: absolute; left: -9999px; }
.skip-link:focus { left: 8px; top: 8px; }
header, main, footer { max-width: 960px; margin: 0 auto; padding: 16px; }
section { min-height: 400px; padding: 24px 0; }
.founder-photo { width: 96px; height: 96px; object-fit: cover; border-radius: 50%; }
`,
    );

    await writeFile(
      path.join(distDir, "index.html"),
      `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fixture Site</title>
  <link rel="stylesheet" href="style.css">
</head>
<body id="top">
  <a class="skip-link" href="#main">Skip to main content</a>
  <header>
    <nav aria-label="Primary">
      <a href="#demo">Demo</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>
  <main id="main">
    <h1>Public Site Fixture</h1>
    <section id="demo">
      <h2>Demo</h2>
      <p>Clean responsive content for browser matrix verification.</p>
      <img class="founder-photo" src="img/founder.webp" alt="Founder portrait" width="96" height="96">
    </section>
    <section id="contact">
      <h2>Contact</h2>
      <p>Reach out via email.</p>
    </section>
  </main>
  <footer><p>Footer</p></footer>
</body>
</html>`,
    );

    const res = await runBrowserScreens({
      distDir,
      outDir,
      verifyFounderPhoto: true,
    });
    expect(res.failures).toEqual([]);
    expect(res.ok).toBe(true);
    expect(res.shots.length).toBe(8);
  }, 60_000);
});
