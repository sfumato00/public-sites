# Agent Instructions

This project uses **Personal Harness (`ph`)** for task lifecycle, verification policies, and cross-client handoff across **Antigravity, Claude Code, Codex, and dsh** (`.trellis/workflow.md`, `.trellis/spec/`, `.trellis/tasks/`, `.trellis/workspace/`).

## Canonical Tool Index (CLI-First, Zero Manual Dashboard Operations)

Full SSOT: [`.trellis/spec/guides/tool-index.md`](./.trellis/spec/guides/tool-index.md). Always use the canonical CLI/script below directly; **never** ask the owner to perform API-supported dashboard clicks, manual DNS edits, or routine verification steps.

| Domain / Provider | Canonical CLI / Repo Command | Never Use / Guardrail |
|---|---|---|
| **Cloudflare** (Workers, DNS, Rulesets, Email Routing, Zero Trust, Tokens, Logs) | `cf` CLI (`^1.2.0`: `cf cli search`, `cf schema`, `cf docs search`, `packages/deploy/deploy.sh <site> dry-run\|preview\|release`) | **Never use `wrangler`** or `wrangler.jsonc`/`wrangler.toml`; prefer `cf` CLI over remote Cloudflare MCP. |
| **GitHub** (PRs, Actions, Environments, Secrets, Branch Protection) | `gh` CLI (`gh pr`, `gh run`, `gh workflow run`, `gh secret set < stdin`, `gh api`) + `actionlint .github/workflows/*.yml` | Never pass secrets in CLI args; never ask owner to edit CI settings manually when `gh` supports it. |
| **Resend** (Outbound SMTP domains & DKIM/SPF/MX DNS) | `resend` CLI + `packages/deploy/setup-resend-dns.sh --from-resend <zone-id> <domain> [region] [--dry-run] [--verify]` | Never ask owner to copy DKIM values manually from Resend Dashboard when `resend` CLI is authenticated. |
| **Browser, Visual & A11y QA** | `pnpm screens:all`, `pnpm --filter @public-sites/check test:e2e`, `pnpm exec playwright` | Never invoke bare `playwright` or rely on manual browser inspection / ad-hoc MCPs for routine QA. |
| **Build, Shell, OSS Audit & Tool Doctor** | `pnpm verify:all`, `pnpm audit:oss`, `pnpm doctor:tools --strict --clients`, `shellcheck`, `bash -n`, `dig`, `openssl`, `node packages/deploy/src/smoke-live.ts` | Keep all tracked files 100% OSS-safe (`0` secrets, personal emails, or host-absolute paths). |
| **Personal Harness (`ph`)** | `ph status`, `ph tasks`, `ph resume`, `ph context --mode packages`, `ph subagent`, `ph run --stall 10m -- <cmd>`, `ph check-diff`, `.trellis/scripts/zero-hitl-check.sh` | Never edit `.trellis/policies/zero-routine-qa.md` or `$XDG_STATE_HOME/personal-harness/` manually. |

- **Non-Providers (Out of Scope for `public-sites`):** Stripe (`stripe`), Shopify Admin, AWS, GCP, Supabase, Vercel, Netlify, Terraform, Google Docs (`gdocs`), Stitch (`stitch`), `rea`, and unrelated SaaS connectors (Slack/Figma/Linear/Notion/etc.). Do not wire or invoke them in this repository.
- **Credential Isolation:** Never read, print, grep, or pass secrets/tokens/keys in flags or chat. Use authenticated CLI profiles (`cf auth login`, `gh auth login`, `resend login`), env vars, or stdin pipes. If interactive login is required, hand off only the isolated-terminal login command (`owner-decision category=live-auth`).

## Zero-HITL Verification

Routine QA belongs exclusively to agents and automated gates, never the owner (`.trellis/policies/zero-routine-qa.md`).

- **No manual QA in the loop:** Verify web and package changes autonomously via `pnpm verify:all` (typecheck, Vitest, static checks, and Playwright Chromium browser/screen matrices), `pnpm doctor:tools --strict --ci`, `pnpm audit:oss`, and `.trellis/scripts/zero-hitl-check.sh`. Never assign routine clicking, screenshot inspection, or manual browser QA to the owner.
- **Whitelisted owner decisions only:** Reserve human involvement strictly for whitelisted owner-decision categories (`brand`, `pricing`, `legal`, `credentials`, `live-auth`, `release`, `visual-baseline`).
- **Honest `verification-gap` reporting:** Keep real browser/mobile surfaces honestly tracked (`L1`/`L2`); when automated coverage for an applicable surface is missing, report an explicit `verification-gap` and honor `.trellis/verification-policy.json` (`accepted_p2_boundaries`, `locked_acceptance_globs`, P1 waiver TTLs) and `ph check-diff`.
