import { execFileSync } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

export interface SiteDescriptor {
  id: string;
  packageName: string;
  releaseReady: boolean;
  hasScreensSmoke: boolean;
  hasDeckPdf: boolean;
  siteUrl: string | null;
  stealth: boolean;
}

export interface ContentReadiness {
  releaseReady: boolean;
  siteUrl: string | null;
  stealth: boolean;
  placeholderPaths: string[];
  reasons: string[];
}

export interface AffectedSitesResult {
  allSites: string[];
  releaseReadySites: string[];
  affectedAllSites: string[];
  affectedReleaseSites: string[];
  sites: SiteDescriptor[];
  matrixAll: SiteDescriptor[];
  matrixReleaseReady: SiteDescriptor[];
  matrixAffectedRelease: SiteDescriptor[];
}

export interface ResolveCliArgs {
  root: string;
  changedFilesPath?: string;
  base?: string;
  head?: string;
  hasGitRange: boolean;
  mergeBase: boolean;
  json: boolean;
  checkReleaseSite?: string;
}

export interface GitDiffOptions {
  mergeBase?: boolean;
}

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SITE_ID_RX = /^[a-z0-9-]+$/;

const SHARED_ROOT_FILES = new Set([
  "package.json",
  "pnpm-lock.yaml",
  "tsconfig.base.json",
  "pnpm-workspace.yaml",
]);

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

async function isExistingFile(filePath: string): Promise<boolean> {
  try {
    const info = await stat(filePath);
    return info.isFile();
  } catch {
    return false;
  }
}

export function normalizeRepoPath(rawPath: string): string {
  const normalized = rawPath.trim().replaceAll("\\", "/").replace(/^(?:\.\/)+/, "").replace(/^\/+/, "");
  return normalized;
}

export function isSharedPlatformPath(repoPath: string): boolean {
  const p = normalizeRepoPath(repoPath);
  if (!p) return false;
  if (SHARED_ROOT_FILES.has(p)) return true;
  return (
    p === "packages" ||
    p.startsWith("packages/") ||
    p === "contracts" ||
    p.startsWith("contracts/")
  );
}

export function extractSiteIdFromPath(repoPath: string): string | null {
  const p = normalizeRepoPath(repoPath);
  const match = /^sites\/([^/]+)(?:\/|$)/.exec(p);
  return match?.[1] ?? null;
}

export function normalizeSiteUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes("TODO:") || trimmed.includes("TBD")) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (!parsed.hostname) return null;
  if (parsed.username !== "" || parsed.password !== "") return null;

  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.protocol}//${parsed.host}${cleanPath}`;
}

function collectPlaceholderPaths(node: unknown, prefix = ""): string[] {
  if (typeof node === "string") {
    const trimmed = node.trim();
    if (trimmed.startsWith("TODO:") || trimmed === "TBD") {
      return [prefix || "(root)"];
    }
    return [];
  }
  if (Array.isArray(node)) {
    const out: string[] = [];
    for (let i = 0; i < node.length; i += 1) {
      const childPrefix = prefix ? `${prefix}[${i}]` : `[${i}]`;
      out.push(...collectPlaceholderPaths(node[i], childPrefix));
    }
    return out;
  }
  if (node !== null && typeof node === "object") {
    const out: string[] = [];
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      const childPrefix = prefix ? `${prefix}.${key}` : key;
      out.push(...collectPlaceholderPaths(value, childPrefix));
    }
    return out;
  }
  return [];
}

export function classifyContentReleaseReadiness(parsed: unknown): ContentReadiness {
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      releaseReady: false,
      siteUrl: null,
      stealth: false,
      placeholderPaths: [],
      reasons: ["content.yaml must parse to a mapping object"],
    };
  }

  const record = parsed as Record<string, unknown>;
  const placeholderPaths = collectPlaceholderPaths(record);
  const siteUrl = normalizeSiteUrl(record.site_url);
  const stealth = Boolean(record.stealth);
  const reasons: string[] = [];

  if (siteUrl === null) {
    reasons.push("site_url is missing, non-http(s), or contains TODO:/TBD");
  }
  if (placeholderPaths.length > 0) {
    reasons.push(`placeholder values remain (${placeholderPaths.join(", ")})`);
  }

  return {
    releaseReady: placeholderPaths.length === 0 && siteUrl !== null,
    siteUrl,
    stealth,
    placeholderPaths,
    reasons,
  };
}

interface RawPackageJson {
  name?: unknown;
  scripts?: Record<string, unknown>;
}

function hasScript(scripts: Record<string, unknown> | undefined, name: string): boolean {
  const val = scripts?.[name];
  return typeof val === "string" && val.trim().length > 0;
}

