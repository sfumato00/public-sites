# GitHub Actions CI/CD & Cloudflare `cf` CLI Runbook

Canonical operational architecture, GitHub repository setup checklist, security invariants, and production rollback procedures for `public-sites` CI/CD on GitHub-hosted `ubuntu-latest` runners.

## 1. Workflow Topology

All workflows execute on **GitHub-hosted `ubuntu-latest` runners** (zero self-hosted runners), pinned to **Node.js `24`** and **`pnpm@11.22.0`** (matching root `package.json` `packageManager`), deploying exclusively via Cloudflare's official **`cf` CLI** (`packages/deploy/deploy.sh`, zero Wrangler).

```text
Push / Pull Request
  ├── .github/workflows/ci.yml              (permissions: contents: read)
  │     ├── foundation                      typecheck, unit tests, @public-sites/check test:e2e,
  │     │                                   bash -n packages/deploy/*.sh, resolve-affected-sites.ts
  │     ├── verify-site [matrix: all sites] verify:determinism, build/check, conditional build:release/check:release,
  │     │                                   screens:smoke or screens (320/375/768/1440 x light/dark + axe),
  │     │                                   conditional deck:pdf + 7-day PDF artifact, failure screenshots
  │     └── ci-gate (if: always())          single permanent required status check for `main`
  │
  ├── .github/workflows/cd-preview.yml      (on: pull_request, same-repo ONLY)
  │     ├── detect-affected                 resolve-affected-sites.ts --base <base> --head <head> --merge-base
  │     ├── deploy-preview [env: preview]   deploy.sh <site> preview pr-<num> + parse-cf-output.ts + smoke-live.ts --mode preview
  │     │                                   (writes JSON receipt artifact; NO pull-requests: write)
  │     └── comment-preview                 downloads receipts, upserts single <!-- public-sites-preview --> comment
  │                                         (pull-requests: write; NO Cloudflare secrets)
  │
  └── .github/workflows/cd-release.yml      (on: push main | workflow_dispatch)
        ├── plan-release                    affected releaseReady sites on push, or manual site/mode selection
        └── release-site [env: production]  per-site serialized concurrency (cancel-in-progress: false),
                                            re-verify determinism + build:release/check:release,
                                            deploy.sh <site> release + parse-cf-output.ts, smoke-live.ts primary + sibling isolation,
                                            writes Version ID & probe table to $GITHUB_STEP_SUMMARY
```

| Workflow | Trigger | Runner & Auth | Blast Radius | Purpose |
|---|---|---|---|---|
| `.github/workflows/ci.yml` | `push` (all branches), `pull_request` | `ubuntu-latest`, no Cloudflare secrets | Every discovered site (`matrixAll`) | Zero-Routine-QA verification & single `ci-gate` status check |
| `.github/workflows/cd-preview.yml` | `pull_request` (`opened`, `synchronize`, `reopened`) | `ubuntu-latest`, Environment `preview` | Affected `releaseReady` sites only (`D-PS-1`) | Isolated `pr-<num>` `*.workers.dev` previews + sticky PR comment |
| `.github/workflows/cd-release.yml` | `push` to `main`, `workflow_dispatch` (`site`, `mode`) | `ubuntu-latest`, Environment `production` | Affected `releaseReady` sites (or dispatched target) | Owner-gated production deploys + live primary & sibling isolation probes |

## 2. Dynamic Site Discovery, Blast-Radius Isolation (`D-PS-1`) & Onboarding

`packages/deploy/src/resolve-affected-sites.ts` is the single deterministic discovery and diff resolver used by all three workflows:

- **Discovery criteria**: Any directory `sites/<id>/` containing `package.json`, `content.yaml`, and `cloudflare.config.ts` is discovered in ASCII-sorted order.
- **Capability detection**: Inspects `sites/<id>/package.json` for `screens:smoke` (`hasScreensSmoke`) and `deck:pdf` (`hasDeckPdf`), and reads `site_url` and `stealth` from `content.yaml`.
- **Blast-radius rules (`D-PS-1`)**:
  - `sites/<id>/**` affects **only `<id>`** — sibling sites are never rebuilt or redeployed in CD.
  - Pull request previews (`cd-preview.yml`) pass `--merge-base` (three-dot `git diff --name-only --no-renames <base>...<head>`) so unrelated commits merged into `main` after the PR branched never leak sibling sites; `main` pushes (`cd-release.yml`) keep two-dot diff with `--no-renames` so reverts and renames always detect both affected sites.
  - Shared platform paths (`packages/**`, `contracts/**`, `package.json`, `pnpm-lock.yaml`, `tsconfig.base.json`, `pnpm-workspace.yaml`) fan out to **all** sites.
  - Meta/docs/workflow-only changes (`.github/workflows/**`, `.trellis/**`, `README.md`, `.gitignore`) resolve to **0 affected sites** for CD (clean no-op), while `ci.yml` always runs the full `matrixAll` suite across every site so workflow changes are always exercised.
