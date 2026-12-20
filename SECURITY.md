# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability, privacy issue, or accidental sensitive-data exposure in this repository or in any deployed Sieve Technology public site, please report it privately via email:

- **Contact:** `contact@sieve-tech.com`
- **Subject prefix:** `[SECURITY]`

Please include:
- A clear description of the issue and affected path, workflow, header, or site hostname.
- Minimal reproduction steps or proof-of-concept details.
- Your assessment of potential impact.

**Do not open a public GitHub issue, discussion, or pull request for an undisclosed vulnerability.** We will acknowledge receipt and coordinate remediation and disclosure before any details are made public.

## Supported Scope

Security reports are welcomed for:
- **Static site generators & site assets** (`sites/sieve-tech/`, `sites/sieve-banking/`, and future `sites/*` packages).
- **Zero-JS CSP & HTTP security headers** (`sites/*/_headers`, header validation in `packages/check`, and live probes in `packages/deploy/src/smoke-live.ts`).
- **Verification & static-analysis tooling** (`packages/check/`, `scripts/audit-oss.ts`).
- **Deployment scripts & GitHub Actions CI/CD workflows** (`packages/deploy/`, `.github/workflows/`).

Out of scope:
- Third-party hosting infrastructure vulnerabilities belonging solely to Cloudflare, GitHub, or DNS registrars (report those directly to the respective provider).
- Social engineering or physical attacks.

## Security Model (Zero-JS Static Assets)

Every public site in `public-sites` is engineered around a minimal attack surface:
1. **Zero runtime JavaScript (`zero_js: true`)**: Public sites compile deterministically to static HTML, CSS, SVG, and raster assets with no client-side scripts, third-party analytics tags, or inline event handlers.
2. **Strict Content Security Policy & HTTP headers**: Enforced at build/check time and probed live post-deploy (`default-src 'self'`, `style-src 'self'`, `img-src 'self' data:`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`).
3. **Asset & data sanitization**: Raster assets undergo EXIF/metadata scrubbing; upstream case-study and showcase bundles are verified by SHA-256 manifests and salted one-way SHA-256 anonymization digests (`FORBIDDEN_TOKEN_HASHES`) before build and release.
4. **Least-privilege CI/CD**: GitHub Actions workflows enforce `contents: read` at workflow level, same-repo fork guards on previews, secret-isolated PR comment jobs, and owner-approved `production` releases.

## Non-Disclosure & No-Secret-in-PR Policy

- **Never commit or paste secrets** (API tokens, private keys, `.env` files, webhook secrets, Cloudflare credentials), personal email addresses, workstation-local paths, confidential client/brand names, or Cloudflare Account/Zone/Access IDs into pull requests, issues, or commit messages.
- Run `pnpm audit:oss` locally before pushing any branch; the same gate runs automatically in `.github/workflows/ci.yml`.
- If a credential is ever exposed in a branch or commit, treat it as compromised immediately, rotate/revoke it at the provider, and notify `contact@sieve-tech.com`.
