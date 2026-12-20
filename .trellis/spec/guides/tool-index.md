# Provider Tool Index & 4-Client Harness Routing SSOT

Single source of truth for CLI selection, autonomous provider operations, banned tools, credential isolation, and cross-client parity across **Antigravity**, **Claude Code**, **Codex**, and **dsh** in `public-sites`.

---

## 1. Mandatory Execution & Autonomy Contract

1. **CLI-First Autonomy (Zero Manual Dashboard Operations):**
   - For every API-supported operation below (Cloudflare Workers, DNS, Redirect Rulesets, Email Routing, Zero Trust Access, Account API Tokens, GitHub PRs/Actions/Environments/Secrets, Resend domain provisioning & DKIM verification, local CI/Playwright/axe verification), execute via the canonical CLI or repo script directly.
   - **Never** ask the human owner to click through web dashboards, copy DNS records by hand, manually run builds/tests, or visually inspect routine UI changes.
   - Reserve human involvement strictly for whitelisted `owner-decision` categories (`brand`, `pricing`, `legal`, `credentials`, `live-auth`, `release`, `visual-baseline`) per `.trellis/policies/zero-routine-qa.md`.
2. **Credential Isolation (Non-Negotiable):**
   - Never read, echo, grep, log, or pass plaintext secrets, API keys, tokens, cookies, or private keys in CLI flags, stdout/stderr, chat replies, or task docs.
   - Always rely on authenticated CLI profiles (`cf auth login`, `gh auth login`, `resend login`), environment variables (`CLOUDFLARE_API_TOKEN`, `RESEND_API_KEY`), or in-memory stdin pipes (e.g., `printf '%s' "$VAL" | gh secret set ...`).
   - When interactive OAuth / API-key login is genuinely missing (`Gate: live-auth`), give the owner the exact login command to run in an isolated terminal, then verify readiness read-only (`pnpm doctor:tools --check-auth`).
3. **Native CLI Precedence Over MCPs:**
   - Structured CLIs (`cf`, `gh`, `resend`, `pnpm exec playwright`, `ph`) strictly take precedence over remote or generic MCP servers. Do not reach for web scraping, browser clicking, or remote MCPs when a deterministic CLI exists below.

---

## 2. Intent -> Canonical Tool Routing Matrix