- **`TODO:` / `TBD` release gating**:
  - A site is marked `releaseReady: false` if any string leaf in `content.yaml` starts with `TODO:` or equals `TBD`, or if `site_url` is missing, non-HTTP(S), or contains `TODO:`/`TBD`.
  - Placeholder sites still run preview CI gates (`verify:determinism`, `build`, `check`, `screens`) automatically on every push/PR, while being excluded from `build:release`, `check:release`, `cd-preview.yml`, and `cd-release.yml` (`mode: release`) until owner sign-off removes placeholders.
- **Zero-edit onboarding for future sites**:
  - Adding `sites/<new-id>/` with `package.json`, `content.yaml`, and `cloudflare.config.ts` automatically enrolls it in `ci.yml`, `cd-preview.yml`, and `cd-release.yml` (`push` to `main` and `workflow_dispatch` `auto`/`all`) with zero workflow edits.
  - Optionally add `<new-id>` to `workflow_dispatch.inputs.site.options` in `.github/workflows/cd-release.yml` when single-site dropdown dispatch is desired.

## 3. GitHub Setup Checklist

Configure the following once in GitHub repository **Settings** (Owner Gate C1):

### 3.1 Branch Protection (`main`)

- Enable branch protection (or ruleset) on `main`:
  - Require a pull request before merging.
  - Require status checks to pass before merging -> select **`ci-gate`** only.
  - Require branches to be up to date before merging.
- Using `ci-gate` alone ensures `foundation` and every dynamically discovered `verify-site` matrix leg are enforced permanently without editing branch protection when new sites join.
- **GitHub Free private-repo note**: On a private repository under the GitHub Free plan, GitHub's API supports `production` Environment custom deployment branch policies (`main` only), whereas branch protection / rulesets (`403`) and Environment required reviewers (`422`) require GitHub Pro or switching the repository to public. Enable both immediately upon upgrading the plan or making the repository public.

### 3.2 GitHub Environments, Secrets & Variables

| Environment | Required Secrets | Optional Variables | Protection Rules |
|---|---|---|---|
| **`preview`** | `CLOUDFLARE_API_TOKEN` | `CLOUDFLARE_ACCOUNT_ID` | No wait timer; restricted to same-repo PRs by workflow guard |
| **`production`** | `CLOUDFLARE_API_TOKEN` | `CLOUDFLARE_ACCOUNT_ID` | **Required reviewers = Owner**; Deployment branches = **`main` only** |

- `CLOUDFLARE_ACCOUNT_ID` is read dynamically from the environment by each site's `cloudflare.config.ts` (zero hardcoded account IDs in source control); when unset locally, `cf` CLI uses the active authenticated profile (`cf auth login`), and in CI configure `CLOUDFLARE_ACCOUNT_ID` as a GitHub Environment variable when targeting a specific account.
- `packages/deploy/deploy.sh` checks `CLOUDFLARE_API_TOKEN` explicitly when `CI=true` or `CI=1` for `preview` and `release` modes and exits with code `2` and an actionable diagnostic if unset.

### 3.3 Least-Privilege Cloudflare API Token Scopes

Use separate, environment-scoped Cloudflare Account API Tokens (`CLOUDFLARE_API_TOKEN`) with **only** the live-verified minimum permissions:

- **`preview` Environment token (Account scope only — zero zone write)**:
  - **Account -> Workers Scripts: Edit** (API permission groups: `Workers Scripts Write`, `Workers Scripts Read`)
  - **Account -> Account Settings: Read**
- **`production` Environment token (Account + specific site zone only)**:
  - **Account -> Workers Scripts: Edit** (API permission groups: `Workers Scripts Write`, `Workers Scripts Read`)
  - **Account -> Account Settings: Read**
  - **Zone (`sieve-tech.com` and any future site zones) -> Workers Routes: Edit** (API permission groups: `Workers Routes Write`, `Workers Routes Read`, `Zone Read`)

**Explicitly excluded (do NOT grant):**
- Cloudflare Access / Zero Trust Edit
- DNS Edit
- Account Settings Write / Billing / Super-Administrator permissions

## 4. Security & Isolation Invariants

All invariants below are statically enforced on every PR by `packages/deploy/test/workflows.test.ts`:

