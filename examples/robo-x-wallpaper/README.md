# ROBO X Interactive HTML Wallpaper Example

本示例演示如何基于 WebGL / 2.5D 视差深度图与程序化 3D 几何构建可直接导入 **JY Cast「HTML 活壁纸」** 沙箱的交互式车机壁纸。

## 目录说明

- `build-25d.mjs`：将 `assets/robo_x_hero.webp` 与 `assets/robo_x_depth.webp` 打包为单文件自包含 `robo-x-25d-wallpaper.html`。
- `build.mjs` / `roboXGeometry.mjs` / `wallpaper-entry.mjs`：Three.js 程序化几何体与实时交互壁纸构建脚本。

## 构建示例 HTML

```bash
node build-25d.mjs
```

生成 `robo-x-25d-wallpaper.html` 后，在 JY Cast 手机端 **座舱 → 壁纸、交互特效与息屏相框 → HTML 活壁纸** 中导入即可在车机大屏全屏体验。
