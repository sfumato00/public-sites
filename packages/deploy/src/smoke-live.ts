import path from "node:path";
import { fileURLToPath } from "node:url";

export type SmokeMode = "preview" | "release";

export type SmokeOutcome = "ok-200" | "access-gate-302" | "failed";

export interface SmokeResponseSnapshot {
  status: number;
  headers: Headers | Record<string, string | undefined>;
}

export interface SmokeEvaluateOptions {
  mode: SmokeMode;
  stealth: boolean;
  expectedCspSelf?: boolean;
}

export interface SmokeEvaluation {
  ok: boolean;
  outcome: SmokeOutcome;
  status: number;
  location?: string;
  failures: string[];
}

export interface SmokeProbeOptions {
  url: string;
  mode: SmokeMode;
  stealth?: boolean;
  expectedCspSelf?: boolean;
  retries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof globalThis.fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

export interface SmokeProbeResult {
  ok: boolean;
  url: string;
  mode: SmokeMode;
  stealth: boolean;
  outcome: SmokeOutcome;
  status: number | null;
  attempts: number;
  location?: string;
  failures: string[];
}

export interface SmokeCliArgs {
  url: string;
  mode: SmokeMode;
  stealth: boolean;
  expectedCspSelf: boolean;
  retries: number;
  retryDelayMs: number;
  timeoutMs: number;
}

export class SmokeUsageError extends Error {}

const CLOUDFLARE_ACCESS_SUFFIX = ".cloudflareaccess.com";
const ACCESS_SUBDOMAIN_RX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;

function getHeader(
  headers: Headers | Record<string, string | undefined>,
  name: string,
): string | null {
  if (headers instanceof Headers) {
    return headers.get(name);
  }
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return v ?? null;
    }
  }
  return null;
}

function parseCspDirectives(csp: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const rawPart of csp.split(";")) {
    const trimmed = rawPart.trim();
    if (!trimmed) continue;
    const tokens = trimmed.split(/\s+/);
    const name = tokens[0]?.toLowerCase();
    if (!name) continue;
    if (!directives.has(name)) {
      directives.set(
        name,
        tokens.slice(1).map((token) => token.toLowerCase()),
      );
    }
  }
  return directives;
}

export function isCloudflareAccessRedirect(location: string | null | undefined): boolean {
  if (typeof location !== "string") return false;
  const trimmed = location.trim();
  if (!trimmed) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.port !== "") return false;
  if (parsed.username !== "" || parsed.password !== "") return false;

  const host = parsed.hostname.toLowerCase();
  if (!host.endsWith(CLOUDFLARE_ACCESS_SUFFIX)) return false;

  const teamPrefix = host.slice(0, -CLOUDFLARE_ACCESS_SUFFIX.length);
  if (!teamPrefix || !ACCESS_SUBDOMAIN_RX.test(teamPrefix)) return false;

  return true;
}

function validateStrict200Headers(
  headers: Headers | Record<string, string | undefined>,
  opts: { requireNoindex: boolean },
): string[] {
  const failures: string[] = [];

  const csp = getHeader(headers, "content-security-policy")?.trim() ?? "";
  if (!csp) {
    failures.push("missing Content-Security-Policy header");
  } else {
    const directives = parseCspDirectives(csp);
    const defaultSrc = directives.get("default-src");
    const styleSrc = directives.get("style-src");
    const frameAncestors = directives.get("frame-ancestors");

    if (!defaultSrc || !defaultSrc.includes("'self'")) {
      failures.push("Content-Security-Policy missing default-src 'self'");
    } else if (
      defaultSrc.includes("'unsafe-inline'") ||
      defaultSrc.includes("'unsafe-eval'") ||
      defaultSrc.includes("*")
    ) {
      failures.push("Content-Security-Policy default-src contains unsafe or wildcard token");
    }

    if (!styleSrc || !styleSrc.includes("'self'")) {
      failures.push("Content-Security-Policy missing style-src 'self'");
    } else if (styleSrc.includes("'unsafe-inline'") || styleSrc.includes("*")) {
      failures.push("Content-Security-Policy style-src contains unsafe or wildcard token");
    }

    if (!frameAncestors || frameAncestors.length !== 1 || frameAncestors[0] !== "'none'") {
      failures.push("Content-Security-Policy missing frame-ancestors 'none'");
    }
  }

  const xcto = (getHeader(headers, "x-content-type-options") ?? "").trim().toLowerCase();
  if (xcto !== "nosniff") {
    failures.push(`expected X-Content-Type-Options: nosniff, got '${xcto || "<missing>"}'`);
  }

  const refPolicy = (getHeader(headers, "referrer-policy") ?? "").trim().toLowerCase();
  if (refPolicy !== "no-referrer") {
    failures.push(`expected Referrer-Policy: no-referrer, got '${refPolicy || "<missing>"}'`);
  }

  if (opts.requireNoindex) {
    const robots = (getHeader(headers, "x-robots-tag") ?? "").trim().toLowerCase();
    if (!robots.includes("noindex")) {
      failures.push(`expected X-Robots-Tag containing 'noindex', got '${robots || "<missing>"}'`);
    }
  }

  return failures;
}

