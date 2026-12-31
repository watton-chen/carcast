# JY Cast 座舱插件与扩展设计规范（Co-Creation Spec v1.0）

> 面向所有希望为 **JY Cast** 车机座舱共创插件、主题场景、智能家居面板与车机 Web 应用的开发者与设计师。
>
> **核心理念**：纯局域网 · 零云端依赖 · 开箱即用 · 60fps 触控优先 · 统一 ROBO OS 光场美学。

---

## 一、扩展形态总览（3 种标准交付形态）

JY Cast 座舱支持三种扩展交付形态，统一运行在车机浏览器内嵌无边框容器（或独立标签页）中，均无需修改 App 源码即可导入安装：

| 形态 | 文件后缀 | 适用场景 | 体积与条目上限 | 平台支持 |
| :--- | :--- | :--- | :--- | :--- |
| **清单扩展（Link Manifest）** | `.jyplugin.json` | 接入局域网服务（Home Assistant、NAS、车机自建面板）或在线 Web 应用 | 单 JSON 文件 | Android / iOS / HarmonyOS |
| **单文件离线插件** | `.html` | 轻量单页工具、氛围屏、小游戏、仪表盘（零外部依赖、断网可用） | ≤ 20 MB | Android / iOS / HarmonyOS |
| **完整离线插件包（推荐共创形态）** | `.zip` | 多资源富媒体应用、3D/Canvas 互动座舱、节日主题场景、多页应用 | 解压后 ≤ 50 MB，≤ 500 个文件 | Android（iOS 建议内联为单 HTML 或用清单） |

> 补充形态：若作品定位为「座舱桌面背景层」而非独立卡片应用，可作为 **HTML 交互活壁纸**（导入后挂载于 `/wp-html/`，需保持视觉克制、不遮挡时钟与 Dock）。

---

## 二、标准目录结构与 `manifest.json` 规范

### 2.1 ZIP 插件包目录规范

压缩时请**直接打包插件根目录内容**（确保 `manifest.json` 和 `index.html` 位于 ZIP 顶层，不要再多套一层父文件夹）：

```text
my-awesome-plugin/
├── manifest.json          # 必填：插件元数据清单
├── index.html             # 必填（或由 entry 指定）：入口页面
├── assets/                # 推荐：本地图片（WebP/AVIF）、音频、字体、图标
│   ├── cover-dark.webp
│   └── cover-light.webp
├── styles/                # 可选：样式文件
├── scripts/               # 可选：脚本文件（打包后需为纯静态 ES/JS）
└── README.md              # 共创提交必填：功能说明、预览图与开源协议
```

**打包安全红线（安装器强制校验）**：
- 禁止包含 `../` 路径穿越条目（触发 `Zip Slip` 安全拦截）。
- 禁止打包 `node_modules/`、`.git/`、`__MACOSX/`、`.DS_Store` 等无关目录。
- 所有资源路径必须使用**相对路径**（如 `./assets/bg.webp`），严禁写死绝对路径 `/assets/...`（因为插件挂载在 `/plugins/<pluginId>/` 子路径下）。

---

### 2.2 `manifest.json` 字段规范

#### A. 宿主核心字段（JY Cast 服务端直接解析）

```json
{
  "id": "jiyue-smart-home",
  "name": "极越智家",
  "subtitle": "车家互联 · 离家回家一键场景",
  "entry": "index.html",
  "openMode": "embed",
  "color": "#7d4cf6",
  "icon": "home"
}
```

