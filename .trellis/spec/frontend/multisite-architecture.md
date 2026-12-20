# Multi-Site Architecture & Isolation Spec

## Layout

- `contracts/` — Shared JSON Schemas for upstream public showcase bundles (`showcase-bundle.v1.schema.json`).
- `packages/ui/` — Shared accessible HTML/CSS primitives (`skip-link`, `@media (prefers-reduced-motion: reduce)`, `@media print`, responsive tokens).
- `packages/check/` — Shared deterministic site verifier & real-browser Playwright + axe runner shared across every site.
- `packages/deploy/` — Unified Cloudflare CLI (`cf`) Workers Static Assets deploy wrapper (`preview | release | dry-run`).
- `sites/<site-id>/` — Fully isolated site packages:
  - `content.yaml` — Site copy/owner fields; unfilled release fields start with `TODO:` (rejected on `--release` with exit code `2`).
  - `cloudflare.config.ts` — Typed `cf` CLI configuration (`defineConfig` from `cf/config`, `compatibilityDate: "2026-12-19"`, `workersDev: false`, `previewUrls: true`, `observability: { enabled: true, logs: { enabled: true }, traces: { enabled: true } }`, production `domains`). Never install `wrangler` or create `wrangler.jsonc` files; deploy static `dist/` exclusively with `cf deploy ./dist` and `cf previews deploy ./dist`.
  - `_headers` — Copied to the root of `sites/<site-id>/dist/_headers`; must declare `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy`.
  - `policy.yaml` — Site-specific forbidden terms, allowed external link prefixes, and strict CSP profile (`zero-js` vs controlled assets).
  - `bundles/` — Imported sanitized bundles from upstream repos, pinned by `manifest.json` SHA-256 digests.

## Non-Negotiable Isolation & Verification Rules

1. **No cross-site leakage**: Building or deploying `sites/<A>/` must never reference files, styles, brand marks, or links from `sites/<B>/`.
2. **No upstream secrets or sensitive configs**: Upstream bank configs (`banks/*.yaml`), `config/gold.yaml`, customer data, or credentials must never be committed to this repository.
3. **Determinism**: Two consecutive builds of any site must produce byte-identical `dist/` files (including rendered images and re-encoded photos stripped of EXIF/XMP/ICC chunks).
4. **Shared Automated Browser Matrix (`packages/check`)**: Every site runs Playwright across `320x568`, `375x812`, `768x1024`, and `1440x900` in both `light` and `dark` colour schemes plus `prefers-reduced-motion: reduce`, asserting zero horizontal overflow, zero clipped elements, zero broken images, zero console/page/CSP errors, same-origin resource loading, working internal `#anchor` & skip-link jumps, and zero `axe-core` violations.
5. **Cloudflare CLI & Credentials**: Use `cf` CLI exclusively (`cf deploy ./dist`, `cf previews deploy ./dist`, `cf dns`, `cf rulesets`, `cf zones`). Scripts never store or read API tokens; operators authenticate via `cf auth login` locally or `CLOUDFLARE_API_TOKEN` in CI.