export function evaluateSmokeResponse(
  response: SmokeResponseSnapshot,
  options: SmokeEvaluateOptions,
): SmokeEvaluation {
  const { status, headers } = response;
  const { mode, stealth } = options;
  const location = getHeader(headers, "location") ?? undefined;

  if (mode === "release" && stealth) {
    if (status === 302) {
      if (isCloudflareAccessRedirect(location)) {
        return {
          ok: true,
          outcome: "access-gate-302",
          status,
          location,
          failures: [],
        };
      }
      return {
        ok: false,
        outcome: "failed",
        status,
        location,
        failures: [
          `stealth release 302 redirect must target https://*.cloudflareaccess.com, got '${location ?? "<missing>"}'`,
        ],
      };
    }

    if (status === 200) {
      const failures = validateStrict200Headers(headers, { requireNoindex: true });
      return {
        ok: failures.length === 0,
        outcome: failures.length === 0 ? "ok-200" : "failed",
        status,
        failures,
      };
    }

    return {
      ok: false,
      outcome: "failed",
      status,
      location,
      failures: [
        `expected HTTP 200 or Cloudflare Access 302 redirect for stealth release, got HTTP ${status}`,
      ],
    };
  }

  if (status !== 200) {
    return {
      ok: false,
      outcome: "failed",
      status,
      location,
      failures: [`expected HTTP 200 for ${mode} probe, got HTTP ${status}`],
    };
  }

  const requireNoindex = mode === "preview" || stealth;
  const failures = validateStrict200Headers(headers, { requireNoindex });
  return {
    ok: failures.length === 0,
    outcome: failures.length === 0 ? "ok-200" : "failed",
    status,
    failures,
  };
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function runSmokeProbe(options: SmokeProbeOptions): Promise<SmokeProbeResult> {
  const stealth = options.stealth ?? false;
  const maxAttempts = Math.max(1, options.retries ?? 3);
  const retryDelayMs = Math.max(0, options.retryDelayMs ?? 2000);
  const timeoutMs = Math.max(1, options.timeoutMs ?? 15000);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  let lastStatus: number | null = null;
  let lastLocation: string | undefined;
  let lastFailures: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetchImpl(options.url, {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
      await res.body?.cancel().catch(() => {});

      const evaluation = evaluateSmokeResponse(
        { status: res.status, headers: res.headers },
        {
          mode: options.mode,
          stealth,
          expectedCspSelf: options.expectedCspSelf,
        },
      );

      if (evaluation.ok) {
        return {
          ok: true,
          url: options.url,
          mode: options.mode,
          stealth,
          outcome: evaluation.outcome,
          status: evaluation.status,
          attempts: attempt,
          ...(evaluation.location ? { location: evaluation.location } : {}),
          failures: [],
        };
      }

      lastStatus = evaluation.status;
      lastLocation = evaluation.location;
      lastFailures = evaluation.failures;
    } catch (err) {
      lastStatus = null;
      lastLocation = undefined;
      const msg = err instanceof Error ? err.message : String(err);
      lastFailures = [`request error: ${msg}`];
    }

    if (attempt < maxAttempts && retryDelayMs > 0) {
      await sleepImpl(retryDelayMs);
    }
  }

  return {
    ok: false,
    url: options.url,
    mode: options.mode,
    stealth,
    outcome: "failed",
    status: lastStatus,
    attempts: maxAttempts,
    ...(lastLocation ? { location: lastLocation } : {}),
    failures: lastFailures,
  };
}

function parsePositiveInt(raw: string, flag: string, min: number): number {
  if (!/^\d+$/.test(raw)) {
    throw new SmokeUsageError(`${flag} must be an integer >= ${min}, got '${raw}'`);
  }
  const value = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(value) || value < min) {
    throw new SmokeUsageError(`${flag} must be an integer >= ${min}, got '${raw}'`);
  }
  return value;
}

