#!/usr/bin/env bash
# Zero-HITL governance baseline gate (strictly read-only).
# Verifies repository verification-policy.json, unexpired P1 waivers, and anti-cheating diff audit.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

ph policy show --repo "$REPO_ROOT"
ph waiver list --repo "$REPO_ROOT"
ph waiver check --repo "$REPO_ROOT"
ph check-diff --repo "$REPO_ROOT" "$@"
