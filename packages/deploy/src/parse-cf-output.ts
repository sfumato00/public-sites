import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type CfOutputMode = "preview" | "release" | "dry-run";

export interface ParsedCfOutput {
  url: string;
  versionId: string;
  previewId: string;
  deploymentId: string;
  source: "json" | "text" | "none";
}

export interface ParseCfOutputCliArgs {
  file: string;
  mode: CfOutputMode;
  githubOutput?: string;
  urlKey: string;
  versionKey: string;
  json: boolean;
}

export class ParseCfOutputUsageError extends Error {}

const OUTPUT_KEY_RX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const PLACEHOLDER_HOST_PATTERNS: readonly RegExp[] = [
  /^example\.workers\.dev$/i,
  /\.example\.workers\.dev$/i,
  /^example\.(?:com|org|net)$/i,
  /\.example\.(?:com|org|net)$/i,
  /^placeholder\.workers\.dev$/i,
  /\.placeholder\.workers\.dev$/i,
  /^localhost$/i,
  /\.localhost$/i,
  /your[-_]subdomain/i,
  /version[-_]prefix/i,
];

const PLACEHOLDER_RAW_PATTERNS: readonly RegExp[] = [
  /[<>{}]/,
  /your[-_]subdomain/i,
  /version[-_]prefix/i,
];

const URL_TOKEN_SOURCE = "https:\\/\\/[^\\s\"'`()\\[\\]]+";
const UUID_SOURCE = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const CF_JSON_KEYS = [
  "preview_urls",
  "deployment_urls",
  "preview_id",
  "deployment_id",
  "preview_url",
  "deployment_url",
  "deployed_urls",
  "version_id",
  "versionId",
  "current_version_id",
  "currentVersionId",
] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function stripAnsi(raw: string): string {
  return raw
    .replace(/\u001B\][^\u0007\u001B]*(?:\u0007|\u001B\\)/g, "")
    .replace(/\u001B\[[0-9;?]*[ -/]*[@-~]/g, "");
}

export function extractJsonObjects(text: string): Record<string, unknown>[] {
  const objects: Record<string, unknown>[] = [];
  const len = text.length;
  let i = 0;

  while (i < len) {
    if (text[i] !== "{") {
      i += 1;
      continue;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;

    for (let j = i; j < len; j += 1) {
      const ch = text[j]!;
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth += 1;
      } else if (ch === "}") {
        depth -= 1;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }

    if (end !== -1) {
      const slice = text.slice(i, end + 1);
      try {
        const parsed: unknown = JSON.parse(slice);
        if (isPlainObject(parsed)) {
          objects.push(parsed);
          i = end + 1;
          continue;
        }
      } catch {
        // Not a valid JSON object at index i; continue scanning after '{'.
      }
    }

    i += 1;
  }

  return objects;
}

export function normalizeCfUrl(
  raw: unknown,
  options: { requireWorkersDev?: boolean } = {},
): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/[.,;:]+$/, "");
  if (!cleaned || /\s/.test(cleaned)) return null;
  if (PLACEHOLDER_RAW_PATTERNS.some((rx) => rx.test(cleaned))) return null;

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.port !== "") return null;
  if (parsed.username !== "" || parsed.password !== "") return null;
  if (!parsed.hostname) return null;

  const host = parsed.hostname.toLowerCase();
  if (PLACEHOLDER_HOST_PATTERNS.some((rx) => rx.test(host))) return null;

  if (options.requireWorkersDev) {
    if (!host.endsWith(".workers.dev") || host.length <= ".workers.dev".length) {
      return null;
    }
  }

  const cleanPath = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.protocol}//${parsed.host}${cleanPath}${parsed.search}${parsed.hash}`;
}

function isCfDeployPayload(obj: Record<string, unknown>): boolean {
  if (obj.type === "preview" || obj.type === "deploy") {
    return true;
  }
  return CF_JSON_KEYS.some((key) => key in obj);
}

function unwrapCfPayload(obj: Record<string, unknown>): Record<string, unknown> | null {
  if (isCfDeployPayload(obj)) {
    return obj;
  }
  if (isPlainObject(obj.result) && isCfDeployPayload(obj.result)) {
    return obj.result;
  }
  return null;
}

function extractFirstValidUrl(
  value: unknown,
  options: { requireWorkersDev?: boolean } = {},
): string {
  if (typeof value === "string") {
    return normalizeCfUrl(value, options) ?? "";
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const normalized = normalizeCfUrl(item, options);
      if (normalized) return normalized;
    }
  }
  return "";
}

function extractCleanId(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return "";
  if (trimmed.includes("<") || trimmed.includes(">")) return "";
  return trimmed;
}