| 字段 | 类型 | 必填 | 约束与说明 |
| :--- | :--- | :---: | :--- |
| `id` | `string` | 推荐 | 仅允许 `a-zA-Z0-9_-`，长度 `1~48`（建议使用 `作者/场景-名称` 短横线风格，如 `jiyue-cny-2027`）。 |
| `name` | `string` | **必填** | 座舱卡片主标题，最多 **32 字符**（建议 4~8 个汉字，简明直白）。兼容别名 `title`。 |
| `subtitle` | `string` | 推荐 | 卡片副标题，最多 **64 字符**（建议 10~18 个汉字，一句话说清价值）。 |
| `url` | `string` | `.jyplugin.json` 必填 | 仅清单扩展使用，必须以 `http://` 或 `https://` 开头；ZIP 插件包忽略此项。 |
| `entry` | `string` | 可选 | ZIP 插件入口文件相对路径，默认 `"index.html"`。 |
| `openMode` | `string` | 可选 | `"embed"`（默认，座舱内无边框保活浮层打开）或 `"tab"`（独立浏览器标签页，适合禁止 iframe 嵌入的外部站点）。 |
| `color` | `string` | 可选 | 卡片图标主题色，严格 6 位十六进制 `#RRGGBB`（如 `#7d4cf6`），非法值自动回落 `#6b21d9`。 |
| `icon` | `string` | 可选 | 从内置细线矢量图标库中选取（见 2.3 节），默认 `"puzzle"` / `"globe"`。 |

#### B. 共创扩展元数据（社区索引与审核使用，宿主自动兼容忽略）

为便于社区目录索引、版本升级与归属展示，提交至共创仓库时请在 `manifest.json` 中补充以下标准字段：

```json
{
  "version": "1.0.0",
  "author": "your-github-handle",
  "license": "MIT",
  "category": "cockpit-theme",
  "tags": ["极越", "氛围", "离线"],
  "minHostVersion": "2.4.0",
  "supportsLightMode": true,
  "offlineReady": true
}
```

推荐 `category` 枚举：
- `cockpit-theme`：主题座舱 / 节日奇境 / 3D 展厅
- `smart-home`：车家互联 / Home Assistant / 米家桥接
- `media-audio`：白噪音 / 氛围音乐 / 歌词 / 播客
- `drive-utility`：行程工具 / 充电规划 / 天气 / 时钟相框
- `passenger-fun`：副驾娱乐 / 互动小游戏 / 亲子面板

---

### 2.3 内置卡片图标枚举（`icon` 字段）

所有图标均采用统一 `24×24` 细线矢量规范，禁止使用 Emoji 充当图标。常用可选值：

- **通用与扩展**：`puzzle`、`sparkle`、`star`、`code`、`globe`、`compass`、`tune`、`shield`、`clock`、`camera`、`folder`
- **车机与设备**：`car`、`phone`、`portal`、`cast`、`home`、`building`
- **影音与氛围**：`music`、`musicDouble`、`musicWave`、`disc`、`film`、`media`、`headphones`、`radio`、`sun`、`moon`、`amoled`、`wallpaper`

---

## 三、运行环境、生命周期与宿主 API

### 3.1 挂载路径与生命周期（重要）

1. **挂载路径**：离线插件被解压至独立沙箱目录，通过同源路径提供访问：
   ```text
   /plugins/<pluginId>/<entry>?pin=<安全码>
   ```
2. **容器权限**：当 `openMode: "embed"` 时，插件运行在全屏无边框 `<iframe>` 中，默认授予：
   ```html
   allow="autoplay; fullscreen; encrypted-media"
   ```
3. **后台保活机制（Keep-Alive）**：
   - 用户点击悬浮控制栏的 **「座舱」** 按钮返回主页时，插件 `iframe` **不会被销毁**，仅切换为隐藏态（`display: none`），音频播放、WebSocket 连接和倒计时均保持运行。
   - 用户点击悬浮控制栏 **「✕」** 时，插件 `iframe` 被彻底销毁。
   - **开发建议**：监听 `document.visibilitychange` 或页面隐藏状态，在非音视频类插件隐藏时暂停重型 Canvas / WebGL 渲染循环（`requestAnimationFrame`），降低车机发热与 GPU 占用。

### 3.2 PIN 安全码透传

