---
name: jycast-plugin-creator
description: '共创并开发 JY Cast 车机座舱离线插件（.zip / .html / .jyplugin.json）的傻瓜级设计与开发指南。每当用户想要为 JY Cast、极越车机或智能座舱制作新插件、氛围屏、主题展厅、互动小游戏、仪表盘、车家互联面板、交互活壁纸，或想打包/修复/升级车机 Web 插件时，务必立即加载并遵循本技能。'
version: 1.0.0
---

# JY Cast 车机插件共创指南（普通人也能和 AI 一起做）

> **哪怕你一行代码都不会写，也能做出专属于自己爱车的座舱插件。**
>
> 只要把这份文件（`SKILL.md`）发给你常用的 AI 助手（Antigravity、Claude、ChatGPT、Cursor 等），再用大白话告诉它你想要什么，AI 就会严格按极越车机的屏幕尺寸、流畅度与安全规范，直接给你做好一个**能直接导入 JY Cast 的离线安装包（`.zip` 或 `.html`）**。

---

## 第一部分：给车友看的 3 分钟上手指南（零代码）

### 1. 插件能帮你给车机加什么？
JY Cast 插件本质上是一个**运行在车机浏览器里的离线小应用**，断网进地库也能秒开，支持声音、动画、触控、甚至联动手机的指南针/坡度/音乐播放状态：
- **节日与主题展厅**：圣诞雪景、新年烟花、新春祈福、极越五车实景相框
- **情绪与互动彩蛋**：塔罗牌占卜、露营白噪音与篝火、冥想呼吸引导、副驾解闷小游戏
- **实用行车工具**：越野坡度/海拔/G 值态势仪、极简黑胶歌词时钟、纪念日倒计时
- **车家互联与自定义站点**：一键接入家里的 Home Assistant、NAS 音乐库或常用网页

### 2. 三步让 AI 帮你做出专属插件
1. **把本 Skill 文件发给 AI**（或者放在项目里让 AI 读取）。
2. **用大白话告诉 AI 你想要什么**（不用管技术细节，直接说场景和风格即可）。
3. **拿到 AI 打包好的 `.zip`（或 `.html`）文件**，在手机上打开 **JY Cast → 座舱 → 离线插件 → 导入**，车机座舱立刻出现你的专属图标！

### 3. 直接照抄就能用的 5 句「万能许愿词」
- **露营氛围**：「按 jycast-plugin-creator 规范，帮我做一个『森林雨夜露营』离线插件，有可点击切换的雨声/篝火/虫鸣白噪音、黑夜与清晨双模式、一个极简大时钟，帮我打成 ZIP。」
- **副驾黑胶台**：「按 jycast-plugin-creator 规范，帮我做一个『极简黑胶唱片机』离线插件，自动同步 JY Cast 手机正在放的歌名和歌手，支持点屏切歌和暂停，风格要极越星河紫+瓷白双主题。」
- **纪念日相框**：「按 jycast-plugin-creator 规范，帮我做一个『我们的纪念日』离线插件，能显示在一起的天数倒计时、支持导入 3 张照片轮播，还可以自己改祝福语，打包成 ZIP。」
- **宝宝哄睡屏**：「按 jycast-plugin-creator 规范，帮我做一个给后排小朋友看的『星空晚安故事屏』，点星星会发光并响起柔和八音盒音符，画面柔和不刺眼，打成离线插件包。」
- **接入家里智能家居**：「按 jycast-plugin-creator 规范，帮我生成一个 `.jyplugin.json` 清单，把我家的 Home Assistant 地址 `http://192.168.1.10:8123` 接到 JY Cast 座舱，图标用房子。」

---

## 第二部分：给 AI 助手执行的制作规范与车机避坑铁律

当用户请求制作或修改 JY Cast 插件时，AI **必须严格执行**以下所有规范，确保产出的插件在极越车机浏览器上一次点亮、60fps 丝滑、零黑屏、零遮挡。

### 1. 选择最合适的交付形态

| 形态 | 文件后缀 | 适用场景 | 体积与条目红线 |
| :--- | :--- | :--- | :--- |
| **完整离线插件包（最推荐）** | `.zip` | 包含图片/音频/多脚本的富交互插件 | 解压后 ≤ **50 MB**，条目 ≤ **500**（推荐控制在 10 MB 内） |
| **单文件离线插件** | `.html` | 轻量纯代码工具、小游戏、仪表、时钟 | ≤ **20 MB**（Android/iOS 全兼容） |
| **网址清单扩展** | `.jyplugin.json` | 接入局域网服务（Home Assistant/NAS）或外部网页 | 单个 JSON 文件，`url` 必须 `http://` 或 `https://` 开头 |

