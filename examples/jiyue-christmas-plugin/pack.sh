#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
OUT_ZIP="${1:-$SCRIPT_DIR/jiyue-christmas-wonderland.zip}"

rm -f "$OUT_ZIP"
(
  cd "$SCRIPT_DIR"
  zip -r -q "$OUT_ZIP" manifest.json index.html styles.css app.js assets/
)

echo "Built JY Cast plugin package: $OUT_ZIP ($(du -h "$OUT_ZIP" | awk '{print $1}'))"
unzip -l "$OUT_ZIP"