若用户开启了 JY Cast 局域网安全码，宿主打开插件时会自动在 URL 查询参数附上 `?pin=xxxx`。插件调用宿主同源 `/api/*` 接口时，请自动附带该参数或请求头：

```js
const pin = new URLSearchParams(location.search).get('pin') || '';

async function hostFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (pin) headers.set('X-CarCast-Pin', pin);
  const url = pin
    ? `${path}${path.includes('?') ? '&' : '?'}pin=${encodeURIComponent(pin)}`
    : path;
  return fetch(url, { ...options, headers });
}
```

### 3.3 官方 SDK 与宿主可用同源接口

离线插件与 JY Cast 车机端**天然同源**，可直接引入宿主托管的 SDK（`/carcast-sdk.js`）或安装 npm 包 `@watton-chen/carcast-sdk`（GitHub Packages）：

```html
<script src="/carcast-sdk.js"></script>
```

| 能力域 | HTTP 接口 | 说明 |
| :--- | :--- | :--- |
| 宿主信息 | `GET /api/info` | 获取版本号、主机机型、当前投屏/副屏/互联状态、自定义站点状态 |
| 座舱配置 | `GET /api/config` | 读取当前主题（`theme`：`dark`/`light`/`frosted`/`amoled`）、名称与组件列表 |
| 正在播放 | `GET /api/now-playing` | 获取手机当前播放曲目、歌手、播放状态（适合做歌词/氛围灯/黑胶唱片插件） |
| 手机传感遥测 | `GET /api/telemetry` | 按需读取手机全传感实时态势：指南针与磁场强度（`µT`）、陀螺仪偏航率（`°/s`）与转弯半径、气压计（`hPa`）与隧道压差、海拔与爬升、3D 姿态坡度/侧倾、4 向峰值 G 包络、Jerk 平顺分、Z 轴悬架波形与颠簸计数、环境光（`Lux`）隧道识别、舱温（`°C`）、0–60/0–100 弹射计时及可选 GPS / 按需 NVH 分贝（8 秒无请求自动休眠，v2.5.0+） |
| 姿态与传感配置 | `POST /api/telemetry/calibrate` / `options` / `reset-peaks` | 3D 摆放姿态（`flat`/`portrait`/`landscape`）水平归零、GPS 自动校准 QNH 气压、按需开关 NVH 分贝与弹射待命（`armLaunch`）、重置峰值记录 |
| 媒体控制 | `POST /api/media-control` | 播放/暂停、上一首、下一首、音量调节 |
| 本地媒体库 | `GET /api/media/roots` / `list` / `stream` | 读取用户授权的本地视频/无损音乐目录并进行 HTTP 206 Range 流式播放 |
| 一键导航 | `POST /api/apps/navigate` | 联动手机端地图 App 发起目的地导航（需手机端支持） |
| 3D 车模 | `GET /api/car-model.glb` | 若用户已导入自定义 `.glb` 车模，插件可直接复用 |
| 官方字体 | `GET /fonts/jidu-sans-*.otf` | 可直接引用官方四字重 `JiduSans`（Light / Regular / Medium / Bold），无需重复打包 |

> **原则**：插件不得调用未公开的内部投屏/信令控制接口；涉及写配置（`PUT /api/config`）的插件必须在 README 中明确声明并取得用户主动点击确认。

---

## 四、车机视觉与交互设计规范（ROBO OS 2.0 统一美学）

为保证社区共创插件进入座舱后浑然一体，请严格遵守以下视觉与人机交互标准。

### 4.1 目标分辨率与双态安全区（硬性要求）

极越等主流宽屏车机浏览器存在**两种核心视口形态**，插件必须在两者下均完整显示、无文字裁切、无横向溢出：

1. **全屏沉浸态：`2032 × 960`**（宽屏横比 ≈ `2.12:1`）
   - **底部原生手势白条安全区**：底部预留至少 **`56px ~ 64px`** 安全边距，核心按钮不可贴底放置。
