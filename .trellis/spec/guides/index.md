# Thinking Guides & Architecture Specs

Record cross-cutting engineering checklists, brand standards, and architectural invariants here.

## Brand & Visual System

- [Sieve Technology Brand Design System SSOT](../brand/sieve-design-system.md) — Canonical Sieve visual thesis, dual-polarity `--sieve-*` semantic tokens (Obsidian Dark `#05050A` + Archival Paper Light `#F5F4F0`, WCAG AA verified), mixed-voice Option A/B typography contract, `46px` drafting substrate, formal negative constraints, multi-surface standards (lockup, inline SVGs, deterministic `og.png`, 16:9 vector Pitch Deck), and `sites/sieve-banking/` isolation boundary (`D-PS-1`).

## Platform & Contracts

- [Multi-Site Architecture & Isolation Spec](../frontend/multisite-architecture.md) — Monorepo isolation, determinism, Zero-JS CSP, shared browser matrix, and Cloudflare `cf` CLI deployment invariants.
- [GitHub Actions CI/CD & Cloudflare `cf` CLI Runbook](./cicd-github-actions.md) — Workflow topology (`ci.yml`, `cd-preview.yml`, `cd-release.yml`), dynamic site discovery & `D-PS-1` blast-radius isolation, GitHub Environments/Secrets/`ci-gate` setup, least-privilege Cloudflare token scopes, host-local `tests/website-taste-transfer/` boundary, and production rollback procedures.
- [Provider Tool Index & 4-Client Harness Routing SSOT](./tool-index.md) — Canonical provider-to-CLI routing (`cf`, `gh`, `resend`, Playwright/axe, `actionlint`, `shellcheck`, `ph`), zero-manual-dashboard autonomy contract, credential isolation rules, banned tools (`wrangler`) & non-providers, and Antigravity/Claude Code/Codex/dsh parity rules (`pnpm doctor:tools`).
- [Showcase Bundle v1 Contract](../contracts/showcase-bundle-v1.md) — Upstream sanitized showcase bundle schema and parity contract.
