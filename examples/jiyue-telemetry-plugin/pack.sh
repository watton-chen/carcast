#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

OUT_ZIP="jiyue-telemetry-hyper-v3.zip"
rm -f "$OUT_ZIP" jiyue-telemetry-pro.zip jiyue-telemetry.zip

zip -r -9 "$OUT_ZIP" manifest.json index.html assets/ \
  -x "*.DS_Store" "*/.DS_Store" "__MACOSX/*"

python3 - "$OUT_ZIP" <<'PY'
import sys, zipfile
zpath = sys.argv[1]
with zipfile.ZipFile(zpath, "r") as zf:
    infos = zf.infolist()
    total = sum(i.file_size for i in infos)
    print(f"✅ 打包成功：{zpath}（{len(infos)} 个文件，解压 {total / 1024:.1f} KB）")
PY
