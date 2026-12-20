#!/usr/bin/env bash
# Configure Resend outbound SMTP DNS records alongside Cloudflare Email Routing using `cf` CLI
# and (optionally) Resend's official `resend` CLI (`--from-resend`) for zero-dashboard onboarding.
#
# Resend uses the `send.<domain>` bounce subdomain + `resend._domainkey.<domain>` DKIM record,
# so it has zero conflict with Cloudflare Email Routing's locked root MX/SPF records.
#
# Usage (legacy positional mode — 100% backward compatible):
#   packages/deploy/setup-resend-dns.sh <zone-id> <domain> <resend-dkim-value> [ses-region] [--dry-run]
#
# Usage (automated Resend CLI mode — zero manual DKIM copy-paste):
#   packages/deploy/setup-resend-dns.sh --from-resend <zone-id> <domain> [ses-region] [--dry-run] [--verify]
#
# Examples:
#   packages/deploy/setup-resend-dns.sh <cloudflare-zone-id> sieve-tech.com "p=MIIBIj..." us-east-1
#   packages/deploy/setup-resend-dns.sh --from-resend <cloudflare-zone-id> sieve-tech.com us-east-1 --verify
set -euo pipefail

usage() {
  cat >&2 <<'EOF'
usage:
  packages/deploy/setup-resend-dns.sh <zone-id> <domain> <resend-dkim-value> [ses-region] [--dry-run]
  packages/deploy/setup-resend-dns.sh --from-resend <zone-id> <domain> [ses-region] [--dry-run] [--verify]
EOF
}

resolve_cf_bin() {
  if [[ -n "${CF_BIN:-}" && -x "${CF_BIN}" ]]; then
    printf '%s\n' "${CF_BIN}"
    return 0
  fi
  local repo_cf
  repo_cf="$(cd "$(dirname "$0")/../.." && pwd)/node_modules/.bin/cf"
  if [[ -x "$repo_cf" ]]; then
    printf '%s\n' "$repo_cf"
    return 0
  fi
  local path_cf
  path_cf="$(command -v cf || true)"
  if [[ -n "$path_cf" ]]; then
    printf '%s\n' "$path_cf"
    return 0
  fi
  echo "setup-resend-dns: cf CLI not found; run pnpm install or npm install -g cf@latest" >&2
  return 2
}

resolve_resend_bin() {
  if [[ -n "${RESEND_BIN:-}" && -x "${RESEND_BIN}" ]]; then
    printf '%s\n' "${RESEND_BIN}"
    return 0
  fi
  local path_resend
  path_resend="$(command -v resend || true)"
  if [[ -n "$path_resend" ]]; then
    printf '%s\n' "$path_resend"
    return 0
  fi
  echo "setup-resend-dns: resend CLI not found; run pnpm add -g resend-cli (or brew install resend/cli/resend)" >&2
  return 2
}

json_dns_body() {
  local rec_type="$1"
  local rec_name="$2"
  local rec_content="$3"
  local rec_comment="$4"
  local rec_priority="${5:-}"
  node -e '
    const [type, name, content, comment, priority] = process.argv.slice(1);
    const body = { type, name, content, ttl: 1, comment };
    if (priority !== "") body.priority = Number(priority);
    process.stdout.write(JSON.stringify(body));
  ' "$rec_type" "$rec_name" "$rec_content" "$rec_comment" "$rec_priority"
}

FROM_RESEND=false
DRY_RUN=false
VERIFY=false
POSITIONAL=()

for arg in "$@"; do
  case "$arg" in
    --from-resend)
      FROM_RESEND=true
      ;;
    --dry-run)
      DRY_RUN=true
      ;;
    --verify)
      VERIFY=true
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    --*)
      echo "setup-resend-dns: unknown option '${arg}'" >&2
      usage
      exit 2
      ;;
    *)
      POSITIONAL+=("$arg")
      ;;
  esac
done

CF_EXEC="$(resolve_cf_bin)"
DRY=()
if [[ "$DRY_RUN" == "true" ]]; then
  DRY=(--dry-run)
fi

ZONE_ID=""
DOMAIN=""
DKIM_VALUE=""
SES_REGION="us-east-1"
MX_TARGET=""
MX_PRIORITY="10"
SPF_VALUE="v=spf1 include:amazonses.com ~all"
DKIM_HOST=""
SEND_HOST=""
RESEND_DOMAIN_ID=""
RESEND_EXEC=""

