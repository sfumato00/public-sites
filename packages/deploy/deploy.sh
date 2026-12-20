#!/usr/bin/env bash
# Unified Cloudflare CLI (`cf`) Workers Static Assets deploy wrapper for public-sites.
# Uses Cloudflare's official `cf` CLI exclusively; every site declares its own `cloudflare.config.ts`.
#
# Usage:
#   packages/deploy/deploy.sh <site-id> dry-run
#   packages/deploy/deploy.sh <site-id> preview [preview-name]
#   packages/deploy/deploy.sh <site-id> release
#
# Authentication: uses existing `cf auth login` profile locally or CLOUDFLARE_API_TOKEN env var in CI.
set -euo pipefail

usage() {
  echo "usage: packages/deploy/deploy.sh <site-id> dry-run|preview|release [preview-name]" >&2
}

sanitize_preview_name() {
  local raw="${1:-}"
  {
    printf '%s' "$raw" | LC_ALL=C tr '\r\n' '--'
    printf '\n'
  } \
    | LC_ALL=C tr '[:upper:]' '[:lower:]' \
    | LC_ALL=C sed -E 's/[^a-z0-9-]+/-/g; s/-+/-/g; s/^-+//; s/-+$//' \
    | cut -c1-48 \
    | LC_ALL=C sed -E 's/-+$//'
}

main() {
  local root site_id mode raw_preview_name preview_name site_dir cf_bin pkg
  root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
  site_id="${1:-}"
  mode="${2:-}"

  if [[ -z "$site_id" || -z "$mode" ]]; then
    usage
    exit 2
  fi

  if [[ ! "$site_id" =~ ^[a-z0-9-]+$ ]]; then
    echo "deploy: invalid site id '${site_id}' (expected ^[a-z0-9-]+$)" >&2
    exit 2
  fi

  case "$mode" in
    dry-run|preview|release) ;;
    *)
      usage
      exit 2
      ;;
  esac

  site_dir="${root}/sites/${site_id}"
  if [[ ! -d "$site_dir" ]]; then
    echo "deploy: unknown site directory: sites/${site_id}" >&2
    exit 2
  fi
  if [[ ! -f "${site_dir}/cloudflare.config.ts" ]]; then
    echo "deploy: missing sites/${site_id}/cloudflare.config.ts" >&2
    exit 2
  fi
  if [[ ! -f "${site_dir}/content.yaml" ]]; then
    echo "deploy: missing sites/${site_id}/content.yaml" >&2
    exit 2
  fi

  preview_name=""
  if [[ "$mode" == "preview" ]]; then
    if [[ $# -ge 3 ]]; then
      raw_preview_name="$3"
    else
      raw_preview_name="preview"
    fi
    preview_name="$(sanitize_preview_name "$raw_preview_name")"
    if [[ -z "$preview_name" ]]; then
      echo "deploy: invalid preview name '${raw_preview_name}' (sanitized slug is empty)" >&2
      exit 2
    fi
  fi

  if [[ ( "${CI:-}" == "true" || "${CI:-}" == "1" ) && ( "$mode" == "preview" || "$mode" == "release" ) ]]; then
    if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
      echo "deploy: CLOUDFLARE_API_TOKEN is required in CI for mode '${mode}'. Configure it as a GitHub Environment secret (preview/production) with Workers Scripts Edit and Workers Routes Edit scopes." >&2
      exit 2
    fi
  fi

  if [[ "$mode" == "release" ]]; then
    node "${root}/packages/deploy/src/resolve-affected-sites.ts" --root "$root" --check-release "$site_id"
  fi

  cf_bin="${root}/node_modules/.bin/cf"
  if [[ ! -x "$cf_bin" ]]; then
    cf_bin="$(command -v cf || true)"
  fi
  if [[ -z "$cf_bin" ]]; then
    echo "deploy: cf CLI not found; run pnpm install or npm i -g cf" >&2
    exit 2
  fi

  pkg="@public-sites/${site_id}"

  case "$mode" in
    dry-run)
      pnpm --dir "$root" --filter "$pkg" build
      pnpm --dir "$root" --filter "$pkg" check
      (cd "$site_dir" && "$cf_bin" deploy ./dist --dry-run)
      ;;
    preview)
      pnpm --dir "$root" --filter "$pkg" build
      pnpm --dir "$root" --filter "$pkg" check
      (cd "$site_dir" && "$cf_bin" previews deploy ./dist --preview-name "$preview_name")
      ;;
    release)
      pnpm --dir "$root" --filter "$pkg" build:release
      pnpm --dir "$root" --filter "$pkg" check:release
      (cd "$site_dir" && "$cf_bin" deploy ./dist)
      ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@"
fi