### 2. 标准目录结构与 `manifest.json` 规范

打包 `.zip` 时**必须将 `manifest.json` 和 `index.html` 直接放在压缩包顶层**（禁止再多套一层父文件夹，禁止打包 `.DS_Store`、`__MACOSX`、`node_modules`、`.git`）：

```text
my-plugin/
├── manifest.json     # 必填：插件元数据
├── index.html        # 必填：入口页面
├── styles.css        # 推荐：样式表
├── app.js            # 推荐：逻辑脚本
├── assets/           # 可选：本地图片/音频（全部用 ./assets/ 相对路径）
└── pack.sh           # 推荐：一键打包脚本
```

`manifest.json` 规范示例：
```json
{
  "id": "jiyue-camping-rain",
  "name": "森林雨夜",
  "subtitle": "露营白噪音与极简时钟座舱",
  "entry": "index.html",
  "openMode": "embed",
  "color": "#7d4cf6",
  "icon": "sparkle",
  "version": "1.0.0",
  "author": "your-name",
  "license": "MIT",
  "category": "cockpit-theme",
  "tags": ["极越", "露营", "离线"],
  "minHostVersion": "2.5.1",
  "supportsLightMode": true,
  "offlineReady": true
}
```

- `id`：仅允许 `a-zA-Z0-9_-`，长度 `1~48`。
- `name`：座舱图标标题，**2~8 个汉字最佳**（上限 32 字符）。
- `subtitle`：一句话说明用途（上限 64 字符），**说人话、别写技术黑话**。
- `color`：严格 `#RRGGBB` 6 位十六进制颜色。
- `openMode`：默认 `"embed"`（座舱内无边框保活浮层）；仅当外链站点禁止 iframe 嵌入时设为 `"tab"`。
- `icon` 可选内置矢量图标名（禁止使用 Emoji）：
  `sparkle` / `puzzle` / `star` / `compass` / `clock` / `music` / `musicWave` / `disc` / `film` / `headphones` / `radio` / `home` / `car` / `sun` / `moon` / `wallpaper` / `globe` / `camera` / `shield` / `tune` / `code` / `folder`

### 3. 极越 ROBO OS 3.0 视觉与交互统一语言

- **官方字体**：直接声明宿主提供的极越官方 `JiduSans`（离线回退系统无衬线，无需重复打包大字体文件）：
  ```css
  @font-face {
    font-family: 'JiduSans';
    src: url('/fonts/jidu-sans-regular.otf') format('opentype');
    font-weight: 400; font-display: swap;
  }
  @font-face {
    font-family: 'JiduSans';
    src: url('/fonts/jidu-sans-medium.otf') format('opentype');
    font-weight: 500; font-display: swap;
  }
  @font-face {
    font-family: 'JiduSans';
    src: url('/fonts/jidu-sans-bold.otf') format('opentype');
    font-weight: 700; font-display: swap;
  }
  ```
- **统一色板（60-30-10 光学克制）**：
  - **暗夜模式（默认）**：底布 `#07080D`，卡片 `rgba(20, 22, 31, 0.90)`，细边框 `rgba(255,255,255,0.10)`，主字 `#F5F6FA`，品牌星河紫 `#7D4CF6`（渐变 `#8E63FA → #6A3BE8`），状态极光绿 `#19D3A2`。
  - **瓷白浅色模式**：底布 `#F4F5F9`，卡片 `rgba(255, 255, 255, 0.94)`，主字 `#111318`，品牌紫 `#704AE9`。
- **产品文案原则**：去噪留白，禁止无意义装饰小字和英文营销口号；一句话只说一件事，能删 30% 字就删掉。

### 4. 必须死守的 7 条极越车机实机避坑红线

1. **双视口与原生手势区避让**：
   - 必须同时适配 **全屏 `2032×960`** 与 **非全屏 `1564×666`**（用 `@media (max-height: 740px)` 自动压缩高度与字号，零溢出、零裁切）。
   - 底部必须留出 **`56px ~ 64px`** 安全区，避让极越车机原生底部白条；顶部中央建议留出 **`72px`** 避让 JY Cast 悬浮胶囊。
2. **Android 12L+ 车机浅色防反色红线**：
   - `<head>` 必写 `<meta name="color-scheme" content="light dark" />`；
   - 浅色根节点必写 `color-scheme: light only !important;`，并确保选中态 `.active` 有独立高权重样式不被浅色底规则覆盖。