2. **非全屏地址栏态：`1564 × 666`**（高度被浏览器地址栏压缩约 30%）
   - 页面必须支持流式弹性布局（`clamp()` / `flex` / `grid`），**严禁写死固定像素高度导致下方按钮出屏**。
3. **宿主悬浮控制栏避让区**：
   - `openMode: "embed"` 下，JY Cast 会在屏幕顶部居中（可拖拽）渲染半透明悬浮控制胶囊（「座舱 / 全屏 / 新窗 / 关闭」），**顶部中央建议保留 `72px` 呼吸区**，避免与插件主标题或高频按钮重叠。

### 4.2 色彩系统与双色主题适配

插件应至少完美支持 **曜夜深色（Dark）**，强烈建议同步支持 **冰透浅色（Light）**（可读取 `/api/config` 中的 `theme` 字段自动联动切换）：

| 语义角色 | 深色（曜夜光场） | 浅色（冰透凝霜） | 用途说明 |
| :--- | :--- | :--- | :--- |
| 品牌主色（极越紫） | `#7D4CF6`（亮 `#8E63FA` / 深 `#6A3BE8`） | `#6A3BE8` | 主行动按钮、激活态、焦点高亮 |
| 状态绿（智驾极光绿） | `#19D3A2` | `#0EA884` | 在线、连接成功、运行中状态点 |
| 画布背景 | `#07080D` | `#F4F5F9` | 页面底层画布 |
| 卡片表层 | `rgba(20, 22, 31, 0.90)` | `rgba(255, 255, 255, 0.86)` | 一级功能容器 |
| 细描边 | `rgba(255, 255, 255, 0.10)` | `rgba(15, 23, 42, 0.08)` | 玻璃质感边界 |
| 主文字 / 次文字 | `#F5F6FA` / `rgba(235, 238, 248, 0.66)` | `#111827` / `rgba(17, 24, 39, 0.62)` | 清晰层级，对比度 ≥ 4.5:1 |

**Android 12L+ 车机 WebView 浅色防强制反色红线**：
浅色主题页面必须在 `<head>` 与浅色根节点声明以下规则，否则车机系统「强制深色」会把页面错误反色：

```html
<meta name="color-scheme" content="light dark" />
```
```css
:root[data-theme="light"] {
  color-scheme: light only !important;
}
```

### 4.3 视觉设计红线与文案原则

1. **禁止过度卡片化**：禁止容器套容器、无意义的装饰角标、冗余英文小字和营销 Slogan。
2. **留白与呼吸感**：行车场景需「一瞥即懂」，同一屏核心信息焦点不超过 3 个；次级设置折叠进抽屉或弹窗按需展开。
3. **说人话，删掉 30% 废话**：
   - 一句话只表达一个意思；禁止工程师术语、PRD 腔和内部架构词（如「WebSocket 通道已就绪」→ 改为「已连接」）。
   - 后台工作保持无感，用户操作后必须在 `100ms` 内看到清晰视觉反馈。
4. **中英混排防断词**：禁止使用 `word-break: break-all`（会把 `Wi-Fi`、`HTML` 拆断），统一使用 `overflow-wrap: anywhere`。

### 4.4 车机触控与 60fps 性能红线

车机浏览器的 GPU 算力远弱于桌面 PC，必须遵守以下性能规范：

