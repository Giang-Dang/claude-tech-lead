#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "usage: scripts/sync-mirror.sh <mirror repo folder>" >&2
  exit 2
fi

source_dir="$(cd "$(dirname "$0")/.." && pwd)"
mirror_dir="$1"
mirror_only=".claude-plugin/marketplace.json"

if [ ! -d "$mirror_dir/.git" ]; then
  echo "no git repository at $mirror_dir" >&2
  exit 1
fi
if [ -n "$(git -C "$source_dir" status --porcelain)" ]; then
  echo "commit the source repository first" >&2
  exit 1
fi

tracked="$(git -C "$source_dir" -c core.quotePath=false ls-files)"

while IFS= read -r file; do
  [ "$file" = "$mirror_only" ] && continue
  mkdir -p "$mirror_dir/$(dirname "$file")"
  cp "$source_dir/$file" "$mirror_dir/$file"
done <<< "$tracked"

git -C "$mirror_dir" -c core.quotePath=false ls-files | while IFS= read -r file; do
  [ "$file" = "$mirror_only" ] && continue
  grep -qxF -- "$file" <<< "$tracked" || git -C "$mirror_dir" rm -q -- "$file"
done

git -C "$mirror_dir" add -A
git -C "$mirror_dir" status --short
