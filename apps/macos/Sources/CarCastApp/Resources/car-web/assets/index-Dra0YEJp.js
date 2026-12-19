(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))s(i);new MutationObserver(i=>{for(const n of i)if(n.type==="childList")for(const l of n.addedNodes)l.tagName==="LINK"&&l.rel==="modulepreload"&&s(l)}).observe(document,{childList:!0,subtree:!0});function e(i){const n={};return i.integrity&&(n.integrity=i.integrity),i.referrerPolicy&&(n.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?n.credentials="include":i.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function s(i){if(i.ep)return;i.ep=!0;const n=e(i);fetch(i.href,n)}})();const j=[{id:"soda_music",title:"汽水音乐",subtitle:"优先直连车载版 · 支持官网下载车载 APK",url:"https://music.douyin.com/qishui",icon:"🥤",color:"#00c896",tag:"着重支持",embeddable:!1,isSoda:!0},{id:"netease_web",title:"网易云音乐网页版",subtitle:"music.163.com · 底部完整播控条 · 支持内嵌",url:"https://music.163.com/",icon:"🎵",color:"#e11d48",tag:"网页直放",embeddable:!0},{id:"qqmusic_web",title:"QQ音乐网页版",subtitle:"y.qq.com · 歌单与新歌 · 扫码同步曲库",url:"https://y.qq.com/",icon:"💚",color:"#16a34a",tag:"网页直放",embeddable:!0},{id:"kugou_web",title:"酷狗音乐网页版",subtitle:"www.kugou.com · 浏览器全屏打开",url:"https://www.kugou.com/",icon:"🎧",color:"#0284c7",tag:"网页版",embeddable:!1},{id:"ximalaya_web",title:"喜马拉雅网页版",subtitle:"www.ximalaya.com · 听书播客广播",url:"https://www.ximalaya.com/",icon:"🎙️",color:"#ea580c",tag:"听书电台",embeddable:!1}],vt="jycast_pinned_apps_v1",gt="jycast_launch_mode_v1",ft="jycast_nav_shortcuts_v1";function bt(){try{const a=localStorage.getItem(vt);if(a){const t=JSON.parse(a);if(Array.isArray(t))return new Set(t.filter(e=>typeof e=="string"))}}catch{}return new Set}function yt(a){try{localStorage.setItem(vt,JSON.stringify(Array.from(a)))}catch{}}function Lt(){try{const a=localStorage.getItem(gt);if(a==="auto"||a==="fullscreen"||a==="freeform")return a}catch{}return"fullscreen"}function Tt(a){try{localStorage.setItem(gt,a)}catch{}}function Ct(){try{const a=localStorage.getItem(ft);if(a){const t=JSON.parse(a);return{home:typeof t.home=="string"?t.home.trim():"",work:typeof t.work=="string"?t.work.trim():"",provider:t.provider==="amap"||t.provider==="baidu"?t.provider:"auto"}}}catch{}return{home:"",work:"",provider:"auto"}}function xt(a){try{localStorage.setItem(ft,JSON.stringify(a))}catch{}}function G(a,t,e,s){const i=e.trim().toLowerCase();let n=a.filter(l=>!!l.carEdition);return i?n=n.filter(l=>l.label.toLowerCase().includes(i)||l.packageName.toLowerCase().includes(i)):t!=="car"&&t!=="all"&&(n=n.filter(l=>l.category===t)),n.sort((l,d)=>{const r=s.has(l.packageName)?0:1,o=s.has(d.packageName)?0:1;if(r!==o)return r-o;const c=l.packageName==="com.luna.music.car"?0:1,p=d.packageName==="com.luna.music.car"?0:1;return c!==p?c-p:0})}const X="carcast_session_pin_v1",Et="1.6.0";function It(){try{const a=new URL(window.location.href),t=a.searchParams.get("pin")?.trim();if(t)return kt(t),a.searchParams.delete("pin"),window.history.replaceState({},"",a.pathname+a.search+a.hash),t}catch{}return Z()}function Z(){try{const a=sessionStorage.getItem(X)?.trim();return a||null}catch{return null}}function kt(a){try{a&&a.trim()?sessionStorage.setItem(X,a.trim()):sessionStorage.removeItem(X)}catch{}}function A(a){const t=Z();if(!t)return a;const e=a.includes("?")?"&":"?";return`${a}${e}pin=${encodeURIComponent(t)}`}function f(a,t={}){const e=Z(),s=new Headers(t.headers||{});return e&&s.set("X-CarCast-Pin",e),fetch(a,{...t,headers:s})}function nt(a,t,e,s,i,n="contain"){if(e.width<=0||e.height<=0||s<=0||i<=0)return{x:0,y:0,inside:!1};const l=e.width/e.height,d=s/i;let r,o;n==="contain"?d>l?(r=e.width,o=e.width/d):(o=e.height,r=e.height*d):d>l?(o=e.height,r=e.height*d):(r=e.width,o=e.width/d);const c=e.left+(e.width-r)/2,p=e.top+(e.height-o)/2,h=(a-c)/r,u=(t-p)/o,v=h>=0&&h<=1&&u>=0&&u<=1;return{x:Math.min(1,Math.max(0,h)),y:Math.min(1,Math.max(0,u)),inside:v}}function y(a,t,e){return e<t?t:Math.min(e,Math.max(t,a))}function tt(a,t,e){return a==="top"||a==="bottom"?{width:e,height:t}:{width:t,height:e}}function Pt(a,t,e,s,i,n=i,l=10,d=20){const r=Math.max(e,n+d*2),o=Math.max(s,n+d*2),c=Math.max(0,a),p=Math.max(0,r-a),h=Math.max(0,t),u=Math.max(0,o-t),v=Math.min(c,p,h,u);let m="left";v===c?m="left":v===p?m="right":v===h?m="top":m="bottom";const{width:b,height:k}=tt(m,i,n),E=d,C=Math.max(E,r-b-d),w=d,x=Math.max(w,o-k-d);let I=l,P=y(t-k/2,w,x),$=x>w?(P-w)/(x-w):.5;return m==="right"?(I=r-b-l,P=y(t-k/2,w,x),$=x>w?(P-w)/(x-w):.5):m==="top"?(I=y(a-b/2,E,C),P=l,$=C>E?(I-E)/(C-E):.5):m==="bottom"&&(I=y(a-b/2,E,C),P=o-k-l,$=C>E?(I-E)/(C-E):.5),{edge:m,ratio:y($,0,1),x:I,y:P,width:b,height:k}}function Mt(a,t,e,s,i=s,n=10,l=20){const d=Math.max(t,i+l*2),r=Math.max(e,i+l*2),{width:o,height:c}=tt(a.edge,s,i),p=l,h=Math.max(p,d-o-l),u=l,v=Math.max(u,r-c-l),m=y(a.ratio,0,1);switch(a.edge){case"left":return{x:n,y:u+m*(v-u),width:o,height:c};case"right":return{x:d-o-n,y:u+m*(v-u),width:o,height:c};case"top":return{x:p+m*(h-p),y:n,width:o,height:c};case"bottom":return{x:p+m*(h-p),y:r-c-n,width:o,height:c}}}function Nt(a,t,e,s,i,n,l,d,r,o=14,c=16){let p=c,h=c,u=Math.max(240,r-c*2),v="center";if(a==="left"){p=t+s+o;const m=Math.min(l,u);h=e+i/2-m/2,v="left center"}else if(a==="right"){p=t-n-o;const m=Math.min(l,u);h=e+i/2-m/2,v="right center"}else if(a==="top"){const m=e+i+o;return u=Math.max(220,r-m-c),p=t+s/2-n/2,h=m,v="top center",{x:y(p,c,Math.max(c,d-n-c)),y:y(h,c,Math.max(c,r-Math.min(l,u)-c)),maxHeight:u,origin:v}}else{u=Math.max(220,e-o-c);const m=Math.min(l,u);return p=t+s/2-n/2,h=e-m-o,v="bottom center",{x:y(p,c,Math.max(c,d-n-c)),y:y(h,c,Math.max(c,e-m-o)),maxHeight:u,origin:v}}return{x:y(p,c,Math.max(c,d-n-c)),y:y(h,c,Math.max(c,r-Math.min(l,u)-c)),maxHeight:u,origin:v}}function At(){const a=document;return document.fullscreenElement??a.webkitFullscreenElement??null}function N(){return!!At()}async function R(a){const t=document,e=a??document.documentElement;try{return N()?(document.exitFullscreen?await document.exitFullscreen():t.webkitExitFullscreen&&await t.webkitExitFullscreen(),!1):(e.requestFullscreen?await e.requestFullscreen():e.webkitRequestFullscreen&&await e.webkitRequestFullscreen(),!0)}catch{return N()}}function q(a){return document.addEventListener("fullscreenchange",a),document.addEventListener("webkitfullscreenchange",a),()=>{document.removeEventListener("fullscreenchange",a),document.removeEventListener("webkitfullscreenchange",a)}}class $t{constructor(t=48e3,e=2){this.ctx=null,this.nextPlayTime=0,this.enabled=!1,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const t=window.AudioContext||window.webkitAudioContext;this.ctx=new t({sampleRate:this.sampleRate,latencyHint:"interactive"})}this.ctx.state==="suspended"&&await this.ctx.resume(),this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0}disable(){this.enabled=!1,this.nextPlayTime=0}isEnabled(){return this.enabled}pushInt16Interleaved(t){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const e=new Int16Array(t),s=Math.floor(e.length/this.channels);if(s<=0)return;const i=this.ctx.createBuffer(this.channels,s,this.sampleRate);for(let d=0;d<this.channels;d++){const r=i.getChannelData(d);for(let o=0;o<s;o++)r[o]=e[o*this.channels+d]/32768}const n=this.ctx.currentTime;(this.nextPlayTime<n||this.nextPlayTime-n>.18)&&(this.nextPlayTime=n+.04);const l=this.ctx.createBufferSource();l.buffer=i,l.connect(this.ctx.destination),l.start(this.nextPlayTime),this.nextPlayTime+=i.duration}destroy(){this.enabled=!1,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}const F=72,D=404,wt="carcast_fab_dock_v2",Ft='<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>',Dt='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',Ot='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="7"/></svg>',Ht='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>',Rt='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',ot='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',qt='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>',_t='<svg width="25" height="25" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>';class jt{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.soundUnlocked=!1,this.showStats=!1,this.hudOpen=!1,this.hudTimer=null,this.dockIdleTimer=null,this.statsTimer=null,this.toastTimer=null,this.cachedApps=[],this.pinnedPkgs=bt(),this.launchMode=Lt(),this.activeAppTab="car",this.currentScreenOff=!1,this.currentVirtualDpi=200,this.forceLandscapeOn=!0,this.dockState=Wt(),this.barX=10,this.barY=360,this.barW=F,this.barH=D,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.pcmPlayer=new $t(48e3,2),this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.unsubFs=null,this.handleResizeBound=()=>this.applyDockedPosition(!1),this.opts=t,this.buildDom(),this.bindEvents(),this.syncHostCapabilities(this.opts.getInfo()),this.applyDockedPosition(!1),this.joinIfReady()}buildDom(){const e=this.opts.getInfo()?.platform!=="macos";this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${Ft}</div>
          <h2>等待手机 / Mac 开始投屏</h2>
          <p>请在手机或 Mac 的 JY Cast 中开始投屏，或返回座舱主屏使用音乐与本地影院</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>
        <div class="cast-toast" id="castToast" style="display:none;"></div>

        <!-- 自由拖动 + 四边自动磁吸 6 键分区大触控悬浮控制条（手机 3 导航键 | 切回主屏 + 全屏 + 更多） -->
        <div class="cast-dock-bar" id="castDockBar" data-edge="left">
          <button class="cast-dock-btn" data-nav="${e?"BACK":"ESC"}" title="${e?"返回":"ESC"}" aria-label="返回">${Dt}</button>
          <button class="cast-dock-btn" data-nav="${e?"HOME":"SPACE"}" title="${e?"手机桌面":"空格/暂停"}" aria-label="手机桌面">${Ot}</button>
          <button class="cast-dock-btn" data-nav="${e?"RECENTS":"TAB"}" title="${e?"多任务":"切换窗口"}" aria-label="多任务">${Ht}</button>
          <span class="cast-dock-sep" aria-hidden="true"></span>
          <button class="cast-dock-btn cast-dock-portal" id="castPortalBtn" data-action="portal" title="切回座舱主屏" aria-label="切回座舱主屏">${Rt}</button>
          <button class="cast-dock-btn cast-dock-fs" id="castFsBtn" data-action="fullscreen" title="全屏显示" aria-label="全屏显示">${ot}</button>
          <button class="cast-dock-btn cast-dock-more" id="castMoreBtn" data-action="more" title="更多控制" aria-label="更多控制">${_t}</button>
        </div>

        <!-- 点击三点「更多」展开的宽屏大触控控制气泡 -->
        <div class="cast-popover dim" id="castHud">
          <div class="cast-pop-head">
            <div class="cast-pop-title-wrap">
              <span class="cast-pop-dot"></span>
              <span class="cast-pop-title">更多控制</span>
            </div>
            <button class="cast-pop-close" id="hudCloseBtn" aria-label="收起">✕</button>
          </div>

          <div class="cast-primary-grid">
            <button class="cast-tile-btn warn" id="hudMuteBtn">
              <span class="tile-ico">🔇</span>
              <span class="tile-txt">车机出声: 关</span>
            </button>
            <button class="cast-tile-btn ok" id="hudControlBtn">
              <span class="tile-ico">👆</span>
              <span class="tile-txt">触控手机: 开</span>
            </button>
          </div>

          <div class="cast-quick-grid">
            <button class="cast-quick-btn" id="hudFitBtn">
              <span class="quick-lbl">画面比例</span>
              <strong class="quick-val">完整显示</strong>
            </button>
            <button class="cast-quick-btn" id="hudFsBtn">
              <span class="quick-lbl">浏览器全屏</span>
              <strong class="quick-val">进入全屏</strong>
            </button>
            <button class="cast-quick-btn" id="hudStatsBtn">
              <span class="quick-lbl">帧率与码率</span>
              <strong class="quick-val">关闭</strong>
            </button>
            <button class="cast-quick-btn" id="hudResetFabBtn">
              <span class="quick-lbl">悬浮条复位</span>
              <strong class="quick-val">回到左侧</strong>
            </button>
          </div>

          <!-- Shizuku 高级增强区（仅在手机端连点版本号 5 次解锁且 Shizuku 就绪时显示） -->
          <div class="cast-pro-section" id="castProSection" style="display:none;">
            <div class="cast-tier-label">媒体切歌与快捷控制</div>
            <div class="cast-media-bar">
              <button class="cast-media-btn" data-media="VOL_DOWN" title="音量减">🔉</button>
              <button class="cast-media-btn" data-media="VOL_UP" title="音量加">🔊</button>
              <button class="cast-media-btn" data-media="MUTE" title="静音">🔇</button>
              <button class="cast-media-btn" data-media="MEDIA_PREV" title="上一曲">⏮</button>
              <button class="cast-media-btn" data-media="MEDIA_PLAY_PAUSE" title="播放/暂停">⏯</button>
              <button class="cast-media-btn" data-media="MEDIA_NEXT" title="下一曲">⏭</button>
            </div>
            <div class="cast-pro-grid">
              <button class="cast-pro-btn" id="hudAppsBtn">📱 应用抽屉</button>
              <button class="cast-pro-btn" id="hudTextBtn">⌨️ 发文字</button>
              <button class="cast-pro-btn" id="hudScreenBtn">🌙 物理熄屏</button>
            </div>
            <div class="cast-more-body" id="castVirtualRows" style="display:none;">
              <div class="cast-sub-row">
                <span class="sub-label">画面文字大小</span>
                <button class="cast-pill-btn" id="hudDpiBtn">推荐 200</button>
              </div>
              <div class="cast-sub-row">
                <span class="sub-label">锁定横屏显示</span>
                <button class="cast-pill-btn active" id="hudLandscapeBtn">已锁定</button>
              </div>
            </div>
          </div>

          <button class="cast-exit-btn danger" id="hudStopVirtualBtn" style="display:none;">⏹ 返回主屏并关闭副屏省电</button>
        </div>

        <!-- 车机端「应用抽屉」弹窗（真实图标 + 横屏优选分类 + 智能浮窗/强制横屏切换） -->
        <div class="cast-modal-overlay" id="castAppsModal" style="display:none;">
          <div class="cast-modal-card cast-apps-card">
            <div class="cast-pop-head">
              <div class="cast-pop-title-wrap">
                <span class="cast-pop-dot"></span>
                <span class="cast-pop-title">车机 / HD 应用切换</span>
                <span class="cast-pop-sub">仅展示原生横屏大屏版 · 支持无缝切换</span>
              </div>
              <button class="cast-pop-close" id="appsCloseBtn" aria-label="关闭">✕</button>
            </div>

            <div class="cast-drawer-toolbar">
              <div class="cast-tab-pills" id="appsTabPills">
                <button class="cast-tab-pill active" data-app-tab="car">🚗 全部车机/HD</button>
                <button class="cast-tab-pill" data-app-tab="nav">🧭 导航</button>
                <button class="cast-tab-pill" data-app-tab="music">🎵 音乐</button>
                <button class="cast-tab-pill" data-app-tab="video">🎬 影音</button>
              </div>
            </div>

            <div class="cast-drawer-search-row">
              <input class="cast-text-input" id="appsSearchInput" type="search" placeholder="搜索应用（点右上角 ★ 可置顶到车机优选）..." autocomplete="off" />
              <div class="cast-dpi-quick" id="appsDpiBar" style="display:none;">
                <span class="cast-dpi-label">布局:</span>
                <button class="cast-dpi-chip" data-quick-dpi="180">平板 180</button>
                <button class="cast-dpi-chip" data-quick-dpi="200">推荐 200</button>
                <button class="cast-dpi-chip" data-quick-dpi="240">大字 240</button>
              </div>
            </div>

            <div class="cast-app-grid" id="castAppsGrid"></div>
          </div>
        </div>

        <!-- 车机向手机发送中文文字 / 剪贴板粘贴弹窗 -->
        <div class="cast-modal-overlay" id="castTextModal" style="display:none;">
          <div class="cast-modal-card cast-text-card">
            <div class="cast-pop-head">
              <div class="cast-pop-title-wrap">
                <span class="cast-pop-dot"></span>
                <span class="cast-pop-title">发送文字到手机</span>
              </div>
              <button class="cast-pop-close" id="textCloseBtn" aria-label="关闭">✕</button>
            </div>
            <p class="cast-modal-hint">支持中文与 Emoji：请先在投屏画面点击目标输入框，再点下方「发送并粘贴」。</p>
            <input class="cast-text-input" id="castTextInput" type="text" placeholder="输入地址、歌名或消息内容..." autocomplete="off" />
            <div class="cast-modal-actions">
              <button class="cast-pill-btn" id="textCopyOnlyBtn">仅写入剪贴板</button>
              <button class="cast-pill-btn active" id="textSendPasteBtn">发送并粘贴</button>
            </div>
          </div>
        </div>
      </div>
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.statsEl=document.getElementById("castStats"),this.barEl=document.getElementById("castDockBar"),this.dockFsBtnEl=document.getElementById("castFsBtn"),this.moreBtnEl=document.getElementById("castMoreBtn"),this.hudEl=document.getElementById("castHud"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn"),this.fsBtn=document.getElementById("hudFsBtn"),this.statsBtn=document.getElementById("hudStatsBtn"),this.proSectionEl=document.getElementById("castProSection"),this.virtualRowsEl=document.getElementById("castVirtualRows"),this.textBtn=document.getElementById("hudTextBtn"),this.screenBtn=document.getElementById("hudScreenBtn"),this.dpiBtn=document.getElementById("hudDpiBtn"),this.landscapeBtn=document.getElementById("hudLandscapeBtn"),this.stopVirtualBtn=document.getElementById("hudStopVirtualBtn"),this.toastEl=document.getElementById("castToast"),this.appsModalEl=document.getElementById("castAppsModal"),this.appsGridEl=document.getElementById("castAppsGrid"),this.appsSearchEl=document.getElementById("appsSearchInput"),this.appsDpiBarEl=document.getElementById("appsDpiBar"),this.textModalEl=document.getElementById("castTextModal"),this.textInputEl=document.getElementById("castTextInput")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),this.stopVirtualBtn.addEventListener("click",async()=>{try{await f("/api/shizuku/stop-virtual",{method:"POST"})}catch{}this.opts.navigate("/portal")}),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),this.muteBtn.addEventListener("click",async()=>{this.soundUnlocked=!this.soundUnlocked,this.videoEl.muted=!this.soundUnlocked,this.opts.ws.sendJson({type:"rtc_audio",enabled:this.soundUnlocked}),this.soundUnlocked?(this.videoEl.play().catch(()=>{}),await this.pcmPlayer.enable().catch(()=>{}),this.muteBtn.className="cast-tile-btn ok",this.muteBtn.innerHTML='<span class="tile-ico">🔊</span><span class="tile-txt">车机出声: 开</span>'):(this.pcmPlayer.disable(),this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML='<span class="tile-ico">🔇</span><span class="tile-txt">车机出声: 关</span>'),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.className=this.controlActive?"cast-tile-btn ok":"cast-tile-btn",this.controlBtn.innerHTML=this.controlActive?'<span class="tile-ico">👆</span><span class="tile-txt">触控手机: 开</span>':'<span class="tile-ico">🚫</span><span class="tile-txt">触控手机: 关</span>',this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.videoEl.classList.toggle("cover",this.objectFit==="cover");const t=this.fitBtn.querySelector(".quick-val");t&&(t.textContent=this.objectFit==="contain"?"完整显示":"铺满画面"),this.fitBtn.classList.toggle("active",this.objectFit==="cover"),this.bumpHud()}),this.fsBtn.addEventListener("click",()=>{this.handleToggleFullscreen(),this.bumpHud()}),this.statsBtn.addEventListener("click",()=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none";const t=this.statsBtn.querySelector(".quick-val");t&&(t.textContent=this.showStats?"已开启":"关闭"),this.statsBtn.classList.toggle("active",this.showStats),this.bumpHud()}),document.getElementById("hudResetFabBtn")?.addEventListener("click",()=>{this.dockState={edge:"left",ratio:.5},ct(this.dockState),this.applyDockedPosition(!0),this.bumpHud()}),this.proSectionEl.querySelectorAll("[data-media]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.media;e&&this.sendControl({t:"key",code:e}),this.bumpHud()})}),document.getElementById("hudAppsBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openAppsDrawer()}),document.getElementById("hudTextBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openTextModal()}),this.screenBtn.addEventListener("click",()=>{this.toggleRemoteScreenPower()}),this.dpiBtn.addEventListener("click",()=>{this.cycleVirtualDpi()}),this.landscapeBtn.addEventListener("click",()=>{this.toggleForceLandscape()}),document.getElementById("appsCloseBtn")?.addEventListener("click",()=>this.closeModals()),document.getElementById("textCloseBtn")?.addEventListener("click",()=>this.closeModals()),this.appsModalEl.addEventListener("click",t=>{t.target===this.appsModalEl&&this.closeModals()}),this.textModalEl.addEventListener("click",t=>{t.target===this.textModalEl&&this.closeModals()}),this.appsSearchEl.addEventListener("input",()=>this.renderAppsGrid(this.appsSearchEl.value)),document.querySelectorAll("[data-app-tab]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.appTab;e&&(this.activeAppTab=e,this.syncDrawerToolbar(),this.renderAppsGrid(this.appsSearchEl.value))})}),document.querySelectorAll("[data-launch-mode]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.launchMode;if(!e)return;this.launchMode=e,Tt(e),this.syncDrawerToolbar(),this.renderAppsGrid(this.appsSearchEl.value);const s=e==="auto"?"智能适配：横屏 App 全屏铺满，竖屏 App 浮窗打开":e==="fullscreen"?"强制横屏：所有 App 强制拉伸铺满车机宽屏":"自由浮窗：所有 App 以独立浮窗打开，可与导航同屏";this.showToast(s)})}),document.querySelectorAll("[data-quick-dpi]").forEach(t=>{t.addEventListener("click",()=>{const e=Number(t.dataset.quickDpi||200);this.applyVirtualDpi(e)})}),this.syncDrawerToolbar(),document.getElementById("textCopyOnlyBtn")?.addEventListener("click",()=>void this.submitRemoteText(!1)),document.getElementById("textSendPasteBtn")?.addEventListener("click",()=>void this.submitRemoteText(!0)),this.textInputEl.addEventListener("keydown",t=>{t.key==="Enter"&&(t.preventDefault(),this.submitRemoteText(!0))}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),this.bindDraggableDockBar(),this.bindTouchControl(),window.addEventListener("resize",this.handleResizeBound),this.unsubFs=q(()=>{this.syncFullscreenButtons(),this.applyDockedPosition(!1)}),this.syncFullscreenButtons(),this.unsubJson=this.opts.ws.onJson(t=>this.handleWsMessage(t)),this.unsubBin=this.opts.ws.onBinary(t=>{this.soundUnlocked&&this.pcmPlayer.pushInt16Interleaved(t)}),this.unsubState=this.opts.ws.onState(t=>{t&&this.joinIfReady()}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.setHudOpen(!1),this.scheduleDockIdleDim()}wakeDockBar(){this.barEl.classList.remove("idle-dim"),this.scheduleDockIdleDim()}scheduleDockIdleDim(){this.dockIdleTimer!==null&&window.clearTimeout(this.dockIdleTimer),!this.hudOpen&&(this.dockIdleTimer=window.setTimeout(()=>{!this.hudOpen&&!this.barEl.classList.contains("dragging")&&this.barEl.classList.add("idle-dim")},6e3))}bindDraggableDockBar(){let t=!1,e=!1,s=0,i=0,n=0,l=0,d=null;this.barEl.addEventListener("pointerdown",o=>{o.stopPropagation(),this.wakeDockBar(),t=!0,e=!1,s=o.clientX,i=o.clientY,n=this.barX,l=this.barY,d=o.target.closest("button"),this.barEl.setPointerCapture?.(o.pointerId),this.barEl.classList.add("dragging"),this.barEl.classList.remove("snapping")}),this.barEl.addEventListener("pointermove",o=>{if(!t)return;const c=o.clientX-s,p=o.clientY-i;if(!e&&Math.hypot(c,p)>10&&(e=!0,this.hudOpen&&this.setHudOpen(!1)),!e)return;const h=window.innerWidth,u=window.innerHeight;this.barX=y(n+c,4,Math.max(4,h-this.barW-4)),this.barY=y(l+p,4,Math.max(4,u-this.barH-4)),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`});const r=o=>{if(!t)return;t=!1,this.barEl.classList.remove("dragging");try{this.barEl.releasePointerCapture?.(o.pointerId)}catch{}if(!e){this.handleBarButtonClick(d),d=null;return}d=null;const c=this.barX+this.barW/2,p=this.barY+this.barH/2,h=Pt(c,p,window.innerWidth,window.innerHeight,F,D);this.dockState={edge:h.edge,ratio:h.ratio},this.barX=h.x,this.barY=h.y,this.barW=h.width,this.barH=h.height,ct(this.dockState),this.barEl.dataset.edge=h.edge,this.barEl.classList.add("snapping"),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`};this.barEl.addEventListener("pointerup",r),this.barEl.addEventListener("pointercancel",r)}handleBarButtonClick(t){if(!t)return;if(t.dataset.action==="more"){this.setHudOpen(!this.hudOpen);return}if(t.dataset.action==="portal"){this.setHudOpen(!1),this.opts.navigate("/portal");return}if(t.dataset.action==="fullscreen"){this.handleToggleFullscreen();return}const e=t.dataset.nav;if(!e)return;if(e==="PORTAL"){this.opts.navigate("/portal");return}const s=e;this.sendControl({t:"key",code:s})}async handleToggleFullscreen(){const t=document.getElementById("castShell");await R(t),this.syncFullscreenButtons()}syncFullscreenButtons(){const t=N();this.dockFsBtnEl.classList.toggle("active",t),this.dockFsBtnEl.innerHTML=t?qt:ot,this.dockFsBtnEl.title=t?"退出全屏":"全屏显示";const e=this.fsBtn.querySelector(".quick-val");e&&(e.textContent=t?"退出全屏":"进入全屏"),this.fsBtn.classList.toggle("active",t)}applyDockedPosition(t){const e=Mt(this.dockState,window.innerWidth,window.innerHeight,F,D);this.barX=e.x,this.barY=e.y;const s=tt(this.dockState.edge,F,D);this.barW=s.width,this.barH=s.height,this.barEl.dataset.edge=this.dockState.edge,this.barEl.classList.toggle("snapping",t),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`,this.hudOpen&&this.positionPopover()}positionPopover(){this.hudEl.style.maxHeight="";const t=this.hudEl.offsetWidth>60?this.hudEl.offsetWidth:420,e=this.hudEl.offsetHeight>60?this.hudEl.offsetHeight:460,s=Nt(this.dockState.edge,this.barX,this.barY,this.barW,this.barH,t,e,window.innerWidth,window.innerHeight);this.hudEl.style.maxHeight=`${s.maxHeight}px`,this.hudEl.style.transformOrigin=s.origin,this.hudEl.style.left=`${s.x}px`,this.hudEl.style.top=`${s.y}px`}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(i,n)=>{if(!this.controlActive)return;const l=this.videoEl.getBoundingClientRect(),d=nt(n.clientX,n.clientY,l,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!d.inside&&i==="down"||this.sendControl({t:"touch",action:i,x:d.x,y:d.y,id:n.pointerId||0})};t.addEventListener("pointerdown",i=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,t.setPointerCapture?.(i.pointerId),e("down",i)}),t.addEventListener("pointermove",i=>{if(!this.pointerDown)return;const n=performance.now();n-this.lastMoveSentTs<16||(this.lastMoveSentTs=n,e("move",i))});const s=i=>{this.pointerDown&&(this.pointerDown=!1,e("up",i))};t.addEventListener("pointerup",s),t.addEventListener("pointercancel",s),t.addEventListener("wheel",i=>{if(!this.controlActive)return;i.preventDefault();const n=this.videoEl.getBoundingClientRect(),l=nt(i.clientX,i.clientY,n,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);l.inside&&this.sendControl({t:"wheel",dx:i.deltaX,dy:i.deltaY,x:l.x,y:l.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.soundUnlocked})}async handleWsMessage(t){const e=t.type;if(e==="status"){const s=t.info;this.syncHostCapabilities(s??null),s?.casting&&!this.pc?this.joinIfReady():s&&!s.casting&&this.closePeer();return}if(e==="rtc_offer"){const s=Number(t.sessionId||0),i=t.sdp;if(!i)return;await this.acceptOffer(s,i);return}if(e==="rtc_ice"){const s=Number(t.sessionId||0),i=t.candidate;this.pc&&s===this.activeSessionId&&i&&this.pc.addIceCandidate(i).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const s=new RTCPeerConnection({iceServers:[]});this.pc=s,s.ondatachannel=d=>{d.channel.label==="control"&&(this.dc=d.channel)},s.ontrack=d=>{const r=d.receiver;if(r){try{r.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in r&&(r.jitterBufferTarget=0)}catch{}}const o=d.streams&&d.streams[0]?d.streams[0]:new MediaStream([d.track]),c=()=>{const p=this.videoEl.play();p&&typeof p.catch=="function"&&p.catch(()=>{this.videoEl.muted=!0,this.videoEl.play().catch(()=>{})})};this.videoEl.srcObject=o,this.videoEl.muted=!this.soundUnlocked,this.videoEl.disablePictureInPicture=!0,this.videoEl.onloadedmetadata=c,d.track.onunmute=c,c(),this.placeholderEl.style.display="none",this.setHudOpen(!1)},s.onicecandidate=d=>{d.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:d.candidate})};let i=!1;const n=()=>{if(s!==this.pc)return;const d=s.connectionState,r=s.iceConnectionState;d==="failed"||r==="failed"?(this.placeholderEl.style.display="flex",!i&&this.opts.getInfo()?.casting&&(i=!0,window.setTimeout(()=>{s===this.pc&&this.opts.getInfo()?.casting&&this.joinIfReady()},800))):(d==="disconnected"||d==="closed")&&(this.placeholderEl.style.display="flex")};s.onconnectionstatechange=n,s.oniceconnectionstatechange=n,await s.setRemoteDescription(e);try{const d=RTCRtpReceiver.getCapabilities?.("video");if(d?.codecs?.length){const r=d.codecs.filter(c=>c.mimeType.toLowerCase()==="video/h264"),o=d.codecs.filter(c=>c.mimeType.toLowerCase()!=="video/h264");r.length>0&&s.getTransceivers().forEach(c=>{c.receiver?.track?.kind==="video"&&typeof c.setCodecPreferences=="function"&&c.setCodecPreferences([...r,...o])})}}catch{}const l=await s.createAnswer();await s.setLocalDescription(l),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:s.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.videoEl.srcObject=null,this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.moreBtnEl.classList.toggle("active",t),t?(this.hudEl.classList.remove("dim"),this.positionPopover()):this.hudEl.classList.add("dim"),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t?(this.barEl.classList.remove("idle-dim"),this.dockIdleTimer!==null&&window.clearTimeout(this.dockIdleTimer),this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500)):this.scheduleDockIdleDim()}bumpHud(){this.setHudOpen(!0)}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let s="--",i="0/0";if(t){const r=(e-this.lastStatsTs)/1e3;r>.2&&t.totalVideoFrames>=this.lastFrames&&(s=((t.totalVideoFrames-this.lastFrames)/r).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,i=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const r=await this.pc.getStats(),o=new Map;let c=null;if(r.forEach(p=>{p.type==="codec"&&typeof p.mimeType=="string"?o.set(p.id,p.mimeType.replace(/^video\//i,"").toUpperCase()):p.type==="inbound-rtp"&&(p.kind==="video"||p.mediaType==="video")&&(c=p)}),c){const p=c.codecId;typeof p=="string"&&o.has(p)&&(this.activeCodec=o.get(p)||"");const h=Number(c.bytesReceived||0),u=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&u>.2&&h>=this.lastBytesReceived){const v=(h-this.lastBytesReceived)*8/(u*1e6);this.activeBitrateMbps=`${v.toFixed(1)}Mbps`}this.lastBytesReceived=h,this.lastBytesTs=e}}catch{}const n=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",l=this.dc?.readyState==="open"?"DC就绪":"WS反控",d=[this.activeCodec,n,`${s} FPS`,this.activeBitrateMbps,`丢帧 ${i}`,l].filter(Boolean);this.statsEl.textContent=d.join(" · ")}syncHostCapabilities(t){const e=!!(t&&(t.platform==="android"||t.appsAvailable)),s=!!(t?.advancedEnabled&&t?.shizukuReady),i=!!(s&&t?.virtualMode);this.proSectionEl.style.display=e?"flex":"none",this.textBtn.style.display=s?"inline-flex":"none",this.screenBtn.style.display=s?"inline-flex":"none",this.virtualRowsEl.style.display=i?"flex":"none",this.appsDpiBarEl.style.display=i?"flex":"none",this.stopVirtualBtn.style.display=i?"block":"none",this.currentScreenOff=!!t?.screenOff,this.screenBtn.textContent=this.currentScreenOff?"💡 唤醒手机":"🌙 物理熄屏",this.screenBtn.classList.toggle("active",this.currentScreenOff),typeof t?.virtualDpi=="number"&&t.virtualDpi>0&&(this.currentVirtualDpi=t.virtualDpi,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`),typeof t?.forceLandscape=="boolean"&&(this.forceLandscapeOn=t.forceLandscape,this.landscapeBtn.textContent=this.forceLandscapeOn?"已强制横屏":"默认",this.landscapeBtn.classList.toggle("active",this.forceLandscapeOn)),this.syncDrawerToolbar(),this.hudOpen&&this.positionPopover()}syncDrawerToolbar(){document.querySelectorAll("[data-app-tab]").forEach(t=>{t.classList.toggle("active",t.dataset.appTab===this.activeAppTab)}),document.querySelectorAll("[data-launch-mode]").forEach(t=>{t.classList.toggle("active",t.dataset.launchMode===this.launchMode)}),document.querySelectorAll("[data-quick-dpi]").forEach(t=>{t.classList.toggle("active",Number(t.dataset.quickDpi)===this.currentVirtualDpi)})}showToast(t){this.toastEl.textContent=t,this.toastEl.style.display="block",this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{this.toastEl.style.display="none"},2200)}closeModals(){this.appsModalEl.style.display="none",this.textModalEl.style.display="none"}async openAppsDrawer(){this.closeModals(),this.appsModalEl.style.display="flex",this.appsSearchEl.value="",this.cachedApps.length===0&&(this.appsGridEl.innerHTML='<div class="cast-apps-empty">正在加载手机应用列表...</div>');try{const t=await f("/api/apps");if(!t.ok)throw new Error(`HTTP ${t.status}`);this.cachedApps=await t.json(),this.renderAppsGrid("")}catch{this.appsGridEl.innerHTML='<div class="cast-apps-empty">读取应用列表失败，请确认手机端 JY Cast 服务在线</div>'}}renderAppsGrid(t){const e=G(this.cachedApps,this.activeAppTab,t,this.pinnedPkgs);if(e.length===0){this.appsGridEl.innerHTML='<div class="cast-apps-empty">未检测到车机版或 HD 版应用（推荐安装汽水音乐车载版、高德车机版、QQ音乐车机版、B站 HD）</div>';return}this.appsGridEl.innerHTML="";for(const s of e){const i=this.pinnedPkgs.has(s.packageName),n=document.createElement("div");n.className="cast-app-item",n.setAttribute("role","button"),n.tabIndex=0;const l=document.createElement("button");l.className=`cast-app-pin${i?" pinned":""}`,l.title=i?"取消置顶":"置顶到横屏优选",l.textContent=i?"★":"☆",l.addEventListener("click",h=>{h.stopPropagation(),this.pinnedPkgs.has(s.packageName)?this.pinnedPkgs.delete(s.packageName):this.pinnedPkgs.add(s.packageName),yt(this.pinnedPkgs),this.renderAppsGrid(this.appsSearchEl.value)});const d=document.createElement("span");d.className="cast-app-badge",d.style.background=s.color||"#6B21D9";const r=Array.from(s.label)[0]||"A",o=document.createElement("img");o.className="cast-app-icon",o.alt="",o.loading="lazy",o.src=A(`/api/apps/icon?pkg=${encodeURIComponent(s.packageName)}`),o.addEventListener("error",()=>{o.remove(),d.textContent=r}),d.appendChild(o);const c=document.createElement("span");c.className="cast-app-label",c.textContent=s.label;const p=document.createElement("span");p.className="cast-app-tag",p.textContent=s.categoryLabel||"车机/HD",n.append(l,d,c,p),n.addEventListener("click",()=>void this.launchRemoteApp(s)),this.appsGridEl.appendChild(n)}}async launchRemoteApp(t){this.closeModals();try{const s=await(await f("/api/apps/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageName:t.packageName,activityName:t.activityName,mode:"fullscreen"})})).json();this.showToast(s.ok?`已切换至：${t.label}`:`切换 ${t.label} 失败${s.error?`：${s.error}`:""}`)}catch{this.showToast(`切换 ${t.label} 失败`)}}openTextModal(){this.closeModals(),this.textModalEl.style.display="flex",this.textInputEl.value="",window.setTimeout(()=>this.textInputEl.focus(),60)}async submitRemoteText(t){const e=this.textInputEl.value;if(!e.trim()){this.showToast("请输入要发送的文字");return}try{const s=await f("/api/shizuku/text",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:e,paste:t})});if(!s.ok)throw new Error(`HTTP ${s.status}`);this.closeModals(),this.showToast(t?"已发送并粘贴到手机":"已写入手机剪贴板")}catch{this.showToast("发送文字失败，请检查高级模式连接")}}async toggleRemoteScreenPower(){const t=this.currentScreenOff;try{const s=await(await f("/api/shizuku/screen",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({on:t})})).json();s.ok?(this.currentScreenOff=!!s.screenOff,this.screenBtn.textContent=this.currentScreenOff?"💡 唤醒手机":"🌙 物理熄屏",this.screenBtn.classList.toggle("active",this.currentScreenOff),this.showToast(this.currentScreenOff?"手机屏幕已熄灭（投屏与触控不受影响）":"已唤醒手机屏幕")):this.showToast("当前设备不支持物理熄屏")}catch{this.showToast("切换手机物理屏幕失败")}this.bumpHud()}async cycleVirtualDpi(){const t=[160,180,200,240,280],e=t.indexOf(this.currentVirtualDpi),s=t[(e+1)%t.length];await this.applyVirtualDpi(s),this.bumpHud()}async applyVirtualDpi(t){try{const s=await(await f("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dpi:t})})).json();this.currentVirtualDpi=s.dpi||t,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`,this.syncDrawerToolbar(),this.showToast(`副屏缩放已切换为 ${this.currentVirtualDpi} DPI`)}catch{this.showToast("调整副屏 DPI 失败")}}async toggleForceLandscape(){const t=!this.forceLandscapeOn;try{(await(await f("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({forceLandscape:t})})).json()).ok?(this.forceLandscapeOn=t,this.landscapeBtn.textContent=t?"已强制横屏":"默认",this.landscapeBtn.classList.toggle("active",t),this.showToast(t?"已开启副屏强制横屏":"已恢复默认旋转策略")):this.showToast("仅独立虚拟副屏支持强制横屏")}catch{this.showToast("设置强制横屏失败")}this.bumpHud()}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),window.removeEventListener("resize",this.handleResizeBound),this.unsubFs?.(),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.dockIdleTimer!==null&&window.clearTimeout(this.dockIdleTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}function Wt(){try{const a=localStorage.getItem(wt);if(a){const t=JSON.parse(a);if(t.edge==="left"||t.edge==="right"||t.edge==="top"||t.edge==="bottom")return{edge:t.edge,ratio:typeof t.ratio=="number"?y(t.ratio,0,1):.5}}}catch{}return{edge:"left",ratio:.5}}function ct(a){try{localStorage.setItem(wt,JSON.stringify(a))}catch{}}const Bt="jycast_media_pos_v1",W=[1,1.25,1.5,2];class Vt{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentItem=null,this.speedIdx=0,this.singleLoop=!1,this.lastSavedAt=0,this.unsubFs=null,this.opts=t,this.filter=t.initialFilter??"all",this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
      <div class="cos-shell">
        <aside class="cos-dock">
          <div class="dock-clock-wrap">
            <div class="dock-clock" style="font-size:17px;">影音</div>
            <div class="dock-pulse"><span class="dot on"></span><span>60fps</span></div>
          </div>
          <div class="dock-nav">
            <button class="dock-icon-btn" id="mediaBackBtn" title="返回桌面">
              <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              <span class="dock-icon-label">桌面</span>
            </button>
            <button class="dock-icon-btn" id="mediaUpBtn" title="上级目录">
              <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
              <span class="dock-icon-label">上级</span>
            </button>
            <button class="dock-icon-btn active" id="mediaFsBtn" title="全屏播放">
              <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
              <span class="dock-icon-label">全屏</span>
            </button>
          </div>
          <div style="font-size:10px;color:rgba(255,255,255,0.45);letter-spacing:0.6px;">H.264</div>
        </aside>
        <main class="cos-main">
          <div class="cos-topbar">
            <div class="cos-fluid-cloud" style="cursor:default;">
              <div class="fluid-text-group" style="padding-left:6px;">
                <span class="dot on"></span>
                <span>本地车机影院 & 无损音乐台 · 60fps 原画直放</span>
              </div>
            </div>
            <div class="cos-top-right">
              <div class="media-filter-pills" id="mediaFilterPills">
                <button class="stage-sub-pill ${this.filter==="all"?"active":""}" data-mfilter="all">全部</button>
                <button class="stage-sub-pill ${this.filter==="video"?"active":""}" data-mfilter="video">🎬 电影</button>
                <button class="stage-sub-pill ${this.filter==="audio"?"active":""}" data-mfilter="audio">🎵 音乐</button>
              </div>
            </div>
          </div>
          <div class="media-body">
            <div class="media-sidebar">
              <div class="media-roots" id="mediaRoots"></div>
              <div class="media-list" id="mediaList"></div>
            </div>
            <div class="media-player-pane">
              <div class="media-stage-box">
                <video id="mediaPlayer" controls playsinline></video>
                <div class="media-audio-stage" id="mediaAudioStage" style="display:none;">
                  <div class="media-disc" id="mediaDisc">
                    <div class="media-disc-core">🎵</div>
                  </div>
                  <div class="media-audio-title" id="mediaAudioTitle">无损音乐台</div>
                  <div class="media-audio-meta" id="mediaAudioMeta">本地局域网无损原声直出</div>
                </div>
              </div>
              <div class="media-now-bar">
                <span class="media-now-title" id="mediaNowTitle">请选择左侧电影或无损音乐</span>
                <div class="media-controls-bar">
                  <button class="btn" id="mediaSeekBackBtn" title="快退 15 秒">⏪ 15s</button>
                  <button class="btn" id="mediaPrevBtn" title="上一曲">⏮</button>
                  <button class="btn primary" id="mediaPlayToggleBtn" title="播放/暂停">⏯</button>
                  <button class="btn" id="mediaNextBtn" title="下一曲">⏭</button>
                  <button class="btn" id="mediaSeekFwdBtn" title="快进 15 秒">15s ⏩</button>
                  <button class="btn" id="mediaSpeedBtn" title="切换倍速">1.0x</button>
                  <button class="btn" id="mediaLoopBtn" title="切换循环模式">🔁 连播</button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    `,this.videoEl=document.getElementById("mediaPlayer"),this.audioStageEl=document.getElementById("mediaAudioStage"),this.audioTitleEl=document.getElementById("mediaAudioTitle"),this.audioMetaEl=document.getElementById("mediaAudioMeta"),this.audioDiscEl=document.getElementById("mediaDisc"),this.nowTitleEl=document.getElementById("mediaNowTitle"),this.playToggleBtn=document.getElementById("mediaPlayToggleBtn"),this.speedBtn=document.getElementById("mediaSpeedBtn"),this.loopBtn=document.getElementById("mediaLoopBtn"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp());const t=document.getElementById("mediaFsBtn"),e=()=>{if(!t)return;const s=N();t.classList.toggle("active",s);const i=t.querySelector(".dock-icon-label");i&&(i.textContent=s?"退出":"全屏")};this.unsubFs=q(e),e(),t?.addEventListener("click",()=>{const s=this.currentItem?.kind==="video"?this.videoEl:document.documentElement;R(s).then(e)}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),document.getElementById("mediaSeekBackBtn")?.addEventListener("click",()=>{this.videoEl.currentTime=Math.max(0,(this.videoEl.currentTime||0)-15)}),document.getElementById("mediaSeekFwdBtn")?.addEventListener("click",()=>{const s=Number.isFinite(this.videoEl.duration)?this.videoEl.duration:1/0;this.videoEl.currentTime=Math.min(s,(this.videoEl.currentTime||0)+15)}),this.playToggleBtn.addEventListener("click",()=>{this.videoEl.paused?this.videoEl.play().catch(()=>{}):this.videoEl.pause()}),this.speedBtn.addEventListener("click",()=>{this.speedIdx=(this.speedIdx+1)%W.length;const s=W[this.speedIdx];this.videoEl.playbackRate=s,this.speedBtn.textContent=`${s.toFixed(s%1===0?1:2)}x`}),this.loopBtn.addEventListener("click",()=>{this.singleLoop=!this.singleLoop,this.videoEl.loop=this.singleLoop,this.loopBtn.textContent=this.singleLoop?"🔂 单曲":"🔁 连播"}),document.querySelectorAll("[data-mfilter]").forEach(s=>{s.addEventListener("click",()=>{const i=s.dataset.mfilter;i&&(this.filter=i,document.querySelectorAll("[data-mfilter]").forEach(n=>n.classList.toggle("active",n.dataset.mfilter===i)),this.renderList())})}),this.videoEl.addEventListener("play",()=>{this.playToggleBtn.textContent="⏸",this.audioDiscEl.classList.add("spinning")}),this.videoEl.addEventListener("pause",()=>{this.playToggleBtn.textContent="▶️",this.audioDiscEl.classList.remove("spinning"),this.saveCurrentProgress(!0)}),this.videoEl.addEventListener("timeupdate",()=>this.saveCurrentProgress(!1)),this.videoEl.addEventListener("ended",()=>{this.clearCurrentProgress(),this.singleLoop||this.playRelative(1)}),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await f("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机/Mac App 的「影音」页添加本地电影或音乐文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认手机或 Mac 端服务已开启</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn"+(e.id===this.activeRootId?" primary":""),s.textContent=`📁 ${e.name}`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await f(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}getVisibleItems(){return this.filter==="all"?this.items:this.items.filter(t=>t.isDir||t.kind===this.filter)}renderList(){const t=document.getElementById("mediaList");t.innerHTML="";const e=this.getVisibleItems();if(e.length===0){t.innerHTML='<div class="media-item">当前目录暂无匹配文件，可切换上方筛选或进入子文件夹</div>';return}const s=O();for(const i of e){const n=document.createElement("div"),l=this.currentItem?.path===i.path;n.className="media-item"+(l?" active":"");const d=i.isDir?"📁":i.kind==="video"?"🎬":i.kind==="audio"?"🎵":"📄",r=s[this.progressKeyFor(i.path)],o=!i.isDir&&r&&r>10?` · 续播 ${Jt(r)}`:"",c=i.isDir?"":dt(i.size)+o;n.innerHTML=`<span class="media-row-name">${d} ${rt(i.name)}</span><span class="media-row-meta">${rt(c)}</span>`,n.onclick=()=>{i.isDir?(this.currentPath=i.path,this.loadList()):(i.kind==="video"||i.kind==="audio")&&this.playItem(i)},t.appendChild(n)}}playItem(t){this.saveCurrentProgress(!0),this.currentItem=t;const e=t.kind==="audio";if(this.audioStageEl.style.display=e?"flex":"none",e){const n=t.name.includes(".")?t.name.split(".").pop().toUpperCase():"AUDIO";this.audioTitleEl.textContent=t.name.replace(/\.[^.]+$/,""),this.audioMetaEl.textContent=`${n} · ${dt(t.size)} · 本地无损直出`}const s=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=A(`/api/media/stream?${s.toString()}`),this.videoEl.playbackRate=W[this.speedIdx],this.videoEl.loop=this.singleLoop;const i=O()[this.progressKeyFor(t.path)];if(i&&i>8&&t.kind==="video"){const n=()=>{Number.isFinite(this.videoEl.duration)&&i<this.videoEl.duration-10&&(this.videoEl.currentTime=i),this.videoEl.removeEventListener("loadedmetadata",n)};this.videoEl.addEventListener("loadedmetadata",n)}this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:e?"JY Cast 无损音乐台":"JY Cast 本地车机影院"})),this.renderList()}playRelative(t){const e=this.getVisibleItems().filter(n=>!n.isDir&&(n.kind==="video"||n.kind==="audio"));if(e.length===0)return;const s=e.findIndex(n=>n.path===this.currentItem?.path),i=s<0?0:(s+t+e.length)%e.length;this.playItem(e[i])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}progressKeyFor(t){return`${this.activeRootId}:${t}`}saveCurrentProgress(t){if(!this.currentItem||this.currentItem.kind!=="video")return;const e=performance.now();if(!t&&e-this.lastSavedAt<3e3)return;const s=this.videoEl.currentTime||0,i=this.videoEl.duration||0;if(s<8||i>0&&s/i>.96)return;this.lastSavedAt=e;const n=O();n[this.progressKeyFor(this.currentItem.path)]=Math.floor(s),lt(n)}clearCurrentProgress(){if(!this.currentItem)return;const t=O();delete t[this.progressKeyFor(this.currentItem.path)],lt(t)}destroy(){this.saveCurrentProgress(!0),this.unsubFs?.(),this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function O(){try{const a=localStorage.getItem(Bt);if(a)return JSON.parse(a)}catch{}return{}}function lt(a){try{const t=Object.entries(a).slice(-60);localStorage.setItem(Bt,JSON.stringify(Object.fromEntries(t)))}catch{}}function Jt(a){const t=Math.floor(a/60),e=Math.floor(a%60);return`${t}:${String(e).padStart(2,"0")}`}function dt(a){return a>=1024*1024*1024?(a/(1024*1024*1024)).toFixed(1)+" GB":a>=1024*1024?(a/(1024*1024)).toFixed(1)+" MB":a>=1024?Math.round(a/1024)+" KB":a+" B"}function rt(a){return a.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const K={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function ht(a){if(!a||typeof a!="object")return structuredClone(K);const t=Array.isArray(a.widgets)?a.widgets.filter(e=>!!(e&&typeof e.id=="string"&&typeof e.title=="string")).map((e,s)=>({id:e.id,type:e.type??"link",title:e.title,subtitle:e.subtitle??"",url:e.url,color:e.color||"#1e293b",enabled:e.enabled!==!1,order:typeof e.order=="number"?e.order:s})).sort((e,s)=>e.order-s.order):structuredClone(K.widgets);return{portalMode:a.portalMode==="custom_site"?"custom_site":"dashboard",theme:a.theme==="amoled"?"amoled":a.theme==="light"?"light":"dark",showClock:a.showClock!==!1,showStatusBar:a.showStatusBar!==!1,customSiteEntry:typeof a.customSiteEntry=="string"&&a.customSiteEntry.trim()?a.customSiteEntry.trim():"index.html",widgets:t}}function Ut(a){return[...a.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const St="jycast_web_theme_v1",V=[[0,0],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];let et="dark",J=0,pt=null;function Yt(a){return a==="light"?"light":a==="amoled"?"amoled":"dark"}function zt(){try{const a=localStorage.getItem(St);if(a==="dark"||a==="light"||a==="amoled")return a}catch{}return null}function Gt(a){try{localStorage.setItem(St,a)}catch{}}function Xt(){return et}function T(a,t=!1){const e=Yt(a);et=e,t&&Gt(e);const s=document.documentElement,i=document.body;s.classList.toggle("theme-light",e==="light"),s.classList.toggle("theme-amoled",e==="amoled"),s.classList.toggle("theme-dark",e==="dark"),i.classList.toggle("light",e==="light"),i.classList.toggle("amoled",e==="amoled");const n=e==="light"?"light only":"dark only";s.style.colorScheme=n,i.style.colorScheme=n;const l=document.getElementById("metaThemeColor");l&&(l.content=e==="light"?"#f4f6fb":e==="amoled"?"#000000":"#080b12")}function Kt(a=et){return a==="dark"?"amoled":a==="amoled"?"light":"dark"}function Qt(){if(pt!==null)return;const a=()=>{const[t,e]=V[J%V.length];document.documentElement.style.setProperty("--ltpo-shift-x",`${t}px`),document.documentElement.style.setProperty("--ltpo-shift-y",`${e}px`),J=(J+1)%V.length};a(),pt=window.setInterval(a,18e4)}const U=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,Zt='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';class te{constructor(t){this.clockTimer=null,this.lastClockStr="",this.nowPlayingTimer=null,this.toastTimer=null,this.unsubFs=null,this.stageTab="featured",this.phoneFilter="car",this.phoneQuery="",this.pinnedPkgs=bt(),this.navShortcuts=Ct(),this.phoneApps=[],this.phoneAppsLoaded=!1,this.phoneAppsLoading=!1,this.nowPlaying=null,this.opts=t,this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3),this.ensureProDataIfReady(),this.nowPlayingTimer=window.setInterval(()=>void this.pollNowPlaying(),4500),this.unsubFs=q(()=>this.syncDockFullscreenBtn())}syncDockFullscreenBtn(){const t=document.getElementById("dockFsBtn");if(!t)return;const e=N();t.classList.toggle("active",e);const s=t.querySelector(".dock-icon-label");s&&(s.textContent=e?"退出":"全屏")}isAndroidAppsReady(){const t=this.opts.getInfo();return!!(t&&(t.platform==="android"||t.appsAvailable))}isProReady(){const t=this.opts.getInfo();return!!(t?.advancedEnabled&&t?.shizukuReady)}ensureProDataIfReady(){this.isAndroidAppsReady()&&!this.phoneAppsLoaded&&!this.phoneAppsLoading&&this.fetchPhoneApps(),this.isProReady()&&this.pollNowPlaying()}async fetchPhoneApps(){this.phoneAppsLoading=!0;try{const t=await f("/api/apps");t.ok&&(this.phoneApps=await t.json(),this.phoneAppsLoaded=!0,this.renderStageBodyOnly())}catch{}finally{this.phoneAppsLoading=!1}}async pollNowPlaying(){if(this.isProReady())try{const t=await f("/api/shizuku/now-playing");if(!t.ok)return;this.nowPlaying=await t.json(),this.updateNowPlayingDom()}catch{}}updateNowPlayingDom(){const t=document.getElementById("portalNpTitle"),e=document.getElementById("portalNpArtist"),s=document.getElementById("portalNpState"),i=document.getElementById("portalNpPlayBtn");!t||!e||!s||!i||(this.nowPlaying?.active&&this.nowPlaying.title?(t.textContent=this.nowPlaying.title,e.textContent=this.nowPlaying.artist||"手机正在播放媒体",s.textContent=this.nowPlaying.playing?"播放中":"已暂停",s.classList.toggle("live",this.nowPlaying.playing),i.textContent=this.nowPlaying.playing?"⏸":"▶️"):(t.textContent="手机媒体待机中",e.textContent="点下方按钮直接控手机音乐，无需投屏",s.textContent="待机",s.classList.remove("live"),i.textContent="⏯"))}render(){const t=document.activeElement?.tagName;if(t==="INPUT"||t==="TEXTAREA"){this.ensureProDataIfReady(),this.updateLiveBadgesOnly();return}const e=this.opts.getConfig(),s=this.opts.getInfo(),i=this.opts.isWsConnected(),n=this.isAndroidAppsReady(),l=this.isProReady();!n&&this.stageTab==="phone"&&(this.stageTab="featured"),this.ensureProDataIfReady();const d=Xt();T(d,!1);const r=this.opts.container;r.innerHTML="";const o=document.createElement("div");o.className="cos-shell";const c=document.createElement("aside");c.className="cos-dock";const p=i?s?.casting?"dot live":"dot on":"dot";c.innerHTML=`
      <div class="dock-clock-wrap">
        ${e.showClock?`<div class="dock-clock" id="dockClock">${Y()}</div>`:""}
        <div class="dock-pulse"><span class="${p}" id="dockStatusDot"></span><span id="dockStatusTxt">${s?.casting?"LIVE":i?"在线":"离线"}</span></div>
      </div>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
          <span class="dock-icon-label">桌面</span>
        </button>
        <button class="dock-icon-btn" id="dockMediaBtn" title="本地影院与音乐">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span class="dock-icon-label">影音</span>
        </button>
        <button class="dock-icon-btn ${s?.casting?"live-ring":""}" id="dockCastBtn" title="实时投屏（增强功能）">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 1 8 8"/><path d="M2 16a5 5 0 0 1 4 4"/><line x1="2" y1="20" x2="2.01" y2="20"/></svg>
          <span class="dock-icon-label">投屏</span>
        </button>
        <button class="dock-icon-btn" id="dockFsBtn" title="全屏显示">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
          <span class="dock-icon-label">全屏</span>
        </button>
      </div>
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 JY Cast · 帮助与合规">${U}</button>
    `,o.appendChild(c);const h=document.createElement("main");if(h.className="cos-main",e.showStatusBar){const m=document.createElement("div");m.className="cos-topbar";const b=s?`${s.deviceName} · ${s.casting?s.sourceName||"投屏运行中":l?"原生导航与直达就绪":"座舱互联已就绪"}`:i?"设备已连接":"正在连接手机或 Mac...",k=s?.ips?.[0]?`${s.ips[0]}:${s.port}`:window.location.host,E=d==="light"?"☀️ 凝光浅色":d==="amoled"?"🌑 纯黑 LTPO":"🌙 光场深色";m.innerHTML=`
        <div class="cos-fluid-cloud ${s?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${U}</span>
          <div class="fluid-text-group">
            <span class="${p}"></span>
            <span>${g(b)}</span>
          </div>
          <span class="fluid-cta">${s?.casting?"切入投屏 →":"实时投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${g(k)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${E}</button>
          <div class="cos-chip" id="topDateChip">${ee()}</div>
        </div>
      `,h.appendChild(m)}const u=document.createElement("div");u.className="cos-cockpit-grid cos-cockpit-webfirst",u.appendChild(this.buildLeftPillar(e,s,n,l)),u.appendChild(this.buildAppStage(e,s,n,l)),h.appendChild(u),o.appendChild(h);const v=document.createElement("div");v.id="portalToast",v.className="cos-portal-toast",v.style.display="none",o.appendChild(v),r.appendChild(o),c.querySelector("#dockHomeBtn")?.addEventListener("click",()=>{this.stageTab!=="featured"&&(this.stageTab="featured",this.syncStageTabButtons(),this.renderStageBodyOnly(!0))}),c.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),c.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),c.querySelector("#dockFsBtn")?.addEventListener("click",()=>{R(document.documentElement).then(()=>this.syncDockFullscreenBtn())}),this.syncDockFullscreenBtn(),c.querySelector("#dockAboutBtn")?.addEventListener("click",()=>this.openAboutModal(s)),h.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),h.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const m=Kt(d);this.opts.onSelectTheme?this.opts.onSelectTheme(m):(T(m,!0),this.render())}),this.renderStageBodyOnly(),this.updateNowPlayingDom()}buildLeftPillar(t,e,s,i){const n=document.createElement("section");n.className="cos-left-pillar";const l=document.createElement("div");l.className="cos-flux-card";const d=e?`${e.deviceName} · ${i?"独立副屏与原生直达就绪":s?"免 Shizuku 车机应用直达就绪":"60fps 纯局域网互联"}`:"请保持车机与手机/Mac 处于同一局域网";if(l.innerHTML=`
      <div class="flux-row">
        <div class="flux-left">
          ${t.showClock?`<div class="flux-time" id="heroFluxClock">${Y()}</div>`:""}
          <div class="flux-date" id="heroFluxDate">${se()}</div>
          <div class="flux-host">${g(d)}</div>
        </div>
        <div class="flux-mini-orb">
          <div class="flux-orb-ring"></div>
          <div class="flux-orb-core">${U}</div>
        </div>
      </div>
    `,n.appendChild(l),s){const c=document.createElement("div");c.className="cos-nav-card";const p=this.navShortcuts.home?ut(this.navShortcuts.home,10):"点此设置家的地址",h=this.navShortcuts.work?ut(this.navShortcuts.work,10):"点此设置公司地址";c.innerHTML=`
        <div class="pillar-card-head">
          <span class="pillar-card-title">🧭 原生车机导航</span>
          <button class="pillar-ghost-btn" id="portalNavSettingsBtn">⚙ 地址</button>
        </div>
        <div class="nav-quick-grid">
          <button class="nav-shortcut-btn" id="portalNavHomeBtn">
            <span class="nav-ico">🏠</span>
            <span class="nav-meta"><strong>导航回家</strong><small>${g(p)}</small></span>
          </button>
          <button class="nav-shortcut-btn" id="portalNavWorkBtn">
            <span class="nav-ico">🏢</span>
            <span class="nav-meta"><strong>去公司</strong><small>${g(h)}</small></span>
          </button>
        </div>
        <div class="nav-search-row">
          <input class="nav-search-input" id="portalNavInput" type="text" placeholder="输入目的地，直接拉起高德/百度原生导航..." autocomplete="off" />
          <button class="nav-go-btn" id="portalNavGoBtn">出发 →</button>
        </div>
      `,n.appendChild(c),c.querySelector("#portalNavSettingsBtn")?.addEventListener("click",()=>this.openNavSettingsModal()),c.querySelector("#portalNavHomeBtn")?.addEventListener("click",()=>{this.navShortcuts.home?this.triggerNativeNavigation(this.navShortcuts.home):this.openNavSettingsModal()}),c.querySelector("#portalNavWorkBtn")?.addEventListener("click",()=>{this.navShortcuts.work?this.triggerNativeNavigation(this.navShortcuts.work):this.openNavSettingsModal()});const u=c.querySelector("#portalNavInput"),v=()=>{const b=u.value.trim();if(!b){this.showToast("请输入目的地名称");return}this.triggerNativeNavigation(b)};c.querySelector("#portalNavGoBtn")?.addEventListener("click",v),u.addEventListener("keydown",b=>{b.key==="Enter"&&(b.preventDefault(),v())});const m=document.createElement("div");m.className="cos-now-card",m.innerHTML=`
        <div class="pillar-card-head">
          <span class="pillar-card-title">🎵 手机音乐控制</span>
          <span class="card-tag" id="portalNpState">${i?"待机":"免投屏直控"}</span>
        </div>
        <div class="np-info">
          <div class="np-title" id="portalNpTitle">${i?"手机媒体待机中":"直接控制手机音乐播放"}</div>
          <div class="np-artist" id="portalNpArtist">无需投屏 · 点下方大键随时暂停、切歌与调音量</div>
        </div>
        <div class="np-controls">
          <button class="np-btn" data-np-key="VOL_DOWN" title="音量减">🔉</button>
          <button class="np-btn" data-np-key="MEDIA_PREV" title="上一首">⏮</button>
          <button class="np-btn primary" id="portalNpPlayBtn" data-np-key="MEDIA_PLAY_PAUSE" title="播放/暂停">⏯</button>
          <button class="np-btn" data-np-key="MEDIA_NEXT" title="下一首">⏭</button>
          <button class="np-btn" data-np-key="VOL_UP" title="音量加">🔊</button>
        </div>
      `,n.appendChild(m),m.querySelectorAll("[data-np-key]").forEach(b=>{b.addEventListener("click",()=>{const k=b.dataset.npKey;k&&(this.opts.ws.sendJson({type:"control",payload:{t:"key",code:k}}),i&&window.setTimeout(()=>void this.pollNowPlaying(),600))})})}else{const c=document.createElement("div");c.className="cos-media-hero cos-media-pillar",c.innerHTML=`
        <div class="card-head">
          <div class="card-icon-squircle" style="background:linear-gradient(145deg,#10b981cc,#05966988);border-color:rgba(167,243,208,0.42);">🎬</div>
          <span class="card-tag">60fps 硬件直解</span>
        </div>
        <div class="media-hero-mid">
          <div class="card-title">本地车机影院 & 音乐台</div>
          <div class="card-sub">原画直放 · 断点续播 · 倍速切换 · 大封面无损连播</div>
        </div>
        <div class="media-hero-foot">
          <div class="hero-specs">
            <span class="spec-pill">MP4 / MKV</span>
            <span class="spec-pill">FLAC / MP3</span>
          </div>
          <span class="cos-soft-btn">进入影音 →</span>
        </div>
      `,c.addEventListener("click",()=>this.opts.navigate("/media")),n.appendChild(c)}const r=!!e?.casting,o=document.createElement("div");return o.className=`cos-cast-mini-card${r?" live":""}`,o.innerHTML=`
      <div class="cast-mini-left" id="portalEnterCastArea">
        <span class="cast-mini-ico">📡</span>
        <div class="cast-mini-text">
          <div class="cast-mini-title">${r?`LIVE · ${g(e?.sourceName||"投屏运行中")}`:"实时投屏（增强功能）"}</div>
          <div class="cast-mini-sub">${r?"点击立即切入 60fps 投屏画面":"按需观看手机 / Mac 屏幕并触摸反控"}</div>
        </div>
      </div>
      <div class="cast-mini-actions">
        ${r&&e?.virtualMode&&i?'<button class="cast-mini-stop" id="portalStopVirtualBtn" title="关闭后台虚拟副屏省电">⏹</button>':""}
        <button class="cast-mini-go" id="portalEnterCastBtn">${r?"观看":"进入"} →</button>
      </div>
    `,n.appendChild(o),o.querySelector("#portalEnterCastArea")?.addEventListener("click",()=>this.opts.navigate("/cast")),o.querySelector("#portalEnterCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),o.querySelector("#portalStopVirtualBtn")?.addEventListener("click",async c=>{c.stopPropagation();try{await f("/api/shizuku/stop-virtual",{method:"POST"}),this.showToast("已关闭后台虚拟副屏，手机更省电")}catch{this.showToast("关闭副屏失败")}}),n}buildAppStage(t,e,s,i){const n=document.createElement("section");n.className="cos-app-stage";const l=e?.virtualDpi||200;n.innerHTML=`
      <div class="stage-head">
        <div class="stage-tabs" id="portalStageTabs">
          <button class="stage-tab ${this.stageTab==="featured"?"active":""}" data-stage-tab="featured">★ 座舱应用中心</button>
          <button class="stage-tab ${this.stageTab==="music"?"active":""}" data-stage-tab="music">♫ 音乐网页版</button>
          ${s?`<button class="stage-tab ${this.stageTab==="phone"?"active":""}" data-stage-tab="phone">📱 车机/HD 原生</button>`:""}
          <button class="stage-tab ${this.stageTab==="web"?"active":""}" data-stage-tab="web">🌐 本地与站点</button>
        </div>
        <div class="stage-head-right" id="portalStageControls">
          ${i?`
            <div class="stage-dpi-pills" title="虚拟副屏布局密度">
              <button class="stage-dpi-btn ${l===180?"active":""}" data-portal-dpi="180">平板180</button>
              <button class="stage-dpi-btn ${l===200?"active":""}" data-portal-dpi="200">推荐200</button>
              <button class="stage-dpi-btn ${l===240?"active":""}" data-portal-dpi="240">大字240</button>
            </div>
          `:`
            <span class="stage-tip-badge">2032×960 原生横屏适配</span>
          `}
        </div>
      </div>

      ${s?`
        <div class="stage-phone-bar" id="portalPhoneBar" style="display:${this.stageTab==="phone"?"flex":"none"};">
          <div class="stage-sub-pills">
            <button class="stage-sub-pill ${this.phoneFilter==="car"?"active":""}" data-phone-filter="car">🚗 全部车机/HD</button>
            <button class="stage-sub-pill ${this.phoneFilter==="nav"?"active":""}" data-phone-filter="nav">🧭 导航</button>
            <button class="stage-sub-pill ${this.phoneFilter==="music"?"active":""}" data-phone-filter="music">🎵 音乐</button>
            <button class="stage-sub-pill ${this.phoneFilter==="video"?"active":""}" data-phone-filter="video">🎬 影音</button>
          </div>
          <div class="stage-phone-right">
            <input class="stage-search-input" id="portalAppSearch" type="search" value="${g(this.phoneQuery)}" placeholder="搜索已装车机/HD版 App..." autocomplete="off" />
          </div>
        </div>
      `:""}

      <div class="stage-body" id="portalStageBody"></div>
    `,n.querySelectorAll("[data-stage-tab]").forEach(r=>{r.addEventListener("click",()=>{const o=r.dataset.stageTab;!o||o===this.stageTab||(this.stageTab=o,this.syncStageTabButtons(),this.renderStageBodyOnly(!0))})}),n.querySelectorAll("[data-phone-filter]").forEach(r=>{r.addEventListener("click",()=>{const o=r.dataset.phoneFilter;o&&(this.phoneFilter=o,n.querySelectorAll("[data-phone-filter]").forEach(c=>c.classList.toggle("active",c.dataset.phoneFilter===o)),this.renderStageBodyOnly())})}),n.querySelectorAll("[data-portal-dpi]").forEach(r=>{r.addEventListener("click",async()=>{const o=Number(r.dataset.portalDpi||200);try{await f("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dpi:o})}),n.querySelectorAll("[data-portal-dpi]").forEach(c=>c.classList.toggle("active",Number(c.dataset.portalDpi)===o)),this.showToast(`副屏布局密度已设为 ${o} DPI`)}catch{this.showToast("调整副屏 DPI 失败")}})});const d=n.querySelector("#portalAppSearch");return d?.addEventListener("input",()=>{this.phoneQuery=d.value,this.renderStageBodyOnly()}),n}syncStageTabButtons(){document.querySelectorAll("[data-stage-tab]").forEach(e=>e.classList.toggle("active",e.dataset.stageTab===this.stageTab));const t=document.getElementById("portalPhoneBar");t&&(t.style.display=this.stageTab==="phone"?"flex":"none")}renderStageBodyOnly(t=!1){const e=document.getElementById("portalStageBody");if(!e)return;e.innerHTML="",t&&(e.classList.remove("stage-body-swap"),e.offsetWidth,e.classList.add("stage-body-swap"));const s=this.opts.getConfig(),i=this.opts.getInfo(),n=this.isAndroidAppsReady(),l=this.isProReady(),r=Ut(s).filter(h=>h.type!=="cast"&&h.type!=="media");if(this.stageTab==="music"){const h=document.createElement("div");h.className="stage-featured-wrap",h.appendChild(this.buildSodaHeroCard(n,l));const u=document.createElement("div");u.className="cos-web-cards-grid";for(const v of j.filter(m=>!m.isSoda))u.appendChild(this.buildMusicWebCard(v));u.appendChild(this.buildNativeWebCard({icon:"💿",color:"#7c3aed",tag:"本地无损",title:"本地无损音乐台",subtitle:"FLAC / MP3 大封面连播 · 零广告零登录",onClick:()=>this.opts.navigate("/media?filter=audio")})),h.appendChild(u),e.appendChild(h);return}if(this.stageTab==="phone"&&n){if(!this.phoneAppsLoaded){e.innerHTML='<div class="stage-empty">正在扫描手机上的车机版与 HD 平板版应用...</div>';return}const h=G(this.phoneApps,this.phoneFilter,this.phoneQuery,this.pinnedPkgs);if(h.length===0){e.innerHTML=`
          <div class="stage-empty-guide">
            <div class="guide-title">🚗 仅展示适配车机大屏的「车机版 / HD 版」应用</div>
            <div class="guide-desc">为保证原生横屏体验，已自动过滤手机竖屏 App。推荐在手机安装以下原生横屏版本，安装后将自动出现在此处并支持一键直达：</div>
            <div class="guide-chips">
              <span>🥤 汽水音乐车载版</span>
              <span>🧭 高德地图车机版</span>
              <span>💚 QQ音乐车机/HD版</span>
              <span>🎵 网易云车机版</span>
              <span>📺 哔哩哔哩 HD</span>
              <span>🎙️ 喜马拉雅车机版</span>
            </div>
          </div>
        `;return}const u=document.createElement("div");u.className="cos-app-matrix";for(const v of h)u.appendChild(this.buildPhoneAppTile(v));e.appendChild(u);return}if(this.stageTab==="web"){const h=document.createElement("div");h.className="cos-web-cards-grid",h.appendChild(this.buildNativeWebCard({icon:"🎬",color:"#10b981",tag:"60fps 硬解",title:"本地车机影院",subtitle:"MP4/MKV 断点续播 · 倍速 · 零投屏原生流畅",onClick:()=>this.opts.navigate("/media?filter=video")})),h.appendChild(this.buildNativeWebCard({icon:"🎵",color:"#0284c7",tag:"无损音乐台",title:"本地无损音乐",subtitle:"FLAC / MP3 大封面连播 · 上下切歌盲操",onClick:()=>this.opts.navigate("/media?filter=audio")}));for(const u of r)h.appendChild(this.buildWidgetWebCard(u,i));e.appendChild(h);return}const o=document.createElement("div");if(o.className="stage-featured-wrap",o.appendChild(this.buildSodaHeroCard(n,l)),n){const h=G(this.phoneApps,"car","",this.pinnedPkgs);if(h.length>0){const u=document.createElement("div");u.className="stage-sec-head",u.innerHTML=`
          <span>📱 车机版 / HD 原生直达 <small>（${l?"独立副屏无感切屏":"免 Shizuku · 点图标直接拉起"}）</small></span>
          <button class="pillar-ghost-btn" id="portalSeeAllPhoneBtn">全部 (${h.length}) →</button>
        `,u.querySelector("#portalSeeAllPhoneBtn")?.addEventListener("click",()=>{this.stageTab="phone",this.render()}),o.appendChild(u);const v=document.createElement("div");v.className="cos-app-matrix compact";for(const m of h.slice(0,10))v.appendChild(this.buildPhoneAppTile(m));o.appendChild(v)}}const c=document.createElement("div");c.className="stage-sec-head",c.innerHTML=`
      <span>🎵 音乐网页版 & 本地影院 <small>（零投屏，车机浏览器直接运行）</small></span>
      <button class="pillar-ghost-btn" id="portalSeeMusicHubBtn">更多音乐网站 →</button>
    `,c.querySelector("#portalSeeMusicHubBtn")?.addEventListener("click",()=>{this.stageTab="music",this.render()}),o.appendChild(c);const p=document.createElement("div");p.className="cos-web-cards-grid",p.appendChild(this.buildMusicWebCard(j[1])),p.appendChild(this.buildMusicWebCard(j[2])),p.appendChild(this.buildNativeWebCard({icon:"🎬",color:"#10b981",tag:"60fps 影院",title:"本地车机影院",subtitle:"断点续播 · 倍速 · MP4/MKV 硬件直解",onClick:()=>this.opts.navigate("/media?filter=video")}));for(const h of r)p.appendChild(this.buildWidgetWebCard(h,i));o.appendChild(p),e.appendChild(o)}findSodaCarApp(){return this.phoneApps.find(t=>t.packageName==="com.luna.music.car"||t.carEdition&&t.label.includes("汽水"))}buildSodaHeroCard(t,e){const s=t?this.findSodaCarApp():void 0,i=document.createElement("div");return i.className="cos-soda-hero",i.innerHTML=`
      <div class="soda-left">
        <div class="soda-icon">🥤</div>
        <div class="soda-copy">
          <div class="soda-title-row">
            <strong>汽水音乐 · 车机专属入口</strong>
            <span class="soda-pill">${s?e?"已检测到车载版 · 副屏秒开":"已检测到车载版 · 点击打开":"车载版优先 / 官网引导"}</span>
          </div>
          <div class="soda-sub">${s?e?"点击立即无感拉起原生横屏「汽水音乐车载版」，主屏左侧同步歌名与切歌控制":"免 Shizuku 可直接拉起手机上的「汽水音乐车载版」，配合主屏镜像与无障碍即可大屏操控":"汽水音乐官方网页端暂未开放在线播放，点此查看官方「车载版 APK」直达或切换网易云/QQ音乐网页版"}</div>
        </div>
      </div>
      <div class="soda-actions">
        <button class="soda-cta-btn" id="portalSodaLaunchBtn">${s?"立即打开车载版 →":"车机使用方案 →"}</button>
      </div>
    `,i.addEventListener("click",()=>{s?this.quickLaunchPhoneApp(s):this.openSodaGuideModal()}),i}buildMusicWebCard(t){return this.buildNativeWebCard({icon:t.icon,color:t.color,tag:t.tag,title:t.title,subtitle:t.subtitle,onClick:()=>{t.embeddable?this.openEmbeddedWebShell(`${t.title}（如扫码受限可点右上角独立打开）`,t.url):window.location.href=t.url}})}openSodaGuideModal(){document.getElementById("portalSodaModal")?.remove();const t=document.createElement("div");t.id="portalSodaModal",t.className="cos-modal-backdrop",t.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">🥤 汽水音乐车机端使用方案</div>
            <div class="cos-modal-sub">经 2032×960 实测：抖音汽水音乐官网目前仅为客户端下载页，暂未提供网页在线播放器</div>
          </div>
          <button class="cast-pop-close" id="sodaCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>推荐方案 1（最佳原生横屏体验）：</strong>在手机安装官方<strong>「汽水音乐车载版」</strong>（包名 <code>com.luna.music.car</code>，官网直接提供「车载版」下载），开启 JY Cast 高级模式后，主屏点击即可后台自动拉起原生横屏界面，且左侧音乐卡实时同步歌名与切歌！</p>
          <p><strong>推荐方案 2（免安装零投屏听歌）：</strong>可直接使用已实测可用的<strong>网易云音乐网页版</strong>（带底部完整播控条）、<strong>QQ音乐网页版</strong>或内置<strong>本地无损音乐台</strong>。</p>
        </div>
        <div class="cos-modal-actions" style="gap:10px;flex-wrap:wrap;">
          <button class="btn" id="sodaGoNeteaseBtn">打开网易云网页版</button>
          <button class="btn" id="sodaGoOfficialBtn">访问汽水音乐官网 ↗</button>
          <button class="cos-primary-btn" id="sodaOkBtn" style="height:44px;padding:0 22px;font-size:14px;">知道了</button>
        </div>
      </div>
    `,document.body.appendChild(t);const e=()=>t.remove();t.querySelector("#sodaCloseBtn")?.addEventListener("click",e),t.querySelector("#sodaOkBtn")?.addEventListener("click",e),t.querySelector("#sodaGoNeteaseBtn")?.addEventListener("click",()=>{e(),this.openEmbeddedWebShell("网易云音乐网页版","https://music.163.com/")}),t.querySelector("#sodaGoOfficialBtn")?.addEventListener("click",()=>{e(),window.location.href="https://music.douyin.com/qishui"}),t.addEventListener("click",s=>{s.target===t&&e()})}buildPhoneAppTile(t){const e=this.pinnedPkgs.has(t.packageName),s=document.createElement("div");s.className="portal-app-tile",s.setAttribute("role","button"),s.tabIndex=0;const i=document.createElement("button");i.className=`portal-app-pin${e?" pinned":""}`,i.title=e?"取消置顶":"置顶到座舱首页",i.textContent=e?"★":"☆",i.addEventListener("click",c=>{c.stopPropagation(),this.pinnedPkgs.has(t.packageName)?this.pinnedPkgs.delete(t.packageName):this.pinnedPkgs.add(t.packageName),yt(this.pinnedPkgs),this.renderStageBodyOnly()});const n=document.createElement("span");n.className="portal-app-badge",n.style.background=t.color||"#6B21D9";const l=Array.from(t.label)[0]||"A",d=document.createElement("img");d.className="portal-app-icon",d.alt="",d.loading="lazy",d.src=A(`/api/apps/icon?pkg=${encodeURIComponent(t.packageName)}`),d.addEventListener("error",()=>{d.remove(),n.textContent=l}),n.appendChild(d);const r=document.createElement("span");r.className="portal-app-label",r.textContent=t.label;const o=document.createElement("span");return o.className="portal-app-tag car-ed",o.textContent=t.categoryLabel||"车机/HD",s.append(i,n,r,o),s.addEventListener("click",()=>void this.quickLaunchPhoneApp(t)),s}buildNativeWebCard(t){const e=document.createElement("div");return e.className="cos-web-card",e.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle sm" style="background:linear-gradient(145deg,${g(t.color)}dd,${g(t.color)}66);border-color:rgba(255,255,255,0.28);">${t.icon}</div>
        <span class="card-tag ${t.tagLive?"live":""}">${g(t.tag)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="web-card-title">${g(t.title)}</div>
          <div class="web-card-sub">${g(t.subtitle)}</div>
        </div>
        <span class="mini-arrow">${Zt}</span>
      </div>
    `,e.addEventListener("click",t.onClick),e}buildWidgetWebCard(t,e){const s=t.type==="custom",i=s?e?.customSiteConfigured?"已挂载站点":"本地 HTML":"Web 应用";return this.buildNativeWebCard({icon:s?"🧩":"🌐",color:t.color||"#6b21d9",tag:i,tagLive:s&&!!e?.customSiteConfigured,title:t.title,subtitle:t.subtitle||t.url||"在手机/Mac App 中可自定义",onClick:()=>{if(s){if(!e?.customSiteConfigured){this.showToast("请在手机或 Mac 的 JY Cast「页面」中导入本地 HTML / ZIP 站点");return}const n=this.opts.getConfig().customSiteEntry||"index.html";this.openEmbeddedWebShell(t.title,A(`/custom/${encodeURI(n)}`))}else t.url&&(window.location.href=t.url)}})}openEmbeddedWebShell(t,e){document.getElementById("portalWebShell")?.remove();const s=document.createElement("div");s.id="portalWebShell",s.className="cos-web-shell-overlay",s.innerHTML=`
      <div class="web-shell-bar">
        <button class="web-shell-back" id="webShellBackBtn">← 返回座舱</button>
        <span class="web-shell-title">${g(t)}</span>
        <div class="web-shell-actions">
          <button class="web-shell-ext" id="webShellFsBtn">⛶ 全屏</button>
          <a class="web-shell-ext" href="${g(e)}">独立打开 ↗</a>
        </div>
      </div>
      <iframe class="web-shell-frame" src="${g(e)}" allow="autoplay; fullscreen"></iframe>
    `,document.body.appendChild(s);const i=s.querySelector("#webShellFsBtn"),n=()=>{i&&(i.textContent=N()?"✕ 退出全屏":"⛶ 全屏")},l=q(n);n(),i?.addEventListener("click",()=>{R(s).then(n)}),s.querySelector("#webShellBackBtn")?.addEventListener("click",()=>{l(),s.remove()})}async quickLaunchPhoneApp(t){const e=this.isProReady(),s=this.showLaunchingOverlay(`正在打开 ${t.label}...`,e?"后台自动开启横屏虚拟副屏并直达应用":"正在拉起手机端的原生横屏车机版应用");try{const i=await f("/api/apps/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageName:t.packageName,activityName:t.activityName,mode:"fullscreen"})}),n=await i.json().catch(()=>({}));if(s(),i.ok&&n.ok)if(n.casting)this.opts.navigate("/cast");else if(n.needMirrorStart){const l=n.balReady===!1?"（如手机未弹出，请在手机 JY Cast 开启「悬浮窗/后台拉起」权限）":"";this.showToast(`已在手机拉起 ${t.label}：在手机点一次「主屏镜像」即可在车机大屏观看与操控${l}`)}else this.opts.navigate("/cast");else this.showToast(n.error||`启动 ${t.label} 失败`)}catch{s(),this.showToast(`启动 ${t.label} 失败，请检查局域网连接`)}}async triggerNativeNavigation(t){const e=this.isProReady(),s=this.showLaunchingOverlay(`正在规划前往「${t}」...`,e?"自动拉起手机高德 / 百度原生横屏导航":"正在拉起手机高德 / 百度导航算路");try{const i=await f("/api/apps/navigate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({destination:t,provider:this.navShortcuts.provider})}),n=await i.json().catch(()=>({}));s(),i.ok&&n.ok?n.casting?this.opts.navigate("/cast"):n.needMirrorStart?this.showToast(`已在手机开启 ${n.provider||"地图"} 导航：在手机点一次「主屏镜像」即可投到大屏`):this.opts.navigate("/cast"):this.showToast(n.error||"拉起原生导航失败")}catch{s(),this.showToast("拉起原生导航失败，请检查连接")}}showLaunchingOverlay(t,e){document.getElementById("portalLaunchingOverlay")?.remove();const s=document.createElement("div");return s.id="portalLaunchingOverlay",s.className="cos-modal-backdrop",s.innerHTML=`
      <div class="cos-modal-card cos-launching-card">
        <div class="launching-spinner"></div>
        <div class="cos-modal-title">${g(t)}</div>
        <div class="cos-modal-sub">${g(e)}</div>
      </div>
    `,document.body.appendChild(s),()=>s.remove()}openNavSettingsModal(){document.getElementById("portalNavModal")?.remove();const t=document.createElement("div");t.id="portalNavModal",t.className="cos-modal-backdrop",t.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">🧭 设置常用导航地址</div>
            <div class="cos-modal-sub">保存在本车机浏览器本地，点击「回家 / 去公司」直达高德或百度原生导航</div>
          </div>
          <button class="cast-pop-close" id="navModalCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="nav-modal-form">
          <label class="nav-field">
            <span>🏠 家的地址</span>
            <input class="nav-search-input" id="navHomeInput" type="text" value="${g(this.navShortcuts.home)}" placeholder="例如：XX小区东门" />
          </label>
          <label class="nav-field">
            <span>🏢 公司地址</span>
            <input class="nav-search-input" id="navWorkInput" type="text" value="${g(this.navShortcuts.work)}" placeholder="例如：XX科技园 A 座" />
          </label>
          <div class="nav-field">
            <span>🗺️ 优先导航引擎</span>
            <div class="stage-mode-group" id="navProviderGroup">
              <button class="stage-mode-btn ${this.navShortcuts.provider==="auto"?"active":""}" data-nav-prov="auto">自动（高德优先）</button>
              <button class="stage-mode-btn ${this.navShortcuts.provider==="amap"?"active":""}" data-nav-prov="amap">高德地图</button>
              <button class="stage-mode-btn ${this.navShortcuts.provider==="baidu"?"active":""}" data-nav-prov="baidu">百度地图</button>
            </div>
          </div>
        </div>
        <div class="cos-modal-actions">
          <button class="btn" id="navCancelBtn">取消</button>
          <button class="cos-primary-btn" id="navSaveBtn" style="height:44px;padding:0 24px;font-size:14px;">保存地址</button>
        </div>
      </div>
    `,document.body.appendChild(t);let e=this.navShortcuts.provider;t.querySelectorAll("[data-nav-prov]").forEach(i=>{i.addEventListener("click",()=>{e=i.dataset.navProv||"auto",t.querySelectorAll("[data-nav-prov]").forEach(n=>n.classList.toggle("active",n.dataset.navProv===e))})});const s=()=>t.remove();t.querySelector("#navModalCloseBtn")?.addEventListener("click",s),t.querySelector("#navCancelBtn")?.addEventListener("click",s),t.addEventListener("click",i=>{i.target===t&&s()}),t.querySelector("#navSaveBtn")?.addEventListener("click",()=>{const i=t.querySelector("#navHomeInput").value.trim(),n=t.querySelector("#navWorkInput").value.trim();this.navShortcuts={home:i,work:n,provider:e},xt(this.navShortcuts),s(),this.render(),this.showToast("常用导航地址已保存")})}openAboutModal(t){document.getElementById("carcastAboutModal")?.remove();const e=document.createElement("div");e.id="carcastAboutModal",e.className="cos-modal-backdrop";const s=t?.pinRequired?"🔒 已开启 6 位局域网访问安全码":"局域网直连（可在手机/Mac 端开启安全码）";e.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${g(t?.version||Et)}</div>
            <div class="cos-modal-sub">车机互联座舱 · 纯局域网直连，不上传云端</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${g(s)}</p>
          <p><strong>使用提示：</strong>日常影音、音乐与快捷导航可直接在座舱主屏使用；投屏页的悬浮条支持自由拖动并自动吸附屏幕四边。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及开源许可。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `,document.body.appendChild(e);const i=()=>e.remove();e.querySelector("#aboutCloseBtn")?.addEventListener("click",i),e.querySelector("#aboutOkBtn")?.addEventListener("click",i),e.addEventListener("click",n=>{n.target===e&&i()})}showToast(t){const e=document.getElementById("portalToast");e&&(e.textContent=t,e.style.display="block",e.style.animation="none",e.offsetWidth,e.style.animation="",this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{e.style.display="none"},2400))}updateLiveBadgesOnly(){const t=this.opts.getInfo(),e=this.opts.isWsConnected(),s=document.getElementById("dockStatusDot"),i=document.getElementById("dockStatusTxt");s&&(s.className=e?t?.casting?"dot live":"dot on":"dot"),i&&(i.textContent=t?.casting?"LIVE":e?"在线":"离线")}updateClock(){const t=Y();if(t===this.lastClockStr)return;this.lastClockStr=t;const e=document.getElementById("dockClock");e&&e.textContent!==t&&(e.textContent=t);const s=document.getElementById("heroFluxClock");s&&s.textContent!==t&&(s.textContent=t)}destroy(){this.clockTimer!==null&&window.clearInterval(this.clockTimer),this.nowPlayingTimer!==null&&window.clearInterval(this.nowPlayingTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.unsubFs?.(),document.getElementById("portalWebShell")?.remove(),document.getElementById("portalLaunchingOverlay")?.remove(),document.getElementById("portalNavModal")?.remove()}}function Y(){const a=new Date;return`${String(a.getHours()).padStart(2,"0")}:${String(a.getMinutes()).padStart(2,"0")}`}function ee(){const a=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${a.getMonth()+1}月${a.getDate()}日 · ${t[a.getDay()]}`}function se(){const a=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${a.getMonth()+1}月${a.getDate()}日 · ${t[a.getDay()]}`}function ut(a,t){const e=Array.from(a);return e.length>t?e.slice(0,t).join("")+"…":a}function g(a){return a.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class ie{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=A(`${t}//${window.location.host}/ws`);try{const s=new WebSocket(e);s.binaryType="arraybuffer",this.ws=s,s.onopen=()=>{this.setConnected(!0)},s.onmessage=i=>{if(typeof i.data=="string")try{const n=JSON.parse(i.data);this.jsonListeners.forEach(l=>l(n))}catch{}else i.data instanceof ArrayBuffer&&this.binaryListeners.forEach(n=>n(i.data))},s.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}const H=document.getElementById("app"),M=new ie,mt="carcast_driving_safety_ack_v1";let B=structuredClone(K),_=null,S=null,L=it(window.location.pathname),st=at(window.location.search);function it(a){return a.startsWith("/cast")?"/cast":a.startsWith("/media")?"/media":"/portal"}function at(a){try{const t=new URLSearchParams(a).get("filter");if(t==="video"||t==="audio")return t}catch{}return"all"}function z(a){const[t,e=""]=a.split("?"),s=it(t);st=s==="/media"?at(e?`?${e}`:""):"all";const i=e?`${s}?${e}`:s;window.location.pathname+window.location.search!==i&&window.history.pushState({},"",i),L=s,Q()}function ae(a){B={...B,theme:a},T(a,!0),L==="/portal"&&S?.render?.(),f("/api/config",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(B)}).catch(()=>{})}function Q(){if(S?.destroy(),S=null,L==="/cast"?S=new jt({container:H,ws:M,getInfo:()=>_,navigate:z}):L==="/media"?S=new Vt({container:H,navigate:z,initialFilter:st}):S=new te({container:H,ws:M,getConfig:()=>B,getInfo:()=>_,isWsConnected:()=>M.isConnected(),onSelectTheme:ae,navigate:z}),L!=="/cast"){const a=H.firstElementChild;a&&(a.classList.remove("cos-view-enter"),a.offsetWidth,a.classList.add("cos-view-enter"),a.addEventListener("animationend",()=>a.classList.remove("cos-view-enter"),{once:!0}))}}function ne(a=0){return new Promise(t=>{let e="";const s=document.createElement("div");s.className="cos-modal-backdrop",s.innerHTML=`
      <div class="cos-modal-card cos-pin-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">🔒 局域网安全验证</div>
            <div class="cos-modal-sub">对方设备已开启 6 位访问安全码保护，请输入手机或 Mac 上显示的安全码</div>
          </div>
        </div>
        <div class="pin-dots" id="pinDots">
          ${Array.from({length:6}).map(()=>'<span class="pin-dot"></span>').join("")}
        </div>
        <div class="pin-error" id="pinErr">${a>0?`尝试次数过多，请 ${a} 秒后再试`:""}</div>
        <div class="pin-keypad" id="pinKeypad">
          ${["1","2","3","4","5","6","7","8","9","清空","0","⌫"].map(r=>`<button class="pin-key" data-k="${r}">${r}</button>`).join("")}
        </div>
      </div>
    `,document.body.appendChild(s);const i=s.querySelector("#pinDots"),n=s.querySelector("#pinErr"),l=()=>{i.querySelectorAll(".pin-dot").forEach((o,c)=>{o.classList.toggle("filled",c<e.length)})},d=async()=>{n.textContent="验证中...";try{const r=await fetch("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:e})}),o=await r.json().catch(()=>({}));if(r.ok&&o.ok){kt(e),s.remove(),t();return}e="",l(),r.status===429&&o.lockedSeconds?n.textContent=`尝试次数过多，请 ${o.lockedSeconds} 秒后再试`:typeof o.remainingAttempts=="number"?n.textContent=`安全码错误，还可重试 ${o.remainingAttempts} 次`:n.textContent=o.error||"安全码校验失败"}catch{n.textContent="连接手机或 Mac 失败，请检查热点或 Wi-Fi"}};s.querySelector("#pinKeypad")?.addEventListener("click",r=>{const o=r.target.closest("button[data-k]");if(!o)return;const c=o.dataset.k||"";c==="清空"?(e="",n.textContent=""):c==="⌫"?e=e.slice(0,-1):e.length<6&&(e+=c,n.textContent=""),l(),e.length===6&&d()})})}function oe(){try{if(localStorage.getItem(mt)==="1")return}catch{return}const a=document.createElement("div");a.className="cos-modal-backdrop",a.innerHTML=`
    <div class="cos-modal-card">
      <div class="cos-modal-title">🚗 行车安全与隐私须知</div>
      <div class="cos-modal-body">
        <p><strong>安全驾驶红线：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。请在<strong>安全驻车（P 挡）</strong>状态下，或由副驾驶/后排乘客操作。</p>
        <p><strong>隐私保护声明：</strong>JY Cast v${Et} 采用 100% 本地局域网点对点直连，零云端服务器、零个人数据上传。</p>
      </div>
      <div class="cos-modal-actions">
        <button class="cos-primary-btn" id="safetyAckBtn" style="height:46px;padding:0 26px;font-size:15px;">我已了解并遵守安全规范</button>
      </div>
    </div>
  `,document.body.appendChild(a),a.querySelector("#safetyAckBtn")?.addEventListener("click",()=>{try{localStorage.setItem(mt,"1")}catch{}a.remove()})}async function ce(){It();const a=zt();a&&T(a,!1),Qt();try{const t=await f("/api/auth/status");if(t.ok){const e=await t.json();e.pinRequired&&!e.authenticated&&await ne(e.lockedSeconds||0)}}catch{}try{const[t,e]=await Promise.all([f("/api/info"),f("/api/config")]);t.ok&&(_=await t.json()),e.ok&&(B=ht(await e.json()),T(B.theme,!0))}catch{T(a??B.theme,!1)}M.onJson(t=>{t.type==="status"&&t.info?(_=t.info,L==="/portal"&&S?.render?.()):t.type==="config_updated"&&t.config&&(B=ht(t.config),T(B.theme,!0),L==="/portal"&&S?.render?.())}),M.onState(()=>{L==="/portal"&&S?.render?.()}),window.addEventListener("popstate",()=>{L=it(window.location.pathname),st=at(window.location.search),Q()}),M.connect(),Q(),oe()}ce();