| 检查项 | 规范要求 | 原因 |
| :--- | :--- | :--- |
| **最小触控热区** | 核心交互按钮 ≥ **`48×48px`**（行车高频按钮 ≥ `56px`），按钮间距 ≥ `10px` | 适配车内盲操与颠簸手指点击，禁止依赖 `:hover` 才能看到的功能 |
| **零 `box-shadow` 动画** | 严禁在 `transition` / `@keyframes` 中动画化 `box-shadow`、`width`、`top` | 车机 WebView 会逐帧触发软件重绘掉帧，仅允许 GPU 合成属性 `transform` / `opacity` |
| **克制 `backdrop-filter`** | 静态卡片尽量用高质半透明背景替代大面积高斯模糊；动画画布/视频层**严禁**叠加 `backdrop-filter` | 避免低端车机芯片帧率腰斩至 15fps |
| **拖拽与手势优化** | `pointerdown` 缓存 `getBoundingClientRect()`，使用 `requestAnimationFrame` 合并写入 `transform` | 保证 60fps 丝滑跟手、零布局抖动 |
| **离线零外链** | 离线插件（`.zip`/`.html`）禁止依赖 Google Fonts、jsdelivr、unpkg 等公网 CDN | 车机连接手机纯局域网热点或进地库无网时必须 100% 正常渲染 |
| **图片与音频压缩** | 图片统一使用 **WebP / AVIF**（单张背景 ≤ 600KB），总包体积尽量控制在 **10MB 以内** | 手机局域网秒开，节省存储空间 |

---

## 五、安全与隐私红线（一票否决项）

JY Cast 坚持 **100% 本地局域网、零数据外传** 原则，社区共创插件必须满足：

1. **零遥测与追踪**：严禁嵌入第三方统计 SDK（GA、友盟、百度统计等）、广告脚本或隐蔽上报用户位置/车架号/设备信息。
2. **凭据本地化**：如插件需要用户填入第三方 Token（例如 Home Assistant Long-Lived Token），仅允许存在浏览器 `localStorage` 中，**禁止硬编码明文密钥**，并在界面提供「清除凭据」按钮。
3. **无外部未声明网络请求**：离线插件默认应 0 外网请求；若为联网类扩展（如天气、电台、智能家居），必须在 `README.md` 明确列出所有目标域名与用途。
4. **合法版权素材**：图片、字体、音频、3D 模型须为原创、AI 生成或合规开源授权（注明 License），禁止盗用未授权商业版权资源。

---

## 六、最小可运行共创模板

### 模板 A：清单扩展（`.jyplugin.json`）

适用于将 Home Assistant、NAS 音乐、自建仪表盘一键接入 JY Cast 座舱：

```json
{
  "id": "home-assistant-car",
  "name": "智能家居",
  "subtitle": "车家互联 · 空调灯光一键控制",
  "url": "http://192.168.1.10:8123/lovelace/car",
  "openMode": "embed",
  "color": "#19d3a2",
  "icon": "home"
}
```

### 模板 B：离线 Web 插件（`manifest.json` + `index.html`）

`manifest.json`：
```json
{
  "id": "demo-ambient-clock",
  "name": "光场时钟",
  "subtitle": "极简车机氛围时钟与媒体联动",
  "entry": "index.html",
  "openMode": "embed",
  "color": "#7d4cf6",
  "icon": "clock",
  "version": "1.0.0",
  "author": "your-name",
  "license": "MIT",
  "category": "drive-utility",
  "supportsLightMode": true,
  "offlineReady": true
}
```

