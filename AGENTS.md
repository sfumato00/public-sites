# Agent Instructions

This project uses **Personal Harness (`ph`)** for task lifecycle, verification policies, and cross-client handoff (`.trellis/workflow.md`, `.trellis/spec/`, `.trellis/tasks/`, `.trellis/workspace/`).

## Zero-HITL verification

Routine QA belongs exclusively to agents and automated gates, never the owner (`.trellis/policies/zero-routine-qa.md`).

- **No manual QA in the loop:** Verify web and package changes autonomously via `pnpm verify:all` (typecheck, Vitest, static checks, and Playwright Chromium browser/screen matrices) plus `.trellis/scripts/zero-hitl-check.sh`. Never assign routine clicking, screenshot inspection, or manual browser QA to the owner.
- **Whitelisted owner decisions only:** Reserve human involvement strictly for whitelisted owner-decision categories (`brand`, `pricing`, `legal`, `credentials`, `live-auth`, `release`, `visual-baseline`).
- **Honest `verification-gap` reporting:** Keep real browser/mobile surfaces honestly tracked (`L1`/`L2`); when automated coverage for an applicable surface is missing, report an explicit `verification-gap` and honor `.trellis/verification-policy.json` (`accepted_p2_boundaries`, `locked_acceptance_globs`, P1 waiver TTLs) and `ph check-diff`.
