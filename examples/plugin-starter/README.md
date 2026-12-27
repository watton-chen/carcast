# JY Cast 共创插件官方脚手架（Plugin Starter）

三步做出你的第一个车机座舱插件，无需安装 Android SDK 或 Xcode。

完整设计规范、API 清单与视觉红线请阅读 **[docs/PLUGIN_DESIGN_SPEC.md](../../docs/PLUGIN_DESIGN_SPEC.md)**。

---

## 目录说明

- `manifest.json`：离线 ZIP 插件元数据清单（名称、图标、配色、入口）
- `index.html`：已适配 `2032×960` / `1564×666` 双视口、深浅双色主题、PIN 码透传与媒体联动的示例页面
- `link-extension.jyplugin.json`：轻量网页/局域网服务（如 Home Assistant）清单扩展模板
- `pack.sh`：一键打包与合规自检脚本（自动排除无关文件并校验 50MB / 500 条目与安全路径）

---

## 快速上手（3 步）

1. **复制本目录**为你的插件目录（例如 `examples/my-car-weather/`）：
   - 修改 `manifest.json` 中的 `id`、`name`、`subtitle`、`color`、`icon`、`author`；
   - 在 `index.html` 中编写你的页面（所有资源请放本地并使用 `./` 相对路径，保持断网可用）。
2. **本地预览**：
   - 直接在浏览器打开 `index.html`，用开发者工具分别切换 **`2032×960`** 与 **`1564×666`** 视口核查深/浅色排版。
3. **一键打包并导入车机实测**：
   ```bash
   chmod +x pack.sh
   ./pack.sh
   ```
   将生成的 `<id>.zip` 发送到手机，在 **JY Cast → 座舱 → 扩展与插件 → 导入插件包** 即可立即在车机座舱打开体验。
