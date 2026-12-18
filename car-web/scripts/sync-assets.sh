#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
WEB_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ROOT_DIR="$(cd "$WEB_DIR/.." && pwd)"
DIST_DIR="$WEB_DIR/dist"

if [ ! -d "$DIST_DIR" ]; then
  echo "Error: $DIST_DIR not found. Run pnpm build first." >&2
  exit 1
fi

MAC_TARGET="$ROOT_DIR/apps/macos/Sources/CarCastApp/Resources/car-web"
ANDROID_TARGET="$ROOT_DIR/apps/android/app/src/main/assets/car-web"

mkdir -p "$MAC_TARGET" "$ANDROID_TARGET"
rm -rf "$MAC_TARGET"/* "$ANDROID_TARGET"/*
cp -R "$DIST_DIR"/* "$MAC_TARGET"/
cp -R "$DIST_DIR"/* "$ANDROID_TARGET"/

echo "Synced car-web dist ->"
echo "  macOS  : $MAC_TARGET"
echo "  Android: $ANDROID_TARGET"
