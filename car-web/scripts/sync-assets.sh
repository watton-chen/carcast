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

ANDROID_TARGET="$ROOT_DIR/apps/android/app/src/main/assets/car-web"
IOS_TARGET="$ROOT_DIR/apps/ios/JYCast/Resources/car-web"
HARMONY_TARGET="$ROOT_DIR/apps/harmony/entry/src/main/resources/rawfile/car-web"

mkdir -p "$ANDROID_TARGET"
rm -rf "$ANDROID_TARGET"/*
cp -R "$DIST_DIR"/* "$ANDROID_TARGET"/

echo "Synced car-web dist ->"
echo "  Android: $ANDROID_TARGET"

if [ -d "$ROOT_DIR/apps/ios/JYCast/Resources" ]; then
  mkdir -p "$IOS_TARGET"
  rm -rf "$IOS_TARGET"/*
  cp -R "$DIST_DIR"/* "$IOS_TARGET"/
  echo "  iOS:     $IOS_TARGET"
fi

if [ -d "$ROOT_DIR/apps/harmony/entry/src/main" ]; then
  mkdir -p "$HARMONY_TARGET"
  rm -rf "$HARMONY_TARGET"/*
  cp -R "$DIST_DIR"/* "$HARMONY_TARGET"/
  echo "  Harmony: $HARMONY_TARGET"
fi