3. **禁止脆弱的 3D `preserve-3d` + `backface-visibility` 翻牌**：
   - 实机验证发现：极越车机 Android WebView GPU 在 `transform-style: preserve-3d` + `backface-visibility: hidden` + `overflow: hidden` + 圆角组合下，会把 `180°` 翻转后的 `<img>` 纹理直接裁掉导致牌面全黑！
   - **正确做法**：用 **两段式透视翻转**（`rotateY(0 → 88deg)` → 切换 `display: none/block` 换面 → `rotateY(-88deg → 0)`），翻转完成后目标面保持平面 `0deg` 原生渲染。
4. **60fps 车机浏览器性能红线**：
   - 严禁在 `transition` / `@keyframes` 中动画化 `box-shadow`（会触发逐帧软件重绘卡顿），只允许 `transform` / `opacity`；
   - 严禁把大面积 `backdrop-filter: blur()` 盖在实时 Canvas / 视频上；
   - 拖拽手势必须在 `pointerdown` 缓存 `getBoundingClientRect()`，用 `requestAnimationFrame` 合批更新 `transform`；
   - 监听 `document.visibilitychange`，页面切后台隐藏时立即暂停 `requestAnimationFrame` 和音频。
5. **100% 离线零外链 + PIN 安全码透传**：
   - 离线插件严禁引用 Google Fonts、jsDelivr、unpkg 等任何公网链接；
   - 全部本地资源必须使用**相对路径**（`./assets/...`），并通过辅助函数透传 URL 中的 `?pin=xxxx` 参数（防止用户开启局域网 PIN 安全码后图片/接口返回 401）；
   - 图片优先使用高兼容性压缩 **JPEG**（`quality=85`）或 **WebP**，单图控制在 `50–250 KB`。
6. **车机触控与排版卫生**：
   - 核心按钮热区 ≥ `48×48px`，不依赖 `:hover` 才能触发操作；
   - 中英混排严禁 `word-break: break-all`（会把英文词劈断），统一用 `overflow-wrap: anywhere`。
7. **隐私与安全零妥协**：
   - 零统计 SDK、零数据外传、零硬编码密钥；需用户填写的第三方 Token 仅存 `localStorage` 并提供一键清除。

### 5. JY Cast 宿主免费能力速查（同源直调）

所有离线插件与车机端天然同源，带上 `?pin=` 即可直接调用：

```js
const pin = new URLSearchParams(location.search).get('pin') || '';
const withPin = (p) => (pin ? `${p}${p.includes('?') ? '&' : '?'}pin=${encodeURIComponent(pin)}` : p);
```

| 你想实现的效果 | 调用接口 | 返回 / 用途 |
| :--- | :--- | :--- |
| 自动跟随车机明暗主题 | `GET /api/config` | 读取 `theme`（`dark` / `light` / `frosted` / `amoled`） |
| 联动手机正在播放的歌 | `GET /api/now-playing` | 歌名 `title`、歌手 `artist`、播放状态 `playing` |
| 在插件里直接切歌/暂停 | `POST /api/media-control` | `{ action: "toggle" \| "next" \| "prev" }` |
| 读取车内/手机实时传感 | `GET /api/telemetry` | 指南针、气压、海拔、坡度/侧倾、4 向 G 值、环境光、车速（按需唤醒，8s 自动休眠） |
| 复用用户自己的 3D 车模 | `GET /api/car-model.glb` | 用户导入的自定义 `.glb` 车辆模型 |

### 6. 交付前 8 步自动体检清单（AI 必做）

每次生成或修改完插件后，AI 必须自动完成以下校验再把 ZIP 交给用户：
1. `node --check` 检查所有 `.js` 语法零报错；
2. 确认无任何公网 CDN URL、无 `preserve-3d` 翻图、无 `box-shadow` 过渡动画、浅色模式已写 `color-scheme: light only !important`；
3. 启动本地静态服务，在 **`2032×960`（全屏）** 与 **`1564×666`（非全屏）** 下分别验证 **深色 + 浅色** 视觉截图，确认控制台 0 JS 报错、全部资源 `200 OK`、无截断无遮挡；
4. 用 `zip -r` 打包，确保 `manifest.json` 和 `index.html` 在压缩包根目录，校验无 Zip Slip、条目 ≤ 500、体积 ≤ 50 MB；
5. 清楚告知用户 ZIP 路径、功能亮点与导入步骤（在 JY Cast 手机端「座舱 → 离线插件 → 导入 ZIP」）。
