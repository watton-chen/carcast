# JY Cast 官方插件与扩展总览

所有官方标杆插件、交互活壁纸与共创起步模板均收录于本目录。运行根目录一键脚本即可打包整理至本地 `plugins-pack/` 目录：

```bash
./scripts/pack-all-plugins.sh
```

| 插件 / 扩展 | 目录 | 形态 | 亮点简介 |
| :--- | :--- | :---: | :--- |
| **极越秘境塔罗 3.0** | [jiyue-tarot-plugin](jiyue-tarot-plugin/) | ZIP 离线插件 | 极越 3.0 秘境触光美学 · 全套 22 张大阿卡纳定制艺术牌面 · 60fps 扇形抽牌 · SIMO 解读 |
| **极越态势仪 Hyper** | [jiyue-telemetry-plugin](jiyue-telemetry-plugin/) | ZIP 离线插件 | ROBO X 4K 车模 · 50Hz 手机全传感（指南针/坡度/海拔/气压/G值）· 物理声浪引擎 |
| **极越圣诞奇境** | [jiyue-christmas-plugin](jiyue-christmas-plugin/) | ZIP 离线插件 | 极越全系五款车型雪境大片 · 驯鹿雪橇 · 冰霜擦屏 · 离线八音盒与炉火白噪 |
| **极越元旦星河 2027** | [jiyue-newyear-2027-plugin](jiyue-newyear-2027-plugin/) | ZIP 离线插件 | 2027 全系五车跨年大片 · 物理烟花盛典 · 东海灯塔与新年音乐盒 |
| **极越羊年新春 2027** | [jiyue-cny-2027-plugin](jiyue-cny-2027-plugin/) | ZIP 离线插件 | 2027 丁未羊年五车国潮大片 · 羊年上上签 · 孔明灯 · 五声古筝雅集 |
| **光场仪表（共创模板）** | [plugin-starter](plugin-starter/) | ZIP + JSON 模板 | 内置深浅双主题、PIN 透传、媒体联动与外链清单示例 |
| **ROBO X 交互活壁纸** | [robo-x-wallpaper](robo-x-wallpaper/) | HTML 活壁纸 | 3D 与 2.5D 双版本极越 ROBO X 实时交互桌面壁纸 |

## 零代码一起共创

想做自己的车机插件？直接将 **[skills/jycast-plugin-creator/SKILL.md](../skills/jycast-plugin-creator/SKILL.md)** 发给 AI 助手，用大白话描述你的想法即可生成可直接导入的离线插件包；进阶开发者也可参考完整规范 [docs/PLUGIN_DESIGN_SPEC.md](../docs/PLUGIN_DESIGN_SPEC.md)。
