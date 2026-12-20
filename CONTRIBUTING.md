# Contributing to `public-sites`

Thank you for your interest in contributing to `public-sites`. This monorepo hosts isolated, deterministic, Zero-JS public websites along with shared static-verification and Cloudflare Workers Static Assets deployment tooling.

## Prerequisites & Local Setup

- **Node.js:** `24+` (matches GitHub Actions CI `node-version: "24"`)
- **Package manager:** `pnpm@11.22.0` (pinned via `packageManager` in root `package.json`)
- **Browser verification:** Playwright Chromium (for screen matrices and `axe-core` accessibility checks)

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

## Mandatory Local Verification

Every pull request must pass the automated checks below locally before review (matching `.github/workflows/ci.yml` and the repository's Zero-HITL verification policy):

```bash
# Core workspace verification (typecheck, unit tests, builds, static/CSP checks, Playwright + axe screens)
pnpm verify:all

# Mandatory OSS leak-regression audit (secrets, PII emails, hashed denylist, infra IDs, host paths)
pnpm audit:oss

# Deploy shell-script syntax check
bash -n packages/deploy/deploy.sh packages/deploy/setup-resend-dns.sh
```

For full CI parity when modifying check tooling, site builds, or PDF deck rendering, also run:

```bash
pnpm --filter @public-sites/check test:e2e
pnpm --filter './sites/*' --if-present verify:determinism
pnpm --filter @public-sites/sieve-tech deck:pdf
```

## Multi-Site Isolation Rules (`D-PS-1`)

1. **Strict per-site isolation**: Each site under `sites/<name>/` builds to its own `dist/`, deploys to its own Cloudflare Worker and custom hostname, and maintains its own navigation, metadata, `_headers` CSP rules, and `policy.yaml`. Do not introduce cross-site audience bleed or shared runtime state between sites.
2. **Deterministic static output**: Release builds (`build:release`) must be byte-identical across consecutive runs (`verify:determinism`) and contain zero `TODO:` placeholders.
3. **Zero-JS & strict CSP**: Maintain `zero_js: true`, strict CSP directives, and zero `axe-core` violations across viewports (`320`, `375`, `768`, `1440`) and color schemes (`light`, `dark`, `prefers-reduced-motion`).
4. **Locked acceptance contracts**: Treat `contracts/**`, `packages/check/src/**`, and `packages/check/test/**` as protected verification boundaries (see `.trellis/verification-policy.json`). Do not weaken static checks or test assertions to make a change pass.
5. **Cloudflare `cf` CLI only**: Deployment tooling uses Cloudflare's official `cf` CLI (`packages/deploy/deploy.sh`); do not introduce Wrangler dependencies.

## Zero-Secret, Zero-PII & Zero-Hardcoded-Infra-ID Policy

Contributions must strictly uphold the repository's open-source hygiene boundaries:

- **Zero secrets or `.env` files**: Never commit API tokens, private keys, webhook secrets, or `.env` / `.env.*` files.
- **Zero personal PII or unapproved emails**: Configure Git with a GitHub noreply email (`<id>+<user>@users.noreply.github.com`) for commits. Source files may only contain approved public corporate contacts (`contact@sieve-tech.com`) or RFC-safe synthetic examples (`*@*.example`, `hello@example.com`, `bob@example.com`).
- **Zero hardcoded Cloudflare infrastructure IDs**: Never commit Cloudflare Account IDs, Zone IDs, Access App/Policy UUIDs, `*.cloudflareaccess.com` login hostnames, or Ruleset/DNS IDs. Read `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` exclusively from environment variables or GitHub Environments (`preview` / `production`).
- **Zero host-local paths**: Never commit machine-specific absolute home paths (`/Users/<name>/...`, `/home/<name>/...`, `C:\Users\<name>\...`).
- **Zero confidential brand strings**: Preserve `D-PORT-2` anonymization; never add plaintext confidential client or consumer storefront identifiers to source, policy, or test files.
- **Excluded internal directories**: Never force-add `.trellis/tasks/`, `.trellis/workspace/`, or `sites/sieve-tech/policy.local.yaml`.

All of the above are enforced automatically by `pnpm audit:oss`.

## Licensing & Brand Assets

By submitting a contribution to this repository, you agree that your contribution is licensed under the **Apache License, Version 2.0** (see [`LICENSE`](./LICENSE), Section 5). Note that Sieve Technology trademarks, logos, social/icon assets, and corporate copy are explicitly reserved under [`NOTICE`](./NOTICE).

To report a security issue instead of opening a pull request, see [`SECURITY.md`](./SECURITY.md).
