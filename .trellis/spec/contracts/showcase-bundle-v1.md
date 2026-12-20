# Upstream Contract: `showcase-bundle.v1`

## Purpose

Defines the sanitized, deterministic handoff artifact exported by an upstream product repository (starting with the upstream institutional banking repository) and consumed by a site package in `public-sites` (`sites/sieve-banking/bundles/bank-proj/`).

## Boundary Guarantees

- **Producer responsibility (upstream repo)**:
  - Generates deterministic synthetic demo JSON, pre-computed display/card models, metadata-free WebP screenshots, and generated brand assets.
  - Executes all sensitive leak scans (e.g. upstream AC5 scan against private bank configuration files and gold datasets) **before** publishing the bundle.
  - Emits `manifest.json` with SHA-256 digests for every file in the bundle plus compliance attestation metadata (`producer_repo`, `producer_commit`, `ac4_passed`, `ac5_rules_count`).
- **Consumer responsibility (`public-sites`)**:
  - Validates `manifest.json` against `contracts/showcase-bundle.v1.schema.json` and verifies every listed file's SHA-256 digest before building.
  - Never imports upstream runtime source code (e.g. private upstream application packages).
  - Re-verifies every rendered `data-src` / `data-v` / `data-fmt` value and surrounding count/tier sentence against the imported bundle, and scans the final `dist/` for public copy rules (pricing, dev-time/AI phrases, generic bank terms, image metadata, `TODO:` placeholders, CSP, and same-origin links).

## Bundle Directory Layout

```text
showcase-bundle/
├── manifest.json          # schema_version: "showcase-bundle.v1", producer_repo, producer_commit,
│                          # tier_policy, required_evidences, files: { rel_path: sha256 }
├── samples/<stem>.json    # Synthetic demo output JSONs only
├── derived/card-model.json# Pre-evaluated card rows, forced flags, translated EN reasons, PDF page counts
├── img/<stem>-p<n>.webp   # Deterministic 1200px WebP renders (no EXIF/XMP/ICC metadata)
└── brand/                 # Generated brand CSS tokens, SVGs, favicon, OG lockup PNG
```
