import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import YAML from "yaml";
import { verifyShowcaseBundle } from "@public-sites/check/bundle";
import {
  renderAirGapTopologySvg,
  renderDeterministicCoreSvg,
  renderDifferentiationMatrixSvg,
  renderPositioningSpectrumSvg,
} from "./svg/diagrams.ts";

export class BuildError extends Error {}
export class ContentError extends Error {}

interface ContentFounder {
  name: string;
  title: string;
  bio: string[];
  linkedin?: string;
  email?: string;
  photo?: string;
}

interface ContentContact {
  email: string;
  linkedin?: string;
}

interface SiteContent {
  site_url: string;
  stealth?: boolean;
  meta: {
    title: string;
    description: string;
  };
  contact?: ContentContact;
  founder?: ContentFounder;
  founders?: ContentFounder[];
}

interface NormalizedContent {
  site_url: string;
  stealth: boolean;
  meta: {
    title: string;
    description: string;
  };
  contact: ContentContact;
  founders: ContentFounder[];
}

interface ModelValue {
  raw: string;
  text: string;
  fmt: string;
  tier?: "high" | "medium" | "low";
}

interface ModelField {
  value_ptr: string;
  confidence_ptr: string;
  reason_ptrs: string[];
  is_none: boolean;
}

interface ModelRow {
  row_index: number;
  row_index_ptr: string;
  date_ptr: string;
  description_ptr: string;
  amounts: Array<{ label: string; ptr: string }>;
  balance_ptr: string;
  score_ptr: string;
  reason_ptrs: string[];
}

interface ModelAccount {
  index: number;
  currency_ptr: string;
  account_type_ptr: string;
  flag_ptrs: string[];
  opening: ModelField;
  closing: ModelField;
  recon_status: string;
  recon_ptr: string;
  diff_ptr: string | null;
  confidence_ptr: string;
  reason_ptrs: string[];
  n_tx: number;
  n_low: number;
  forced: boolean;
  shown_rows: ModelRow[];
}

interface ModelSample {
  stem: string;
  page: number;
  page_count: number;
  img_width: number;
  img_height: number;
  title: string;
  look_for: string;
  caption: string;
  image_file: string;
  bank: ModelField;
  route_ptr: string;
  holder_names: ModelField[];
  address: ModelField[];
  statement_date: ModelField;
  confidence_ptr: string;
  reason_ptrs: string[];
  accounts: ModelAccount[];
  values: Record<string, ModelValue>;
}

interface CardModel {
  tier_policy: {
    high_min: number;
    review_below: number;
  };
  samples: Record<string, ModelSample>;
}

