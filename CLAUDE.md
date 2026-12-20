# Claude Code Project Instructions (`public-sites`)

This repository is synchronized with [`AGENTS.md`](./AGENTS.md) and its canonical tool index [`.trellis/spec/guides/tool-index.md`](./.trellis/spec/guides/tool-index.md) across **Antigravity, Claude Code, Codex, and dsh**.

## Canonical Tool Index (CLI-First, Zero Manual Dashboard Operations)

Execute all API-supported operations autonomously via native CLIs and repo scripts; **never** ask the owner to perform manual dashboard clicks, copy DNS records by hand, or run routine QA.

| Domain / Provider | Canonical CLI / Repo Command | Never Use / Guardrail |
|---|---|---|
| **Cloudflare** (Workers, DNS, Rulesets, Email Routing, Zero Trust, Tokens, Logs) | `cf` CLI (`^1.2.0`: `cf cli search`, `cf schema`, `cf docs search`, `packages/deploy/deploy.sh <site> dry-run\|preview\|release`) | **Never use `wrangler`** or `wrangler.jsonc`/`wrangler.toml`; prefer `cf` CLI over remote Cloudflare MCP. |
| **GitHub** (PRs, Actions, Environments, Secrets, Branch Protection) | `gh` CLI (`gh pr`, `gh run`, `gh workflow run`, `gh secret set < stdin`, `gh api`) + `actionlint .github/workflows/*.yml` | Never pass secrets in CLI args; automate PR/CI/Secret ops via `gh`. |
| **Resend** (Outbound SMTP domains & DKIM/SPF/MX DNS) | `resend` CLI + `packages/deploy/setup-resend-dns.sh --from-resend <zone-id> <domain> [region] [--dry-run] [--verify]` | Never ask owner to copy DKIM values from Resend Dashboard when `resend` CLI is available. |
| **Browser, Visual & A11y QA** | `pnpm screens:all`, `pnpm --filter @public-sites/check test:e2e`, `pnpm exec playwright` | Use Playwright/`@public-sites/check` for all verification (not `chrome-devtools` MCP or manual QA). |
| **Build, Shell, OSS Audit & Tool Doctor** | `pnpm verify:all`, `pnpm audit:oss`, `pnpm doctor:tools --strict --clients`, `shellcheck`, `bash -n`, `dig`, `openssl`, `node packages/deploy/src/smoke-live.ts` | Maintain 100% OSS hygiene (`pnpm audit:oss` = 0 findings). |
| **Personal Harness (`ph`)** | `ph status`, `ph tasks`, `ph resume`, `ph context --mode packages`, `ph subagent`, `ph run --stall 10m -- <cmd>`, `ph check-diff`, `.trellis/scripts/zero-hitl-check.sh` | Follow `.trellis/workflow.md` and `.trellis/policies/zero-routine-qa.md`. |

- **Non-Providers (Out of Scope for `public-sites`):** Stripe (`stripe`), Shopify Admin, AWS, GCP, Supabase, Vercel, Netlify, Terraform, Google Docs (`gdocs`), Stitch (`stitch`), `rea`, and unrelated SaaS connectors (Slack/Figma/Linear/Notion/etc.). Keep personal overrides in gitignored `.claude/settings.local.json`.
- **Credential Isolation:** Never read, echo, grep, or pass secrets/tokens/keys in CLI arguments or chat. Rely on CLI profiles, env vars, or stdin pipes; hand off interactive logins (`owner-decision category=live-auth`) for an isolated terminal only.

## Zero-HITL Verification

- Verify changes autonomously with `pnpm verify:all`, `pnpm doctor:tools --strict --ci`, `pnpm audit:oss`, and `.trellis/scripts/zero-hitl-check.sh`.
- Reserve human involvement strictly for whitelisted `owner-decision` categories (`brand`, `pricing`, `legal`, `credentials`, `live-auth`, `release`, `visual-baseline`).
- Honor `.trellis/verification-policy.json` (`accepted_p2_boundaries`, `locked_acceptance_globs`, P1 waiver TTLs) and `ph check-diff`.
