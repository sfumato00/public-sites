import { readFile } from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";
import { verifyShowcaseBundle, walkFiles, type ShowcaseBundleManifest } from "./bundle.ts";
import { extractImageMetadata, ImageMetaError } from "./image-meta.ts";

export interface SitePolicy {
  zero_js?: boolean;
  allowed_external_href_prefixes?: string[];
  required_headers?: {
    x_content_type_options?: string;
    referrer_policy?: string;
    csp?: Record<string, string[]>;
  };
  og_lines?: string[];
  forbidden?: {
    price_words?: string[];
    price_patterns?: string[];
    dev_words?: string[];
    extra_bank_terms?: string[];
    bank_acronyms?: string[];
    generic_bank_rules?: boolean;
    synthetic_bank_names?: string[];
  };
  showcase_bundle?: {
    enabled?: boolean;
    bundle_dir?: string;
    require_tier_sentence?: boolean;
  };
}

export interface StaticCheckOptions {
  distDir: string;
  policyPath: string;
  bundleDir?: string;
  release?: boolean;
}

export interface StaticCheckResult {
  ok: boolean;
  mode: string | null;
  counts: {
    values: number;
    required: number;
    numbers: number;
    forbidden: number;
    rules: number;
    refs: number;
    badRefs: number;
    todos: number;
  };
  problems: string[];
}

interface Rule {
  category: string;
  label: string;
  rx: RegExp;
  strip: string[];
}

interface CardModelValue {
  raw: string;
  text: string;
  fmt: string;
  tier?: "high" | "medium" | "low";
}

interface CardModelAccount {
  index: number;
  n_tx: number;
  n_low: number;
  forced: boolean;
}

interface CardModelSample {
  stem: string;
  page: number;
  page_count: number;
  values: Record<string, CardModelValue>;
  accounts: CardModelAccount[];
  required_pointers: string[];
}

interface CardModel {
  tier_policy: {
    high_min: number;
    review_below: number;
  };
  samples: Record<string, CardModelSample>;
}

const TEXT_SUFFIXES = new Set([
  ".html",
  ".css",
  ".svg",
  ".txt",
  ".xml",
  ".json",
  ".webmanifest",
  ".js",
]);
const IMAGE_SUFFIXES = new Set([".png", ".webp", ".ico", ".jpg", ".jpeg"]);
const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);
const DETERMINERS = "The|A|An|Your|Our|Each|Every|Any|This|That|Its|One|No|Which|Whose";
const TIER_SENTENCE =
  /(\d+) and above is high, (\d+) to (\d+) is medium, and below (\d+) is low/;
const VALUE_LEAF = /<(\w+)\b[^>]*\bdata-fmt="(?!none")[^"]*"[^>]*>[^<]*<\/\1>/g;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  middot: "\u00b7",
  minus: "\u2212",
  ndash: "\u2013",
  mdash: "\u2014",
};

export function decodeHtmlEntities(input: string): string {
  return input.replace(/&(?:#x([0-9a-fA-F]+)|#([0-9]+)|([a-zA-Z]+));/g, (m, hex, dec, name) => {
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    if (dec) return String.fromCodePoint(parseInt(dec, 10));
    if (name && name in NAMED_ENTITIES) return NAMED_ENTITIES[name]!;
    return m;
  });
}

export function normaliseText(text: string): string {
  return decodeHtmlEntities(text)
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(/\s+/g, " ");
}

