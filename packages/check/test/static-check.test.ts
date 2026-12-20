import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runStaticCheck } from "../src/static-check.ts";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "public-sites-static-"));
  tempDirs.push(dir);
  return dir;
}

function makePngWithTextChunk(keyword: string, text: string): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const chunk = (type: string, data: Buffer): Buffer => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const kind = Buffer.from(type, "latin1");
    const crc = Buffer.alloc(4);
    return Buffer.concat([len, kind, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0);
  ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const tEXt = Buffer.concat([Buffer.from(keyword, "latin1"), Buffer.from([0]), Buffer.from(text, "utf8")]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("tEXt", tEXt), chunk("IEND", Buffer.alloc(0))]);
}

const VALID_POLICY = `
zero_js: true
allowed_external_href_prefixes:
  - "mailto:"
  - "https://www.linkedin.com/"
required_headers:
  x_content_type_options: nosniff
  referrer_policy: no-referrer
  csp:
    default-src: ["'self'"]
    img-src: ["'self'", "data:"]
    style-src: ["'self'"]
    frame-ancestors: ["'none'"]
forbidden:
  price_words: ["HK$", "pricing"]
  price_patterns: ["\\\\$\\\\s*\\\\d"]
  dev_words: ["built with AI", "one person"]
  extra_bank_terms: ["Hang Seng"]
  bank_acronyms: ["HSBC"]
  generic_bank_rules: true
  synthetic_bank_names: ["Harbourline Demo Bank"]
`;

const VALID_HEADERS = `/*
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`;

async function seedCleanSite(
  root: string,
  opts: { mode?: "preview" | "release"; bodyExtra?: string; cssExtra?: string; headers?: string } = {},
): Promise<{ distDir: string; policyPath: string }> {
  const distDir = path.join(root, "dist");
  await mkdir(path.join(distDir, "css"), { recursive: true });
  await mkdir(path.join(distDir, "img"), { recursive: true });
  const policyPath = path.join(root, "policy.yaml");
  await writeFile(policyPath, VALID_POLICY);
  const mode = opts.mode ?? "release";
  const banner = mode === "preview" ? '<p class="preview-banner">Preview TODO: fill me</p>' : "";
  await writeFile(
    path.join(distDir, "index.html"),
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="site-build" content="${mode}">
  <title>Clean Site</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body id="top">
  <a class="skip-link" href="#main">Skip</a>
  ${banner}
  <main id="main">
    <h1>Harbourline Demo Bank</h1>
    <a href="https://www.linkedin.com/in/example">LinkedIn</a>
    <a href="mailto:hello@example.com">Email</a>
    ${opts.bodyExtra ?? ""}
  </main>
</body>
</html>`,
  );
  await writeFile(path.join(distDir, "css/style.css"), `body { color: #111; }\n${opts.cssExtra ?? ""}`);
  await writeFile(path.join(distDir, "_headers"), opts.headers ?? VALID_HEADERS);
  return { distDir, policyPath };
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("runStaticCheck", () => {
  it("passes a clean release site and permits synthetic bank names", async () => {
    const root = await makeTempDir();
    const { distDir, policyPath } = await seedCleanSite(root, { mode: "release" });
    const res = await runStaticCheck({ distDir, policyPath, release: true });
    expect(res.ok).toBe(true);
    expect(res.problems).toEqual([]);
  });

  it("catches forbidden words obfuscated with tags, NFKC full-width, and zero-width characters", async () => {
    const root = await makeTempDir();
    const { distDir, policyPath } = await seedCleanSite(root, {
      bodyExtra: "<p>HS<b>BC</b> and \uff28\uff2b$ and one\u200bperson</p>",
    });
    const res = await runStaticCheck({ distDir, policyPath, release: true });
    expect(res.ok).toBe(false);
    expect(res.counts.forbidden).toBeGreaterThanOrEqual(3);
  });

  it("catches broken #fragment anchors and broken relative CSS url()", async () => {
    const root = await makeTempDir();
    const { distDir, policyPath } = await seedCleanSite(root, {
      bodyExtra: '<a href="#nonexistent">Broken</a>',
      cssExtra: 'body { background: url("../img/missing.webp"); }',
    });
    const res = await runStaticCheck({ distDir, policyPath, release: true });
    expect(res.ok).toBe(false);
    expect(res.problems.some((p) => p.includes("#nonexistent"))).toBe(true);
    expect(res.problems.some((p) => p.includes("img/missing.webp"))).toBe(true);
  });

  it("resolves valid relative CSS url() against stylesheet parent directory", async () => {
    const root = await makeTempDir();
    const { distDir, policyPath } = await seedCleanSite(root, {
      cssExtra: 'body { background: url("../img/clean.png"); }',
    });
    await writeFile(path.join(distDir, "img/clean.png"), makePngWithTextChunk("Author", "clean"));
    const res = await runStaticCheck({ distDir, policyPath, release: true });
    expect(res.ok).toBe(true);
  });

  it("catches forbidden text inside PNG metadata chunks and rejects unknown file types", async () => {
    const root = await makeTempDir();
    const { distDir, policyPath } = await seedCleanSite(root);
    await writeFile(path.join(distDir, "img/leak.png"), makePngWithTextChunk("Comment", "Hang Seng pricing"));
    await writeFile(path.join(distDir, "unscanned.bin"), Buffer.from([1, 2, 3]));
    const res = await runStaticCheck({ distDir, policyPath, release: true });
    expect(res.ok).toBe(false);
    expect(res.problems.some((p) => p.includes("img/leak.png metadata"))).toBe(true);
    expect(res.problems.some((p) => p.includes("file type not scanned"))).toBe(true);
  });

  it("catches missing CSP directives, inline scripts/styles, and TODO: on --release", async () => {
    const root = await makeTempDir();
    const { distDir, policyPath } = await seedCleanSite(root, {
      mode: "preview",
      bodyExtra: '<script>alert(1)</script><p style="color:red">bad</p>',
      headers: "/*\n  X-Content-Type-Options: nosniff\n",
    });
    const res = await runStaticCheck({ distDir, policyPath, release: true });
    expect(res.ok).toBe(false);
    expect(res.problems.some((p) => p.includes("zero-JS CSP"))).toBe(true);
    expect(res.problems.some((p) => p.includes("missing Content-Security-Policy"))).toBe(true);
    expect(res.problems.some((p) => p.includes("TODO:"))).toBe(true);
  });
});
