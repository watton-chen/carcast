## 变更说明

<!-- 简述本次 PR 解决的问题、新增的功能或优化点 -->

- 关联 Issue：#

## 变更类型

- [ ] 新功能 (`feat`)
- [ ] 座舱插件 / 扩展共创 (`plugin`)
- [ ] 缺陷修复 (`fix`)
- [ ] 性能 / 动效优化 (`perf`)
- [ ] 文档 / 工程基建 (`docs` / `chore`)

## 验证检查清单

- [ ] 如修改了 `car-web/`，已运行 `pnpm test && pnpm build && pnpm sync` 并提交同步后的 `apps/android/app/src/main/assets/car-web/`
- [ ] 涉及车机 Web UI 改动时，已在 `2032×960` 分辨率下确认 **深色** 与 **浅色** 两种模式均无遮挡、无溢出、无底部白条冲突
- [ ] 严守 `/cast` 零黑屏合成红线（未给 `.cast-shell` / `<video>` 及其祖先增加 `contain` / `backdrop-filter` / 持久 `transform`）
- [ ] 未引入冗余大型依赖或破坏 `arm64-v8a` APK 体积与安全基线（未提交任何 `*.jks` 密钥）
- [ ] 涉及发版时已同步更新 `VERSION`、`car-web/package.json`、`auth.ts`、`build.gradle.kts`、`Models.kt` 与 `CHANGELOG.md`
- [ ] 若为座舱插件/扩展 PR，已符合 [docs/PLUGIN_DESIGN_SPEC.md](docs/PLUGIN_DESIGN_SPEC.md)（`2032×960` / `1564×666` 双视口、离线可用、零遥测、素材合规）

## 截图 / 日志佐证（可选）

<!-- 贴入 2032×960 车机或手机端对比截图，或脱敏诊断日志 -->