export function textViews(text: string, isMarkup: boolean): string[] {
  const out = [text, normaliseText(text)];
  if (isMarkup) {
    out.push(normaliseText(text.replace(/<[^>]*>/g, "")));
    out.push(normaliseText(text.replace(/<[^>]*>/g, " ")));
  }
  return out;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function literalPattern(text: string): string {
  const one = (t: string): string =>
    t
      .trim()
      .split(/[\s\-_]+/)
      .filter(Boolean)
      .map(escapeRegex)
      .join("[\\s\\-_]*");
  const forms = Array.from(new Set([one(text), one(text.normalize("NFKC"))]));
  return forms.map((f) => `(?:${f})`).join("|");
}

function buildRules(policy: SitePolicy): Rule[] {
  const f = policy.forbidden ?? {};
  const rules: Rule[] = [];
  for (const w of f.price_words ?? []) {
    rules.push({ category: "price", label: w, rx: new RegExp(literalPattern(w), "iu"), strip: [] });
  }
  for (const p of f.price_patterns ?? []) {
    rules.push({ category: "price", label: p, rx: new RegExp(p, "iu"), strip: [] });
  }
  for (const w of f.dev_words ?? []) {
    rules.push({
      category: "dev-time",
      label: w,
      rx: new RegExp(literalPattern(w), "iu"),
      strip: [],
    });
  }
  for (const t of f.extra_bank_terms ?? []) {
    rules.push({
      category: "bank",
      label: `extra ${t}`,
      rx: new RegExp(literalPattern(t), "iu"),
      strip: [],
    });
  }
  const acronyms = f.bank_acronyms ?? [];
  if (acronyms.length > 0) {
    rules.push({
      category: "bank",
      label: "acronym",
      rx: new RegExp(`(?<![A-Za-z])(?:${acronyms.map(escapeRegex).join("|")})(?![A-Z])`, "u"),
      strip: [],
    });
  }
  if (f.generic_bank_rules) {
    const strip = f.synthetic_bank_names ?? [];
    rules.push({
      category: "bank",
      label: "generic <Name> Bank",
      rx: new RegExp(
        `\\b(?!(?:${DETERMINERS})\\s)[A-Z][\\w&.'-]*\\s+Bank\\b|\\bBank\\s+of\\s+(?:the\\s+)?[A-Z]`,
        "u",
      ),
      strip,
    });
    rules.push({
      category: "bank",
      label: "generic 銀行",
      rx: /銀行|银行/u,
      strip,
    });
  }
  return rules;
}

function ruleMatches(rule: Rule, text: string): boolean {
  let hay = text;
  for (const s of rule.strip) {
    hay = hay.replace(new RegExp(escapeRegex(s), "giu"), " ");
  }
  return rule.rx.test(hay);
}

export function isRelativeUrl(url: string): boolean {
  return !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url);
}

export function parseHeadersFile(text: string): Record<string, Record<string, string>> {
  const rules: Record<string, Record<string, string>> = {};
  let current: string | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const stripped = rawLine.trim();
    if (!stripped || stripped.startsWith("#")) continue;
    if (!/^\s/.test(rawLine)) {
      current = stripped;
      rules[current] ??= {};
    } else if (current !== null) {
      const idx = stripped.indexOf(":");
      if (idx > 0) {
        const name = stripped.slice(0, idx).trim().toLowerCase();
        const value = stripped.slice(idx + 1).trim();
        rules[current]![name] = value;
      }
    }
  }
  return rules;
}

export function parseCsp(value: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const part of value.split(";")) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const dir = tokens[0]!.toLowerCase();
    out[dir] ??= tokens.slice(1).map((t) => t.toLowerCase());
  }
  return out;
}

interface ParsedValueEl {
  tag: string;
  attrs: Record<string, string>;
  text: string;
  hasChild: boolean;
}

interface ParsedPage {
  values: ParsedValueEl[];
  refs: Array<{ where: string; url: string }>;
  links: string[];
  ids: Set<string>;
  inline: string[];
  mode: string | null;
  banner: boolean;
}

function parseAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const rx = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(attrStr)) !== null) {
    const key = m[1]!.toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? "";
    attrs[key] = decodeHtmlEntities(val);
  }
  return attrs;
}

