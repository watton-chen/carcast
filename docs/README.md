# JY Cast `1.0` 分支文档索引

本目录存放 **`1.0` 稳定维护线（v1.9.x）** 的已定稿设计文档与发布清单，随 Git 分支独立演化，与 `v2.0` 分支完全隔离。

## 多分支文档管理规范
- **过程稿 / 审批草案 / 调试截图**：保留在对应 Antigravity 对话的 Artifacts 目录，不提交进仓库；
- **已拍板设计方案 / 架构规范**：按版本号前缀归档到本分支 `docs/plans/v1.x-*.md`，随代码一起提交，确保任何新对话打开 `/Users/watton/.gemini/antigravity/scratch/carcast-1.0` 都能直接获取完整上下文。

## 已归档设计文档
- [v1.5-web-first-cockpit-plan.md](./plans/v1.5-web-first-cockpit-plan.md) — Web-First 车机座舱主屏与原生应用直达架构
- [v1.6-theme-ltpo-plan.md](./plans/v1.6-theme-ltpo-plan.md) — 三主题（深色 / 浅色 / 纯黑 LTPO OLED）同步与防烧屏规范
- [v1.8-perf-motion-edge-plan.md](./plans/v1.8-perf-motion-edge-plan.md) — 60fps 性能、动效与边缘柔化优化方案
- [v1.8.5-android-only-album-fix-plan.md](./plans/v1.8.5-android-only-album-fix-plan.md) — 纯 Android 化与多选壁纸图集升级
- [v1.9-super-cast-phase1-plan.md](./plans/v1.9-super-cast-phase1-plan.md) — v1.9.0 超强投屏底座（3 层 IDR 自愈、4:1 ADPCM、零黑边、ES5 `/compat`）
- [STORE_SUBMISSION_CHECKLIST.md](./STORE_SUBMISSION_CHECKLIST.md) — 应用商店上架合规检查清单
