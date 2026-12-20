import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import YAML from "yaml";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

interface PolicyOgFragment {
  og_lines?: unknown;
}

export interface OgRenderInput {
  lockupSvg: string;
  headline: string;
  subtitle: string;
  domain?: string;
  telemetryTag?: string;
  eyebrow?: string;
  footerLeft?: string;
}

function escXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Extracts the canonical viewBox and raw vector <path> geometry from brand/sieve-lockup-reverse.svg
 * so the 3x3 cobalt matrix i-dot renders pixel-identically to web surfaces.
 */
export function extractLockupVector(lockupSvg: string): { viewBox: string; innerPaths: string } {
  const vbMatch = /viewBox="([^"]+)"/.exec(lockupSvg);
  const viewBox = vbMatch?.[1];
  if (!viewBox) {
    throw new Error("brand/sieve-lockup-reverse.svg is missing a viewBox attribute");
  }
  const paths = lockupSvg.match(/<path\b[^>]*\/>/g);
  if (!paths || paths.length === 0) {
    throw new Error("brand/sieve-lockup-reverse.svg contains no <path> elements");
  }
  return { viewBox, innerPaths: paths.join("") };
}

function splitHeadlineLines(headline: string): [string, string] {
  const pivot = "bounded-autonomy";
  const idx = headline.toLowerCase().indexOf(pivot);
  if (idx > 0) {
    const first = headline.slice(0, idx).trim();
    const second = headline.slice(idx).trim();
    if (first && second) return [first, second];
  }
  const words = headline.trim().split(/\s+/);
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

function renderSecondHeadlineLine(line: string): string {
  const rx = /(bounded-autonomy)/i;
  const m = rx.exec(line);
  if (!m || m.index === undefined) {
    return escXml(line);
  }
  const before = line.slice(0, m.index);
  const term = m[1]!;
  const after = line.slice(m.index + term.length);
  return `${escXml(before)}<tspan font-family="Didot, 'Bodoni 72', Georgia, serif" font-style="italic" font-weight="400" fill="#FFFFFF" letter-spacing="-0.4">${escXml(term)}</tspan>${escXml(after)}`;
}

/**
 * Builds the deterministic 1200x630 obsidian architectural Open Graph SVG plate.
 */
export function buildOgSvg(input: OgRenderInput): string {
  const { viewBox, innerPaths } = extractLockupVector(input.lockupSvg);
  const [line1, line2] = splitHeadlineLines(input.headline);
  const domain = input.domain ?? "sieve-tech.com";
  const telemetryTag = input.telemetryTag ?? "ZERO-JS · AUDIT-GRADE";
  const eyebrow = input.eyebrow ?? "SIEVE TECHNOLOGY · ENGINEERING PORTFOLIO";
  const footerLeft = input.footerLeft ?? "01 INSTITUTIONAL BANKING  ·  02 AGENT-NATIVE COMMERCE";
  const footerRight = `${domain}  ·  ${telemetryTag}`;

  // Aspect ratio of viewBox="33 -751 6421 820" is 7.8305 -> width 306 => height 39.08
  const lockupW = 306;
  const lockupH = 39;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">
  <defs>
    <!-- 46px architectural crosshair drafting field -->
    <pattern id="sieve-og-grid" width="46" height="46" patternUnits="userSpaceOnUse" patternTransform="translate(18 14)">
      <path d="M 23 0 V 46 M 0 23 H 46" fill="none" stroke="#0C0E14" stroke-width="1"/>
      <path d="M 23 17 V 29 M 17 23 H 29" fill="none" stroke="#252A36" stroke-width="1"/>
    </pattern>

    <!-- Whisper-quiet obsidian atmospheric depth -->
    <radialGradient id="sieve-og-glow-cobalt" cx="20%" cy="22%" r="58%">
      <stop offset="0%" stop-color="#7FA2FF" stop-opacity="0.085"/>
      <stop offset="100%" stop-color="#05050A" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sieve-og-glow-slate" cx="80%" cy="30%" r="54%">
      <stop offset="0%" stop-color="#A8B2C9" stop-opacity="0.075"/>
      <stop offset="100%" stop-color="#05050A" stop-opacity="0"/>
    </radialGradient>

    <!-- Top 1px Sieve Cobalt hairline gradient (#2457D6 / #7FA2FF) -->
    <linearGradient id="sieve-og-top-bar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#2457D6"/>
      <stop offset="28%" stop-color="#7FA2FF"/>
      <stop offset="72%" stop-color="#7FA2FF"/>
      <stop offset="100%" stop-color="#2457D6"/>
    </linearGradient>
  </defs>

  <!-- Obsidian ground + ambient optical field + 46px crosshair drafting grid -->
  <rect x="0" y="0" width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="#05050A"/>
  <rect x="0" y="0" width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#sieve-og-glow-cobalt)"/>
  <rect x="0" y="0" width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#sieve-og-glow-slate)"/>
  <rect x="0" y="0" width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#sieve-og-grid)"/>

  <!-- Top 1px Sieve Cobalt architectural bar -->
  <rect x="0" y="0" width="${OG_WIDTH}" height="1" fill="url(#sieve-og-top-bar)"/>

  <!-- Outer framing rail: x = 76 .. 1124 (1048px architectural span) -->
  <!-- Header Row: Verbatim Sieve reverse lockup + right telemetry marker -->
  <svg x="76" y="56" width="${lockupW}" height="${lockupH}" viewBox="${escXml(viewBox)}" preserveAspectRatio="xMinYMid meet">
    ${innerPaths}
  </svg>
  <text x="1124" y="81" text-anchor="end" font-family="Menlo, Consolas, 'Liberation Mono', monospace" font-size="13" font-weight="500" letter-spacing="1.6" fill="#A7B0BF">DETERMINISTIC SYSTEMS SPEC</text>

  <!-- Structural hairline below header -->
  <line x1="76" y1="126" x2="1124" y2="126" stroke="#1E2534" stroke-width="1"/>
  <rect x="76" y="125" width="36" height="2" fill="#7FA2FF"/>

  <!-- Eyebrow marker -->
  <line x1="76" y1="202" x2="98" y2="202" stroke="#7FA2FF" stroke-width="1.5"/>
  <text x="110" y="207" font-family="Menlo, Consolas, 'Liberation Mono', monospace" font-size="13.5" font-weight="600" letter-spacing="2.1" fill="#7FA2FF">${escXml(eyebrow)}</text>

  <!-- Institutional Mixed-Voice Headline (policy.yaml og_lines[0]) -->
  <text x="76" y="290" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="56" font-weight="600" letter-spacing="-1.35" fill="#FAFAFA">${escXml(line1)}</text>
  <text x="76" y="362" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="56" font-weight="600" letter-spacing="-1.35" fill="#FAFAFA">${renderSecondHeadlineLine(line2)}</text>

  <!-- Subtitle (policy.yaml og_lines[1]) -->
  <text x="76" y="432" font-family="'Helvetica Neue', Helvetica, Arial, sans-serif" font-size="25" font-weight="400" letter-spacing="-0.2" fill="#E6E4DD">${escXml(input.subtitle)}</text>

  <!-- Subtle right-rail corner registration marks -->
  <path d="M 1112 202 H 1124 V 214" fill="none" stroke="#38445C" stroke-width="1"/>
  <path d="M 1112 442 H 1124 V 430" fill="none" stroke="#38445C" stroke-width="1"/>

  <!-- Footer hairline & right-aligned telemetry index -->
  <line x1="76" y1="518" x2="1124" y2="518" stroke="#1E2534" stroke-width="1"/>
  <text x="76" y="558" font-family="Menlo, Consolas, 'Liberation Mono', monospace" font-size="13" font-weight="500" letter-spacing="1.2" fill="#A7B0BF">${escXml(footerLeft)}</text>
  <text x="1124" y="558" text-anchor="end" font-family="Menlo, Consolas, 'Liberation Mono', monospace" font-size="13.5" font-weight="600" letter-spacing="1.4" fill="#FAFAFA">${escXml(footerRight)}</text>
</svg>
`;
}

export async function loadOgLines(policyPath: string): Promise<[string, string]> {
  const parsed = YAML.parse(await readFile(policyPath, "utf8")) as PolicyOgFragment;
  const rawLines = parsed?.og_lines;
  if (!Array.isArray(rawLines) || rawLines.length < 2) {
    throw new Error(`${policyPath}: og_lines must define at least 2 lines`);
  }
  const first = String(rawLines[0] ?? "").trim();
  const second = String(rawLines[1] ?? "").trim();
  if (!first || !second) {
    throw new Error(`${policyPath}: og_lines entries must be non-empty strings`);
  }
  return [first, second];
}

export async function renderOgPng(opts: {
  siteDir: string;
  outPath?: string;
}): Promise<{ outPath: string; bytes: number; headline: string; subtitle: string }> {
  const policyPath = path.join(opts.siteDir, "policy.yaml");
  const lockupPath = path.join(opts.siteDir, "brand", "sieve-lockup-reverse.svg");
  const outPath = opts.outPath ?? path.join(opts.siteDir, "brand", "og.png");

  const [headline, subtitle] = await loadOgLines(policyPath);
  const lockupSvg = await readFile(lockupPath, "utf8");
  const svg = buildOgSvg({ lockupSvg, headline, subtitle });

  // sharp strips EXIF/XMP/ICC/text metadata by default when withMetadata() is not called.
  const pngBuffer = await sharp(Buffer.from(svg, "utf8"), { density: 72 })
    .resize(OG_WIDTH, OG_HEIGHT, { fit: "fill" })
    .png({ compressionLevel: 9, adaptiveFiltering: false, palette: false, effort: 10 })
    .toBuffer();

  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, pngBuffer);
  return { outPath, bytes: pngBuffer.byteLength, headline, subtitle };
}

function argVal(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const args = process.argv.slice(2);
  const outArg = argVal(args, "--out");
  const res = await renderOgPng({
    siteDir: SITE_DIR,
    ...(outArg ? { outPath: path.resolve(outArg) } : {}),
  });
  console.log(
    `brand:og rendered ${OG_WIDTH}x${OG_HEIGHT} (${res.bytes} bytes) -> ${path.relative(SITE_DIR, res.outPath)}`,
  );
}