export function parseHtmlPage(htmlText: string): ParsedPage {
  const page: ParsedPage = {
    values: [],
    refs: [],
    links: [],
    ids: new Set<string>(),
    inline: [],
    mode: null,
    banner: false,
  };

  interface StackItem {
    tag: string;
    attrs: Record<string, string>;
    textParts: string[];
    hasChild: boolean;
    recordValue: boolean;
  }

  const stack: StackItem[] = [];
  const tokenRx = /<!--[\s\S]*?-->|<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>|<([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*?)?(\/?)\s*>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRx.exec(htmlText)) !== null) {
    const [full, closeTag, openTag, attrStr, selfClose, textNode] = m;
    if (full.startsWith("<!--")) continue;
    if (textNode !== undefined) {
      const decoded = decodeHtmlEntities(textNode);
      for (const item of stack) item.textParts.push(decoded);
      continue;
    }
    if (closeTag !== undefined) {
      const lower = closeTag.toLowerCase();
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i]!.tag === lower) {
          const popped = stack.splice(i);
          for (const item of popped) {
            if (item.recordValue) {
              page.values.push({
                tag: item.tag,
                attrs: item.attrs,
                text: item.textParts.join(""),
                hasChild: item.hasChild,
              });
            }
          }
          break;
        }
      }
      continue;
    }
    if (openTag !== undefined) {
      const tag = openTag.toLowerCase();
      const attrs = parseAttributes(attrStr ?? "");
      if (attrs.id) page.ids.add(attrs.id);
      if (tag === "meta" && (attrs.name === "site-build" || attrs.name === "sieve-build")) {
        page.mode = attrs.content ?? null;
      }
      if ((attrs.class ?? "").split(/\s+/).includes("preview-banner")) {
        page.banner = true;
      }
      if (tag === "script" || tag === "style") {
        page.inline.push(`<${tag}>`);
      }
      if ("style" in attrs) {
        page.inline.push(`style= on <${tag}>`);
      }
      for (const k of Object.keys(attrs)) {
        if (k.startsWith("on")) {
          page.inline.push(`event handler on <${tag}>`);
          break;
        }
      }
      if (tag === "a" && "href" in attrs) {
        page.links.push(attrs.href!);
      } else if ("href" in attrs) {
        page.refs.push({ where: `<${tag} href>`, url: attrs.href! });
      }
      if ("src" in attrs) {
        page.refs.push({ where: `<${tag} src>`, url: attrs.src! });
      }
      if ("srcset" in attrs) {
        for (const part of attrs.srcset!.split(",")) {
          const candidate = part.trim().split(/\s+/)[0];
          if (candidate) page.refs.push({ where: `<${tag} srcset>`, url: candidate });
        }
      }
      for (const k of ["poster", "action", "formaction", "data"]) {
        if (k in attrs) page.refs.push({ where: `<${tag} ${k}>`, url: attrs[k]! });
      }
      for (const item of stack) item.hasChild = true;
      if (VOID_TAGS.has(tag) || selfClose === "/") continue;
      stack.push({
        tag,
        attrs,
        textParts: [],
        hasChild: false,
        recordValue: "data-src" in attrs,
      });
    }
  }
  for (const item of stack) {
    if (item.recordValue) {
      page.values.push({
        tag: item.tag,
        attrs: item.attrs,
        text: item.textParts.join(""),
        hasChild: item.hasChild,
      });
    }
  }
  return page;
}