if [[ "$FROM_RESEND" == "true" ]]; then
  ZONE_ID="${POSITIONAL[0]:-}"
  DOMAIN="${POSITIONAL[1]:-}"
  SES_REGION="${POSITIONAL[2]:-us-east-1}"

  if [[ -z "$ZONE_ID" || -z "$DOMAIN" || "${#POSITIONAL[@]}" -gt 3 ]]; then
    usage
    exit 2
  fi

  RESEND_EXEC="$(resolve_resend_bin)"

  LIST_JSON="$("$RESEND_EXEC" domains list --limit 100 --json)"
  RESEND_DOMAIN_ID="$(node -e '
    const [raw, domain] = process.argv.slice(1);
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.data) ? parsed.data : []);
    const target = domain.toLowerCase();
    const match = rows.find((d) => typeof d?.name === "string" && d.name.toLowerCase() === target);
    if (match?.id) process.stdout.write(String(match.id));
  ' "$LIST_JSON" "$DOMAIN")"

  if [[ -n "$RESEND_DOMAIN_ID" ]]; then
    DOMAIN_JSON="$("$RESEND_EXEC" domains get "$RESEND_DOMAIN_ID" --json)"
  elif [[ "$DRY_RUN" == "true" ]]; then
    echo "setup-resend-dns: dry-run — domain '${DOMAIN}' does not exist in Resend yet; re-run without --dry-run to create it via resend domains create" >&2
    exit 0
  else
    DOMAIN_JSON="$("$RESEND_EXEC" domains create --name "$DOMAIN" --region "$SES_REGION" --json)"
    RESEND_DOMAIN_ID="$(node -e '
      const parsed = JSON.parse(process.argv[1]);
      if (parsed?.id) process.stdout.write(String(parsed.id));
    ' "$DOMAIN_JSON")"
  fi

  PARSED_LINES="$(node -e '
    const [raw, domain, fallbackRegion] = process.argv.slice(1);
    const doc = JSON.parse(raw);
    const records = Array.isArray(doc?.records) ? doc.records : [];
    const region = typeof doc?.region === "string" && doc.region ? doc.region : fallbackRegion;
    const fqdn = (name, defaultPrefix) => {
      if (!name || typeof name !== "string") return defaultPrefix + "." + domain;
      const clean = name.replace(/\.$/, "");
      return clean.endsWith("." + domain) || clean === domain ? clean : clean + "." + domain;
    };

    const dkim = records.find((r) => r?.type === "TXT" && (r?.record === "DKIM" || String(r?.name || "").includes("_domainkey")));
    if (!dkim?.value) {
      console.error("setup-resend-dns: Resend domain response did not include a DKIM TXT record");
      process.exit(1);
    }
    const mx = records.find((r) => r?.type === "MX");
    const spf = records.find((r) => r?.type === "TXT" && (r?.record === "SPF" || String(r?.value || "").startsWith("v=spf1")));

    const fields = [
      region,
      String(dkim.value),
      fqdn(dkim.name, "resend._domainkey"),
      mx?.value ? String(mx.value) : "feedback-smtp." + region + ".amazonses.com",
      mx?.priority !== undefined && mx?.priority !== null ? String(mx.priority) : "10",
      spf?.value ? String(spf.value) : "v=spf1 include:amazonses.com ~all",
      fqdn(mx?.name || spf?.name, "send"),
    ];
    process.stdout.write(fields.join("\n"));
  ' "$DOMAIN_JSON" "$DOMAIN" "$SES_REGION")"

  MAP_LINES=()
  while IFS= read -r line; do
    MAP_LINES+=("$line")
  done <<< "$PARSED_LINES"

  SES_REGION="${MAP_LINES[0]}"
  DKIM_VALUE="${MAP_LINES[1]}"
  DKIM_HOST="${MAP_LINES[2]}"
  MX_TARGET="${MAP_LINES[3]}"
  MX_PRIORITY="${MAP_LINES[4]}"
  SPF_VALUE="${MAP_LINES[5]}"
  SEND_HOST="${MAP_LINES[6]}"
else
  ZONE_ID="${POSITIONAL[0]:-}"
  DOMAIN="${POSITIONAL[1]:-}"
  DKIM_VALUE="${POSITIONAL[2]:-}"
  SES_REGION="${POSITIONAL[3]:-us-east-1}"

  if [[ -z "$ZONE_ID" || -z "$DOMAIN" || -z "$DKIM_VALUE" || "${#POSITIONAL[@]}" -gt 4 ]]; then
    usage
    exit 2
  fi

  SEND_HOST="send.${DOMAIN}"
  DKIM_HOST="resend._domainkey.${DOMAIN}"
  MX_TARGET="feedback-smtp.${SES_REGION}.amazonses.com"
fi

MX_BODY="$(json_dns_body "MX" "$SEND_HOST" "$MX_TARGET" "Resend outbound bounce MX" "$MX_PRIORITY")"
SPF_BODY="$(json_dns_body "TXT" "$SEND_HOST" "$SPF_VALUE" "Resend outbound SPF")"
DKIM_BODY="$(json_dns_body "TXT" "$DKIM_HOST" "$DKIM_VALUE" "Resend outbound DKIM")"

"$CF_EXEC" dns records create -z "$ZONE_ID" ${DRY[@]+"${DRY[@]}"} --body "$MX_BODY"
"$CF_EXEC" dns records create -z "$ZONE_ID" ${DRY[@]+"${DRY[@]}"} --body "$SPF_BODY"
"$CF_EXEC" dns records create -z "$ZONE_ID" ${DRY[@]+"${DRY[@]}"} --body "$DKIM_BODY"

if [[ "$FROM_RESEND" == "true" && "$VERIFY" == "true" && "$DRY_RUN" == "false" && -n "$RESEND_DOMAIN_ID" ]]; then
  "$RESEND_EXEC" domains verify "$RESEND_DOMAIN_ID" --json >/dev/null
  echo "setup-resend-dns: triggered resend domains verify for ${DOMAIN} (id=${RESEND_DOMAIN_ID})"
fi

echo "setup-resend-dns: done for ${DOMAIN} (region=${SES_REGION})"