| Intent / Operation | Canonical Tool / Repo Command | Read-Only Preflight / Auth Check | Notes / Guardrails |
|---|---|---|---|
| **Discover Cloudflare API / schema / docs** | `cf cli search "<anonymous task>"`, `cf schema <cmd>`, `cf docs search "<question>"` | `./node_modules/.bin/cf --version` | Keep search queries anonymous (no account IDs, domains, emails, or tokens). |
| **Deploy site (dry-run / preview / release)** | `packages/deploy/deploy.sh <site-id> dry-run\|preview\|release [preview-name]` | `cf auth whoami --quiet` | Uses `cf` CLI exclusively (`^1.2.0`). Never invoke Wrangler. |
| **Manage Cloudflare DNS, Redirects, Email Routing, Zero Trust, Tokens, Workers, Logs** | `cf dns`, `cf rulesets`, `cf email-routing`, `cf zero-trust`, `cf accounts tokens`, `cf workers`, `cf observability` | `cf auth whoami --quiet` | Preview mutating changes with `--dry-run` or `--validate-only` first. |
| **Provision & verify Resend outbound SMTP DNS** | `packages/deploy/setup-resend-dns.sh --from-resend <zone-id> <domain> [ses-region] [--dry-run] [--verify]` (or direct `resend domains create\|list\|get\|verify`) | `resend domains list` | Eliminates manual Resend dashboard DKIM copy-paste. Reads `RESEND_API_KEY` or `resend login` profile only. |
| **Probe live edge CSP, Access stealth gate, DNS & TLS** | `node packages/deploy/src/smoke-live.ts --url <url> --mode preview\|release --stealth true\|false --expected-csp-self`, `dig +short`, `openssl s_client`, `curl -sSI` | `command -v dig openssl curl` | Never bypass Cloudflare Access; verify `302 -> *.cloudflareaccess.com` or strict CSP `200`. |
| **GitHub PRs, Actions runs, Environments, Secrets, Branch Protection** | `gh pr`, `gh run`, `gh workflow run`, `gh secret set ... < stdin`, `gh api` | `gh auth status` | Pipe secret values via stdin only; never pass tokens as command arguments. |
| **Lint GitHub Actions workflows & shell scripts** | `actionlint .github/workflows/*.yml`, `shellcheck packages/deploy/deploy.sh packages/deploy/setup-resend-dns.sh .trellis/scripts/zero-hitl-check.sh`, `bash -n ...` | `command -v actionlint shellcheck` | Run before pushing any `.github/workflows/*` or `*.sh` edit. |
| **Deterministic build, static checks, Playwright + axe browser matrix & PDF/OG** | `pnpm verify:all`, `pnpm --filter @public-sites/check test:e2e`, `pnpm --filter './sites/*' --if-present verify:determinism`, `pnpm --filter @public-sites/sieve-tech deck:pdf` | `pnpm exec playwright --version` | Always invoke Playwright via `pnpm exec playwright` or workspace scripts — never bare `playwright` or ad-hoc browser clicking. |
| **Open-source leak & git-history sanitization audit** | `pnpm audit:oss`, `pnpm audit:oss --git-history` | `node scripts/audit-oss.ts` | Must report `findingCount: 0` before any commit or PR. |
| **Personal Harness lifecycle, subagents, stall watchdog & anti-cheating diff gate** | `ph status`, `ph tasks`, `ph resume`, `ph task`, `ph context --mode packages`, `ph subagent`, `ph run --stall 10m -- <cmd>`, `ph check-diff`, `.trellis/scripts/zero-hitl-check.sh` | `ph user status` | Never edit `.trellis/policies/zero-routine-qa.md` or `$XDG_STATE_HOME/personal-harness/` manually. |
| **Tooling, CLI floor, index parity & 4-client readiness doctor** | `pnpm doctor:tools --strict --clients` (CI: `pnpm doctor:tools --strict --ci`; auth: `pnpm doctor:tools --check-auth`) | `node scripts/doctor-tools.ts --json` | Read-only; verifies CLIs, banned-tool absence, index parity, and 4-client skill/MCP hygiene. |

---

## 3. Explicit Banned Tools & Non-Providers (`public-sites`)

| Category | Tools / Services | Policy in `public-sites` |
|---|---|---|
| **Banned Legacy Tools** | `wrangler`, `wrangler.toml`, `wrangler.json`, `wrangler.jsonc`, `wrangler` skills | **Strictly forbidden.** Enforced by `packages/deploy/test/{workflows,deploy-helpers}.test.ts` and `pnpm doctor:tools`. Always use `cf` CLI and `cloudflare.config.ts`. |
| **Confirmed Non-Providers** | Stripe (`stripe` CLI / Stripe MCP), Shopify Admin, AWS (`aws`), GCP (`gcloud`), Supabase, Vercel, Netlify, Terraform | **Out of scope for `public-sites`.** Static marketing sites here have zero checkout/billing/backend cloud runtimes. Keep unrelated CLIs out of repo scripts and disable non-provider plugins inside `public-sites` project scope. |
| **Unused / Noisy Connectors & MCPs** | Google Docs (`gdocs`), Google Stitch (`stitch`), `rea` MCP, unauthenticated SaaS connectors (`slack`, `figma`, `linear`, `asana`, `atlassian`, `notion`, `intercom`, `gmail`, `googlecalendar`), redundant Cloudflare remote MCP when `cf` CLI suffices | **Do not invoke in `public-sites`.** Keep disabled/pruned so agent context remains sharp and zero-error. |

---