interface JsonExtractionResult extends ParsedCfOutput {
  hasUrlField: boolean;
  hasIdField: boolean;
}

function extractFromJsonPayloads(
  objects: readonly Record<string, unknown>[],
  mode: CfOutputMode,
): JsonExtractionResult | null {
  for (let i = objects.length - 1; i >= 0; i -= 1) {
    const payload = unwrapCfPayload(objects[i]!);
    if (!payload) continue;

    const previewId = extractCleanId(payload.preview_id ?? payload.previewId);
    const deploymentId = extractCleanId(payload.deployment_id ?? payload.deploymentId);
    const explicitVersionId = extractCleanId(
      payload.version_id ??
        payload.versionId ??
        payload.current_version_id ??
        payload.currentVersionId,
    );

    const hasUrlField =
      "preview_urls" in payload ||
      "preview_url" in payload ||
      "deployment_urls" in payload ||
      "deployment_url" in payload ||
      "deployed_urls" in payload ||
      "urls" in payload ||
      "url" in payload;
    const hasIdField =
      "preview_id" in payload ||
      "previewId" in payload ||
      "deployment_id" in payload ||
      "deploymentId" in payload ||
      "version_id" in payload ||
      "versionId" in payload ||
      "current_version_id" in payload ||
      "currentVersionId" in payload;

    let url = "";
    let versionId = "";

    if (mode === "preview") {
      // Prefer stable preview alias URL (preview_urls[0]) over ephemeral deployment URL (deployment_urls[0]).
      url =
        extractFirstValidUrl(payload.preview_urls) ||
        extractFirstValidUrl(payload.preview_url) ||
        extractFirstValidUrl(payload.deployment_urls) ||
        extractFirstValidUrl(payload.deployment_url) ||
        extractFirstValidUrl(payload.deployed_urls) ||
        extractFirstValidUrl(payload.urls) ||
        extractFirstValidUrl(payload.url);

      // Prefer deployment_id over preview_id as the version/deployment identifier.
      versionId = deploymentId || explicitVersionId || previewId;
    } else {
      url =
        extractFirstValidUrl(payload.deployed_urls) ||
        extractFirstValidUrl(payload.urls) ||
        extractFirstValidUrl(payload.url) ||
        extractFirstValidUrl(payload.deployment_urls) ||
        extractFirstValidUrl(payload.preview_urls);

      versionId = explicitVersionId || deploymentId || previewId;
    }

    if (url || versionId || previewId || deploymentId || hasUrlField || hasIdField) {
      return {
        url,
        versionId,
        previewId,
        deploymentId,
        source: "json",
        hasUrlField,
        hasIdField,
      };
    }
  }

  return null;
}

function extractUrlFromText(clean: string): string {
  const labeledPatterns = [
    new RegExp(`(?:Version\\s+)?Preview\\s+Alias\\s+URL:\\s*(${URL_TOKEN_SOURCE})`, "gi"),
    new RegExp(`(?:Version\\s+)?Preview\\s+URL:\\s*(${URL_TOKEN_SOURCE})`, "gi"),
  ];

  for (const pattern of labeledPatterns) {
    for (const match of clean.matchAll(pattern)) {
      const normalized = normalizeCfUrl(match[1], { requireWorkersDev: true });
      if (normalized) return normalized;
    }
  }

  const allTokenMatches = clean.matchAll(new RegExp(URL_TOKEN_SOURCE, "gi"));
  for (const match of allTokenMatches) {
    const normalized = normalizeCfUrl(match[0], { requireWorkersDev: true });
    if (normalized) return normalized;
  }

  return "";
}

function extractVersionIdFromText(clean: string): string {
  const labeled = new RegExp(
    `(?:Current\\s+Version\\s+ID|Worker\\s+Version\\s+ID|Deployment\\s+ID|Version\\s+ID)[:\\s]+(${UUID_SOURCE})`,
    "i",
  ).exec(clean);
  if (labeled?.[1]) return labeled[1];

  const generic = new RegExp(`\\b(${UUID_SOURCE})\\b`, "i").exec(clean);
  return generic?.[1] ?? "";
}

