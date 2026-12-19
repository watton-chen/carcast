(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))s(n);new MutationObserver(n=>{for(const a of n)if(a.type==="childList")for(const o of a.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&s(o)}).observe(document,{childList:!0,subtree:!0});function e(n){const a={};return n.integrity&&(a.integrity=n.integrity),n.referrerPolicy&&(a.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?a.credentials="include":n.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function s(n){if(n.ep)return;n.ep=!0;const a=e(n);fetch(n.href,a)}})();const O="carcast_session_pin_v1",X="1.0.0";function et(){try{const i=new URL(window.location.href),t=i.searchParams.get("pin")?.trim();if(t)return K(t),i.searchParams.delete("pin"),window.history.replaceState({},"",i.pathname+i.search+i.hash),t}catch{}return V()}function V(){try{const i=sessionStorage.getItem(O)?.trim();return i||null}catch{return null}}function K(i){try{i&&i.trim()?sessionStorage.setItem(O,i.trim()):sessionStorage.removeItem(O)}catch{}}function q(i){const t=V();if(!t)return i;const e=i.includes("?")?"&":"?";return`${i}${e}pin=${encodeURIComponent(t)}`}function k(i,t={}){const e=V(),s=new Headers(t.headers||{});return e&&s.set("X-CarCast-Pin",e),fetch(i,{...t,headers:s})}function z(i,t,e,s,n,a="contain"){if(e.width<=0||e.height<=0||s<=0||n<=0)return{x:0,y:0,inside:!1};const o=e.width/e.height,d=s/n;let l,c;a==="contain"?d>o?(l=e.width,c=e.width/d):(c=e.height,l=e.height*d):d>o?(c=e.height,l=e.height*d):(l=e.width,c=e.width/d);const r=e.left+(e.width-l)/2,h=e.top+(e.height-c)/2,p=(i-r)/l,m=(t-h)/c,f=p>=0&&p<=1&&m>=0&&m<=1;return{x:Math.min(1,Math.max(0,p)),y:Math.min(1,Math.max(0,m)),inside:f}}function E(i,t,e){return e<t?t:Math.min(e,Math.max(t,i))}function Y(i,t,e){return i==="top"||i==="bottom"?{width:e,height:t}:{width:t,height:e}}function st(i,t,e,s,n,a=n,o=10,d=20){const l=Math.max(e,a+d*2),c=Math.max(s,a+d*2),r=Math.max(0,i),h=Math.max(0,l-i),p=Math.max(0,t),m=Math.max(0,c-t),f=Math.min(r,h,p,m);let v="left";f===r?v="left":f===h?v="right":f===p?v="top":v="bottom";const{width:g,height:B}=Y(v,n,a),w=d,u=Math.max(w,l-g-d),y=d,x=Math.max(y,c-B-d);let L=o,T=E(t-B/2,y,x),P=x>y?(T-y)/(x-y):.5;return v==="right"?(L=l-g-o,T=E(t-B/2,y,x),P=x>y?(T-y)/(x-y):.5):v==="top"?(L=E(i-g/2,w,u),T=o,P=u>w?(L-w)/(u-w):.5):v==="bottom"&&(L=E(i-g/2,w,u),T=c-B-o,P=u>w?(L-w)/(u-w):.5),{edge:v,ratio:E(P,0,1),x:L,y:T,width:g,height:B}}function it(i,t,e,s,n=s,a=10,o=20){const d=Math.max(t,n+o*2),l=Math.max(e,n+o*2),{width:c,height:r}=Y(i.edge,s,n),h=o,p=Math.max(h,d-c-o),m=o,f=Math.max(m,l-r-o),v=E(i.ratio,0,1);switch(i.edge){case"left":return{x:a,y:m+v*(f-m),width:c,height:r};case"right":return{x:d-c-a,y:m+v*(f-m),width:c,height:r};case"top":return{x:h+v*(p-h),y:a,width:c,height:r};case"bottom":return{x:h+v*(p-h),y:l-r-a,width:c,height:r}}}function nt(i,t,e,s,n,a,o,d,l,c=12,r=16){let h=r,p=r;return i==="left"?(h=t+s+c,p=e+n/2-o/2):i==="right"?(h=t-a-c,p=e+n/2-o/2):i==="top"?(h=t+s/2-a/2,p=e+n+c):(h=t+s/2-a/2,p=e-o-c),{x:E(h,r,Math.max(r,d-a-r)),y:E(p,r,Math.max(r,l-o-r))}}class at{constructor(t=48e3,e=2){this.ctx=null,this.nextPlayTime=0,this.enabled=!1,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const t=window.AudioContext||window.webkitAudioContext;this.ctx=new t({sampleRate:this.sampleRate,latencyHint:"interactive"})}this.ctx.state==="suspended"&&await this.ctx.resume(),this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0}disable(){this.enabled=!1,this.nextPlayTime=0}isEnabled(){return this.enabled}pushInt16Interleaved(t){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const e=new Int16Array(t),s=Math.floor(e.length/this.channels);if(s<=0)return;const n=this.ctx.createBuffer(this.channels,s,this.sampleRate);for(let d=0;d<this.channels;d++){const l=n.getChannelData(d);for(let c=0;c<s;c++)l[c]=e[c*this.channels+d]/32768}const a=this.ctx.currentTime;(this.nextPlayTime<a||this.nextPlayTime-a>.18)&&(this.nextPlayTime=a+.04);const o=this.ctx.createBufferSource();o.buffer=n,o.connect(this.ctx.destination),o.start(this.nextPlayTime),this.nextPlayTime+=n.duration}destroy(){this.enabled=!1,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}const I=54,$=212,Q="carcast_fab_dock_v2",Z="jycast_pinned_apps_v1",tt="jycast_launch_mode_v1",ot='<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>',ct='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',lt='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="7"/></svg>',dt='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>',rt='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg>';class ht{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.soundUnlocked=!1,this.showStats=!1,this.hudOpen=!1,this.hudTimer=null,this.statsTimer=null,this.toastTimer=null,this.cachedApps=[],this.pinnedPkgs=ut(),this.launchMode=vt(),this.activeAppTab="car",this.currentScreenOff=!1,this.currentVirtualDpi=200,this.forceLandscapeOn=!0,this.dockState=pt(),this.barX=10,this.barY=360,this.barW=I,this.barH=$,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.pcmPlayer=new at(48e3,2),this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.handleResizeBound=()=>this.applyDockedPosition(!1),this.opts=t,this.buildDom(),this.bindEvents(),this.syncHostCapabilities(this.opts.getInfo()),this.applyDockedPosition(!1),this.joinIfReady()}buildDom(){const e=this.opts.getInfo()?.platform!=="macos";this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${ot}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 JY Cast App 中启动投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>
        <div class="cast-toast" id="castToast" style="display:none;"></div>

        <!-- 自由拖动 + 四边自动磁吸悬浮导航条：3 枚导航键 + 1 枚三点更多键 -->
        <div class="cast-dock-bar" id="castDockBar" data-edge="left">
          <button class="cast-dock-btn" data-nav="${e?"BACK":"ESC"}" title="${e?"返回":"ESC"}" aria-label="返回">${ct}</button>
          <button class="cast-dock-btn" data-nav="${e?"HOME":"SPACE"}" title="${e?"桌面":"空格/暂停"}" aria-label="桌面">${lt}</button>
          <button class="cast-dock-btn" data-nav="${e?"RECENTS":"PORTAL"}" title="${e?"多任务":"返回座舱"}" aria-label="多任务">${dt}</button>
          <button class="cast-dock-btn cast-dock-more" id="castMoreBtn" data-action="more" title="更多控制" aria-label="更多">${rt}</button>
        </div>

        <!-- 点击三点「更多」展开的精简控制气泡 -->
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
              <span class="tile-txt">开启声音</span>
            </button>
            <button class="cast-tile-btn ok" id="hudControlBtn">
              <span class="tile-ico">👆</span>
              <span class="tile-txt">反控: 开</span>
            </button>
          </div>

          <div class="cast-more-body">
            <div class="cast-sub-row">
              <span class="sub-label">画面比例</span>
              <button class="cast-pill-btn" id="hudFitBtn">完整显示</button>
            </div>
            <div class="cast-sub-row">
              <span class="sub-label">浏览器全屏</span>
              <button class="cast-pill-btn" id="hudFsBtn">进入全屏</button>
            </div>
            <div class="cast-sub-row">
              <span class="sub-label">性能指标浮层</span>
              <button class="cast-pill-btn" id="hudStatsBtn">关闭</button>
            </div>
            <div class="cast-sub-row">
              <span class="sub-label">悬浮条归位</span>
              <button class="cast-pill-btn" id="hudResetFabBtn">重置左侧</button>
            </div>
          </div>

          <!-- Shizuku 高级增强区（仅在手机端连点版本号 5 次解锁且 Shizuku 就绪时显示） -->
          <div class="cast-pro-section" id="castProSection" style="display:none;">
            <div class="cast-tier-label">高级增强 · 媒体与快捷控制</div>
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
                <span class="sub-label">副屏 DPI 缩放</span>
                <button class="cast-pill-btn" id="hudDpiBtn">200 DPI</button>
              </div>
              <div class="cast-sub-row">
                <span class="sub-label">副屏强制横屏</span>
                <button class="cast-pill-btn active" id="hudLandscapeBtn">已强制横屏</button>
              </div>
            </div>
          </div>

          <button class="cast-exit-btn" id="hudHomeBtn">← 返回车机座舱桌面</button>
        </div>

        <!-- 车机端「应用抽屉」弹窗（真实图标 + 横屏优选分类 + 智能浮窗/强制横屏切换） -->
        <div class="cast-modal-overlay" id="castAppsModal" style="display:none;">
          <div class="cast-modal-card cast-apps-card">
            <div class="cast-pop-head">
              <div class="cast-pop-title-wrap">
                <span class="cast-pop-dot"></span>
                <span class="cast-pop-title">车机应用抽屉</span>
                <span class="cast-pop-sub">已启用强制横屏重排 · 竖屏 App 可浮窗打开</span>
              </div>
              <button class="cast-pop-close" id="appsCloseBtn" aria-label="关闭">✕</button>
            </div>

            <div class="cast-drawer-toolbar">
              <div class="cast-tab-pills" id="appsTabPills">
                <button class="cast-tab-pill active" data-app-tab="car">🚗 横屏优选</button>
                <button class="cast-tab-pill" data-app-tab="nav">🧭 导航</button>
                <button class="cast-tab-pill" data-app-tab="music">🎵 音乐</button>
                <button class="cast-tab-pill" data-app-tab="video">🎬 影音</button>
                <button class="cast-tab-pill" data-app-tab="all">📱 全部</button>
              </div>
              <div class="cast-mode-pills" id="appsModePills" title="选择应用在车机大屏的打开方式">
                <button class="cast-mode-pill" data-launch-mode="auto">智能适配</button>
                <button class="cast-mode-pill" data-launch-mode="fullscreen">强制横屏</button>
                <button class="cast-mode-pill" data-launch-mode="freeform">自由浮窗</button>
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
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.statsEl=document.getElementById("castStats"),this.barEl=document.getElementById("castDockBar"),this.moreBtnEl=document.getElementById("castMoreBtn"),this.hudEl=document.getElementById("castHud"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn"),this.fsBtn=document.getElementById("hudFsBtn"),this.statsBtn=document.getElementById("hudStatsBtn"),this.proSectionEl=document.getElementById("castProSection"),this.virtualRowsEl=document.getElementById("castVirtualRows"),this.screenBtn=document.getElementById("hudScreenBtn"),this.dpiBtn=document.getElementById("hudDpiBtn"),this.landscapeBtn=document.getElementById("hudLandscapeBtn"),this.toastEl=document.getElementById("castToast"),this.appsModalEl=document.getElementById("castAppsModal"),this.appsGridEl=document.getElementById("castAppsGrid"),this.appsSearchEl=document.getElementById("appsSearchInput"),this.appsDpiBarEl=document.getElementById("appsDpiBar"),this.textModalEl=document.getElementById("castTextModal"),this.textInputEl=document.getElementById("castTextInput")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),this.muteBtn.addEventListener("click",async()=>{this.soundUnlocked=!this.soundUnlocked,this.videoEl.muted=!this.soundUnlocked,this.opts.ws.sendJson({type:"rtc_audio",enabled:this.soundUnlocked}),this.soundUnlocked?(this.videoEl.play().catch(()=>{}),await this.pcmPlayer.enable().catch(()=>{}),this.muteBtn.className="cast-tile-btn ok",this.muteBtn.innerHTML='<span class="tile-ico">🔊</span><span class="tile-txt">声音已开</span>'):(this.pcmPlayer.disable(),this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML='<span class="tile-ico">🔇</span><span class="tile-txt">开启声音</span>'),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.className=this.controlActive?"cast-tile-btn ok":"cast-tile-btn",this.controlBtn.innerHTML=this.controlActive?'<span class="tile-ico">👆</span><span class="tile-txt">反控: 开</span>':'<span class="tile-ico">🚫</span><span class="tile-txt">反控: 关</span>',this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.videoEl.classList.toggle("cover",this.objectFit==="cover"),this.fitBtn.textContent=this.objectFit==="contain"?"完整显示":"铺满画面",this.fitBtn.classList.toggle("active",this.objectFit==="cover"),this.bumpHud()}),this.fsBtn.addEventListener("click",()=>{const t=document.getElementById("castShell");document.fullscreenElement?(document.exitFullscreen?.().catch(()=>{}),this.fsBtn.textContent="进入全屏",this.fsBtn.classList.remove("active")):(t?.requestFullscreen?.().catch(()=>{}),this.fsBtn.textContent="退出全屏",this.fsBtn.classList.add("active")),this.bumpHud()}),this.statsBtn.addEventListener("click",()=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none",this.statsBtn.textContent=this.showStats?"已开启":"关闭",this.statsBtn.classList.toggle("active",this.showStats),this.bumpHud()}),document.getElementById("hudResetFabBtn")?.addEventListener("click",()=>{this.dockState={edge:"left",ratio:.5},U(this.dockState),this.applyDockedPosition(!0),this.bumpHud()}),this.proSectionEl.querySelectorAll("[data-media]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.media;e&&this.sendControl({t:"key",code:e}),this.bumpHud()})}),document.getElementById("hudAppsBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openAppsDrawer()}),document.getElementById("hudTextBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openTextModal()}),this.screenBtn.addEventListener("click",()=>{this.toggleRemoteScreenPower()}),this.dpiBtn.addEventListener("click",()=>{this.cycleVirtualDpi()}),this.landscapeBtn.addEventListener("click",()=>{this.toggleForceLandscape()}),document.getElementById("appsCloseBtn")?.addEventListener("click",()=>this.closeModals()),document.getElementById("textCloseBtn")?.addEventListener("click",()=>this.closeModals()),this.appsModalEl.addEventListener("click",t=>{t.target===this.appsModalEl&&this.closeModals()}),this.textModalEl.addEventListener("click",t=>{t.target===this.textModalEl&&this.closeModals()}),this.appsSearchEl.addEventListener("input",()=>this.renderAppsGrid(this.appsSearchEl.value)),document.querySelectorAll("[data-app-tab]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.appTab;e&&(this.activeAppTab=e,this.syncDrawerToolbar(),this.renderAppsGrid(this.appsSearchEl.value))})}),document.querySelectorAll("[data-launch-mode]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.launchMode;if(!e)return;this.launchMode=e,ft(e),this.syncDrawerToolbar(),this.renderAppsGrid(this.appsSearchEl.value);const s=e==="auto"?"智能适配：横屏 App 全屏铺满，竖屏 App 浮窗打开":e==="fullscreen"?"强制横屏：所有 App 强制拉伸铺满车机宽屏":"自由浮窗：所有 App 以独立浮窗打开，可与导航同屏";this.showToast(s)})}),document.querySelectorAll("[data-quick-dpi]").forEach(t=>{t.addEventListener("click",()=>{const e=Number(t.dataset.quickDpi||200);this.applyVirtualDpi(e)})}),this.syncDrawerToolbar(),document.getElementById("textCopyOnlyBtn")?.addEventListener("click",()=>void this.submitRemoteText(!1)),document.getElementById("textSendPasteBtn")?.addEventListener("click",()=>void this.submitRemoteText(!0)),this.textInputEl.addEventListener("keydown",t=>{t.key==="Enter"&&(t.preventDefault(),this.submitRemoteText(!0))}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),this.bindDraggableDockBar(),this.bindTouchControl(),window.addEventListener("resize",this.handleResizeBound),document.addEventListener("fullscreenchange",this.handleResizeBound),this.unsubJson=this.opts.ws.onJson(t=>this.handleWsMessage(t)),this.unsubBin=this.opts.ws.onBinary(t=>{this.soundUnlocked&&this.pcmPlayer.pushInt16Interleaved(t)}),this.unsubState=this.opts.ws.onState(t=>{t&&this.joinIfReady()}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.setHudOpen(!1)}bindDraggableDockBar(){let t=!1,e=!1,s=0,n=0,a=0,o=0,d=null;this.barEl.addEventListener("pointerdown",c=>{c.stopPropagation(),t=!0,e=!1,s=c.clientX,n=c.clientY,a=this.barX,o=this.barY,d=c.target.closest("button"),this.barEl.setPointerCapture?.(c.pointerId),this.barEl.classList.add("dragging"),this.barEl.classList.remove("snapping")}),this.barEl.addEventListener("pointermove",c=>{if(!t)return;const r=c.clientX-s,h=c.clientY-n;if(!e&&Math.hypot(r,h)>8&&(e=!0,this.hudOpen&&this.setHudOpen(!1)),!e)return;const p=window.innerWidth,m=window.innerHeight;this.barX=E(a+r,4,Math.max(4,p-this.barW-4)),this.barY=E(o+h,4,Math.max(4,m-this.barH-4)),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`});const l=c=>{if(!t)return;t=!1,this.barEl.classList.remove("dragging");try{this.barEl.releasePointerCapture?.(c.pointerId)}catch{}if(!e){this.handleBarButtonClick(d),d=null;return}d=null;const r=this.barX+this.barW/2,h=this.barY+this.barH/2,p=st(r,h,window.innerWidth,window.innerHeight,I,$);this.dockState={edge:p.edge,ratio:p.ratio},this.barX=p.x,this.barY=p.y,this.barW=p.width,this.barH=p.height,U(this.dockState),this.barEl.dataset.edge=p.edge,this.barEl.classList.add("snapping"),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`};this.barEl.addEventListener("pointerup",l),this.barEl.addEventListener("pointercancel",l)}handleBarButtonClick(t){if(!t)return;if(t.dataset.action==="more"){this.setHudOpen(!this.hudOpen);return}const e=t.dataset.nav;if(!e)return;if(e==="PORTAL"){this.opts.navigate("/portal");return}const s=e;this.sendControl({t:"key",code:s})}applyDockedPosition(t){const e=it(this.dockState,window.innerWidth,window.innerHeight,I,$);this.barX=e.x,this.barY=e.y;const s=Y(this.dockState.edge,I,$);this.barW=s.width,this.barH=s.height,this.barEl.dataset.edge=this.dockState.edge,this.barEl.classList.toggle("snapping",t),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`,this.hudOpen&&this.positionPopover()}positionPopover(){const t=this.hudEl.getBoundingClientRect(),e=t.width>40?t.width:284,s=t.height>40?t.height:320,n=nt(this.dockState.edge,this.barX,this.barY,this.barW,this.barH,e,s,window.innerWidth,window.innerHeight);this.hudEl.style.left=`${n.x}px`,this.hudEl.style.top=`${n.y}px`}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(n,a)=>{if(!this.controlActive)return;const o=this.videoEl.getBoundingClientRect(),d=z(a.clientX,a.clientY,o,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!d.inside&&n==="down"||this.sendControl({t:"touch",action:n,x:d.x,y:d.y,id:a.pointerId||0})};t.addEventListener("pointerdown",n=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,t.setPointerCapture?.(n.pointerId),e("down",n)}),t.addEventListener("pointermove",n=>{if(!this.pointerDown)return;const a=performance.now();a-this.lastMoveSentTs<16||(this.lastMoveSentTs=a,e("move",n))});const s=n=>{this.pointerDown&&(this.pointerDown=!1,e("up",n))};t.addEventListener("pointerup",s),t.addEventListener("pointercancel",s),t.addEventListener("wheel",n=>{if(!this.controlActive)return;n.preventDefault();const a=this.videoEl.getBoundingClientRect(),o=z(n.clientX,n.clientY,a,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);o.inside&&this.sendControl({t:"wheel",dx:n.deltaX,dy:n.deltaY,x:o.x,y:o.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.soundUnlocked})}async handleWsMessage(t){const e=t.type;if(e==="status"){const s=t.info;this.syncHostCapabilities(s??null),s?.casting&&!this.pc?this.joinIfReady():s&&!s.casting&&this.closePeer();return}if(e==="rtc_offer"){const s=Number(t.sessionId||0),n=t.sdp;if(!n)return;await this.acceptOffer(s,n);return}if(e==="rtc_ice"){const s=Number(t.sessionId||0),n=t.candidate;this.pc&&s===this.activeSessionId&&n&&this.pc.addIceCandidate(n).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const s=new RTCPeerConnection({iceServers:[]});this.pc=s,s.ondatachannel=a=>{a.channel.label==="control"&&(this.dc=a.channel)},s.ontrack=a=>{const o=a.receiver;if(o){try{o.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in o&&(o.jitterBufferTarget=0)}catch{}}const d=a.streams&&a.streams[0]?a.streams[0]:new MediaStream([a.track]);this.videoEl.srcObject=d,this.videoEl.muted=!this.soundUnlocked,this.videoEl.disablePictureInPicture=!0,this.videoEl.play().catch(()=>{}),this.placeholderEl.style.display="none",this.setHudOpen(!1)},s.onicecandidate=a=>{a.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:a.candidate})},s.onconnectionstatechange=()=>{(s.connectionState==="disconnected"||s.connectionState==="failed"||s.connectionState==="closed")&&(this.placeholderEl.style.display="flex")},await s.setRemoteDescription(e);try{const a=RTCRtpReceiver.getCapabilities?.("video");if(a?.codecs?.length){const o=a.codecs.filter(l=>l.mimeType.toLowerCase()==="video/h264"),d=a.codecs.filter(l=>l.mimeType.toLowerCase()!=="video/h264");o.length>0&&s.getTransceivers().forEach(l=>{l.receiver?.track?.kind==="video"&&typeof l.setCodecPreferences=="function"&&l.setCodecPreferences([...o,...d])})}}catch{}const n=await s.createAnswer();await s.setLocalDescription(n),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:s.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.videoEl.srcObject=null,this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.moreBtnEl.classList.toggle("active",t),t?(this.hudEl.classList.remove("dim"),this.positionPopover()):this.hudEl.classList.add("dim"),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t&&(this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500))}bumpHud(){this.setHudOpen(!0)}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let s="--",n="0/0";if(t){const l=(e-this.lastStatsTs)/1e3;l>.2&&t.totalVideoFrames>=this.lastFrames&&(s=((t.totalVideoFrames-this.lastFrames)/l).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,n=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const l=await this.pc.getStats(),c=new Map;let r=null;if(l.forEach(h=>{h.type==="codec"&&typeof h.mimeType=="string"?c.set(h.id,h.mimeType.replace(/^video\//i,"").toUpperCase()):h.type==="inbound-rtp"&&(h.kind==="video"||h.mediaType==="video")&&(r=h)}),r){const h=r.codecId;typeof h=="string"&&c.has(h)&&(this.activeCodec=c.get(h)||"");const p=Number(r.bytesReceived||0),m=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&m>.2&&p>=this.lastBytesReceived){const f=(p-this.lastBytesReceived)*8/(m*1e6);this.activeBitrateMbps=`${f.toFixed(1)}Mbps`}this.lastBytesReceived=p,this.lastBytesTs=e}}catch{}const a=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",o=this.dc?.readyState==="open"?"DC就绪":"WS反控",d=[this.activeCodec,a,`${s} FPS`,this.activeBitrateMbps,`丢帧 ${n}`,o].filter(Boolean);this.statsEl.textContent=d.join(" · ")}syncHostCapabilities(t){const e=!!(t?.advancedEnabled&&t?.shizukuReady),s=!!(e&&t?.virtualMode);this.proSectionEl.style.display=e?"flex":"none",this.virtualRowsEl.style.display=s?"flex":"none",this.appsDpiBarEl.style.display=s?"flex":"none",this.currentScreenOff=!!t?.screenOff,this.screenBtn.textContent=this.currentScreenOff?"💡 唤醒手机":"🌙 物理熄屏",this.screenBtn.classList.toggle("active",this.currentScreenOff),typeof t?.virtualDpi=="number"&&t.virtualDpi>0&&(this.currentVirtualDpi=t.virtualDpi,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`),typeof t?.forceLandscape=="boolean"&&(this.forceLandscapeOn=t.forceLandscape,this.landscapeBtn.textContent=this.forceLandscapeOn?"已强制横屏":"默认",this.landscapeBtn.classList.toggle("active",this.forceLandscapeOn)),this.syncDrawerToolbar(),this.hudOpen&&this.positionPopover()}syncDrawerToolbar(){document.querySelectorAll("[data-app-tab]").forEach(t=>{t.classList.toggle("active",t.dataset.appTab===this.activeAppTab)}),document.querySelectorAll("[data-launch-mode]").forEach(t=>{t.classList.toggle("active",t.dataset.launchMode===this.launchMode)}),document.querySelectorAll("[data-quick-dpi]").forEach(t=>{t.classList.toggle("active",Number(t.dataset.quickDpi)===this.currentVirtualDpi)})}showToast(t){this.toastEl.textContent=t,this.toastEl.style.display="block",this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{this.toastEl.style.display="none"},2200)}closeModals(){this.appsModalEl.style.display="none",this.textModalEl.style.display="none"}async openAppsDrawer(){this.closeModals(),this.appsModalEl.style.display="flex",this.appsSearchEl.value="",this.cachedApps.length===0&&(this.appsGridEl.innerHTML='<div class="cast-apps-empty">正在加载手机应用列表...</div>');try{const t=await k("/api/shizuku/apps");if(!t.ok)throw new Error(`HTTP ${t.status}`);this.cachedApps=await t.json(),this.renderAppsGrid("")}catch{this.appsGridEl.innerHTML='<div class="cast-apps-empty">读取应用列表失败，请确认手机端 Shizuku 高级模式已就绪</div>'}}renderAppsGrid(t){const e=t.trim().toLowerCase();let s=this.cachedApps.slice();if(e)s=s.filter(n=>n.label.toLowerCase().includes(e)||n.packageName.toLowerCase().includes(e));else if(this.activeAppTab==="car"){const n=s.filter(a=>this.pinnedPkgs.has(a.packageName)||a.landscapeFriendly);s=n.length>0?n:s}else this.activeAppTab!=="all"&&(s=s.filter(n=>n.category===this.activeAppTab));if(s.sort((n,a)=>{const o=this.pinnedPkgs.has(n.packageName)?0:1,d=this.pinnedPkgs.has(a.packageName)?0:1;return o-d}),s.length===0){this.appsGridEl.innerHTML='<div class="cast-apps-empty">当前分类暂无匹配应用，可切换「📱 全部」或直接搜索</div>';return}this.appsGridEl.innerHTML="";for(const n of s){const a=this.pinnedPkgs.has(n.packageName),o=document.createElement("div");o.className="cast-app-item",o.setAttribute("role","button"),o.tabIndex=0;const d=document.createElement("button");d.className=`cast-app-pin${a?" pinned":""}`,d.title=a?"取消置顶":"置顶到横屏优选",d.textContent=a?"★":"☆",d.addEventListener("click",f=>{f.stopPropagation(),this.pinnedPkgs.has(n.packageName)?this.pinnedPkgs.delete(n.packageName):this.pinnedPkgs.add(n.packageName),mt(this.pinnedPkgs),this.renderAppsGrid(this.appsSearchEl.value)});const l=document.createElement("span");l.className="cast-app-badge",l.style.background=n.color||"#6B21D9";const c=Array.from(n.label)[0]||"A",r=document.createElement("img");r.className="cast-app-icon",r.alt="",r.loading="lazy",r.src=q(`/api/shizuku/icon?pkg=${encodeURIComponent(n.packageName)}`),r.addEventListener("error",()=>{r.remove(),l.textContent=c}),l.appendChild(r);const h=document.createElement("span");h.className="cast-app-label",h.textContent=n.label;const p=document.createElement("span"),m=this.launchMode==="freeform"||this.launchMode==="auto"&&!!n.portraitLocked;p.className=`cast-app-tag${m?" freeform":""}`,m?p.textContent=n.portraitLocked?"竖屏·浮窗":"浮窗":p.textContent=n.categoryLabel||"横屏",o.append(d,l,h,p),o.addEventListener("click",()=>void this.launchRemoteApp(n)),this.appsGridEl.appendChild(o)}}async launchRemoteApp(t){this.closeModals();try{const s=await(await k("/api/shizuku/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageName:t.packageName,activityName:t.activityName,mode:this.launchMode,portraitLocked:!!t.portraitLocked})})).json(),n=s.windowingMode===5?"（浮窗模式）":s.windowingMode===1?"（横屏铺满）":"";this.showToast(s.ok?`已启动：${t.label}${n}`:`启动 ${t.label} 失败`)}catch{this.showToast(`启动 ${t.label} 失败`)}}openTextModal(){this.closeModals(),this.textModalEl.style.display="flex",this.textInputEl.value="",window.setTimeout(()=>this.textInputEl.focus(),60)}async submitRemoteText(t){const e=this.textInputEl.value;if(!e.trim()){this.showToast("请输入要发送的文字");return}try{const s=await k("/api/shizuku/text",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:e,paste:t})});if(!s.ok)throw new Error(`HTTP ${s.status}`);this.closeModals(),this.showToast(t?"已发送并粘贴到手机":"已写入手机剪贴板")}catch{this.showToast("发送文字失败，请检查高级模式连接")}}async toggleRemoteScreenPower(){const t=this.currentScreenOff;try{const s=await(await k("/api/shizuku/screen",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({on:t})})).json();s.ok?(this.currentScreenOff=!!s.screenOff,this.screenBtn.textContent=this.currentScreenOff?"💡 唤醒手机":"🌙 物理熄屏",this.screenBtn.classList.toggle("active",this.currentScreenOff),this.showToast(this.currentScreenOff?"手机已物理熄屏（防烧屏省电）":"已唤醒手机屏幕")):this.showToast("当前设备不支持物理熄屏")}catch{this.showToast("切换手机物理屏幕失败")}this.bumpHud()}async cycleVirtualDpi(){const t=[160,180,200,240,280],e=t.indexOf(this.currentVirtualDpi),s=t[(e+1)%t.length];await this.applyVirtualDpi(s),this.bumpHud()}async applyVirtualDpi(t){try{const s=await(await k("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dpi:t})})).json();this.currentVirtualDpi=s.dpi||t,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`,this.syncDrawerToolbar(),this.showToast(`副屏缩放已切换为 ${this.currentVirtualDpi} DPI`)}catch{this.showToast("调整副屏 DPI 失败")}}async toggleForceLandscape(){const t=!this.forceLandscapeOn;try{(await(await k("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({forceLandscape:t})})).json()).ok?(this.forceLandscapeOn=t,this.landscapeBtn.textContent=t?"已强制横屏":"默认",this.landscapeBtn.classList.toggle("active",t),this.showToast(t?"已开启副屏强制横屏":"已恢复默认旋转策略")):this.showToast("仅独立虚拟副屏支持强制横屏")}catch{this.showToast("设置强制横屏失败")}this.bumpHud()}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),window.removeEventListener("resize",this.handleResizeBound),document.removeEventListener("fullscreenchange",this.handleResizeBound),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}function pt(){try{const i=localStorage.getItem(Q);if(i){const t=JSON.parse(i);if(t.edge==="left"||t.edge==="right"||t.edge==="top"||t.edge==="bottom")return{edge:t.edge,ratio:typeof t.ratio=="number"?E(t.ratio,0,1):.5}}}catch{}return{edge:"left",ratio:.5}}function U(i){try{localStorage.setItem(Q,JSON.stringify(i))}catch{}}function ut(){try{const i=localStorage.getItem(Z);if(i){const t=JSON.parse(i);if(Array.isArray(t))return new Set(t.filter(e=>typeof e=="string"))}}catch{}return new Set}function mt(i){try{localStorage.setItem(Z,JSON.stringify(Array.from(i)))}catch{}}function vt(){try{const i=localStorage.getItem(tt);if(i==="auto"||i==="fullscreen"||i==="freeform")return i}catch{}return"auto"}function ft(i){try{localStorage.setItem(tt,i)}catch{}}class bt{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentPlayingPath="",this.opts=t,this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
                <span>本地影音库 · HTTP 206 硬件直解</span>
              </div>
            </div>
            <div class="cos-top-right">
              <div class="cos-chip">60fps 原画直出</div>
            </div>
          </div>
          <div class="media-body">
            <div class="media-sidebar">
              <div class="media-roots" id="mediaRoots"></div>
              <div class="media-list" id="mediaList"></div>
            </div>
            <div class="media-player-pane">
              <video id="mediaPlayer" controls playsinline></video>
              <div class="media-now-bar">
                <span id="mediaNowTitle">请选择左侧视频或音乐文件</span>
                <div class="cast-hud-group">
                  <button class="btn" id="mediaPrevBtn">⏮ 上一首</button>
                  <button class="btn primary" id="mediaNextBtn">⏭ 下一首</button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    `,this.videoEl=document.getElementById("mediaPlayer"),this.nowTitleEl=document.getElementById("mediaNowTitle"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp()),document.getElementById("mediaFsBtn")?.addEventListener("click",()=>{this.videoEl.requestFullscreen?.().catch(()=>{})}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),this.videoEl.addEventListener("ended",()=>this.playRelative(1)),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await k("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机/Mac App 中添加本地影音文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认宿主服务在线</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn"+(e.id===this.activeRootId?" primary":""),s.textContent=`📁 ${e.name}`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await k(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}renderList(){const t=document.getElementById("mediaList");if(t.innerHTML="",this.items.length===0){t.innerHTML='<div class="media-item">当前目录为空</div>';return}for(const e of this.items){const s=document.createElement("div");s.className="media-item"+(e.path===this.currentPlayingPath?" active":"");const n=e.isDir?"📁":e.kind==="video"?"🎬":e.kind==="audio"?"🎵":"📄",a=e.isDir?"":yt(e.size);s.innerHTML=`<span>${n} ${gt(e.name)}</span><span style="color:#94a3b8;font-size:12px">${a}</span>`,s.onclick=()=>{e.isDir?(this.currentPath=e.path,this.loadList()):(e.kind==="video"||e.kind==="audio")&&this.playItem(e)},t.appendChild(s)}}playItem(t){this.currentPlayingPath=t.path;const e=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=q(`/api/media/stream?${e.toString()}`),this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:"JY Cast 本地影音"})),this.renderList()}playRelative(t){const e=this.items.filter(a=>!a.isDir&&(a.kind==="video"||a.kind==="audio"));if(e.length===0)return;const s=e.findIndex(a=>a.path===this.currentPlayingPath),n=s<0?0:(s+t+e.length)%e.length;this.playItem(e[n])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}destroy(){this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function yt(i){return i>=1024*1024*1024?(i/(1024*1024*1024)).toFixed(1)+" GB":i>=1024*1024?(i/(1024*1024)).toFixed(1)+" MB":i>=1024?Math.round(i/1024)+" KB":i+" B"}function gt(i){return i.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const N={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function W(i){if(!i||typeof i!="object")return structuredClone(N);const t=Array.isArray(i.widgets)?i.widgets.filter(e=>!!(e&&typeof e.id=="string"&&typeof e.title=="string")).map((e,s)=>({id:e.id,type:e.type??"link",title:e.title,subtitle:e.subtitle??"",url:e.url,color:e.color||"#1e293b",enabled:e.enabled!==!1,order:typeof e.order=="number"?e.order:s})).sort((e,s)=>e.order-s.order):structuredClone(N.widgets);return{portalMode:i.portalMode==="custom_site"?"custom_site":"dashboard",theme:i.theme==="amoled"?"amoled":i.theme==="light"?"light":"dark",showClock:i.showClock!==!1,showStatusBar:i.showStatusBar!==!1,customSiteEntry:typeof i.customSiteEntry=="string"&&i.customSiteEntry.trim()?i.customSiteEntry.trim():"index.html",widgets:t}}function wt(i){return[...i.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const F=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,kt='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';class Et{constructor(t){this.clockTimer=null,this.localTheme=null,this.opts=t,this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3)}render(){const t=this.opts.getConfig(),e=this.opts.getInfo(),s=this.opts.isWsConnected(),n=wt(t),a=this.localTheme??t.theme;document.body.classList.toggle("amoled",a==="amoled"),document.body.classList.toggle("light",a==="light");const o=this.opts.container;o.innerHTML="";const d=document.createElement("div");d.className="cos-shell";const l=document.createElement("aside");l.className="cos-dock";const c=s?e?.casting?"dot live":"dot on":"dot";l.innerHTML=`
      <div class="dock-clock-wrap">
        ${t.showClock?`<div class="dock-clock" id="dockClock">${D()}</div>`:""}
        <div class="dock-pulse"><span class="${c}"></span><span>${e?.casting?"LIVE":s?"在线":"离线"}</span></div>
      </div>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
          <span class="dock-icon-label">桌面</span>
        </button>
        <button class="dock-icon-btn" id="dockCastBtn" title="实时投屏">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 1 8 8"/><path d="M2 16a5 5 0 0 1 4 4"/><line x1="2" y1="20" x2="2.01" y2="20"/></svg>
          <span class="dock-icon-label">投屏</span>
        </button>
        <button class="dock-icon-btn" id="dockMediaBtn" title="本地影音">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span class="dock-icon-label">影音</span>
        </button>
        <button class="dock-icon-btn" id="dockFsBtn" title="全屏显示">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
          <span class="dock-icon-label">全屏</span>
        </button>
      </div>
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 JY Cast · 帮助与合规">${F}</button>
    `,d.appendChild(l);const r=document.createElement("main");if(r.className="cos-main",t.showStatusBar){const u=document.createElement("div");u.className="cos-topbar";const y=e?`${e.deviceName} · ${e.casting?e.sourceName||"正在实时投屏":"JY Cast 已就绪"}`:s?"JY Cast 宿主机已连接":"正在搜索宿主机...",x=e?.ips?.[0]?`${e.ips[0]}:${e.port}`:window.location.host,L=a==="light"?"☀️ 凝光浅色":a==="amoled"?"🌑 纯黑 AMOLED":"🌙 光场深色";u.innerHTML=`
        <div class="cos-fluid-cloud ${e?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${F}</span>
          <div class="fluid-text-group">
            <span class="${c}"></span>
            <span>${b(y)}</span>
          </div>
          <span class="fluid-cta">${e?.casting?"立即观看 →":"打开投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${b(x)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${L}</button>
          <div class="cos-chip" id="topDateChip">${Bt()}</div>
        </div>
      `,r.appendChild(u)}const h=n.find(u=>u.type==="cast")||{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟硬解音画同步 · 独立副屏 / 主屏镜像 · 触摸反控",enabled:!0,order:0},p=n.find(u=>u.type==="media"),m=n.filter(u=>u.type!=="cast"&&u.type!=="media"),f=document.createElement("div");f.className="cos-cockpit-grid",f.appendChild(this.buildHeroStage(h,e,t.showClock));const v=document.createElement("div");if(v.className="cos-right-stack",p)v.appendChild(this.buildMediaHeroCard(p));else if(m.length>0){const u=m.shift();v.appendChild(this.buildMiniCard(u,e))}const g=document.createElement("div");g.className="cos-mini-grid";const B=m.length,w=B<=1?"1":B===2?"2":B<=4?"4":"many";if(g.setAttribute("data-layout",w),m.length===0){const u=document.createElement("div");u.className="cos-mini-card",u.innerHTML=`
        <div class="card-head">
          <div class="card-icon-squircle">✨</div>
          <span class="card-tag">自定义扩展</span>
        </div>
        <div class="mini-card-foot">
          <div>
            <div class="card-title">自定义快捷卡片</div>
            <div class="card-sub">可在手机 JY Cast App「页面」中随时添加快捷网址或 HTML 站点</div>
          </div>
        </div>
      `,g.appendChild(u)}else for(const u of m)g.appendChild(this.buildMiniCard(u,e));v.appendChild(g),f.appendChild(v),r.appendChild(f),d.appendChild(r),o.appendChild(d),l.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),l.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),l.querySelector("#dockFsBtn")?.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}),l.querySelector("#dockAboutBtn")?.addEventListener("click",()=>this.openAboutModal(e)),r.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),r.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const u=["dark","light","amoled"],y=u[(u.indexOf(a)+1)%u.length];this.localTheme=y,this.render()})}buildHeroStage(t,e,s){const n=!!e?.casting,a=document.createElement("section");a.className="cos-hero-stage"+(n?" live":"");const o=n?`LIVE 投屏中 · ${e?.sourceName||"实时画面"}`:"待机就绪 · 60fps H.264 硬件管线",d=e?`${e.deviceName} · ${e.controlEnabled?"触摸反控已就绪":"反控待授权"}`:"请保持车机与手机处于同一热点或局域网";return a.innerHTML=`
      <div class="hero-top-row">
        <span class="cos-badge ${n?"live":""}">
          <span class="dot ${n?"live":"on"}"></span>
          <span>${b(o)}</span>
        </span>
        <div class="hero-specs">
          <span class="spec-pill">H.264 硬解</span>
          <span class="spec-pill">零缓冲反控</span>
        </div>
      </div>

      <div class="hero-center">
        <div class="hero-flux-clock-wrap">
          ${s?`<div class="hero-flux-time" id="heroFluxClock">${D()}</div>`:""}
          <div class="hero-flux-date" id="heroFluxDate">${xt()}</div>
          <div class="hero-flux-host">${b(d)}</div>
        </div>
        <div class="hero-orb">
          <div class="hero-orb-ring r1"></div>
          <div class="hero-orb-ring r2"></div>
          <div class="hero-orb-core">${F}</div>
        </div>
      </div>

      <div class="hero-bottom-bar">
        <div>
          <div class="hero-title">${b(t.title)}</div>
          <div class="hero-sub">${b(t.subtitle||"低延迟音画同步 · 独立副屏 / 主屏镜像 · 触摸精准反控")}</div>
        </div>
        <button class="cos-primary-btn" id="heroEnterCastBtn">
          <span>${n?"进入直播画面":"进入实时投屏"}</span>
          <span>→</span>
        </button>
      </div>
    `,a.onclick=()=>this.opts.navigate("/cast"),a}buildMediaHeroCard(t){const e=document.createElement("section");e.className="cos-media-hero";const s='<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15 10 9"/></svg>';return e.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="background:linear-gradient(145deg,#10b981cc,#05966988);border-color:rgba(167,243,208,0.42);">
          ${s}
        </div>
        <span class="card-tag">60fps 硬件直解</span>
      </div>

      <div class="media-hero-mid">
        <div class="card-title">${b(t.title)}</div>
        <div class="card-sub">${b(t.subtitle||"HTTP 206 范围流 · 手机与 Mac 本地高清影片、无损音乐秒开播放")}</div>
      </div>

      <div class="media-hero-foot">
        <div class="hero-specs">
          <span class="spec-pill">MP4 / MKV</span>
          <span class="spec-pill">无损音乐</span>
        </div>
        <span class="cos-soft-btn">打开影音库 →</span>
      </div>
    `,e.onclick=()=>this.opts.navigate("/media"),e}buildMiniCard(t,e){const s=document.createElement("div");s.className="cos-mini-card";let n="快捷应用",a=!1,o='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';t.type==="custom"&&(n=e?.customSiteConfigured?"已挂载站点":"本地 HTML",a=!!e?.customSiteConfigured,o='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>');const d=t.color||"#6b21d9",l=`background:linear-gradient(145deg,${b(d)}d8,${b(d)}68);border-color:rgba(255,255,255,0.28);`;return s.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="${l}">${o}</div>
        <span class="card-tag ${a?"live":""}">${b(n)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="card-title">${b(t.title)}</div>
          <div class="card-sub">${b(t.subtitle||t.url||"")}</div>
        </div>
        <span class="mini-arrow">${kt}</span>
      </div>
    `,s.onclick=()=>{if(t.type==="custom"){const c=this.opts.getConfig().customSiteEntry||"index.html";window.location.href=`/custom/${encodeURI(c)}`}else t.url&&(window.location.href=t.url)},s}openAboutModal(t){document.getElementById("carcastAboutModal")?.remove();const e=document.createElement("div");e.id="carcastAboutModal",e.className="cos-modal-backdrop";const s=t?.pinRequired?"🔒 已开启 6 位局域网访问安全码":"局域网直连（可在手机/Mac 端开启安全码）";e.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${b(t?.version||X)}</div>
            <div class="cos-modal-sub">JY Cast 光场座舱 · 纯局域网零云端上传</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${b(s)}</p>
          <p><strong>操控技巧：</strong>投屏页的紫色悬浮球支持<strong>全屏自由拖动并自动吸附四边</strong>；点击画面反控时面板自动收起不挡屏。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及 WebRTC / Vite / Ktor / Shizuku 开源许可。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `,document.body.appendChild(e);const n=()=>e.remove();e.querySelector("#aboutCloseBtn")?.addEventListener("click",n),e.querySelector("#aboutOkBtn")?.addEventListener("click",n),e.addEventListener("click",a=>{a.target===e&&n()})}updateClock(){const t=D(),e=document.getElementById("dockClock");e&&(e.textContent=t);const s=document.getElementById("heroFluxClock");s&&(s.textContent=t)}destroy(){this.clockTimer!==null&&(window.clearInterval(this.clockTimer),this.clockTimer=null)}}function D(){const i=new Date;return`${String(i.getHours()).padStart(2,"0")}:${String(i.getMinutes()).padStart(2,"0")}`}function Bt(){const i=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${i.getMonth()+1}月${i.getDate()}日 · ${t[i.getDay()]}`}function xt(){const i=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${i.getMonth()+1}月${i.getDate()}日 · ${t[i.getDay()]}`}function b(i){return i.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class Lt{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=q(`${t}//${window.location.host}/ws`);try{const s=new WebSocket(e);s.binaryType="arraybuffer",this.ws=s,s.onopen=()=>{this.setConnected(!0)},s.onmessage=n=>{if(typeof n.data=="string")try{const a=JSON.parse(n.data);this.jsonListeners.forEach(o=>o(a))}catch{}else n.data instanceof ArrayBuffer&&this.binaryListeners.forEach(a=>a(n.data))},s.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}const R=document.getElementById("app"),M=new Lt,G="carcast_driving_safety_ack_v1";let j=structuredClone(N),A=null,S=null,C=J(window.location.pathname);function J(i){return i.startsWith("/cast")?"/cast":i.startsWith("/media")?"/media":"/portal"}function H(i){const t=J(i);window.location.pathname!==t&&window.history.pushState({},"",t),C=t,_()}function _(){S?.destroy(),S=null,C==="/cast"?S=new ht({container:R,ws:M,getInfo:()=>A,navigate:H}):C==="/media"?S=new bt({container:R,navigate:H}):S=new Et({container:R,getConfig:()=>j,getInfo:()=>A,isWsConnected:()=>M.isConnected(),navigate:H})}function St(i=0){return new Promise(t=>{let e="";const s=document.createElement("div");s.className="cos-modal-backdrop",s.innerHTML=`
      <div class="cos-modal-card cos-pin-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">🔒 局域网安全验证</div>
            <div class="cos-modal-sub">宿主机已开启 6 位访问安全码保护，请输入手机或 Mac 端显示的安全码</div>
          </div>
        </div>
        <div class="pin-dots" id="pinDots">
          ${Array.from({length:6}).map(()=>'<span class="pin-dot"></span>').join("")}
        </div>
        <div class="pin-error" id="pinErr">${i>0?`尝试次数过多，请 ${i} 秒后再试`:""}</div>
        <div class="pin-keypad" id="pinKeypad">
          ${["1","2","3","4","5","6","7","8","9","清空","0","⌫"].map(l=>`<button class="pin-key" data-k="${l}">${l}</button>`).join("")}
        </div>
      </div>
    `,document.body.appendChild(s);const n=s.querySelector("#pinDots"),a=s.querySelector("#pinErr"),o=()=>{n.querySelectorAll(".pin-dot").forEach((c,r)=>{c.classList.toggle("filled",r<e.length)})},d=async()=>{a.textContent="验证中...";try{const l=await fetch("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:e})}),c=await l.json().catch(()=>({}));if(l.ok&&c.ok){K(e),s.remove(),t();return}e="",o(),l.status===429&&c.lockedSeconds?a.textContent=`尝试次数过多，请 ${c.lockedSeconds} 秒后再试`:typeof c.remainingAttempts=="number"?a.textContent=`安全码错误，还可重试 ${c.remainingAttempts} 次`:a.textContent=c.error||"安全码校验失败"}catch{a.textContent="连接宿主机失败，请检查热点或 Wi-Fi"}};s.querySelector("#pinKeypad")?.addEventListener("click",l=>{const c=l.target.closest("button[data-k]");if(!c)return;const r=c.dataset.k||"";r==="清空"?(e="",a.textContent=""):r==="⌫"?e=e.slice(0,-1):e.length<6&&(e+=r,a.textContent=""),o(),e.length===6&&d()})})}function Ct(){try{if(localStorage.getItem(G)==="1")return}catch{return}const i=document.createElement("div");i.className="cos-modal-backdrop",i.innerHTML=`
    <div class="cos-modal-card">
      <div class="cos-modal-title">🚗 行车安全与隐私须知</div>
      <div class="cos-modal-body">
        <p><strong>安全驾驶红线：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。请在<strong>安全驻车（P 挡）</strong>状态下，或由副驾驶/后排乘客操作。</p>
        <p><strong>隐私保护声明：</strong>JY Cast v${X} 采用 100% 本地局域网点对点直连，零云端服务器、零个人数据上传。</p>
      </div>
      <div class="cos-modal-actions">
        <button class="cos-primary-btn" id="safetyAckBtn" style="height:46px;padding:0 26px;font-size:15px;">我已了解并遵守安全规范</button>
      </div>
    </div>
  `,document.body.appendChild(i),i.querySelector("#safetyAckBtn")?.addEventListener("click",()=>{try{localStorage.setItem(G,"1")}catch{}i.remove()})}async function Tt(){et();try{const i=await k("/api/auth/status");if(i.ok){const t=await i.json();t.pinRequired&&!t.authenticated&&await St(t.lockedSeconds||0)}}catch{}try{const[i,t]=await Promise.all([k("/api/info"),k("/api/config")]);i.ok&&(A=await i.json()),t.ok&&(j=W(await t.json()))}catch{}M.onJson(i=>{i.type==="status"&&i.info?(A=i.info,C==="/portal"&&S?.render?.()):i.type==="config_updated"&&i.config&&(j=W(i.config),C==="/portal"&&S?.render?.())}),M.onState(()=>{C==="/portal"&&S?.render?.()}),window.addEventListener("popstate",()=>{C=J(window.location.pathname),_()}),M.connect(),_(),Ct()}Tt();