1. **Least-privilege permissions**: Every workflow sets top-level `permissions: { contents: read }`. Only `deploy-preview` and `release-site` add `deployments: write`, and only `comment-preview` adds `pull-requests: write`.
2. **Fork-PR secret isolation**: `cd-preview.yml` triggers strictly on `pull_request` (never `pull_request_target`) and guards every job (`detect-affected`, `deploy-preview`, `comment-preview`) with `github.event.pull_request.head.repo.full_name == github.repository`.
3. **3-job PR comment fan-in isolation**: `deploy-preview` holds `CLOUDFLARE_API_TOKEN` inside `environment: preview` without `pull-requests: write` and uploads a JSON receipt artifact; `comment-preview` runs outside `environment: preview` with `pull-requests: write` and zero access to `CLOUDFLARE_API_TOKEN` to upsert the single sticky `<!-- public-sites-preview -->` comment.
4. **Zero shell/script expression injection**: No `${{ ... }}` expressions appear inside `run:` or `actions/github-script` `script:` blocks — all dynamic context is passed through `env:`.
5. **Per-site production serialization**: `cd-release.yml` sets `concurrency: { group: cd-release-${{ matrix.site.id }}, cancel-in-progress: false }` on `release-site`, so live Cloudflare deploys for a site never collide or abort mid-flight while distinct sites remain independent.
6. **Zero Wrangler, structured `cf` output parsing & sanitized preview slugs**: `packages/deploy/deploy.sh` invokes `cf` CLI exclusively (`cf previews deploy` / `cf deploy`) and sanitizes preview names to lowercase RFC-1123 slugs (`[a-z0-9-]`, max 48 chars). `packages/deploy/src/parse-cf-output.ts` strips ANSI codes and parses `cf` JSON output (`preview_urls[0]` preferred over ephemeral `deployment_urls[0]`, `deployment_id` preferred over `preview_id`) with labeled text fallback while rejecting placeholder URLs.
7. **Stealth-safe live smoke probing (`smoke-live.ts`)**: `packages/deploy/src/smoke-live.ts` uses `fetch(url, { redirect: "manual" })` with retries and never bypasses Cloudflare Access:
   - `mode=preview` (or public `mode=release`, `stealth=false`): requires HTTP `200`, `Content-Security-Policy` containing `default-src 'self'`, `style-src 'self'`, `frame-ancestors 'none'` (no `'unsafe-inline'`, `'unsafe-eval'`, or `*`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `X-Robots-Tag` containing `noindex` when `preview` or `stealth=true`.
   - `mode=release` with `stealth=true`: accepts either HTTP `302` redirecting strictly to `https://*.cloudflareaccess.com/...` (confirming intact Zero Trust Access gating) OR HTTP `200` with strict CSP + `noindex`.
   - After every production release, `cd-release.yml` probes both the deployed site and every sibling production site to prove cross-site isolation (`D-PS-1`).

## 5. Local CI Parity & Host-Local Test Boundary

### 5.1 Local CI Parity Command

Run the same verification stages executed by `.github/workflows/ci.yml` locally:

```bash
pnpm typecheck \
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

Playwright Chromium in CI caches `~/.cache/ms-playwright` keyed on `${{ runner.os }}-playwright-${{ hashFiles('pnpm-lock.yaml') }}`, runs `pnpm exec playwright install-deps chromium` every run, installs the browser binary on cache miss, and sets `PW_CHANNEL=chromium`.

### 5.2 Host-Local Boundary: `tests/website-taste-transfer/`

`tests/website-taste-transfer/` exercises the external workstation skill resolved via `$CODEX_HOME/skills/website-taste-transfer` (defaulting to `~/.codex/skills/website-taste-transfer`). Because that external skill is not bundled in this repository, `tests/website-taste-transfer/` is **intentionally local-only** and does not execute on clean GitHub-hosted `ubuntu-latest` runners. Keep it excluded from CI rather than weakening assertions or silently skipping it.

## 6. Production Rollback & Emergency Recovery

Every production run of `.github/workflows/cd-release.yml` records the deployed **Cloudflare Version ID**, target URL, commit SHA, and primary/sibling smoke results in `$GITHUB_STEP_SUMMARY`.

### 6.1 Fastest Edge Rollback (`<60s` — Cloudflare Workers Version Promotion)

Use when an immediate edge revert is required before Git CI completes:

1. Locate the last known-good **Cloudflare Version ID** in the previous successful **CD Release** workflow summary (`$GITHUB_STEP_SUMMARY`) or in Cloudflare Dashboard (**Workers & Pages -> `<worker-name>` -> Deployments / Versions**).
2. Promote the previous verified Version ID to `100%` traffic via Cloudflare Dashboard or `cf` CLI.
3. Verify the restored edge response immediately:
   ```bash
   node packages/deploy/src/smoke-live.ts \
     --url https://sieve-tech.com \
     --mode release \
     --stealth true \
     --expected-csp-self
   ```
4. Follow up with Option 6.2 (`git revert`) so `main` matches production.

### 6.2 Permanent Git-Driven Rollback

1. Open a PR reverting the offending commit(s) on `main`:
   ```bash
   git revert <bad-commit-sha>
   ```
2. Wait for **`ci-gate`** to pass (verifying determinism, Zero-JS CSP, and Playwright + axe matrices).
3. Merge to `main` and approve the **`production`** environment gate in `.github/workflows/cd-release.yml`.
4. Confirm the `$GITHUB_STEP_SUMMARY` Deployment Receipt reports passing primary and sibling isolation probes.

### 6.3 Manual Single-Site Emergency Redeploy (`workflow_dispatch`)

1. Open **Actions -> CD Release -> Run workflow** on `main`.
2. Select `site` (`sieve-tech`, `sieve-banking`, `auto`, or `all`) and run with `mode: dry-run` first to validate deterministic build + `cf deploy --dry-run` without mutating production.
3. Re-run with `mode: release` (or `mode: preview` for an isolated `dispatch-<run_number>` preview URL) and approve the `production` reviewer gate.
