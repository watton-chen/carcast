#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MAC_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DIST_DIR="$MAC_DIR/dist"
APP_BUNDLE="$DIST_DIR/JY Cast.app"

cd "$MAC_DIR"
swift build -c release

BIN_PATH="$(swift build -c release --show-bin-path)"
EXEC_PATH="$BIN_PATH/CarCastApp"

rm -rf "$APP_BUNDLE"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources" "$APP_BUNDLE/Contents/Frameworks"

cp "$EXEC_PATH" "$APP_BUNDLE/Contents/MacOS/CarCastApp"

# 拷贝 SwiftPM 生成的资源 bundle（含 car-web）
for b in "$BIN_PATH"/*.bundle; do
  [ -d "$b" ] && cp -R "$b" "$APP_BUNDLE/Contents/Resources/"
done

# 同步裸 car-web 与 AppIcon.icns
if [ -d "$MAC_DIR/Sources/CarCastApp/Resources/car-web" ]; then
  cp -R "$MAC_DIR/Sources/CarCastApp/Resources/car-web" "$APP_BUNDLE/Contents/Resources/"
fi
if [ -f "$MAC_DIR/Sources/CarCastApp/Resources/AppIcon.icns" ]; then
  cp "$MAC_DIR/Sources/CarCastApp/Resources/AppIcon.icns" "$APP_BUNDLE/Contents/Resources/AppIcon.icns"
fi

# 嵌入 WebRTC.framework（如果为动态框架）
WEBRTC_FW="$(find "$BIN_PATH" -maxdepth 2 -name "WebRTC.framework" | head -n 1 || true)"
if [ -n "$WEBRTC_FW" ] && [ -d "$WEBRTC_FW" ]; then
  cp -R "$WEBRTC_FW" "$APP_BUNDLE/Contents/Frameworks/"
  install_name_tool -add_rpath "@executable_path/../Frameworks" "$APP_BUNDLE/Contents/MacOS/CarCastApp" 2>/dev/null || true
fi

cat > "$APP_BUNDLE/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>zh_CN</string>
  <key>CFBundleExecutable</key>
  <string>CarCastApp</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>com.carcast.macos</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>JY Cast</string>
  <key>CFBundleDisplayName</key>
  <string>JY Cast</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.6.0</string>
  <key>CFBundleVersion</key>
  <string>160</string>
  <key>LSApplicationCategoryType</key>
  <string>public.app-category.utilities</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHumanReadableCopyright</key>
  <string>© 2026 JY Cast. All rights reserved.</string>
  <key>NSPrincipalClass</key>
  <string>NSApplication</string>
  <key>NSScreenCaptureUsageDescription</key>
  <string>JY Cast 需要录屏与系统录音权限以将 Mac 画面和声音投屏到车机浏览器（仅局域网点对点传输，不上传云端）。</string>
  <key>NSLocalNetworkUsageDescription</key>
  <string>JY Cast 需要在局域网内运行本地服务器供车机浏览器直连。</string>
  <key>NSAppleEventsUsageDescription</key>
  <string>JY Cast 仅在您主动启用车机反控时用于响应触控与按键操作。</string>
</dict>
</plist>
PLIST

codesign --force --deep --sign - "$APP_BUNDLE" 2>/dev/null || true
echo "✅ Built macOS app bundle: $APP_BUNDLE"