`index.html`（内置双色主题联动、安全码透传、`JiduSans` 字体与安全区适配）：
```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="color-scheme" content="light dark" />
  <title>光场时钟 · JY Cast Plugin</title>
  <style>
    @font-face {
      font-family: 'JiduSans';
      src: url('/fonts/jidu-sans-medium.otf') format('opentype');
      font-weight: 500;
      font-display: swap;
    }
    :root {
      color-scheme: dark only;
      --bg: #07080d;
      --surface: rgba(20, 22, 31, 0.90);
      --border: rgba(255, 255, 255, 0.10);
      --text: #f5f6fa;
      --sub: rgba(235, 238, 248, 0.66);
      --accent: #7d4cf6;
    }
    :root[data-theme="light"] {
      color-scheme: light only !important;
      --bg: #f4f5f9;
      --surface: rgba(255, 255, 255, 0.88);
      --border: rgba(15, 23, 42, 0.08);
      --text: #111827;
      --sub: rgba(17, 24, 39, 0.62);
      --accent: #6a3be8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: var(--bg); color: var(--text);
      font-family: 'JiduSans', -apple-system, BlinkMacSystemFont, sans-serif;
      overflow-wrap: anywhere;
      user-select: none; -webkit-tap-highlight-color: transparent;
    }
    .stage {
      height: 100%; width: 100%;
      padding: 76px 32px 64px; /* 预留顶部浮条与底部车机手势白条安全区 */
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px;
    }
    .clock { font-size: clamp(64px, 12vw, 136px); font-weight: 500; letter-spacing: -0.03em; }
    .now-playing {
      min-height: 52px; padding: 12px 24px; border-radius: 999px;
      background: var(--surface); border: 1px solid var(--border);
      color: var(--sub); font-size: 16px; display: flex; align-items: center; gap: 10px;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
  </style>
</head>
<body>
  <main class="stage">
    <div class="clock" id="clock">--:--</div>
    <div class="now-playing"><span class="dot"></span><span id="track">未在播放</span></div>
  </main>
  <script>
    const pin = new URLSearchParams(location.search).get('pin') || '';
    const hostFetch = (p) => fetch(pin ? `${p}${p.includes('?') ? '&' : '?'}pin=${encodeURIComponent(pin)}` : p);

    function tick() {
      const d = new Date();
      document.getElementById('clock').textContent =
        `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    async function syncHost() {
      try {
        const cfg = await (await hostFetch('/api/config')).json();
        document.documentElement.dataset.theme = cfg.theme === 'light' ? 'light' : 'dark';
      } catch {}
      try {
        const np = await (await hostFetch('/api/now-playing')).json();
        if (np && np.title) {
          document.getElementById('track').textContent = np.artist ? `${np.title} · ${np.artist}` : np.title;
        }
      } catch {}
    }
    tick();
    syncHost();
    setInterval(tick, 1000);
    setInterval(syncHost, 5000);
  </script>
</body>
</html>
```

---

## 七、共创提交流程与验收清单（PR Checklist）

欢迎在仓库 `examples/<your-plugin-id>/` 目录下提交你的作品，或在 GitHub Discussions / Releases 分享安装包；非程序员车主可直接将 **[skills/jycast-plugin-creator/SKILL.md](../skills/jycast-plugin-creator/SKILL.md)** 发给 AI 助手零代码共创。参考官方标杆插件：
- `examples/jiyue-tarot-plugin/`（极越 3.0 秘境塔罗：22 张大阿卡纳定制牌面、零 `preserve-3d` 两段式 3D 翻牌、SIMO 解读）
- `examples/jiyue-telemetry-plugin/`（极越态势仪 Hyper：ROBO X 4K 车模、50Hz 手机全传感、物理声浪）
- `examples/jiyue-christmas-plugin/`
- `examples/jiyue-newyear-2027-plugin/`
- `examples/jiyue-cny-2027-plugin/`

### 提交前自检清单
- [ ] **目录规范**：`manifest.json` 与 `index.html` 位于 ZIP 根层级，无多余外层目录、无 `../` 路径穿越、总解压体积 ≤ 50MB。
- [ ] **离线可用**：断网环境下所有字体、图标、图片与脚本 100% 正常加载，无公网 CDN 报错。
- [ ] **双视口验证**：在 `2032×960`（全屏）与 `1564×666`（非全屏）两种分辨率下界面无截断、无溢出，且主动避开底部 60px 原生手势区与顶部悬浮控制胶囊。
- [ ] **双色主题验证**：在深色（曜夜光场）与浅色（冰透凝霜）下均具备良好对比度，浅色已配置防强制反色声明。
- [ ] **触控与性能**：所有可点元素 ≥ `48×48px`，无 `box-shadow` 过渡动画，切后台隐藏后自动暂停重渲染。
- [ ] **安全隐私**：零遥测上报、零硬编码密钥、所有素材版权合规。
- [ ] **提交附件**：PR 中附带插件说明 `README.md` 及 `2032×960` 深/浅色实机或浏览器预览截图。