const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TODO = "TODO:";
const LINKEDIN_RX = /^https:\/\/www\.linkedin\.com\/[^\s"'<>]*$/;
const EMAIL_RX = /^[^@\s"'<>]+@[^@\s"'<>]+\.[^@\s"'<>]+$/;
const PHOTO_SIZE = 384;
const PLATE_WIDTH = 1600;
const PLATE_HEIGHT = 900;
const ARCHITECTURAL_PLATES: ReadonlyArray<{ src: string; dest: string }> = [
  { src: "cover-cobalt-hk.png", dest: "img/cover-cobalt-hk.webp" },
  { src: "vault-cobalt-seal.png", dest: "img/vault-cobalt-seal.webp" },
];

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

function isTodo(v: unknown): v is string {
  return typeof v === "string" && v.startsWith(TODO);
}

function todoPaths(node: unknown, prefix = ""): string[] {
  if (Array.isArray(node)) {
    return node.flatMap((v, i) => todoPaths(v, `${prefix}${i}.`));
  }
  if (node !== null && typeof node === "object") {
    return Object.entries(node).flatMap(([k, v]) => todoPaths(v, `${prefix}${k}.`));
  }
  return isTodo(node) ? [prefix.replace(/\.$/, "")] : [];
}

function textOrTodo(v: string): string {
  return isTodo(v) ? `<span class="todo">${esc(v)}</span>` : esc(v);
}

export async function loadContent(contentPath: string, release: boolean): Promise<NormalizedContent> {
  const c = YAML.parse(await readFile(contentPath, "utf8")) as SiteContent;
  const left = todoPaths(c);
  if (release && left.length > 0) {
    throw new ContentError(`release build refused: ${left.length} TODO: left (${left.join(", ")})`);
  }
  const url = String(c.site_url ?? "").replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+$/.test(url)) {
    throw new ContentError("site_url must be https://<host>");
  }

  const founders = c.founders ?? (c.founder ? [c.founder] : []);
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
    if (f.email && !isTodo(f.email) && !EMAIL_RX.test(f.email)) {
      throw new ContentError(`founders[${i}].email is not an email address`);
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

  const contact: ContentContact = c.contact ?? {
    email: founders[0]?.email ?? "",
    linkedin: founders[0]?.linkedin ?? "",
  };
  if (!contact.email || (!isTodo(contact.email) && !EMAIL_RX.test(contact.email))) {
    throw new ContentError("contact.email is not a valid email address");
  }
  if (contact.linkedin && !isTodo(contact.linkedin) && !LINKEDIN_RX.test(contact.linkedin)) {
    throw new ContentError("contact.linkedin must start with https://www.linkedin.com/");
  }

  return {
    site_url: url,
    stealth: Boolean(c.stealth),
    meta: c.meta,
    contact,
    founders,
  };
}

function renderValue(sample: ModelSample, ptr: string, cls = "", tag = "span"): string {
  const v = sample.values[ptr];
  if (!v) return '<span class="none">none</span>';
  let fullCls = cls;
  if (v.fmt === "tier" && v.tier) {
    fullCls = `tier tier-${v.tier} ${cls}`.trim();
  }
  const clsAttr = fullCls ? ` class="${fullCls}"` : "";
  return `<${tag}${clsAttr} data-src="${esc(sample.stem)}#${esc(ptr)}" data-v="${esc(v.raw)}" data-fmt="${esc(v.fmt)}">${esc(v.text)}</${tag}>`;
}

function renderReasons(sample: ModelSample, ptrs: string[]): string {
  if (ptrs.length === 0) return "";
  const items = ptrs.map((p) => renderValue(sample, p, "", "li")).join("");
  return `<ul class="reasons">${items}</ul>`;
}

function renderField(sample: ModelSample, f: ModelField): string {
  const val = f.is_none ? '<span class="none">none</span>' : renderValue(sample, f.value_ptr);
  return `${val} ${renderValue(sample, f.confidence_ptr)}${renderReasons(sample, f.reason_ptrs)}`;
}

function renderFieldList(sample: ModelSample, list: ModelField[]): string {
  if (list.length === 0) return '<span class="none">none</span>';
  return `<ul class="field-list">${list.map((f) => `<li>${renderField(sample, f)}</li>`).join("")}</ul>`;
}

function renderRow(sample: ModelSample, row: ModelRow): string {
  const amounts =
    row.amounts.length > 0
      ? row.amounts
          .map((a) => `<dt>${esc(a.label)}</dt><dd>${renderValue(sample, a.ptr)}</dd>`)
          .join("")
      : "<dt>Amount</dt><dd>none read</dd>";
  return (
    `<li class="row" data-src="${esc(sample.stem)}#${esc(row.row_index_ptr)}" data-v="${row.row_index}" data-fmt="none">` +
    `<dl class="facts">` +
    `<dt>Date</dt><dd>${renderValue(sample, row.date_ptr)}</dd>` +
    `<dt>Description</dt><dd>${renderValue(sample, row.description_ptr)}</dd>` +
    amounts +
    `<dt>Balance</dt><dd>${renderValue(sample, row.balance_ptr)}</dd>` +
    `<dt>Row score</dt><dd>${renderValue(sample, row.score_ptr)}</dd>` +
    `</dl>${renderReasons(sample, row.reason_ptrs)}</li>`
  );
}

function renderAccount(sample: ModelSample, acct: ModelAccount, reviewBelow: number): string {
  const p: string[] = [];
  p.push(
    `<div class="account"><h4><code>accounts[${acct.index}]</code> · ` +
      `${renderValue(sample, acct.currency_ptr)} ${renderValue(sample, acct.account_type_ptr)}</h4>`,
  );
  for (const fp of acct.flag_ptrs) {
    p.push(`<div class="flag" role="note">${renderValue(sample, fp, "", "p")}</div>`);
  }
  p.push('<dl class="facts">');
  p.push(`<dt>Opening balance</dt><dd>${renderField(sample, acct.opening)}</dd>`);
  p.push(`<dt>Closing balance</dt><dd>${renderField(sample, acct.closing)}</dd>`);
  const reconCls = acct.recon_status === "failed" ? "recon-failed" : "";
  let recon = renderValue(sample, acct.recon_ptr, reconCls);
  if (acct.recon_status === "failed" && acct.diff_ptr) {
    recon += ` (difference ${renderValue(sample, acct.diff_ptr)})`;
  }
  p.push(`<dt>Reconciliation</dt><dd>${recon}</dd>`);
  p.push(
    `<dt>Account score</dt><dd>${renderValue(sample, acct.confidence_ptr)}${renderReasons(sample, acct.reason_ptrs)}</dd>`,
  );
  p.push("</dl>");
  if (acct.n_low === 0) {
    let note = `No transaction scores below ${reviewBelow}.`;
    if (acct.forced) {
      note += ` The layout flag still sends all ${acct.n_tx} transactions to review.`;
    }
    p.push(`<p class="note">${note}</p>`);
  } else {
    let note = `Transactions scoring below ${reviewBelow}: showing ${acct.shown_rows.length} of ${acct.n_low}.`;
    if (acct.forced) {
      note += ` Because of the layout flag, all ${acct.n_tx} transactions go to review.`;
    }
    const items = acct.shown_rows.map((r) => renderRow(sample, r)).join("");
    p.push(`<p class="note">${note}</p><ul class="rows">${items}</ul>`);
  }
  p.push("</div>");
  return p.join("\n");
}

function renderSampleCard(sample: ModelSample, reviewBelow: number): string {
  const head = [
    `<article class="sample" id="sample-${esc(sample.stem)}">`,
    `<h3>${esc(sample.title)}</h3>`,
    `<p class="look-for">What to look for: ${esc(sample.look_for)}</p>`,
    '<div class="sample-grid">',
    `<figure><a href="${esc(sample.image_file)}"><img src="${esc(sample.image_file)}" width="${sample.img_width}" height="${sample.img_height}" loading="lazy" alt="${esc(sample.caption)}"></a><figcaption>${esc(sample.caption)}</figcaption></figure>`,
    "<div>",
    '<dl class="facts">',
    `<dt>Bank</dt><dd>${renderField(sample, sample.bank)}</dd>`,
    `<dt>Page route</dt><dd>${renderValue(sample, sample.route_ptr)}</dd>`,
    `<dt>Holder</dt><dd>${renderFieldList(sample, sample.holder_names)}</dd>`,
    `<dt>Address</dt><dd>${renderFieldList(sample, sample.address)}</dd>`,
    `<dt>Statement date</dt><dd>${renderField(sample, sample.statement_date)}</dd>`,
    `<dt>Statement score</dt><dd>${renderValue(sample, sample.confidence_ptr)}${renderReasons(sample, sample.reason_ptrs)}</dd>`,
    "</dl>",
  ];
  const accounts = sample.accounts.map((a) => renderAccount(sample, a, reviewBelow));
  return [...head, ...accounts, "</div>", "</div>", "</article>"].join("\n");
}

function renderFoundersBlock(
  founders: Array<{ founder: ContentFounder; photoHref: string | null }>,
): string {
  const cards = founders.map(({ founder: f, photoHref }) => {
    const img = photoHref
      ? `<img class="founder-photo" src="${esc(photoHref)}" alt="${esc(f.name)}" width="96" height="96">`
      : "";
    const bio = f.bio.map(textOrTodo).join(" ");
    const link = !f.linkedin
      ? ""
      : isTodo(f.linkedin)
        ? `<p>${textOrTodo(f.linkedin)}</p>`
        : `<p><a href="${esc(f.linkedin)}">LinkedIn profile</a></p>`;
    return [
      '      <div class="founder">',
      img ? `        ${img}` : "",
      "        <div>",
      `          <p class="founder-name">${textOrTodo(f.name)}</p>`,
      `          <p class="founder-title">${textOrTodo(f.title)}</p>`,
      `          <p>${bio}</p>`,
      link ? `          ${link}` : "",
      "        </div>",
      "      </div>",
    ]
      .filter(Boolean)
      .join("\n");
  });
  return `    <div class="founders-list">\n${cards.join("\n")}\n    </div>`;
}

function renderContactBlock(contact: ContentContact): string {
  const email = isTodo(contact.email)
    ? textOrTodo(contact.email)
    : `<a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>`;
  const lines = [
    `      <li class="contact-item"><span class="contact-lbl">Direct inquiries</span><span class="contact-val">${email}</span></li>`,
  ];
  if (contact.linkedin) {
    const linkedin = isTodo(contact.linkedin)
      ? textOrTodo(contact.linkedin)
      : `<a href="${esc(contact.linkedin)}">${esc(contact.linkedin)}</a>`;
    lines.push(
      `      <li class="contact-item"><span class="contact-lbl">LinkedIn</span><span class="contact-val">${linkedin}</span></li>`,
    );
  }
  lines.push(
    '      <li class="contact-item"><span class="contact-lbl">Jurisdiction</span><span class="contact-val">Sieve Technology · Hong Kong</span></li>',
  );
  return `    <ul class="contact-links">\n${lines.join("\n")}\n    </ul>`;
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

async function renderArchitecturalPlate(srcPath: string, destPath: string): Promise<void> {
  await mkdir(path.dirname(destPath), { recursive: true });
  // Re-encode strictly from decoded pixels with fixed sharp options so output is
  // metadata-free (extractImageMetadata === []) and 2x byte-identical across runs.
  const raw = await sharp(srcPath)
    .rotate()
    .flatten({ background: { r: 14, g: 23, b: 38 } })
    .resize(PLATE_WIDTH, PLATE_HEIGHT, { fit: "cover", position: "centre", kernel: "lanczos3" })
    .webp({ quality: 82, effort: 6 })
    .toBuffer();
  await writeFile(destPath, raw);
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
  const bundleRes = await verifyShowcaseBundle(opts.bundleDir);
  if (!bundleRes.ok || !bundleRes.manifest) {
    throw new BuildError(`showcase-bundle invalid: ${bundleRes.problems.join("; ")}`);
  }

  const cardModel = JSON.parse(
    await readFile(path.join(opts.bundleDir, "derived", "card-model.json"), "utf8"),
  ) as CardModel;

  const { high_min, review_below } = cardModel.tier_policy;
  const demoCards = bundleRes.manifest.samples.map((s) => {
    const sample = cardModel.samples[s.stem];
    if (!sample) throw new BuildError(`sample ${s.stem} missing from derived/card-model.json`);
    return renderSampleCard(sample, review_below);
  });

  await safeReset(opts.outDir);
  await mkdir(path.join(opts.outDir, "img"), { recursive: true });
  await mkdir(path.join(opts.outDir, "brand"), { recursive: true });

  for (const s of bundleRes.manifest.samples) {
    await copyFile(
      path.join(opts.bundleDir, s.image_file),
      path.join(opts.outDir, s.image_file),
    );
  }

  for (const plate of ARCHITECTURAL_PLATES) {
    await renderArchitecturalPlate(
      path.join(SITE_DIR, "assets", plate.src),
      path.join(opts.outDir, plate.dest),
    );
  }

  const renderedFounders: Array<{ founder: ContentFounder; photoHref: string | null }> = [];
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

  const template = await readFile(path.join(SITE_DIR, "src", "index.template.html"), "utf8");
  const mode = opts.release ? "release" : "preview";
  const banner = opts.release
    ? ""
    : '<p class="preview-banner" role="note">Preview build. Items marked TODO: are placeholders; do not share this link.</p>';
  const robots = opts.release && !content.stealth ? "index, follow" : "noindex, nofollow";

  const vars: Record<string, string> = {
    build_mode: mode,
    robots,
    title: esc(content.meta.title),
    description: esc(content.meta.description.trim().replace(/\s+/g, " ")),
    og_url: esc(`${content.site_url}/`),
    og_image: esc(`${content.site_url}/og.png`),
    preview_banner: banner,
    high_min: String(high_min),
    review_below: String(review_below),
    medium_max: String(high_min - 1),
    demo_cards: demoCards.join("\n"),
    founder_block: renderFoundersBlock(renderedFounders),
    contact_block: renderContactBlock(content.contact),
    svg_positioning_spectrum: renderPositioningSpectrumSvg(),
    svg_deterministic_core: renderDeterministicCoreSvg(),
    svg_airgap_topology: renderAirGapTopologySvg(),
    svg_differentiation_matrix: renderDifferentiationMatrixSvg(),
  };

  const renderedHtml = template.replace(/\$\{([a-z_]+)\}/g, (m, k: string) =>
    k in vars ? vars[k]! : m,
  );

  await writeFile(path.join(opts.outDir, "index.html"), renderedHtml, "utf8");
  await copyFile(path.join(SITE_DIR, "src", "style.css"), path.join(opts.outDir, "style.css"));

  let headersText = await readFile(path.join(SITE_DIR, "_headers"), "utf8");
  if (!opts.release || content.stealth) {
    headersText = `${headersText.trimEnd()}\n  X-Robots-Tag: noindex, nofollow\n`;
  }
  await writeFile(path.join(opts.outDir, "_headers"), headersText, "utf8");

  const brandCopies: Array<[string, string]> = [
    ["brand/sieve.css", "brand/sieve.css"],
    ["brand/sieve-lockup-color.svg", "brand/sieve-lockup-color.svg"],
    ["brand/sieve-lockup-reverse.svg", "brand/sieve-lockup-reverse.svg"],
    ["brand/apple-touch-icon-180.png", "brand/apple-touch-icon-180.png"],
    ["brand/favicon.ico", "favicon.ico"],
    ["brand/og.png", "og.png"],
  ];
  for (const [srcRel, dstRel] of brandCopies) {
    await copyFile(path.join(opts.bundleDir, srcRel), path.join(opts.outDir, dstRel));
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
    argVal(args, "--bundle") ?? path.join(SITE_DIR, "bundles", "bank-proj"),
  );
  try {
    const res = await buildSite({ outDir, contentPath, bundleDir, release });
    console.log(`site-build: ${release ? "release" : "preview"} build, ${res.files} files in ${outDir}`);
  } catch (err) {
    if (err instanceof ContentError) {
      console.error(`site-build: ${err.message}`);
      process.exit(2);
    }
    console.error(`site-build: ${(err as Error).message}`);
    process.exit(1);
  }
}