export function parseCfOutput(rawOutput: string, mode: CfOutputMode): ParsedCfOutput {
  const clean = stripAnsi(rawOutput);
  const jsonObjects = extractJsonObjects(clean);
  const fromJson = extractFromJsonPayloads(jsonObjects, mode);

  if (fromJson) {
    const url = fromJson.url || (fromJson.hasUrlField ? "" : extractUrlFromText(clean));
    const versionId =
      fromJson.versionId || (fromJson.hasIdField ? "" : extractVersionIdFromText(clean));
    return {
      url,
      versionId,
      previewId: fromJson.previewId,
      deploymentId: fromJson.deploymentId,
      source: "json",
    };
  }

  const textUrl = extractUrlFromText(clean);
  const textVersionId = extractVersionIdFromText(clean);
  return {
    url: textUrl,
    versionId: textVersionId,
    previewId: "",
    deploymentId: "",
    source: textUrl || textVersionId ? "text" : "none",
  };
}

export function parseCfOutputArgs(argv: readonly string[]): ParseCfOutputCliArgs {
  let file: string | undefined;
  let mode: CfOutputMode | undefined;
  let githubOutput: string | undefined;
  let urlKey: string | undefined;
  let versionKey = "version_id";
  let json = false;

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i]!;
    if (flag === "--json") {
      json = true;
      continue;
    }

    const nextValue = (): string => {
      if (i + 1 >= argv.length) {
        throw new ParseCfOutputUsageError(`missing value for ${flag}`);
      }
      i += 1;
      return argv[i]!;
    };

    switch (flag) {
      case "--file":
        file = path.resolve(nextValue());
        break;
      case "--mode": {
        const rawMode = nextValue();
        if (rawMode !== "preview" && rawMode !== "release" && rawMode !== "dry-run") {
          throw new ParseCfOutputUsageError(
            `--mode must be 'preview', 'release', or 'dry-run', got '${rawMode}'`,
          );
        }
        mode = rawMode;
        break;
      }
      case "--github-output":
        githubOutput = path.resolve(nextValue());
        break;
      case "--url-key":
        urlKey = nextValue();
        break;
      case "--version-key":
        versionKey = nextValue();
        break;
      default:
        throw new ParseCfOutputUsageError(`unknown argument: ${flag}`);
    }
  }

  if (!file) {
    throw new ParseCfOutputUsageError("--file is required");
  }
  if (!mode) {
    throw new ParseCfOutputUsageError("--mode is required ('preview', 'release', or 'dry-run')");
  }

  const resolvedUrlKey = urlKey ?? (mode === "preview" ? "preview_url" : "deployed_url");
  if (!OUTPUT_KEY_RX.test(resolvedUrlKey)) {
    throw new ParseCfOutputUsageError(`invalid --url-key '${resolvedUrlKey}'`);
  }
  if (!OUTPUT_KEY_RX.test(versionKey)) {
    throw new ParseCfOutputUsageError(`invalid --version-key '${versionKey}'`);
  }

  return {
    file,
    mode,
    githubOutput,
    urlKey: resolvedUrlKey,
    versionKey,
    json,
  };
}

export async function runParseCfOutputCli(argv: readonly string[]): Promise<number> {
  let args: ParseCfOutputCliArgs;
  try {
    args = parseCfOutputArgs(argv);
  } catch (err) {
    console.error(`parse-cf-output: ${(err as Error).message}`);
    console.error(
      "usage: parse-cf-output.ts --file <log> --mode <preview|release|dry-run> [--github-output <path>] [--url-key <name>] [--version-key <name>] [--json]",
    );
    return 2;
  }

  let raw: string;
  try {
    raw = await readFile(args.file, "utf8");
  } catch (err) {
    console.error(
      `parse-cf-output: cannot read --file ${args.file}: ${(err as Error).message}`,
    );
    return 2;
  }

  const parsed = parseCfOutput(raw, args.mode);

  if (args.mode === "preview" && !parsed.url) {
    console.error(
      `parse-cf-output: failed to extract a deployed preview URL from '${args.file}'.`,
    );
    return 1;
  }

  if (args.githubOutput) {
    if (/[\r\n]/.test(parsed.url) || /[\r\n]/.test(parsed.versionId)) {
      console.error("parse-cf-output: extracted output values must not contain newlines");
      return 1;
    }
    await appendFile(
      args.githubOutput,
      `${args.urlKey}=${parsed.url}\n${args.versionKey}=${parsed.versionId}\n`,
      "utf8",
    );
  }

  if (args.json) {
    console.log(JSON.stringify(parsed));
  } else if (args.githubOutput) {
    if (parsed.url) {
      console.log(`Extracted ${args.mode === "preview" ? "preview" : "deployed"} URL: ${parsed.url} (${parsed.source})`);
    }
    if (parsed.versionId) {
      console.log(`Extracted Cloudflare Version ID: ${parsed.versionId} (${parsed.source})`);
    }
  } else {
    console.log(JSON.stringify(parsed, null, 2));
  }

  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await runParseCfOutputCli(process.argv.slice(2)));
}
