# public-sites

Brand-neutral single-repo multi-site repository hosting isolated public websites with independent domains/subdomains, copy policies, CSP headers, and Cloudflare Workers Static Assets deployments.

## Architecture Principles

1. **Single-repo multi-site with subdomain/domain isolation**: Each site under `sites/<name>/` builds to its own `dist/`, deploys to its own Cloudflare Worker and hostname, and maintains its own navigation, metadata, CSP headers, and compliance rules. No cross-site audience bleed.
2. **Producer -> Sanitized Contract -> Consumer**: Upstream product repositories (institutional banking, direct-to-consumer commerce, and future product verticals) keep proprietary code, secrets, real bank configs, and customer/gold data private. They export versioned, pre-scanned public bundles (`showcase-bundle.v1`, `case-study-bundle.v1`) that this repository consumes.
3. **Zero Routine Human QA**: Every site is verified automatically via shared `packages/check` gates (HTML/CSS relative `url()`, `#anchor` integrity, `_headers` CSP, image metadata scrubbing, site-specific forbidden-content rules, and Playwright `320`/`375`/`768`/`1440` x `light`/`dark` + `prefers-reduced-motion` + strict `axe-core`). Human review is reserved strictly for whitelisted owner decisions (`brand`, `credentials`, `release`, `visual-baseline`).

## Site Roster

| Site Package | Upstream Source | Target Hostname | Status |
|---|---|---|---|
| `sites/sieve-tech/` | Upstream commerce repository (anonymized case study) + corporate portfolio | `https://sieve-tech.com` | Stealth Live |
| `sites/sieve-banking/` | Upstream institutional banking repository | `https://banking.sieve-tech.com` | Stealth Live |
| Future sites (`sites/<id>/`) | Upstream product repositories (auto-discovered by CI/CD) | `TBD` | Planned |

## CI/CD & Deployment (GitHub Actions + `cf` CLI)

All CI/CD workflows run on GitHub-hosted `ubuntu-latest` runners (Node.js `24`, `pnpm@11.22.0`) and deploy exclusively via Cloudflare's official `cf` CLI (`packages/deploy/deploy.sh`, zero Wrangler):

| Workflow | Trigger | Behavior |
|---|---|---|
| `.github/workflows/ci.yml` | `push`, `pull_request` | `foundation` (`audit:oss`, typecheck, unit tests, `@public-sites/check test:e2e`, `bash -n`) -> parallel `verify-site` matrix (`verify:determinism`, preview/release `build` & `check`, `screens`/`screens:smoke`, conditional `deck:pdf`) -> single required check **`ci-gate`**. |
| `.github/workflows/cd-preview.yml` | `pull_request` (same-repo only) | Resolves only affected release-ready sites (`D-PS-1`), deploys isolated `pr-<num>` previews via `cf previews deploy` in Environment `preview`, verifies live CSP/headers with `smoke-live.ts`, and upserts one sticky PR comment (`<!-- public-sites-preview -->`) from a secret-isolated job. |
| `.github/workflows/cd-release.yml` | `push` to `main`, `workflow_dispatch` | Owner-gated via Environment `production` with per-site serialization (`cancel-in-progress: false`), re-verifies determinism + release gates, deploys via `cf deploy`, and probes both primary and sibling domains for live header & isolation integrity. |

### GitHub Setup Checklist

1. **Branch protection (`main`)**: Require PRs and a single required status check: **`ci-gate`**.
2. **GitHub Environments**:
   - `preview`: secret `CLOUDFLARE_API_TOKEN` (optional variable `CLOUDFLARE_ACCOUNT_ID`).
   - `production`: secret `CLOUDFLARE_API_TOKEN` (optional variable `CLOUDFLARE_ACCOUNT_ID`), **Required reviewers = Owner**, restricted to branch **`main`**.
3. **Least-privilege Cloudflare API Token**: Grant only Account `Workers Scripts: Edit`, Account `Workers Routes: Edit`, and Zone `Workers Routes: Edit` for target domains (never Access Edit, DNS Edit, or Billing/Account Admin).

### Local CI Parity & Host-Local Boundary

```bash
pnpm audit:oss \
  && pnpm typecheck \
  && pnpm test \
  && pnpm --filter @public-sites/check test:e2e \
  && pnpm --filter './sites/*' --if-present verify:determinism \
  && pnpm build:all \
  && pnpm check:all \
  && pnpm screens:all \
  && pnpm --filter @public-sites/sieve-banking screens:smoke \
  && pnpm --filter @public-sites/sieve-tech deck:pdf \
  && bash -n packages/deploy/deploy.sh packages/deploy/setup-resend-dns.sh \
  && ph check-diff
```

- **Local-only skill suite**: `tests/website-taste-transfer/` depends on the host-local skill at `~/.codex/skills/website-taste-transfer` and intentionally runs locally only, not on clean GitHub-hosted runners.

### Rollback Summary

- **Emergency (`<60s`)**: Promote the prior verified Cloudflare Version ID (logged in each `cd-release.yml` step summary) via Cloudflare Workers Versions, then re-probe with `packages/deploy/src/smoke-live.ts`.
- **Permanent**: `git revert <sha>` -> `ci-gate` -> approve `production` in `cd-release.yml`, or manually dispatch `cd-release.yml` (`workflow_dispatch`, `mode: dry-run` then `release`) for a single site.

Full architecture, security invariants, and incident runbook: [`.trellis/spec/guides/cicd-github-actions.md`](.trellis/spec/guides/cicd-github-actions.md).

## Workflow

This repository uses Personal Harness (`ph`) with embedded Trellis task lifecycle:

```bash
ph status
ph plan
ph tasks
```

## License & Brand Notice

- **Code & Tooling License:** Software source code, schemas, and build/verification tooling in this repository are licensed under the **Apache License, Version 2.0** — see [`LICENSE`](./LICENSE).
- **Trademark & Brand Reservation:** Per Section 6 of Apache-2.0 and [`NOTICE`](./NOTICE), the `"Sieve Technology"` name, Sieve wordmarks/lockups (`sieve-lockup-color.svg`, `sieve-lockup-reverse.svg`), social/icon assets (`og.png`, `favicon.ico`, `apple-touch-icon-180.png`), and corporate institutional copy are **not** licensed for third-party brand reuse and must be replaced in forks or derivative deployments.
- **Security & Contributions:** Report vulnerabilities privately per [`SECURITY.md`](./SECURITY.md) (`contact@sieve-tech.com`), and review local verification and zero-leak contribution rules in [`CONTRIBUTING.md`](./CONTRIBUTING.md).
