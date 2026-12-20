#!/usr/bin/env node
/**
 * Deterministic Open-Source Leak-Regression Auditor (`pnpm audit:oss`).
 *
 * Scans tracked + untracked non-ignored files in the working tree (default), and optionally
 * every commit header/message, tree path, and text blob across `git rev-list --all`
 * (`--git-history`), checking for:
 *   1. Forbidden tracked paths (`.env`, `.env.*`, `.trellis/tasks/**`, `.trellis/workspace/**`, `policy.local.yaml`)
 *   2. Live secret prefixes & PEM private keys
 *   3. Salted one-way SHA-256 confidential token digests (`FORBIDDEN_TOKEN_HASHES`)
 *   4. Unapproved email addresses (strict allowlist)
 *   5. Host-absolute user-home filesystem paths
 *   6. Hardcoded `*.cloudflareaccess.com` login hostnames
 *
 * Never prints plaintext confidential tokens, secrets, or personal emails in findings.
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  extractCandidateTokens,
  FORBIDDEN_TOKEN_HASHES,
  hashNormalizedToken,
  SIEVE_ANON_HASH_SALT,
} from "../sites/sieve-tech/src/telemetry/schema.ts";

export type AuditSource = "working-tree" | "git-commit" | "git-tree" | "git-blob";

export type AuditCategory =
  | "forbidden-path"
  | "secret"
  | "forbidden-token-digest"
  | "unapproved-email"
  | "host-abs-path"
  | "cloudflare-access-host";

export interface AuditFinding {
  source: AuditSource;
  category: AuditCategory;
  file: string;
  line?: number;
  detail: string;
}

export interface ScanTextOptions {
  file: string;
  source?: AuditSource;
  extraForbiddenHashes?: ReadonlySet<string>;
  skipEmails?: boolean;
}

export interface TreeAuditReport {
  ok: boolean;
  filesScanned: number;
  findings: AuditFinding[];
}

export interface HistoryAuditReport {
  ok: boolean;
  commitsScanned: number;
  blobsScanned: number;
  findings: AuditFinding[];
}

export interface FullAuditReport {
  ok: boolean;
  mode: "working-tree" | "git-history";
  tree: TreeAuditReport;
  history?: HistoryAuditReport;
  findings: AuditFinding[];
}

export interface RunAuditOptions {
  repoRoot: string;
  gitHistory?: boolean;
  extraForbiddenHashes?: ReadonlySet<string>;
}

const EXACT_ALLOWED_EMAILS: ReadonlySet<string> = new Set([
  "contact@sieve-tech.com",
  "alex@sieve-tech.com",
  "hello@example.com",
  "bob@example.com",
]);

const ALLOWED_EMAIL_PATTERNS: readonly RegExp[] = [
  /^[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.example$/,
  /^[a-z0-9._%+-]+@users\.noreply\.github\.com$/,
];

const ALLOW_REGEX_MARKER_RX = /(?:\/\/|#)\s*oss-audit:\s*allow-regex\b/;
const ALLOW_TEST_FIXTURE_MARKER_RX = /(?:\/\/|#)\s*oss-audit:\s*allow-test-fixture\b/;

const EMAIL_RX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_BASIC_AUTH_PREFIX_RX = /https?:\/\/[^\s"'`<>()/]*:$/i;

const SECRET_RULES: readonly { label: string; rx: RegExp }[] = [
  { label: "stripe-live-secret", rx: /\bsk_live_[A-Za-z0-9_]{4,}\b/g }, // oss-audit: allow-regex
  { label: "webhook-secret", rx: /\bwhsec_[A-Za-z0-9_]{4,}\b/g }, // oss-audit: allow-regex
  { label: "github-token", rx: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{4,}\b/g }, // oss-audit: allow-regex
  { label: "github-pat", rx: /\bgithub_pat_[A-Za-z0-9_]{4,}\b/g }, // oss-audit: allow-regex
  { label: "aws-access-key", rx: /\bAKIA[0-9A-Z]{16}\b/g }, // oss-audit: allow-regex
  { label: "private-key", rx: /BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/g }, // oss-audit: allow-regex
];

const HOST_ABS_PATH_RX =
  /(?:^|[^A-Za-z0-9_])(?:\/Users\/[A-Za-z0-9._-]+\/|\/home\/[A-Za-z0-9._-]+\/|[A-Za-z]:[\\/]Users[\\/][A-Za-z0-9._-]+[\\/])/; // oss-audit: allow-regex

const CLOUDFLARE_ACCESS_HOST_RX =
  /\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.cloudflareaccess\.com\b/i; // oss-audit: allow-regex

const FORBIDDEN_ENV_PATH_RX = /(?:^|\/)\.env(?:\.[^/]+)?$/i;
const FORBIDDEN_LOCAL_POLICY_RX = /(?:^|\/)policy\.local\.ya?ml$/i;

const MAX_BATCH_BYTES = 16 * 1024 * 1024;
const MAX_TEXT_BLOB_BYTES = 32 * 1024 * 1024;

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

export function normalizeRepoPath(relPath: string): string {
  return relPath.replace(/\\/g, "/").replace(/^\.\//, "");
}

export function isForbiddenPath(relPath: string): string | null {
  const normalized = normalizeRepoPath(relPath);
  if (!normalized) return null;
  if (FORBIDDEN_ENV_PATH_RX.test(normalized)) {
    return "tracked .env file is forbidden in public OSS scope";
  }
  if (normalized === ".trellis/tasks" || normalized.startsWith(".trellis/tasks/")) {
    return "internal .trellis/tasks path is excluded from public OSS scope";
  }
  if (normalized === ".trellis/workspace" || normalized.startsWith(".trellis/workspace/")) {
    return "internal .trellis/workspace path is excluded from public OSS scope";
  }
  if (FORBIDDEN_LOCAL_POLICY_RX.test(normalized)) {
    return "private policy.local.yaml override is excluded from public OSS scope";
  }
  return null;
}

export function isApprovedEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if (EXACT_ALLOWED_EMAILS.has(normalized)) return true;
  return ALLOWED_EMAIL_PATTERNS.some((rx) => rx.test(normalized));
}

export function isBinaryBuffer(buf: Buffer): boolean {
  const sampleLen = Math.min(buf.length, 8192);
  for (let i = 0; i < sampleLen; i += 1) {
    if (buf[i] === 0) return true;
  }
  return false;
}

function buildActiveHashes(extraForbiddenHashes?: ReadonlySet<string>): ReadonlySet<string> {
  if (!extraForbiddenHashes || extraForbiddenHashes.size === 0) {
    return FORBIDDEN_TOKEN_HASHES;
  }
  return new Set<string>([...FORBIDDEN_TOKEN_HASHES, ...extraForbiddenHashes]);
}

function findDigestLine(lines: readonly string[], targetDigest: string): number | undefined {
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx]!;
    for (const candidate of extractCandidateTokens(line)) {
      if (hashNormalizedToken(candidate) === targetDigest) {
        return idx + 1;
      }
    }
  }
  return undefined;
}

export function scanText(text: string, options: ScanTextOptions): AuditFinding[] {
  const source: AuditSource = options.source ?? "working-tree";
  const file = options.file;
  const findings: AuditFinding[] = [];
  const lines = text.split(/\r?\n/);

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx]!;
    const lineNumber = idx + 1;
    const allowRegex = ALLOW_REGEX_MARKER_RX.test(line);
    const allowFixture = ALLOW_TEST_FIXTURE_MARKER_RX.test(line);
    const skipPatternChecks = allowRegex || allowFixture;

    if (!skipPatternChecks) {
      for (const rule of SECRET_RULES) {
        rule.rx.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = rule.rx.exec(line)) !== null) {
          const token = match[0];
          if (token.toLowerCase().endsWith("_test_fixture")) {
            continue;
          }
          findings.push({
            source,
            category: "secret",
            file,
            line: lineNumber,
            detail: `secret pattern matched (${rule.label})`,
          });
          break;
        }
      }

      if (HOST_ABS_PATH_RX.test(line)) {
        findings.push({
          source,
          category: "host-abs-path",
          file,
          line: lineNumber,
          detail: "host-absolute user-home path detected",
        });
      }

      if (CLOUDFLARE_ACCESS_HOST_RX.test(line)) {
        findings.push({
          source,
          category: "cloudflare-access-host",
          file,
          line: lineNumber,
          detail: "hardcoded *.cloudflareaccess.com login hostname detected",
        });
      }
    }

    if (!options.skipEmails && !allowFixture) {
      EMAIL_RX.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = EMAIL_RX.exec(line)) !== null) {
        const prefix = line.slice(0, match.index);
        if (URL_BASIC_AUTH_PREFIX_RX.test(prefix)) {
          continue;
        }
        const email = match[0].toLowerCase();
        if (!isApprovedEmail(email)) {
          findings.push({
            source,
            category: "unapproved-email",
            file,
            line: lineNumber,
            detail: `unapproved email address (digest:${shortHash(email)})`,
          });
        }
      }
    }
  }

  // Salted SHA-256 confidential token digest check — zero exemptions (never bypassed by comments).
  const activeHashes = buildActiveHashes(options.extraForbiddenHashes);
  const matchedDigests = new Set<string>();
  for (const candidate of extractCandidateTokens(text)) {
    const digest = hashNormalizedToken(candidate);
    if (activeHashes.has(digest) && !matchedDigests.has(digest)) {
      matchedDigests.add(digest);
      const lineNumber = findDigestLine(lines, digest);
      const finding: AuditFinding = {
        source,
        category: "forbidden-token-digest",
        file,
        detail: `forbidden-token-digest:${digest.slice(0, 12)} (salt:${SIEVE_ANON_HASH_SALT.replace(/:$/, "")})`,
      };
      if (lineNumber !== undefined) {
        finding.line = lineNumber;
      }
      findings.push(finding);
    }
  }

  return findings;
}

function runGit(repoRoot: string, args: string[], input?: Buffer | string): Buffer {
  return execFileSync("git", args, {
    cwd: repoRoot,
    input,
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function parseNulSeparated(buf: Buffer): string[] {
  if (buf.length === 0) return [];
  return buf
    .toString("utf8")
    .split("\0")
    .filter((entry) => entry.length > 0);
}

export async function auditTrackedTree(
  repoRoot: string,
  extraForbiddenHashes?: ReadonlySet<string>,
): Promise<TreeAuditReport> {
  const absRoot = path.resolve(repoRoot);
  const tracked = parseNulSeparated(runGit(absRoot, ["ls-files", "-z"]));
  const untracked = parseNulSeparated(
    runGit(absRoot, ["ls-files", "--others", "--exclude-standard", "-z"]),
  );

  const uniquePaths = Array.from(new Set([...tracked, ...untracked])).sort();
  const findings: AuditFinding[] = [];
  let filesScanned = 0;

  for (const rawRel of uniquePaths) {
    const relPath = normalizeRepoPath(rawRel);
    const forbiddenReason = isForbiddenPath(relPath);
    if (forbiddenReason) {
      findings.push({
        source: "working-tree",
        category: "forbidden-path",
        file: relPath,
        detail: forbiddenReason,
      });
    }

    const absFile = path.join(absRoot, relPath);
    let fileStat;
    try {
      fileStat = await stat(absFile);
    } catch {
      // File may be unstaged deletion in working tree; path check already ran above.
      continue;
    }
    if (!fileStat.isFile()) {
      continue;
    }

    filesScanned += 1;
    if (fileStat.size === 0 || fileStat.size > MAX_TEXT_BLOB_BYTES) {
      continue;
    }

    const buf = await readFile(absFile);
    if (isBinaryBuffer(buf)) {
      continue;
    }

    findings.push(
      ...scanText(buf.toString("utf8"), {
        file: relPath,
        source: "working-tree",
        extraForbiddenHashes,
      }),
    );
  }

  return {
    ok: findings.length === 0,
    filesScanned,
    findings,
  };
}

interface BlobMeta {
  oid: string;
  size: number;
  pathHint: string;
}

function parseBatchBlobs(
  batchOutput: Buffer,
  pathByOid: ReadonlyMap<string, string>,
  extraForbiddenHashes?: ReadonlySet<string>,
): { blobsScanned: number; findings: AuditFinding[] } {
  const findings: AuditFinding[] = [];
  let blobsScanned = 0;
  let offset = 0;

  while (offset < batchOutput.length) {
    const nl = batchOutput.indexOf(0x0a, offset);
    if (nl === -1) break;
    const header = batchOutput.subarray(offset, nl).toString("utf8");
    offset = nl + 1;

    const parts = header.split(" ");
    const oid = parts[0] ?? "";
    const objType = parts[1] ?? "";
    if (objType === "missing" || parts.length < 3) {
      continue;
    }

    const size = Number.parseInt(parts[2] ?? "0", 10);
    if (!Number.isFinite(size) || size < 0) {
      break;
    }

    const body = batchOutput.subarray(offset, offset + size);
    offset += size + 1; // trailing LF after object payload

    if (objType !== "blob" || size === 0) {
      continue;
    }

    blobsScanned += 1;
    if (isBinaryBuffer(body)) {
      continue;
    }

    const hint = pathByOid.get(oid) ?? "";
    const label = hint ? `${oid.slice(0, 12)}:${hint}` : oid.slice(0, 12);
    findings.push(
      ...scanText(body.toString("utf8"), {
        file: label,
        source: "git-blob",
        extraForbiddenHashes,
      }),
    );
  }

  return { blobsScanned, findings };
}

export async function auditGitHistory(
  repoRoot: string,
  extraForbiddenHashes?: ReadonlySet<string>,
): Promise<HistoryAuditReport> {
  const absRoot = path.resolve(repoRoot);
  const findings: AuditFinding[] = [];

  const revListRaw = runGit(absRoot, ["rev-list", "--all"]).toString("utf8").trim();
  if (!revListRaw) {
    return { ok: true, commitsScanned: 0, blobsScanned: 0, findings: [] };
  }

  const commitShas = revListRaw.split(/\r?\n/).filter(Boolean);

  // 1. Audit every commit's author/committer email, identity names, and full commit message.
  const logRaw = runGit(absRoot, [
    "log",
    "--all",
    "--format=%H%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B%x1e",
  ]).toString("utf8");

  for (const record of logRaw.split("\x1e")) {
    const trimmedRecord = record.replace(/^\r?\n/, "");
    if (!trimmedRecord) continue;
    const fields = trimmedRecord.split("\x1f");
    const sha = fields[0]?.trim() ?? "";
    const authorName = fields[1] ?? "";
    const authorEmail = fields[2]?.trim() ?? "";
    const committerName = fields[3] ?? "";
    const committerEmail = fields[4]?.trim() ?? "";
    const message = fields.slice(5).join("\x1f");
    if (!sha) continue;

    const commitLabel = `commit:${sha.slice(0, 12)}`;

    if (!isApprovedEmail(authorEmail)) {
      findings.push({
        source: "git-commit",
        category: "unapproved-email",
        file: commitLabel,
        detail: `unapproved author email (digest:${shortHash(authorEmail.toLowerCase())})`,
      });
    }
    if (committerEmail.toLowerCase() !== authorEmail.toLowerCase() && !isApprovedEmail(committerEmail)) {
      findings.push({
        source: "git-commit",
        category: "unapproved-email",
        file: commitLabel,
        detail: `unapproved committer email (digest:${shortHash(committerEmail.toLowerCase())})`,
      });
    }

    // Check identity headers and commit message for forbidden token digests, secrets, paths, etc.
    // Deduplicate identical forbidden-token-digest hits across header + body of the same commit.
    const seenCommitDigests = new Set<string>();
    const headerFindings = scanText([authorName, authorEmail, committerName, committerEmail].join("\n"), {
      file: commitLabel,
      source: "git-commit",
      extraForbiddenHashes,
      skipEmails: true,
    });
    for (const f of headerFindings) {
      if (f.category === "forbidden-token-digest") {
        seenCommitDigests.add(f.detail);
      }
      findings.push(f);
    }

    const bodyFindings = scanText(message, {
      file: commitLabel,
      source: "git-commit",
      extraForbiddenHashes,
    });
    for (const f of bodyFindings) {
      if (f.category === "forbidden-token-digest" && seenCommitDigests.has(f.detail)) {
        continue;
      }
      findings.push(f);
    }
  }

  // 2. Audit every tracked path in every commit tree.
  for (const sha of commitShas) {
    const treePaths = parseNulSeparated(runGit(absRoot, ["ls-tree", "-r", "-z", "--name-only", sha]));
    for (const rawPath of treePaths) {
      const relPath = normalizeRepoPath(rawPath);
      const reason = isForbiddenPath(relPath);
      if (reason) {
        findings.push({
          source: "git-tree",
          category: "forbidden-path",
          file: `${sha.slice(0, 12)}:${relPath}`,
          detail: reason,
        });
      }
    }
  }

  // 3. Audit every unique text blob reachable from any ref in `git rev-list --all --objects`.
  const objectsRaw = runGit(absRoot, ["rev-list", "--all", "--objects"]).toString("utf8");
  const pathByOid = new Map<string, string>();
  const allOids: string[] = [];

  for (const line of objectsRaw.split(/\r?\n/)) {
    if (!line) continue;
    const spaceIdx = line.indexOf(" ");
    const oid = spaceIdx === -1 ? line : line.slice(0, spaceIdx);
    const hint = spaceIdx === -1 ? "" : normalizeRepoPath(line.slice(spaceIdx + 1));
    if (!oid) continue;
    if (!pathByOid.has(oid)) {
      pathByOid.set(oid, hint);
      allOids.push(oid);
    } else if (!pathByOid.get(oid) && hint) {
      pathByOid.set(oid, hint);
    }
  }

  if (allOids.length === 0) {
    return {
      ok: findings.length === 0,
      commitsScanned: commitShas.length,
      blobsScanned: 0,
      findings,
    };
  }

  const metaOut = runGit(
    absRoot,
    ["cat-file", "--batch-check=%(objectname) %(objecttype) %(objectsize)"],
    `${allOids.join("\n")}\n`,
  ).toString("utf8");

  const blobs: BlobMeta[] = [];
  for (const line of metaOut.split(/\r?\n/)) {
    if (!line) continue;
    const [oid, objType, sizeStr] = line.split(" ");
    if (!oid || objType !== "blob") continue;
    const size = Number.parseInt(sizeStr ?? "0", 10);
    if (!Number.isFinite(size) || size <= 0 || size > MAX_TEXT_BLOB_BYTES) continue;
    blobs.push({ oid, size, pathHint: pathByOid.get(oid) ?? "" });
  }

  let blobsScanned = 0;
  let batchOids: string[] = [];
  let batchBytes = 0;

  const flushBatch = (): void => {
    if (batchOids.length === 0) return;
    const batchOut = runGit(absRoot, ["cat-file", "--batch"], `${batchOids.join("\n")}\n`);
    const parsed = parseBatchBlobs(batchOut, pathByOid, extraForbiddenHashes);
    blobsScanned += parsed.blobsScanned;
    findings.push(...parsed.findings);
    batchOids = [];
    batchBytes = 0;
  };

  for (const blob of blobs) {
    if (batchOids.length > 0 && batchBytes + blob.size > MAX_BATCH_BYTES) {
      flushBatch();
    }
    batchOids.push(blob.oid);
    batchBytes += blob.size;
  }
  flushBatch();

  return {
    ok: findings.length === 0,
    commitsScanned: commitShas.length,
    blobsScanned,
    findings,
  };
}

export async function runAudit(options: RunAuditOptions): Promise<FullAuditReport> {
  const tree = await auditTrackedTree(options.repoRoot, options.extraForbiddenHashes);
  if (!options.gitHistory) {
    return {
      ok: tree.ok,
      mode: "working-tree",
      tree,
      findings: tree.findings,
    };
  }

  const history = await auditGitHistory(options.repoRoot, options.extraForbiddenHashes);
  const findings = [...tree.findings, ...history.findings];
  return {
    ok: findings.length === 0,
    mode: "git-history",
    tree,
    history,
    findings,
  };
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  let gitHistory = false;
  let jsonOutput = false;
  let repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--git-history") {
      gitHistory = true;
    } else if (arg === "--json") {
      jsonOutput = true;
    } else if (arg === "--root" && argv[i + 1]) {
      repoRoot = path.resolve(argv[i + 1]!);
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      console.log("Usage: node scripts/audit-oss.ts [--git-history] [--json] [--root <dir>]");
      return 0;
    } else {
      console.error(`Unknown argument: ${arg}`);
      return 2;
    }
  }

  const report = await runAudit({ repoRoot, gitHistory });

  const summary = {
    ok: report.ok,
    mode: report.mode,
    filesScanned: report.tree.filesScanned,
    ...(report.history
      ? {
          commitsScanned: report.history.commitsScanned,
          blobsScanned: report.history.blobsScanned,
        }
      : {}),
    findingCount: report.findings.length,
  };

  if (jsonOutput) {
    console.log(JSON.stringify({ ...summary, findings: report.findings }, null, 2));
    return report.ok ? 0 : 1;
  }

  if (report.ok) {
    console.log(JSON.stringify(summary));
    return 0;
  }

  console.error(JSON.stringify(summary));
  for (const finding of report.findings) {
    console.error(JSON.stringify(finding));
  }
  return 1;
}

const isDirectEntry =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectEntry) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err: unknown) => {
      console.error(`audit:oss fatal error: ${(err as Error).message}`);
      process.exitCode = 2;
    },
  );
}