function resolveJsonPointer(doc: unknown, ptr: string): unknown {
  let cur: unknown = doc;
  const parts = ptr.split("/").slice(1);
  for (const raw of parts) {
    const part = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (Array.isArray(cur)) {
      if (!/^\d+$/.test(part)) return undefined;
      const idx = Number(part);
      if (idx >= cur.length) return undefined;
      cur = cur[idx];
    } else if (cur !== null && typeof cur === "object" && part in cur) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

function scalarToRaw(v: unknown): string | null {
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "string" || typeof v === "number") return String(v);
  return null;
}

async function checkShowcaseValues(
  page: ParsedPage,
  indexHtml: string,
  bundleDir: string,
  manifest: ShowcaseBundleManifest,
  policy: SitePolicy,
  problems: string[],
): Promise<{ values: number; required: number; numbers: number }> {
  const cardModelPath = path.join(bundleDir, "derived", "card-model.json");
  let cardModel: CardModel;
  try {
    cardModel = JSON.parse(await readFile(cardModelPath, "utf8")) as CardModel;
  } catch (err) {
    problems.push(`AC4 derived/card-model.json unreadable: ${(err as Error).message}`);
    return { values: 0, required: 0, numbers: 0 };
  }

  const sampleDocs = new Map<string, unknown>();
  for (const s of manifest.samples) {
    const doc = JSON.parse(await readFile(path.join(bundleDir, s.json_file), "utf8")) as unknown;
    sampleDocs.set(s.stem, doc);
  }

  const shown = new Set<string>();
  let okValues = 0;

  for (let k = 0; k < page.values.length; k += 1) {
    const el = page.values[k]!;
    const dataSrc = el.attrs["data-src"] ?? "";
    const fmt = el.attrs["data-fmt"] ?? "";
    const hashIdx = dataSrc.indexOf("#");
    const stem = hashIdx >= 0 ? dataSrc.slice(0, hashIdx) : "";
    const ptr = hashIdx >= 0 ? dataSrc.slice(hashIdx + 1) : "";
    const modelSample = cardModel.samples[stem];
    const doc = sampleDocs.get(stem);
    if (!modelSample || !doc || !ptr.startsWith("/")) {
      problems.push(`AC4 value #${k}: unknown sample or pointer`);
      continue;
    }
    const jsonVal = resolveJsonPointer(doc, ptr);
    const raw = scalarToRaw(jsonVal);
    if (raw === null) {
      problems.push(`AC4 ${dataSrc}: JSON pointer missing or non-scalar`);
      continue;
    }
    if (el.attrs["data-v"] !== raw) {
      problems.push(`AC4 ${dataSrc}: data-v differs from bundle JSON`);
      continue;
    }
    if (fmt !== "none") {
      if (el.hasChild) {
        problems.push(`AC4 ${dataSrc}: value element has child elements`);
        continue;
      }
      const expected = modelSample.values[ptr];
      if (!expected) {
        problems.push(`AC4 ${dataSrc}: pointer missing from derived/card-model.json`);
        continue;
      }
      if (expected.raw !== raw || expected.fmt !== fmt) {
        problems.push(`AC4 ${dataSrc}: data-fmt or raw differs from derived/card-model.json`);
        continue;
      }
      if (el.text !== expected.text) {
        problems.push(`AC4 ${dataSrc}: page text differs from expected display (${fmt})`);
        continue;
      }
      if (fmt === "tier" && expected.tier) {
        const classes = (el.attrs.class ?? "").split(/\s+/);
        if (!classes.includes(`tier-${expected.tier}`)) {
          problems.push(`AC4 ${dataSrc}: tier class is not tier-${expected.tier}`);
          continue;
        }
      }
    }
    shown.add(`${stem}#${ptr}`);
    okValues += 1;
  }

  let requiredOk = 0;
  for (const s of manifest.samples) {
    const modelSample = cardModel.samples[s.stem];
    if (!modelSample) {
      problems.push(`AC4 sample ${s.stem}: missing from derived/card-model.json`);
      continue;
    }
    const hasAny = Array.from(shown).some((k) => k.startsWith(`${s.stem}#`));
    if (!hasAny) {
      problems.push(`AC4 sample ${s.stem} not shown`);
    }
    for (const reqPtr of modelSample.required_pointers) {
      if (shown.has(`${s.stem}#${reqPtr}`)) {
        requiredOk += 1;
      } else {
        problems.push(`AC4 ${s.stem}${reqPtr}: required evidence not shown`);
      }
    }
  }

  let numbersOk = 0;
  if (policy.showcase_bundle?.require_tier_sentence !== false) {
    const plain = normaliseText(indexHtml.replace(/<[^>]*>/g, " "));
    const m = TIER_SENTENCE.exec(plain);
    const { high_min, review_below } = cardModel.tier_policy;
    if (!m) {
      problems.push("AC4 tier bounds sentence not found");
    } else if (
      Number(m[1]) !== high_min ||
      Number(m[2]) !== review_below ||
      Number(m[3]) !== high_min - 1 ||
      Number(m[4]) !== review_below
    ) {
      problems.push("AC4 tier bounds differ from showcase-bundle tier_policy");
    } else {
      numbersOk += 1;
    }
  }

  for (const s of manifest.samples) {
    const modelSample = cardModel.samples[s.stem];
    if (!modelSample) continue;
    const artRx = new RegExp(
      `<article class="sample" id="sample-${escapeRegex(s.stem)}">([\\s\\S]*?)</article>`,
    );
    const artMatch = artRx.exec(indexHtml);
    if (!artMatch) continue;
    const body = artMatch[1]!.replace(VALUE_LEAF, " ");
    const [head = "", ...accounts] = body.split('<div class="account">');

    const imgMatch = /<img src="img\/[^"]*-p(\d+)\.webp"/.exec(head);
    if (!imgMatch || Number(imgMatch[1]) !== s.page) {
      problems.push(`AC4 ${s.stem}: page image is not page ${s.page}`);
    }
    const alts = Array.from(head.matchAll(/\salt="([^"]*)"/g))
      .map((x) => x[1]!)
      .join(" ");
    let headText = normaliseText(`${head.replace(/<[^>]*>/g, " ")} ${alts}`);
    for (const pm of headText.matchAll(/Page (\d+) of (\d+)/g)) {
      if (Number(pm[1]) !== s.page || Number(pm[2]) !== s.page_count) {
        problems.push(`AC4 ${s.stem}: caption page numbers differ from bundle`);
      } else {
        numbersOk += 1;
      }
    }
    headText = headText.replace(/Page \d+ of \d+/g, " ");
    for (const am of headText.matchAll(/accounts\[(\d+)\]/g)) {
      if (Number(am[1]) >= modelSample.accounts.length) {
        problems.push(`AC4 ${s.stem}: accounts[${am[1]}] does not exist`);
      } else {
        numbersOk += 1;
      }
    }
    const headLeft = headText.replace(/accounts\[\d+\]/g, " ").match(/\d+/g);
    if (headLeft && headLeft.length > 0) {
      problems.push(`AC4 ${s.stem}: ${headLeft.length} number(s) on the page not checked`);
    }

    for (const chunk of accounts) {
      let acctText = normaliseText(chunk.replace(/<[^>]*>/g, " "));
      const idxMatch = /accounts\[(\d+)\]/.exec(acctText);
      if (!idxMatch) {
        problems.push(`AC4 ${s.stem}: account card without a valid accounts[i]`);
        continue;
      }
      const acctIdx = Number(idxMatch[1]);
      const acctModel = modelSample.accounts.find((a) => a.index === acctIdx);
      if (!acctModel) {
        problems.push(`AC4 ${s.stem}: account card accounts[${acctIdx}] out of range`);
        continue;
      }
      const where = `${s.stem} accounts[${acctIdx}]`;
      const below = cardModel.tier_policy.review_below;
      const nRows = (chunk.match(/<li class="row"/g) ?? []).length;
      const wants: Array<{ rx: RegExp; expected: number[] }> = [];
      if (acctModel.n_low > 0) {
        wants.push({
          rx: /Transactions scoring below (\d+): showing (\d+) of (\d+)\./,
          expected: [below, nRows, acctModel.n_low],
        });
      } else {
        wants.push({
          rx: /No transaction scores below (\d+)\./,
          expected: [below],
        });
      }
      if (acctModel.forced) {
        wants.push({
          rx: /(?:still sends all|layout flag, all) (\d+) transactions/,
          expected: [acctModel.n_tx],
        });
      }
      for (const w of wants) {
        const found = w.rx.exec(acctText);
        if (!found) {
          problems.push(`AC4 ${where}: row note missing or wrong`);
        } else {
          const got = found.slice(1).map(Number);
          const match = got.length === w.expected.length && got.every((v, idx) => v === w.expected[idx]);
          if (!match) {
            problems.push(`AC4 ${where}: row note numbers differ from bundle`);
          } else {
            numbersOk += 1;
          }
        }
        acctText = acctText.replace(w.rx, " ");
      }
      if (acctModel.n_low > 0 && nRows === 0) {
        problems.push(`AC4 ${where}: low rows exist but none is shown`);
      }
      const acctLeft = acctText
        .replace(new RegExp(`accounts\\[${acctIdx}\\]`, "g"), " ")
        .match(/\d+/g);
      if (acctLeft && acctLeft.length > 0) {
        problems.push(`AC4 ${where}: ${acctLeft.length} number(s) on the page not checked`);
      }
    }
  }

  return { values: okValues, required: requiredOk, numbers: numbersOk };
}