export function parseSmokeArgs(argv: readonly string[]): SmokeCliArgs {
  let url: string | undefined;
  let mode: SmokeMode | undefined;
  let stealth = false;
  let expectedCspSelf = true;
  let retries = 3;
  let retryDelayMs = 2000;
  let timeoutMs = 15000;

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i]!;
    if (flag === "--expected-csp-self") {
      expectedCspSelf = true;
      continue;
    }

    const nextValue = (): string => {
      if (i + 1 >= argv.length) {
        throw new SmokeUsageError(`missing value for ${flag}`);
      }
      i += 1;
      return argv[i]!;
    };

    switch (flag) {
      case "--url":
        url = nextValue();
        break;
      case "--mode": {
        const rawMode = nextValue();
        if (rawMode !== "preview" && rawMode !== "release") {
          throw new SmokeUsageError(`--mode must be 'preview' or 'release', got '${rawMode}'`);
        }
        mode = rawMode;
        break;
      }
      case "--stealth": {
        const rawStealth = nextValue().toLowerCase();
        if (rawStealth === "true") stealth = true;
        else if (rawStealth === "false") stealth = false;
        else {
          throw new SmokeUsageError(`--stealth must be 'true' or 'false', got '${rawStealth}'`);
        }
        break;
      }
      case "--retries":
        retries = parsePositiveInt(nextValue(), "--retries", 1);
        break;
      case "--retry-delay-ms":
        retryDelayMs = parsePositiveInt(nextValue(), "--retry-delay-ms", 0);
        break;
      case "--timeout-ms":
        timeoutMs = parsePositiveInt(nextValue(), "--timeout-ms", 1);
        break;
      default:
        throw new SmokeUsageError(`unknown argument: ${flag}`);
    }
  }

  if (!url) {
    throw new SmokeUsageError("--url is required");
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new SmokeUsageError(`--url is not a valid URL: '${url}'`);
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new SmokeUsageError(`--url must use http:// or https://, got '${url}'`);
  }
  if (!mode) {
    throw new SmokeUsageError("--mode is required ('preview' or 'release')");
  }

  return {
    url: parsedUrl.toString(),
    mode,
    stealth,
    expectedCspSelf,
    retries,
    retryDelayMs,
    timeoutMs,
  };
}

export async function runSmokeCli(
  argv: readonly string[],
  overrides: { fetchImpl?: typeof globalThis.fetch; sleepImpl?: (ms: number) => Promise<void> } = {},
): Promise<number> {
  let args: SmokeCliArgs;
  try {
    args = parseSmokeArgs(argv);
  } catch (err) {
    console.error(`smoke-live: ${(err as Error).message}`);
    console.error(
      "usage: smoke-live.ts --url <url> --mode <preview|release> [--stealth <true|false>] [--expected-csp-self] [--retries <n>] [--retry-delay-ms <ms>] [--timeout-ms <ms>]",
    );
    return 2;
  }

  const result = await runSmokeProbe({
    url: args.url,
    mode: args.mode,
    stealth: args.stealth,
    expectedCspSelf: args.expectedCspSelf,
    retries: args.retries,
    retryDelayMs: args.retryDelayMs,
    timeoutMs: args.timeoutMs,
    fetchImpl: overrides.fetchImpl,
    sleepImpl: overrides.sleepImpl,
  });

  console.log(JSON.stringify(result));
  if (!result.ok) {
    for (const reason of result.failures) {
      console.error(`smoke-live: FAIL ${reason}`);
    }
    return 1;
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await runSmokeCli(process.argv.slice(2)));
}