## 4. Four-Client Discovery & Parity Contract

All four local `ph` clients must share the same tool routing and core skills (`personal-harness`, `website-taste-transfer`, `cf-cli`) with zero `wrangler` leakage:

| Client | Turn-1 Repo Instructions | User-Scope Skills / Config Paths | Local Scoping & Notes |
|---|---|---|---|
| **Antigravity** | `AGENTS.md` (native) | `~/.agents/skills/`, `~/.gemini/config/plugins/`, `~/.gemini/config/config.json` | Keep disconnected plugins (`gdocs`, `stitch`) and bloated `cloudflare` plugin (with `wrangler`) disabled; mount lean `cf-cli` skill via `~/.agents/skills/`. |
| **Claude Code** | `CLAUDE.md` (native primary) + `AGENTS.md` (builtin plugin) | `~/.claude/skills/`, `~/.claude/settings.json`, `~/.claude.json`, `.claude/settings.local.json` (gitignored) | Keep `.claude/settings.local.json` gitignored for host-local plugin overrides (e.g., disabling global `stripe` plugin inside `public-sites`). Keep `cf-cli` skill linked in `~/.claude/skills/`. |
| **Codex** | `AGENTS.md` (native) | `~/.codex/skills/`, `~/.codex/config.toml` | Keep `cf-cli`, `website-taste-transfer`, and `personal-harness` available; keep `wrangler` and unused Cloudflare/office clutter pruned. |
| **dsh** | `AGENTS.md` (`@deepseek-ai/dsh-agent-instructions`) | `~/.dsh/skills/`, `~/.dsh/settings.yaml` | Pure native bash/fs/web runtime with zero external MCPs; relies directly on `AGENTS.md`, `tool-index.md`, shell CLIs, and `~/.dsh/skills/{personal-harness,website-taste-transfer,cf-cli}`. |

---

## 5. Sandbox vs Host-Network Command Boundary

- **100% Offline / Sandbox-Safe Commands:** `pnpm typecheck`, `pnpm test`, `pnpm build:all`, `pnpm check:all`, `pnpm audit:oss`, `pnpm doctor:tools --strict --ci`, `actionlint`, `shellcheck`, `bash -n`, `ph check-diff`, `.trellis/scripts/zero-hitl-check.sh`.
- **Loopback Browser Commands:** `pnpm screens:all` and `pnpm --filter @public-sites/check test:e2e` launch headless Chromium against an ephemeral `127.0.0.1` server (offline, no external internet needed, but requires loopback socket access when a sandbox restricts `127.0.0.1`).
- **Host Auth / Network Commands:** `cf auth whoami`, `cf deploy`, `cf dns`, `gh auth status`, `gh pr`, `gh run`, `gh secret set`, `resend domains ...`, `dig`, `openssl s_client`, `packages/deploy/src/smoke-live.ts` against live URLs. If a sandbox blocks reading `~/.config/gh` or outbound sockets, escalate only that single live command rather than falling back to manual instructions.

---

## 6. Local CI & Tooling Parity Command

Run before opening a PR or finalizing any repo change:

```bash
pnpm doctor:tools --strict --ci \
  && pnpm audit:oss \
  && pnpm typecheck \
  && pnpm test \
  && pnpm --filter @public-sites/check test:e2e \
  && pnpm --filter './sites/*' --if-present verify:determinism \
  && pnpm build:all \
  && pnpm check:all \
  && pnpm screens:all \
  && pnpm --filter @public-sites/sieve-banking screens:smoke \
  && pnpm --filter @public-sites/sieve-tech deck:pdf \
  && actionlint .github/workflows/*.yml \
  && shellcheck packages/deploy/deploy.sh packages/deploy/setup-resend-dns.sh .trellis/scripts/zero-hitl-check.sh \
  && bash -n packages/deploy/deploy.sh packages/deploy/setup-resend-dns.sh \
  && .trellis/scripts/zero-hitl-check.sh
```
