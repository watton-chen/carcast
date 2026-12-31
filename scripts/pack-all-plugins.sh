#!/usr/bin/env bash
# 一键打包并整理 JY Cast 全部已开发插件、活壁纸与共创 Skill 到统一目录 plugins-pack/
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT_DIR="${1:-$REPO_ROOT/plugins-pack}"
ZIP_DIR="$OUT_DIR/01-可直接导入的离线插件包"
WP_DIR="$OUT_DIR/02-交互活壁纸"
SKILL_DIR="$OUT_DIR/03-共创插件Skill规范/jycast-plugin-creator"
MANUAL_DIR="$OUT_DIR/04-JYCast全功能图解说明书"

mkdir -p "$ZIP_DIR" "$WP_DIR" "$SKILL_DIR" "$MANUAL_DIR"
rm -f "$ZIP_DIR"/*.zip "$ZIP_DIR"/*.jyplugin.json

pack_plugin() {
  local src_dir="$1"
  local out_zip="$2"
  shift 2
  (
    cd "$src_dir"
    zip -r -9 -q "$out_zip" "$@" -x "*.DS_Store" "*/.DS_Store" "__MACOSX/*"
  )
}

echo "📦 正在打包 JY Cast 全系离线插件..."
pack_plugin "$REPO_ROOT/examples/jiyue-tarot-plugin"         "$ZIP_DIR/01-极越秘境塔罗-v3.0.1.zip"          manifest.json index.html styles.css tarot-data.js app.js assets/
pack_plugin "$REPO_ROOT/examples/jiyue-telemetry-plugin"     "$ZIP_DIR/02-极越态势仪Hyper-v5.6.0.zip"       manifest.json index.html assets/
pack_plugin "$REPO_ROOT/examples/jiyue-christmas-plugin"     "$ZIP_DIR/03-极越圣诞奇境-全系五车.zip"         manifest.json index.html styles.css app.js assets/
pack_plugin "$REPO_ROOT/examples/jiyue-newyear-2027-plugin"  "$ZIP_DIR/04-极越元旦星河-2027全系五车.zip"     manifest.json index.html styles.css app.js assets/
pack_plugin "$REPO_ROOT/examples/jiyue-cny-2027-plugin"      "$ZIP_DIR/05-极越羊年新春-2027丁未五车.zip"     manifest.json index.html styles.css app.js assets/
pack_plugin "$REPO_ROOT/examples/plugin-starter"             "$ZIP_DIR/06-共创起步模板-光场仪表.zip"         manifest.json index.html

cp "$REPO_ROOT/examples/plugin-starter/link-extension.jyplugin.json" "$ZIP_DIR/07-外部站点快捷扩展模板.jyplugin.json"
cp "$REPO_ROOT/examples/robo-x-wallpaper/robo-x-live-wallpaper.html" "$WP_DIR/"
cp "$REPO_ROOT/examples/robo-x-wallpaper/robo-x-25d-wallpaper.html"  "$WP_DIR/"
cp "$REPO_ROOT/skills/jycast-plugin-creator/SKILL.md"                "$SKILL_DIR/SKILL.md"

if [ -d "$REPO_ROOT/docs/manual" ]; then
  cp "$REPO_ROOT/docs/manual"/*.png "$MANUAL_DIR/" 2>/dev/null || true
fi

cat > "$OUT_DIR/README.md" <<'EOF'
# JY Cast 全系插件典藏合集与共创工具箱

本目录汇总了 JY Cast 全部已开发的离线座舱插件、交互活壁纸、普通人零代码共创 Skill 以及高清图解说明书。

## 目录一览

1. **`01-可直接导入的离线插件包/`**（手机端「座舱 → 离线插件 → 导入 ZIP / JSON」）
   - `01-极越秘境塔罗-v3.0.1.zip`：极越 3.0 秘境触光塔罗 · 22 张大阿卡纳定制艺术牌面 · 60fps 扇形抽牌与 SIMO 解读
   - `02-极越态势仪Hyper-v5.6.0.zip`：ROBO X 4K 车模 · 手机 50Hz 全传感指南针/坡度/海拔/G值 · 物理声浪引擎
   - `03-极越圣诞奇境-全系五车.zip`：极越全系五款车型圣诞大片 · 驯鹿雪橇 · 冰霜擦屏 · 八音盒与炉火白噪
   - `04-极越元旦星河-2027全系五车.zip`：2027 元旦全系五车大片 · 跨年烟花盛典 · 东海灯塔与新年音乐盒
   - `05-极越羊年新春-2027丁未五车.zip`：2027 丁未羊年全系五车国潮大片 · 羊年上上签 · 孔明灯 · 五声古筝雅集
   - `06-共创起步模板-光场仪表.zip`：极简双主题时钟与媒体联动起步模板
   - `07-外部站点快捷扩展模板.jyplugin.json`：一键接入 Home Assistant / NAS / 自建面板的清单模板
2. **`02-交互活壁纸/`**（手机端「座舱 → 壁纸 → 导入 HTML 活壁纸」）
   - `robo-x-live-wallpaper.html`：ROBO X 3D 实时交互活壁纸
   - `robo-x-25d-wallpaper.html`：ROBO X 2.5D 轻量流畅活壁纸
3. **`03-共创插件Skill规范/jycast-plugin-creator/SKILL.md`**
   - 普通人也能看懂的共创规范，直接发给 AI 助手并说出想法，即可自动生成符合极越车机标准的离线插件包。
4. **`04-JYCast全功能图解说明书/`**
   - `JYCast-v2.7.3-全功能一图说明书.png`：一图看懂高清长图（2160×6844，含全新奇境像素 3D 主题，推荐直接发车友群/微信保存）
   - `01`～`05` 分页版高清画报（PNG，适合小红书/朋友圈多图轮播）
EOF

# 严格按 PluginStore.kt 规则全量校验每个 ZIP
python3 - "$ZIP_DIR" <<'PY'
import sys, zipfile, json, re
from pathlib import Path

zdir = Path(sys.argv[1])
for zp in sorted(zdir.glob('*.zip')):
    with zipfile.ZipFile(zp) as z:
        infos = z.infolist()
        names = [i.filename for i in infos]
        assert len(infos) <= 500, f'{zp.name}: too many entries'
        uncomp = sum(i.file_size for i in infos)
        assert uncomp <= 50 * 1024 * 1024, f'{zp.name}: exceeds 50MB'
        for n in names:
            assert not n.startswith('/') and '..' not in n.split('/'), f'{zp.name}: zip slip {n}'
        m = json.loads(z.read('manifest.json').decode('utf-8'))
        for k in ('id', 'name', 'entry'):
            assert m.get(k), f'{zp.name}: missing {k}'
        assert m['entry'] in names, f'{zp.name}: entry missing'
        if m.get('color'):
            assert re.match(r'^#[0-9a-fA-F]{6}$', m['color']), f'{zp.name}: bad color'
        print(f'  ✅ {zp.name:36s} | {len(infos):2d} files | {zp.stat().st_size/1024:7.1f} KB | id={m["id"]}')
PY

echo "🎉 全部整理完毕：$OUT_DIR"
