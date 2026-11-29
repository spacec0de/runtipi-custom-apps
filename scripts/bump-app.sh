#!/usr/bin/env bash
# Pin an app to a new image tag and bump tipi_version so Runtipi offers the update.
# Usage: scripts/bump-app.sh <app-id> <tag>
# Needs: jq. Works with GNU and BSD (macOS) tools.
set -euo pipefail

app="${1:-}"
tag="${2:-}"
if [[ -z "$app" || -z "$tag" ]]; then
  echo "usage: $0 <app-id> <tag>" >&2
  exit 2
fi
if [[ "$tag" == "latest" ]]; then
  echo "refusing to pin 'latest': Runtipi only sees updates when tipi_version changes" >&2
  exit 2
fi

root="$(cd "$(dirname "$0")/.." && pwd)"
dir="$root/apps/$app"
compose="$dir/docker-compose.yml"
config="$dir/config.json"
[[ -f "$compose" && -f "$config" ]] || { echo "no app at $dir" >&2; exit 1; }

# Main service image: the first "image:" line in the compose file.
current_image="$(grep -m1 -E '^[[:space:]]+image:' "$compose" | sed -E 's/^[[:space:]]+image:[[:space:]]*//; s/["'\'']//g')"
repo="${current_image%:*}"
current_tag="${current_image##*:}"

if [[ "$current_tag" == "$tag" ]]; then
  echo "$app already on $tag, nothing to do"
  exit 0
fi

tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

# Replace only that image line.
awk -v old="$current_image" -v new="$repo:$tag" '
  !done && $0 ~ /^[[:space:]]+image:/ && index($0, old) { sub(old, new); done=1 }
  { print }
' "$compose" > "$tmp" && cat "$tmp" > "$compose"

now_ms="$(( $(date +%s) * 1000 ))"
jq --arg v "$tag" --argjson now "$now_ms" \
  '.version = $v | .tipi_version += 1 | .updated_at = $now' \
  "$config" > "$tmp" && cat "$tmp" > "$config"

echo "$app: $current_tag -> $tag (tipi_version $(jq .tipi_version "$config"))"
