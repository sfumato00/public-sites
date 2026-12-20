#!/usr/bin/env bash
# Configure Resend outbound SMTP DNS records alongside Cloudflare Email Routing using `cf` CLI.
# Resend uses the `send.<domain>` bounce subdomain + `resend._domainkey.<domain>` DKIM record,
# so it has zero conflict with Cloudflare Email Routing's locked root MX/SPF records.
#
# Usage:
#   packages/deploy/setup-resend-dns.sh <zone-id> <domain> <resend-dkim-value> [ses-region] [--dry-run]
#
# Example:
#   packages/deploy/setup-resend-dns.sh <cloudflare-zone-id> sieve-tech.com "p=MIIBIj..." us-east-1
set -euo pipefail

ZONE_ID="${1:-}"
DOMAIN="${2:-}"
DKIM_VALUE="${3:-}"
SES_REGION="${4:-us-east-1}"
EXTRA_FLAG="${5:-}"

if [[ -z "$ZONE_ID" || -z "$DOMAIN" || -z "$DKIM_VALUE" ]]; then
  echo "usage: $0 <zone-id> <domain> <resend-dkim-value> [ses-region] [--dry-run]" >&2
  exit 2
fi

CF_BIN="$(cd "$(dirname "$0")/../.." && pwd)/node_modules/.bin/cf"
if [[ ! -x "$CF_BIN" ]]; then
  CF_BIN="$(command -v cf || true)"
fi
if [[ -z "$CF_BIN" ]]; then
  echo "setup-resend-dns: cf CLI not found" >&2
  exit 2
fi

DRY=()
if [[ "$EXTRA_FLAG" == "--dry-run" ]]; then
  DRY=(--dry-run)
fi

MX_TARGET="feedback-smtp.${SES_REGION}.amazonses.com"

"$CF_BIN" dns records create -z "$ZONE_ID" "${DRY[@]}" --body \
  "{\"type\":\"MX\",\"name\":\"send.${DOMAIN}\",\"content\":\"${MX_TARGET}\",\"priority\":10,\"ttl\":1,\"comment\":\"Resend outbound bounce MX\"}"

"$CF_BIN" dns records create -z "$ZONE_ID" "${DRY[@]}" --body \
  "{\"type\":\"TXT\",\"name\":\"send.${DOMAIN}\",\"content\":\"v=spf1 include:amazonses.com ~all\",\"ttl\":1,\"comment\":\"Resend outbound SPF\"}"

"$CF_BIN" dns records create -z "$ZONE_ID" "${DRY[@]}" --body \
  "{\"type\":\"TXT\",\"name\":\"resend._domainkey.${DOMAIN}\",\"content\":\"${DKIM_VALUE}\",\"ttl\":1,\"comment\":\"Resend outbound DKIM\"}"

echo "setup-resend-dns: done for ${DOMAIN} (region=${SES_REGION})"