export async function runStaticCheck(opts: StaticCheckOptions): Promise<StaticCheckResult> {
  const distDir = path.resolve(opts.distDir);
  const policy = YAML.parse(await readFile(opts.policyPath, "utf8")) as SitePolicy;
  const problems: string[] = [];
  const counts = {
    values: 0,
    required: 0,
    numbers: 0,
    forbidden: 0,
    rules: 0,
    refs: 0,
    badRefs: 0,
    todos: 0,
  };

  const indexPath = path.join(distDir, "index.html");
  let indexHtml: string;
  try {
    indexHtml = await readFile(indexPath, "utf8");
  } catch {
    return {
      ok: false,
      mode: null,
      counts,
      problems: ["index.html missing in dist"],
    };
  }

  const page = parseHtmlPage(indexHtml);

  // 1. Optional showcase-bundle.v1 verification + AC4 value/number parity
  const bundleDir =
    opts.bundleDir ??
    (policy.showcase_bundle?.enabled && policy.showcase_bundle.bundle_dir
      ? path.resolve(path.dirname(opts.policyPath), policy.showcase_bundle.bundle_dir)
      : undefined);

  if (bundleDir) {
    const bundleRes = await verifyShowcaseBundle(bundleDir);
    if (!bundleRes.ok || !bundleRes.manifest) {
      for (const p of bundleRes.problems) problems.push(`bundle ${p}`);
    } else {
      const ac4 = await checkShowcaseValues(
        page,
        indexHtml,
        bundleDir,
        bundleRes.manifest,
        policy,
        problems,
      );
      counts.values = ac4.values;
      counts.required = ac4.required;
      counts.numbers = ac4.numbers;
    }
  }

  // 2. Build corpus (text files, image metadata, filenames, og_lines) & reject unknown types
  const allFiles = await walkFiles(distDir);
  const corpus: Array<{ where: string; views: string[] }> = [];
  const textContents = new Map<string, string>();
  const fileSet = new Set(allFiles);

  for (const rel of allFiles) {
    const abs = path.join(distDir, rel);
    const base = path.basename(rel);
    const ext = path.extname(rel).toLowerCase();
    if (TEXT_SUFFIXES.has(ext) || base === "_headers") {
      const text = await readFile(abs, "utf8");
      textContents.set(rel, text);
      corpus.push({
        where: rel,
        views: textViews(text, ext === ".html" || ext === ".svg" || ext === ".xml"),
      });
    } else if (IMAGE_SUFFIXES.has(ext)) {
      try {
        const meta = await extractImageMetadata(abs);
        if (meta.length > 0) {
          corpus.push({
            where: `${rel} metadata`,
            views: textViews(meta.join("\n"), false),
          });
        }
      } catch (err) {
        problems.push(
          `AC5 ${rel}: unreadable image metadata (${err instanceof ImageMetaError ? err.message : "error"})`,
        );
      }
    } else {
      problems.push(`AC5 ${rel}: file type not scanned`);
    }
  }
  corpus.push({ where: "file names", views: textViews(allFiles.join("\n"), false) });
  if (policy.og_lines && policy.og_lines.length > 0) {
    corpus.push({ where: "og.png text", views: textViews(policy.og_lines.join("\n"), false) });
  }

  // 3. Forbidden content rules (AC5)
  const rules = buildRules(policy);
  counts.rules = rules.length;
  for (const item of corpus) {
    for (const rule of rules) {
      if (item.views.some((v) => ruleMatches(rule, v))) {
        problems.push(`AC5 ${item.where}: forbidden ${rule.category} (${rule.label})`);
        counts.forbidden += 1;
      }
    }
  }

  // 4. Own resources, CSS url(), #anchors, external link allowlist, CSP, _headers (AC7)
  if (policy.zero_js !== false) {
    for (const item of page.inline) {
      problems.push(`AC7 index.html: ${item} violates zero-JS CSP`);
    }
  }

  const checkRelRef = (where: string, url: string, baseDirRel: string): void => {
    counts.refs += 1;
    if (!url || !isRelativeUrl(url)) {
      problems.push(`AC7 ${where}: off-origin or non-relative URL`);
      counts.badRefs += 1;
      return;
    }
    const clean = url.split("#")[0]!.split("?")[0]!;
    if (!clean) return;
    const resolved = path.posix.normalize(
      clean.startsWith("/") ? clean.slice(1) : path.posix.join(baseDirRel, clean),
    );
    if (resolved.startsWith("..") || !fileSet.has(resolved)) {
      problems.push(`AC7 ${where}: missing target (${resolved})`);
      counts.badRefs += 1;
    }
  };

  for (const ref of page.refs) {
    checkRelRef(ref.where, ref.url, ".");
  }

  const allowedPrefixes = policy.allowed_external_href_prefixes ?? [];
  for (const href of page.links) {
    counts.refs += 1;
    if (href.startsWith("#")) {
      const targetId = href.slice(1);
      if (!targetId || !page.ids.has(targetId)) {
        problems.push(`AC7 <a href>: missing fragment target #${targetId}`);
        counts.badRefs += 1;
      }
      continue;
    }
    if (isRelativeUrl(href)) {
      const clean = href.split("#")[0]!.split("?")[0]!;
      const resolved = path.posix.normalize(clean.startsWith("/") ? clean.slice(1) : clean);
      if (resolved && (resolved.startsWith("..") || !fileSet.has(resolved))) {
        problems.push(`AC7 <a href>: missing local target (${resolved})`);
        counts.badRefs += 1;
      }
      continue;
    }
    if (!allowedPrefixes.some((p) => href.startsWith(p))) {
      problems.push(`AC7 <a href>: disallowed external link`);
      counts.badRefs += 1;
    }
  }

  for (const [rel, cssText] of textContents.entries()) {
    if (!rel.endsWith(".css")) continue;
    const parentRel = path.posix.dirname(rel);
    const cleanedCss = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of cleanedCss.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]+))\s*\)/gi)) {
      const target = (m[1] ?? m[2] ?? m[3] ?? "").trim();
      if (!target || target.startsWith("data:")) continue;
      checkRelRef(`${rel} url()`, target, parentRel);
    }
  }

  const headersText = textContents.get("_headers");
  if (!headersText) {
    problems.push("AC7 _headers: missing in dist root");
  } else {
    const parsedHeaders = parseHeadersFile(headersText);
    const globalRule = parsedHeaders["/*"];
    if (!globalRule) {
      problems.push("AC7 _headers: missing /* rule");
    } else {
      const reqHeaders = policy.required_headers ?? {};
      const wantNoSniff = (reqHeaders.x_content_type_options ?? "nosniff").toLowerCase();
      if ((globalRule["x-content-type-options"] ?? "").toLowerCase() !== wantNoSniff) {
        problems.push(`AC7 _headers: X-Content-Type-Options must be ${wantNoSniff}`);
      }
      const wantRefPol = (reqHeaders.referrer_policy ?? "no-referrer").toLowerCase();
      if ((globalRule["referrer-policy"] ?? "").toLowerCase() !== wantRefPol) {
        problems.push(`AC7 _headers: Referrer-Policy must be ${wantRefPol}`);
      }
      const cspRaw = globalRule["content-security-policy"];
      if (!cspRaw) {
        problems.push("AC7 _headers: missing Content-Security-Policy");
      } else {
        const csp = parseCsp(cspRaw);
        const wantCsp = reqHeaders.csp ?? {
          "default-src": ["'self'"],
          "img-src": ["'self'", "data:"],
          "style-src": ["'self'"],
          "frame-ancestors": ["'none'"],
        };
        for (const [dir, tokens] of Object.entries(wantCsp)) {
          const got = csp[dir.toLowerCase()];
          if (!got) {
            problems.push(`AC7 _headers: CSP missing directive ${dir}`);
            continue;
          }
          for (const tok of tokens) {
            if (!got.includes(tok.toLowerCase())) {
              problems.push(`AC7 _headers: CSP ${dir} missing token ${tok}`);
            }
          }
        }
      }
    }
  }

  // 5. Placeholders & mode check (AC9)
  let todoCount = 0;
  for (const text of textContents.values()) {
    const hits = text.match(/TODO:/g);
    if (hits) todoCount += hits.length;
  }
  counts.todos = todoCount;

  if (page.mode !== "preview" && page.mode !== "release") {
    problems.push("AC9 missing or invalid <meta name='site-build'>");
  }
  if (opts.release && page.mode !== "release") {
    problems.push("AC9 --release requires a release build");
  }
  if (page.mode === "release" || opts.release) {
    if (todoCount > 0) problems.push(`AC9 release build contains ${todoCount} TODO: placeholder(s)`);
    if (page.banner) problems.push("AC9 release build must not display preview banner");
  } else if (page.mode === "preview") {
    if (!page.banner) problems.push("AC9 preview build must display preview banner");
  }

  return {
    ok: problems.length === 0,
    mode: page.mode,
    counts,
    problems,
  };
}
