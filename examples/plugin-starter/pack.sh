#!/usr/bin/env bash
set -euo pipefail

# JY Cast 离线插件一键打包与合规自检脚本
# 用法：在插件根目录运行 ./pack.sh

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

if [ ! -f "manifest.json" ]; then
  echo "❌ 缺少 manifest.json，请在插件根目录运行本脚本"
  exit 1
fi

PLUGIN_ID="$(python3 - <<'PY'
import json, re, sys
with open("manifest.json", "r", encoding="utf-8") as f:
    m = json.load(f)
name = (m.get("name") or m.get("title") or "").strip()
if not name:
    print("ERROR: manifest.json 缺少 name 字段", file=sys.stderr)
    sys.exit(1)
entry = (m.get("entry") or "index.html").lstrip("/")
import os
if not os.path.isfile(entry):
    print(f"ERROR: 入口文件不存在: {entry}", file=sys.stderr)
    sys.exit(1)
pid = (m.get("id") or os.path.basename(os.getcwd())).strip()
pid = re.sub(r"[^a-zA-Z0-9_-]", "-", pid)[:48] or "jycast-plugin"
print(pid)
PY
)"

OUT_ZIP="${PLUGIN_ID}.zip"
rm -f "$OUT_ZIP"

zip -r -9 "$OUT_ZIP" . \
  -x "*.zip" \
  -x "pack.sh" \
  -x "*.jyplugin.json" \
  -x "README.md" \
  -x ".DS_Store" \
  -x "*/.DS_Store" \
  -x "__MACOSX/*" \
  -x ".git/*" \
  -x "node_modules/*"

python3 - "$OUT_ZIP" <<'PY'
import sys, zipfile
zpath = sys.argv[1]
with zipfile.ZipFile(zpath, "r") as zf:
    infos = zf.infolist()
    if len(infos) > 500:
        print(f"❌ 文件条目过多：{len(infos)} > 500", file=sys.stderr)
        sys.exit(1)
    total = sum(i.file_size for i in infos)
    if total > 50 * 1024 * 1024:
        print(f"❌ 解压后体积超限：{total / 1024 / 1024:.2f} MB > 50 MB", file=sys.stderr)
        sys.exit(1)
    names = [i.filename for i in infos]
    if "manifest.json" not in names:
        print("❌ manifest.json 未位于 ZIP 根目录", file=sys.stderr)
        sys.exit(1)
    for n in names:
        if n.startswith("/") or ".." in n.split("/"):
            print(f"❌ 非法路径条目：{n}", file=sys.stderr)
            sys.exit(1)
    print(f"✅ 打包成功：{zpath}（{len(infos)} 个文件，解压 {total / 1024:.1f} KB）")
PY