export async function discoverSites(rootDir: string = DEFAULT_ROOT): Promise<SiteDescriptor[]> {
  const sitesRoot = path.join(rootDir, "sites");
  let entries;
  try {
    entries = await readdir(sitesRoot, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }

  const dirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(compareAscii);

  const descriptors: SiteDescriptor[] = [];

  for (const id of dirs) {
    const siteDir = path.join(sitesRoot, id);
    const pkgPath = path.join(siteDir, "package.json");
    const contentPath = path.join(siteDir, "content.yaml");
    const cfConfigPath = path.join(siteDir, "cloudflare.config.ts");

    const [hasPkg, hasContent, hasCfConfig] = await Promise.all([
      isExistingFile(pkgPath),
      isExistingFile(contentPath),
      isExistingFile(cfConfigPath),
    ]);
    if (!hasPkg || !hasContent || !hasCfConfig) {
      continue;
    }

    const [pkgRaw, contentRaw] = await Promise.all([
      readFile(pkgPath, "utf8"),
      readFile(contentPath, "utf8"),
    ]);

    const pkg = JSON.parse(pkgRaw) as RawPackageJson;
    const packageName =
      typeof pkg.name === "string" && pkg.name.trim().length > 0
        ? pkg.name.trim()
        : `@public-sites/${id}`;

    const parsedContent: unknown = YAML.parse(contentRaw);
    const readiness = classifyContentReleaseReadiness(parsedContent);

    descriptors.push({
      id,
      packageName,
      releaseReady: readiness.releaseReady,
      hasScreensSmoke: hasScript(pkg.scripts, "screens:smoke"),
      hasDeckPdf: hasScript(pkg.scripts, "deck:pdf"),
      siteUrl: readiness.siteUrl,
      stealth: readiness.stealth,
    });
  }

  return descriptors;
}

export function resolveAffectedSites(
  sites: readonly SiteDescriptor[],
  changedFiles?: readonly string[] | null,
): AffectedSitesResult {
  const sortedSites = [...sites].sort((a, b) => compareAscii(a.id, b.id));
  const allSites = sortedSites.map((s) => s.id);
  const matrixReleaseReady = sortedSites.filter((s) => s.releaseReady);
  const releaseReadySites = matrixReleaseReady.map((s) => s.id);

  let affectedSites: SiteDescriptor[];
  if (changedFiles === undefined || changedFiles === null) {
    affectedSites = sortedSites;
  } else {
    const siteIdSet = new Set(allSites);
    const affectedIds = new Set<string>();
    let affectsAll = false;

    for (const rawPath of changedFiles) {
      const normalized = normalizeRepoPath(rawPath);
      if (!normalized) continue;
      if (isSharedPlatformPath(normalized)) {
        affectsAll = true;
        break;
      }
      const siteId = extractSiteIdFromPath(normalized);
      if (siteId !== null && siteIdSet.has(siteId)) {
        affectedIds.add(siteId);
      }
    }

    affectedSites = affectsAll
      ? sortedSites
      : sortedSites.filter((s) => affectedIds.has(s.id));
  }

  const affectedAllSites = affectedSites.map((s) => s.id);
  const matrixAffectedRelease = affectedSites.filter((s) => s.releaseReady);
  const affectedReleaseSites = matrixAffectedRelease.map((s) => s.id);

  return {
    allSites,
    releaseReadySites,
    affectedAllSites,
    affectedReleaseSites,
    sites: sortedSites,
    matrixAll: sortedSites,
    matrixReleaseReady,
    matrixAffectedRelease,
  };
}

export function isZeroSha(ref: string | undefined): boolean {
  return typeof ref === "string" && /^0+$/.test(ref.trim());
}

export function getChangedFilesFromGit(
  rootDir: string,
  base: string | undefined,
  head: string | undefined,
  options: GitDiffOptions = {},
): string[] | null {
  const cleanBase = base?.trim() ?? "";
  const cleanHead = head?.trim() || "HEAD";
  const mergeBase = options.mergeBase ?? false;

  if (!cleanBase || isZeroSha(cleanBase)) {
    return null;
  }
  if (cleanBase.startsWith("-") || cleanHead.startsWith("-")) {
    throw new CliUsageError("git refs must not start with '-'");
  }

  const diffArgs = mergeBase
    ? ["diff", "--name-only", "--no-renames", `${cleanBase}...${cleanHead}`]
    : ["diff", "--name-only", "--no-renames", cleanBase, cleanHead];
  const rangeLabel = mergeBase ? `${cleanBase}...${cleanHead}` : `${cleanBase}..${cleanHead}`;

  try {
    const output = execFileSync("git", diffArgs, {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error(
      `resolve-affected-sites: git diff failed for ${rangeLabel} (${detail}); falling back to all sites`,
    );
    return null;
  }
}

export class CliUsageError extends Error {}

export function parseResolveArgs(argv: readonly string[]): ResolveCliArgs {
  let root = DEFAULT_ROOT;
  let changedFilesPath: string | undefined;
  let base: string | undefined;
  let head: string | undefined;
  let hasGitRange = false;
  let mergeBase = false;
  let json = false;
  let checkReleaseSite: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i]!;
    if (flag === "--json") {
      json = true;
      continue;
    }
    if (flag === "--merge-base") {
      mergeBase = true;
      continue;
    }
    const nextValue = (): string => {
      if (i + 1 >= argv.length) {
        throw new CliUsageError(`missing value for ${flag}`);
      }
      i += 1;
      return argv[i]!;
    };

    switch (flag) {
      case "--root":
        root = path.resolve(nextValue());
        break;
      case "--changed-files":
        changedFilesPath = path.resolve(nextValue());
        break;
      case "--base":
        base = nextValue();
        hasGitRange = true;
        break;
      case "--head":
        head = nextValue();
        hasGitRange = true;
        break;
      case "--check-release": {
        const candidate = nextValue();
        if (!SITE_ID_RX.test(candidate)) {
          throw new CliUsageError(`invalid site id '${candidate}' (expected ^[a-z0-9-]+$)`);
        }
        checkReleaseSite = candidate;
        break;
      }
      default:
        throw new CliUsageError(`unknown argument: ${flag}`);
    }
  }

  if (changedFilesPath !== undefined && (hasGitRange || mergeBase)) {
    throw new CliUsageError("cannot combine --changed-files with --base/--head/--merge-base");
  }
  if (mergeBase && !hasGitRange) {
    throw new CliUsageError("--merge-base requires --base/--head");
  }

  return {
    root,
    changedFilesPath,
    base,
    head,
    hasGitRange,
    mergeBase,
    json,
    checkReleaseSite,
  };
}

export async function runResolveCli(argv: readonly string[]): Promise<number> {
  let parsedArgs: ResolveCliArgs;
  try {
    parsedArgs = parseResolveArgs(argv);
  } catch (err) {
    console.error(`resolve-affected-sites: ${(err as Error).message}`);
    console.error(
      "usage: resolve-affected-sites.ts [--root <dir>] [--changed-files <path> | --base <ref> --head <ref> [--merge-base]] [--json] [--check-release <site-id>]",
    );
    return 2;
  }

  if (parsedArgs.checkReleaseSite !== undefined) {
    const siteId = parsedArgs.checkReleaseSite;
    if (!SITE_ID_RX.test(siteId)) {
      console.error(`resolve-affected-sites: invalid site id '${siteId}' (expected ^[a-z0-9-]+$)`);
      return 2;
    }
    const contentPath = path.join(parsedArgs.root, "sites", siteId, "content.yaml");
    let raw: string;
    try {
      raw = await readFile(contentPath, "utf8");
    } catch {
      console.error(`resolve-affected-sites: missing sites/${siteId}/content.yaml`);
      return 2;
    }
    const readiness = classifyContentReleaseReadiness(YAML.parse(raw));
    if (!readiness.releaseReady) {
      console.error(
        `resolve-affected-sites: site '${siteId}' is not release-ready: ${readiness.reasons.join("; ")}`,
      );
      return 2;
    }
    return 0;
  }

  let changedFiles: string[] | null | undefined;
  if (parsedArgs.changedFilesPath !== undefined) {
    try {
      const content = await readFile(parsedArgs.changedFilesPath, "utf8");
      changedFiles = content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    } catch (err) {
      console.error(
        `resolve-affected-sites: cannot read --changed-files ${parsedArgs.changedFilesPath}: ${(err as Error).message}`,
      );
      return 2;
    }
  } else if (parsedArgs.hasGitRange) {
    try {
      changedFiles = getChangedFilesFromGit(parsedArgs.root, parsedArgs.base, parsedArgs.head, {
        mergeBase: parsedArgs.mergeBase,
      });
    } catch (err) {
      if (err instanceof CliUsageError) {
        console.error(`resolve-affected-sites: ${err.message}`);
        return 2;
      }
      throw err;
    }
  } else {
    changedFiles = undefined;
  }

  const sites = await discoverSites(parsedArgs.root);
  const result = resolveAffectedSites(sites, changedFiles);

  if (parsedArgs.json) {
    console.log(JSON.stringify(result));
  } else {
    console.log(JSON.stringify(result, null, 2));
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await runResolveCli(process.argv.slice(2)));
}
