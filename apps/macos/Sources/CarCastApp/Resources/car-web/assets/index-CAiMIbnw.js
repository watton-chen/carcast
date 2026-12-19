(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))s(o);new MutationObserver(o=>{for(const n of o)if(n.type==="childList")for(const a of n.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&s(a)}).observe(document,{childList:!0,subtree:!0});function e(o){const n={};return o.integrity&&(n.integrity=o.integrity),o.referrerPolicy&&(n.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?n.credentials="include":o.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function s(o){if(o.ep)return;o.ep=!0;const n=e(o);fetch(o.href,n)}})();const D="carcast_session_pin_v1",G="1.0.0";function Z(){try{const i=new URL(window.location.href),t=i.searchParams.get("pin")?.trim();if(t)return X(t),i.searchParams.delete("pin"),window.history.replaceState({},"",i.pathname+i.search+i.hash),t}catch{}return V()}function V(){try{const i=sessionStorage.getItem(D)?.trim();return i||null}catch{return null}}function X(i){try{i&&i.trim()?sessionStorage.setItem(D,i.trim()):sessionStorage.removeItem(D)}catch{}}function K(i){const t=V();if(!t)return i;const e=i.includes("?")?"&":"?";return`${i}${e}pin=${encodeURIComponent(t)}`}function k(i,t={}){const e=V(),s=new Headers(t.headers||{});return e&&s.set("X-CarCast-Pin",e),fetch(i,{...t,headers:s})}function z(i,t,e,s,o,n="contain"){if(e.width<=0||e.height<=0||s<=0||o<=0)return{x:0,y:0,inside:!1};const a=e.width/e.height,d=s/o;let l,c;n==="contain"?d>a?(l=e.width,c=e.width/d):(c=e.height,l=e.height*d):d>a?(c=e.height,l=e.height*d):(l=e.width,c=e.width/d);const r=e.left+(e.width-l)/2,h=e.top+(e.height-c)/2,p=(i-r)/l,m=(t-h)/c,f=p>=0&&p<=1&&m>=0&&m<=1;return{x:Math.min(1,Math.max(0,p)),y:Math.min(1,Math.max(0,m)),inside:f}}function E(i,t,e){return e<t?t:Math.min(e,Math.max(t,i))}function Y(i,t,e){return i==="top"||i==="bottom"?{width:e,height:t}:{width:t,height:e}}function tt(i,t,e,s,o,n=o,a=10,d=20){const l=Math.max(e,n+d*2),c=Math.max(s,n+d*2),r=Math.max(0,i),h=Math.max(0,l-i),p=Math.max(0,t),m=Math.max(0,c-t),f=Math.min(r,h,p,m);let v="left";f===r?v="left":f===h?v="right":f===p?v="top":v="bottom";const{width:g,height:B}=Y(v,o,n),w=d,u=Math.max(w,l-g-d),b=d,x=Math.max(b,c-B-d);let C=a,T=E(t-B/2,b,x),I=x>b?(T-b)/(x-b):.5;return v==="right"?(C=l-g-a,T=E(t-B/2,b,x),I=x>b?(T-b)/(x-b):.5):v==="top"?(C=E(i-g/2,w,u),T=a,I=u>w?(C-w)/(u-w):.5):v==="bottom"&&(C=E(i-g/2,w,u),T=c-B-a,I=u>w?(C-w)/(u-w):.5),{edge:v,ratio:E(I,0,1),x:C,y:T,width:g,height:B}}function et(i,t,e,s,o=s,n=10,a=20){const d=Math.max(t,o+a*2),l=Math.max(e,o+a*2),{width:c,height:r}=Y(i.edge,s,o),h=a,p=Math.max(h,d-c-a),m=a,f=Math.max(m,l-r-a),v=E(i.ratio,0,1);switch(i.edge){case"left":return{x:n,y:m+v*(f-m),width:c,height:r};case"right":return{x:d-c-n,y:m+v*(f-m),width:c,height:r};case"top":return{x:h+v*(p-h),y:n,width:c,height:r};case"bottom":return{x:h+v*(p-h),y:l-r-n,width:c,height:r}}}function st(i,t,e,s,o,n,a,d,l,c=12,r=16){let h=r,p=r;return i==="left"?(h=t+s+c,p=e+o/2-a/2):i==="right"?(h=t-n-c,p=e+o/2-a/2):i==="top"?(h=t+s/2-n/2,p=e+o+c):(h=t+s/2-n/2,p=e-a-c),{x:E(h,r,Math.max(r,d-n-r)),y:E(p,r,Math.max(r,l-a-r))}}class it{constructor(t=48e3,e=2){this.ctx=null,this.nextPlayTime=0,this.enabled=!1,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const t=window.AudioContext||window.webkitAudioContext;this.ctx=new t({sampleRate:this.sampleRate,latencyHint:"interactive"})}this.ctx.state==="suspended"&&await this.ctx.resume(),this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0}disable(){this.enabled=!1,this.nextPlayTime=0}isEnabled(){return this.enabled}pushInt16Interleaved(t){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const e=new Int16Array(t),s=Math.floor(e.length/this.channels);if(s<=0)return;const o=this.ctx.createBuffer(this.channels,s,this.sampleRate);for(let d=0;d<this.channels;d++){const l=o.getChannelData(d);for(let c=0;c<s;c++)l[c]=e[c*this.channels+d]/32768}const n=this.ctx.currentTime;(this.nextPlayTime<n||this.nextPlayTime-n>.18)&&(this.nextPlayTime=n+.04);const a=this.ctx.createBufferSource();a.buffer=o,a.connect(this.ctx.destination),a.start(this.nextPlayTime),this.nextPlayTime+=o.duration}destroy(){this.enabled=!1,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}const P=54,$=212,Q="carcast_fab_dock_v2",nt='<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>',ot='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',at='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="7"/></svg>',ct='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>',dt='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg>';class lt{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.soundUnlocked=!1,this.showStats=!1,this.hudOpen=!1,this.hudTimer=null,this.statsTimer=null,this.toastTimer=null,this.cachedApps=[],this.currentScreenOff=!1,this.currentVirtualDpi=240,this.forceLandscapeOn=!1,this.dockState=rt(),this.barX=10,this.barY=360,this.barW=P,this.barH=$,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.pcmPlayer=new it(48e3,2),this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.handleResizeBound=()=>this.applyDockedPosition(!1),this.opts=t,this.buildDom(),this.bindEvents(),this.syncHostCapabilities(this.opts.getInfo()),this.applyDockedPosition(!1),this.joinIfReady()}buildDom(){const e=this.opts.getInfo()?.platform!=="macos";this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${nt}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 JY Cast App 中启动投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>
        <div class="cast-toast" id="castToast" style="display:none;"></div>

        <!-- 自由拖动 + 四边自动磁吸悬浮导航条：3 枚导航键 + 1 枚三点更多键 -->
        <div class="cast-dock-bar" id="castDockBar" data-edge="left">
          <button class="cast-dock-btn" data-nav="${e?"BACK":"ESC"}" title="${e?"返回":"ESC"}" aria-label="返回">${ot}</button>
          <button class="cast-dock-btn" data-nav="${e?"HOME":"SPACE"}" title="${e?"桌面":"空格/暂停"}" aria-label="桌面">${at}</button>
          <button class="cast-dock-btn" data-nav="${e?"RECENTS":"PORTAL"}" title="${e?"多任务":"返回座舱"}" aria-label="多任务">${ct}</button>
          <button class="cast-dock-btn cast-dock-more" id="castMoreBtn" data-action="more" title="更多控制" aria-label="更多">${dt}</button>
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
                <button class="cast-pill-btn" id="hudDpiBtn">240 DPI</button>
              </div>
              <div class="cast-sub-row">
                <span class="sub-label">副屏强制横屏</span>
                <button class="cast-pill-btn" id="hudLandscapeBtn">默认</button>
              </div>
            </div>
          </div>

          <button class="cast-exit-btn" id="hudHomeBtn">← 返回车机座舱桌面</button>
        </div>

        <!-- 车机端「应用抽屉」弹窗（一键在虚拟副屏/主屏拉起手机 App） -->
        <div class="cast-modal-overlay" id="castAppsModal" style="display:none;">
          <div class="cast-modal-card cast-apps-card">
            <div class="cast-pop-head">
              <div class="cast-pop-title-wrap">
                <span class="cast-pop-dot"></span>
                <span class="cast-pop-title">手机应用抽屉（直达投屏）</span>
              </div>
              <button class="cast-pop-close" id="appsCloseBtn" aria-label="关闭">✕</button>
            </div>
            <input class="cast-text-input" id="appsSearchInput" type="search" placeholder="搜索应用名称（如 高德、网易云、B站）..." autocomplete="off" />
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
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.statsEl=document.getElementById("castStats"),this.barEl=document.getElementById("castDockBar"),this.moreBtnEl=document.getElementById("castMoreBtn"),this.hudEl=document.getElementById("castHud"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn"),this.fsBtn=document.getElementById("hudFsBtn"),this.statsBtn=document.getElementById("hudStatsBtn"),this.proSectionEl=document.getElementById("castProSection"),this.virtualRowsEl=document.getElementById("castVirtualRows"),this.screenBtn=document.getElementById("hudScreenBtn"),this.dpiBtn=document.getElementById("hudDpiBtn"),this.landscapeBtn=document.getElementById("hudLandscapeBtn"),this.toastEl=document.getElementById("castToast"),this.appsModalEl=document.getElementById("castAppsModal"),this.appsGridEl=document.getElementById("castAppsGrid"),this.appsSearchEl=document.getElementById("appsSearchInput"),this.textModalEl=document.getElementById("castTextModal"),this.textInputEl=document.getElementById("castTextInput")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),this.muteBtn.addEventListener("click",async()=>{this.soundUnlocked=!this.soundUnlocked,this.videoEl.muted=!this.soundUnlocked,this.opts.ws.sendJson({type:"rtc_audio",enabled:this.soundUnlocked}),this.soundUnlocked?(this.videoEl.play().catch(()=>{}),await this.pcmPlayer.enable().catch(()=>{}),this.muteBtn.className="cast-tile-btn ok",this.muteBtn.innerHTML='<span class="tile-ico">🔊</span><span class="tile-txt">声音已开</span>'):(this.pcmPlayer.disable(),this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML='<span class="tile-ico">🔇</span><span class="tile-txt">开启声音</span>'),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.className=this.controlActive?"cast-tile-btn ok":"cast-tile-btn",this.controlBtn.innerHTML=this.controlActive?'<span class="tile-ico">👆</span><span class="tile-txt">反控: 开</span>':'<span class="tile-ico">🚫</span><span class="tile-txt">反控: 关</span>',this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.videoEl.classList.toggle("cover",this.objectFit==="cover"),this.fitBtn.textContent=this.objectFit==="contain"?"完整显示":"铺满画面",this.fitBtn.classList.toggle("active",this.objectFit==="cover"),this.bumpHud()}),this.fsBtn.addEventListener("click",()=>{const t=document.getElementById("castShell");document.fullscreenElement?(document.exitFullscreen?.().catch(()=>{}),this.fsBtn.textContent="进入全屏",this.fsBtn.classList.remove("active")):(t?.requestFullscreen?.().catch(()=>{}),this.fsBtn.textContent="退出全屏",this.fsBtn.classList.add("active")),this.bumpHud()}),this.statsBtn.addEventListener("click",()=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none",this.statsBtn.textContent=this.showStats?"已开启":"关闭",this.statsBtn.classList.toggle("active",this.showStats),this.bumpHud()}),document.getElementById("hudResetFabBtn")?.addEventListener("click",()=>{this.dockState={edge:"left",ratio:.5},W(this.dockState),this.applyDockedPosition(!0),this.bumpHud()}),this.proSectionEl.querySelectorAll("[data-media]").forEach(t=>{t.addEventListener("click",()=>{const e=t.dataset.media;e&&this.sendControl({t:"key",code:e}),this.bumpHud()})}),document.getElementById("hudAppsBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openAppsDrawer()}),document.getElementById("hudTextBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openTextModal()}),this.screenBtn.addEventListener("click",()=>{this.toggleRemoteScreenPower()}),this.dpiBtn.addEventListener("click",()=>{this.cycleVirtualDpi()}),this.landscapeBtn.addEventListener("click",()=>{this.toggleForceLandscape()}),document.getElementById("appsCloseBtn")?.addEventListener("click",()=>this.closeModals()),document.getElementById("textCloseBtn")?.addEventListener("click",()=>this.closeModals()),this.appsModalEl.addEventListener("click",t=>{t.target===this.appsModalEl&&this.closeModals()}),this.textModalEl.addEventListener("click",t=>{t.target===this.textModalEl&&this.closeModals()}),this.appsSearchEl.addEventListener("input",()=>this.renderAppsGrid(this.appsSearchEl.value)),document.getElementById("textCopyOnlyBtn")?.addEventListener("click",()=>void this.submitRemoteText(!1)),document.getElementById("textSendPasteBtn")?.addEventListener("click",()=>void this.submitRemoteText(!0)),this.textInputEl.addEventListener("keydown",t=>{t.key==="Enter"&&(t.preventDefault(),this.submitRemoteText(!0))}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),this.bindDraggableDockBar(),this.bindTouchControl(),window.addEventListener("resize",this.handleResizeBound),document.addEventListener("fullscreenchange",this.handleResizeBound),this.unsubJson=this.opts.ws.onJson(t=>this.handleWsMessage(t)),this.unsubBin=this.opts.ws.onBinary(t=>{this.soundUnlocked&&this.pcmPlayer.pushInt16Interleaved(t)}),this.unsubState=this.opts.ws.onState(t=>{t&&this.joinIfReady()}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.setHudOpen(!1)}bindDraggableDockBar(){let t=!1,e=!1,s=0,o=0,n=0,a=0,d=null;this.barEl.addEventListener("pointerdown",c=>{c.stopPropagation(),t=!0,e=!1,s=c.clientX,o=c.clientY,n=this.barX,a=this.barY,d=c.target.closest("button"),this.barEl.setPointerCapture?.(c.pointerId),this.barEl.classList.add("dragging"),this.barEl.classList.remove("snapping")}),this.barEl.addEventListener("pointermove",c=>{if(!t)return;const r=c.clientX-s,h=c.clientY-o;if(!e&&Math.hypot(r,h)>8&&(e=!0,this.hudOpen&&this.setHudOpen(!1)),!e)return;const p=window.innerWidth,m=window.innerHeight;this.barX=E(n+r,4,Math.max(4,p-this.barW-4)),this.barY=E(a+h,4,Math.max(4,m-this.barH-4)),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`});const l=c=>{if(!t)return;t=!1,this.barEl.classList.remove("dragging");try{this.barEl.releasePointerCapture?.(c.pointerId)}catch{}if(!e){this.handleBarButtonClick(d),d=null;return}d=null;const r=this.barX+this.barW/2,h=this.barY+this.barH/2,p=tt(r,h,window.innerWidth,window.innerHeight,P,$);this.dockState={edge:p.edge,ratio:p.ratio},this.barX=p.x,this.barY=p.y,this.barW=p.width,this.barH=p.height,W(this.dockState),this.barEl.dataset.edge=p.edge,this.barEl.classList.add("snapping"),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`};this.barEl.addEventListener("pointerup",l),this.barEl.addEventListener("pointercancel",l)}handleBarButtonClick(t){if(!t)return;if(t.dataset.action==="more"){this.setHudOpen(!this.hudOpen);return}const e=t.dataset.nav;if(!e)return;if(e==="PORTAL"){this.opts.navigate("/portal");return}const s=e;this.sendControl({t:"key",code:s})}applyDockedPosition(t){const e=et(this.dockState,window.innerWidth,window.innerHeight,P,$);this.barX=e.x,this.barY=e.y;const s=Y(this.dockState.edge,P,$);this.barW=s.width,this.barH=s.height,this.barEl.dataset.edge=this.dockState.edge,this.barEl.classList.toggle("snapping",t),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`,this.hudOpen&&this.positionPopover()}positionPopover(){const t=this.hudEl.getBoundingClientRect(),e=t.width>40?t.width:284,s=t.height>40?t.height:320,o=st(this.dockState.edge,this.barX,this.barY,this.barW,this.barH,e,s,window.innerWidth,window.innerHeight);this.hudEl.style.left=`${o.x}px`,this.hudEl.style.top=`${o.y}px`}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(o,n)=>{if(!this.controlActive)return;const a=this.videoEl.getBoundingClientRect(),d=z(n.clientX,n.clientY,a,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!d.inside&&o==="down"||this.sendControl({t:"touch",action:o,x:d.x,y:d.y,id:n.pointerId||0})};t.addEventListener("pointerdown",o=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,t.setPointerCapture?.(o.pointerId),e("down",o)}),t.addEventListener("pointermove",o=>{if(!this.pointerDown)return;const n=performance.now();n-this.lastMoveSentTs<16||(this.lastMoveSentTs=n,e("move",o))});const s=o=>{this.pointerDown&&(this.pointerDown=!1,e("up",o))};t.addEventListener("pointerup",s),t.addEventListener("pointercancel",s),t.addEventListener("wheel",o=>{if(!this.controlActive)return;o.preventDefault();const n=this.videoEl.getBoundingClientRect(),a=z(o.clientX,o.clientY,n,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);a.inside&&this.sendControl({t:"wheel",dx:o.deltaX,dy:o.deltaY,x:a.x,y:a.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.soundUnlocked})}async handleWsMessage(t){const e=t.type;if(e==="status"){const s=t.info;this.syncHostCapabilities(s??null),s?.casting&&!this.pc?this.joinIfReady():s&&!s.casting&&this.closePeer();return}if(e==="rtc_offer"){const s=Number(t.sessionId||0),o=t.sdp;if(!o)return;await this.acceptOffer(s,o);return}if(e==="rtc_ice"){const s=Number(t.sessionId||0),o=t.candidate;this.pc&&s===this.activeSessionId&&o&&this.pc.addIceCandidate(o).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const s=new RTCPeerConnection({iceServers:[]});this.pc=s,s.ondatachannel=n=>{n.channel.label==="control"&&(this.dc=n.channel)},s.ontrack=n=>{const a=n.receiver;if(a){try{a.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in a&&(a.jitterBufferTarget=0)}catch{}}const d=n.streams&&n.streams[0]?n.streams[0]:new MediaStream([n.track]);this.videoEl.srcObject=d,this.videoEl.muted=!this.soundUnlocked,this.videoEl.disablePictureInPicture=!0,this.videoEl.play().catch(()=>{}),this.placeholderEl.style.display="none",this.setHudOpen(!1)},s.onicecandidate=n=>{n.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:n.candidate})},s.onconnectionstatechange=()=>{(s.connectionState==="disconnected"||s.connectionState==="failed"||s.connectionState==="closed")&&(this.placeholderEl.style.display="flex")},await s.setRemoteDescription(e);try{const n=RTCRtpReceiver.getCapabilities?.("video");if(n?.codecs?.length){const a=n.codecs.filter(l=>l.mimeType.toLowerCase()==="video/h264"),d=n.codecs.filter(l=>l.mimeType.toLowerCase()!=="video/h264");a.length>0&&s.getTransceivers().forEach(l=>{l.receiver?.track?.kind==="video"&&typeof l.setCodecPreferences=="function"&&l.setCodecPreferences([...a,...d])})}}catch{}const o=await s.createAnswer();await s.setLocalDescription(o),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:s.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.videoEl.srcObject=null,this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.moreBtnEl.classList.toggle("active",t),t?(this.hudEl.classList.remove("dim"),this.positionPopover()):this.hudEl.classList.add("dim"),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t&&(this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500))}bumpHud(){this.setHudOpen(!0)}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let s="--",o="0/0";if(t){const l=(e-this.lastStatsTs)/1e3;l>.2&&t.totalVideoFrames>=this.lastFrames&&(s=((t.totalVideoFrames-this.lastFrames)/l).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,o=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const l=await this.pc.getStats(),c=new Map;let r=null;if(l.forEach(h=>{h.type==="codec"&&typeof h.mimeType=="string"?c.set(h.id,h.mimeType.replace(/^video\//i,"").toUpperCase()):h.type==="inbound-rtp"&&(h.kind==="video"||h.mediaType==="video")&&(r=h)}),r){const h=r.codecId;typeof h=="string"&&c.has(h)&&(this.activeCodec=c.get(h)||"");const p=Number(r.bytesReceived||0),m=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&m>.2&&p>=this.lastBytesReceived){const f=(p-this.lastBytesReceived)*8/(m*1e6);this.activeBitrateMbps=`${f.toFixed(1)}Mbps`}this.lastBytesReceived=p,this.lastBytesTs=e}}catch{}const n=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",a=this.dc?.readyState==="open"?"DC就绪":"WS反控",d=[this.activeCodec,n,`${s} FPS`,this.activeBitrateMbps,`丢帧 ${o}`,a].filter(Boolean);this.statsEl.textContent=d.join(" · ")}syncHostCapabilities(t){const e=!!(t?.advancedEnabled&&t?.shizukuReady);this.proSectionEl.style.display=e?"flex":"none",this.virtualRowsEl.style.display=e&&t?.virtualMode?"flex":"none",this.currentScreenOff=!!t?.screenOff,this.screenBtn.textContent=this.currentScreenOff?"💡 唤醒手机":"🌙 物理熄屏",this.screenBtn.classList.toggle("active",this.currentScreenOff),typeof t?.virtualDpi=="number"&&t.virtualDpi>0&&(this.currentVirtualDpi=t.virtualDpi,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`),this.hudOpen&&this.positionPopover()}showToast(t){this.toastEl.textContent=t,this.toastEl.style.display="block",this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{this.toastEl.style.display="none"},2200)}closeModals(){this.appsModalEl.style.display="none",this.textModalEl.style.display="none"}async openAppsDrawer(){this.closeModals(),this.appsModalEl.style.display="flex",this.appsSearchEl.value="",this.cachedApps.length===0&&(this.appsGridEl.innerHTML='<div class="cast-apps-empty">正在加载手机应用列表...</div>');try{const t=await k("/api/shizuku/apps");if(!t.ok)throw new Error(`HTTP ${t.status}`);this.cachedApps=await t.json(),this.renderAppsGrid("")}catch{this.appsGridEl.innerHTML='<div class="cast-apps-empty">读取应用列表失败，请确认手机端 Shizuku 高级模式已就绪</div>'}}renderAppsGrid(t){const e=t.trim().toLowerCase(),s=e?this.cachedApps.filter(o=>o.label.toLowerCase().includes(e)||o.packageName.toLowerCase().includes(e)):this.cachedApps;if(s.length===0){this.appsGridEl.innerHTML='<div class="cast-apps-empty">未找到匹配应用</div>';return}this.appsGridEl.innerHTML="";for(const o of s){const n=document.createElement("button");n.className="cast-app-item";const a=document.createElement("span");a.className="cast-app-badge",a.style.background=o.color||"#6B21D9",a.textContent=Array.from(o.label)[0]||"A";const d=document.createElement("span");d.className="cast-app-label",d.textContent=o.label,n.append(a,d),n.addEventListener("click",()=>void this.launchRemoteApp(o)),this.appsGridEl.appendChild(n)}}async launchRemoteApp(t){this.closeModals();try{const s=await(await k("/api/shizuku/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageName:t.packageName,activityName:t.activityName})})).json();this.showToast(s.ok?`已启动：${t.label}`:`启动 ${t.label} 失败`)}catch{this.showToast(`启动 ${t.label} 失败`)}}openTextModal(){this.closeModals(),this.textModalEl.style.display="flex",this.textInputEl.value="",window.setTimeout(()=>this.textInputEl.focus(),60)}async submitRemoteText(t){const e=this.textInputEl.value;if(!e.trim()){this.showToast("请输入要发送的文字");return}try{const s=await k("/api/shizuku/text",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:e,paste:t})});if(!s.ok)throw new Error(`HTTP ${s.status}`);this.closeModals(),this.showToast(t?"已发送并粘贴到手机":"已写入手机剪贴板")}catch{this.showToast("发送文字失败，请检查高级模式连接")}}async toggleRemoteScreenPower(){const t=this.currentScreenOff;try{const s=await(await k("/api/shizuku/screen",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({on:t})})).json();s.ok?(this.currentScreenOff=!!s.screenOff,this.screenBtn.textContent=this.currentScreenOff?"💡 唤醒手机":"🌙 物理熄屏",this.screenBtn.classList.toggle("active",this.currentScreenOff),this.showToast(this.currentScreenOff?"手机已物理熄屏（防烧屏省电）":"已唤醒手机屏幕")):this.showToast("当前设备不支持物理熄屏")}catch{this.showToast("切换手机物理屏幕失败")}this.bumpHud()}async cycleVirtualDpi(){const t=[200,240,280,320],e=t.indexOf(this.currentVirtualDpi),s=t[(e+1)%t.length];try{const n=await(await k("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dpi:s})})).json();this.currentVirtualDpi=n.dpi||s,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`,this.showToast(`副屏缩放已切换为 ${this.currentVirtualDpi} DPI`)}catch{this.showToast("调整副屏 DPI 失败")}this.bumpHud()}async toggleForceLandscape(){const t=!this.forceLandscapeOn;try{(await(await k("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({forceLandscape:t})})).json()).ok?(this.forceLandscapeOn=t,this.landscapeBtn.textContent=t?"已强制横屏":"默认",this.landscapeBtn.classList.toggle("active",t),this.showToast(t?"已开启副屏强制横屏":"已恢复默认旋转策略")):this.showToast("仅独立虚拟副屏支持强制横屏")}catch{this.showToast("设置强制横屏失败")}this.bumpHud()}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),window.removeEventListener("resize",this.handleResizeBound),document.removeEventListener("fullscreenchange",this.handleResizeBound),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}function rt(){try{const i=localStorage.getItem(Q);if(i){const t=JSON.parse(i);if(t.edge==="left"||t.edge==="right"||t.edge==="top"||t.edge==="bottom")return{edge:t.edge,ratio:typeof t.ratio=="number"?E(t.ratio,0,1):.5}}}catch{}return{edge:"left",ratio:.5}}function W(i){try{localStorage.setItem(Q,JSON.stringify(i))}catch{}}class ht{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentPlayingPath="",this.opts=t,this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
    `,this.videoEl=document.getElementById("mediaPlayer"),this.nowTitleEl=document.getElementById("mediaNowTitle"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp()),document.getElementById("mediaFsBtn")?.addEventListener("click",()=>{this.videoEl.requestFullscreen?.().catch(()=>{})}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),this.videoEl.addEventListener("ended",()=>this.playRelative(1)),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await k("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机/Mac App 中添加本地影音文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认宿主服务在线</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn"+(e.id===this.activeRootId?" primary":""),s.textContent=`📁 ${e.name}`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await k(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}renderList(){const t=document.getElementById("mediaList");if(t.innerHTML="",this.items.length===0){t.innerHTML='<div class="media-item">当前目录为空</div>';return}for(const e of this.items){const s=document.createElement("div");s.className="media-item"+(e.path===this.currentPlayingPath?" active":"");const o=e.isDir?"📁":e.kind==="video"?"🎬":e.kind==="audio"?"🎵":"📄",n=e.isDir?"":pt(e.size);s.innerHTML=`<span>${o} ${ut(e.name)}</span><span style="color:#94a3b8;font-size:12px">${n}</span>`,s.onclick=()=>{e.isDir?(this.currentPath=e.path,this.loadList()):(e.kind==="video"||e.kind==="audio")&&this.playItem(e)},t.appendChild(s)}}playItem(t){this.currentPlayingPath=t.path;const e=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=K(`/api/media/stream?${e.toString()}`),this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:"JY Cast 本地影音"})),this.renderList()}playRelative(t){const e=this.items.filter(n=>!n.isDir&&(n.kind==="video"||n.kind==="audio"));if(e.length===0)return;const s=e.findIndex(n=>n.path===this.currentPlayingPath),o=s<0?0:(s+t+e.length)%e.length;this.playItem(e[o])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}destroy(){this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function pt(i){return i>=1024*1024*1024?(i/(1024*1024*1024)).toFixed(1)+" GB":i>=1024*1024?(i/(1024*1024)).toFixed(1)+" MB":i>=1024?Math.round(i/1024)+" KB":i+" B"}function ut(i){return i.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const N={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function U(i){if(!i||typeof i!="object")return structuredClone(N);const t=Array.isArray(i.widgets)?i.widgets.filter(e=>!!(e&&typeof e.id=="string"&&typeof e.title=="string")).map((e,s)=>({id:e.id,type:e.type??"link",title:e.title,subtitle:e.subtitle??"",url:e.url,color:e.color||"#1e293b",enabled:e.enabled!==!1,order:typeof e.order=="number"?e.order:s})).sort((e,s)=>e.order-s.order):structuredClone(N.widgets);return{portalMode:i.portalMode==="custom_site"?"custom_site":"dashboard",theme:i.theme==="amoled"?"amoled":i.theme==="light"?"light":"dark",showClock:i.showClock!==!1,showStatusBar:i.showStatusBar!==!1,customSiteEntry:typeof i.customSiteEntry=="string"&&i.customSiteEntry.trim()?i.customSiteEntry.trim():"index.html",widgets:t}}function mt(i){return[...i.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const R=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,vt='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';class ft{constructor(t){this.clockTimer=null,this.localTheme=null,this.opts=t,this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3)}render(){const t=this.opts.getConfig(),e=this.opts.getInfo(),s=this.opts.isWsConnected(),o=mt(t),n=this.localTheme??t.theme;document.body.classList.toggle("amoled",n==="amoled"),document.body.classList.toggle("light",n==="light");const a=this.opts.container;a.innerHTML="";const d=document.createElement("div");d.className="cos-shell";const l=document.createElement("aside");l.className="cos-dock";const c=s?e?.casting?"dot live":"dot on":"dot";l.innerHTML=`
      <div class="dock-clock-wrap">
        ${t.showClock?`<div class="dock-clock" id="dockClock">${H()}</div>`:""}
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
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 JY Cast · 帮助与合规">${R}</button>
    `,d.appendChild(l);const r=document.createElement("main");if(r.className="cos-main",t.showStatusBar){const u=document.createElement("div");u.className="cos-topbar";const b=e?`${e.deviceName} · ${e.casting?e.sourceName||"正在实时投屏":"JY Cast 已就绪"}`:s?"JY Cast 宿主机已连接":"正在搜索宿主机...",x=e?.ips?.[0]?`${e.ips[0]}:${e.port}`:window.location.host,C=n==="light"?"☀️ 凝光浅色":n==="amoled"?"🌑 纯黑 AMOLED":"🌙 光场深色";u.innerHTML=`
        <div class="cos-fluid-cloud ${e?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${R}</span>
          <div class="fluid-text-group">
            <span class="${c}"></span>
            <span>${y(b)}</span>
          </div>
          <span class="fluid-cta">${e?.casting?"立即观看 →":"打开投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${y(x)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${C}</button>
          <div class="cos-chip" id="topDateChip">${yt()}</div>
        </div>
      `,r.appendChild(u)}const h=o.find(u=>u.type==="cast")||{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟硬解音画同步 · 独立副屏 / 主屏镜像 · 触摸反控",enabled:!0,order:0},p=o.find(u=>u.type==="media"),m=o.filter(u=>u.type!=="cast"&&u.type!=="media"),f=document.createElement("div");f.className="cos-cockpit-grid",f.appendChild(this.buildHeroStage(h,e,t.showClock));const v=document.createElement("div");if(v.className="cos-right-stack",p)v.appendChild(this.buildMediaHeroCard(p));else if(m.length>0){const u=m.shift();v.appendChild(this.buildMiniCard(u,e))}const g=document.createElement("div");g.className="cos-mini-grid";const B=m.length,w=B<=1?"1":B===2?"2":B<=4?"4":"many";if(g.setAttribute("data-layout",w),m.length===0){const u=document.createElement("div");u.className="cos-mini-card",u.innerHTML=`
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
      `,g.appendChild(u)}else for(const u of m)g.appendChild(this.buildMiniCard(u,e));v.appendChild(g),f.appendChild(v),r.appendChild(f),d.appendChild(r),a.appendChild(d),l.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),l.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),l.querySelector("#dockFsBtn")?.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}),l.querySelector("#dockAboutBtn")?.addEventListener("click",()=>this.openAboutModal(e)),r.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),r.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const u=["dark","light","amoled"],b=u[(u.indexOf(n)+1)%u.length];this.localTheme=b,this.render()})}buildHeroStage(t,e,s){const o=!!e?.casting,n=document.createElement("section");n.className="cos-hero-stage"+(o?" live":"");const a=o?`LIVE 投屏中 · ${e?.sourceName||"实时画面"}`:"待机就绪 · 60fps H.264 硬件管线",d=e?`${e.deviceName} · ${e.controlEnabled?"触摸反控已就绪":"反控待授权"}`:"请保持车机与手机处于同一热点或局域网";return n.innerHTML=`
      <div class="hero-top-row">
        <span class="cos-badge ${o?"live":""}">
          <span class="dot ${o?"live":"on"}"></span>
          <span>${y(a)}</span>
        </span>
        <div class="hero-specs">
          <span class="spec-pill">H.264 硬解</span>
          <span class="spec-pill">零缓冲反控</span>
        </div>
      </div>

      <div class="hero-center">
        <div class="hero-flux-clock-wrap">
          ${s?`<div class="hero-flux-time" id="heroFluxClock">${H()}</div>`:""}
          <div class="hero-flux-date" id="heroFluxDate">${bt()}</div>
          <div class="hero-flux-host">${y(d)}</div>
        </div>
        <div class="hero-orb">
          <div class="hero-orb-ring r1"></div>
          <div class="hero-orb-ring r2"></div>
          <div class="hero-orb-core">${R}</div>
        </div>
      </div>

      <div class="hero-bottom-bar">
        <div>
          <div class="hero-title">${y(t.title)}</div>
          <div class="hero-sub">${y(t.subtitle||"低延迟音画同步 · 独立副屏 / 主屏镜像 · 触摸精准反控")}</div>
        </div>
        <button class="cos-primary-btn" id="heroEnterCastBtn">
          <span>${o?"进入直播画面":"进入实时投屏"}</span>
          <span>→</span>
        </button>
      </div>
    `,n.onclick=()=>this.opts.navigate("/cast"),n}buildMediaHeroCard(t){const e=document.createElement("section");e.className="cos-media-hero";const s='<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15 10 9"/></svg>';return e.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="background:linear-gradient(145deg,#10b981cc,#05966988);border-color:rgba(167,243,208,0.42);">
          ${s}
        </div>
        <span class="card-tag">60fps 硬件直解</span>
      </div>

      <div class="media-hero-mid">
        <div class="card-title">${y(t.title)}</div>
        <div class="card-sub">${y(t.subtitle||"HTTP 206 范围流 · 手机与 Mac 本地高清影片、无损音乐秒开播放")}</div>
      </div>

      <div class="media-hero-foot">
        <div class="hero-specs">
          <span class="spec-pill">MP4 / MKV</span>
          <span class="spec-pill">无损音乐</span>
        </div>
        <span class="cos-soft-btn">打开影音库 →</span>
      </div>
    `,e.onclick=()=>this.opts.navigate("/media"),e}buildMiniCard(t,e){const s=document.createElement("div");s.className="cos-mini-card";let o="快捷应用",n=!1,a='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';t.type==="custom"&&(o=e?.customSiteConfigured?"已挂载站点":"本地 HTML",n=!!e?.customSiteConfigured,a='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>');const d=t.color||"#6b21d9",l=`background:linear-gradient(145deg,${y(d)}d8,${y(d)}68);border-color:rgba(255,255,255,0.28);`;return s.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="${l}">${a}</div>
        <span class="card-tag ${n?"live":""}">${y(o)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="card-title">${y(t.title)}</div>
          <div class="card-sub">${y(t.subtitle||t.url||"")}</div>
        </div>
        <span class="mini-arrow">${vt}</span>
      </div>
    `,s.onclick=()=>{if(t.type==="custom"){const c=this.opts.getConfig().customSiteEntry||"index.html";window.location.href=`/custom/${encodeURI(c)}`}else t.url&&(window.location.href=t.url)},s}openAboutModal(t){document.getElementById("carcastAboutModal")?.remove();const e=document.createElement("div");e.id="carcastAboutModal",e.className="cos-modal-backdrop";const s=t?.pinRequired?"🔒 已开启 6 位局域网访问安全码":"局域网直连（可在手机/Mac 端开启安全码）";e.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${y(t?.version||G)}</div>
            <div class="cos-modal-sub">JY Cast 光场座舱 · 纯局域网零云端上传</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${y(s)}</p>
          <p><strong>操控技巧：</strong>投屏页的紫色悬浮球支持<strong>全屏自由拖动并自动吸附四边</strong>；点击画面反控时面板自动收起不挡屏。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及 WebRTC / Vite / Ktor / Shizuku 开源许可。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `,document.body.appendChild(e);const o=()=>e.remove();e.querySelector("#aboutCloseBtn")?.addEventListener("click",o),e.querySelector("#aboutOkBtn")?.addEventListener("click",o),e.addEventListener("click",n=>{n.target===e&&o()})}updateClock(){const t=H(),e=document.getElementById("dockClock");e&&(e.textContent=t);const s=document.getElementById("heroFluxClock");s&&(s.textContent=t)}destroy(){this.clockTimer!==null&&(window.clearInterval(this.clockTimer),this.clockTimer=null)}}function H(){const i=new Date;return`${String(i.getHours()).padStart(2,"0")}:${String(i.getMinutes()).padStart(2,"0")}`}function yt(){const i=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${i.getMonth()+1}月${i.getDate()}日 · ${t[i.getDay()]}`}function bt(){const i=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${i.getMonth()+1}月${i.getDate()}日 · ${t[i.getDay()]}`}function y(i){return i.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class gt{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=K(`${t}//${window.location.host}/ws`);try{const s=new WebSocket(e);s.binaryType="arraybuffer",this.ws=s,s.onopen=()=>{this.setConnected(!0)},s.onmessage=o=>{if(typeof o.data=="string")try{const n=JSON.parse(o.data);this.jsonListeners.forEach(a=>a(n))}catch{}else o.data instanceof ArrayBuffer&&this.binaryListeners.forEach(n=>n(o.data))},s.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}const O=document.getElementById("app"),M=new gt,q="carcast_driving_safety_ack_v1";let j=structuredClone(N),F=null,L=null,S=J(window.location.pathname);function J(i){return i.startsWith("/cast")?"/cast":i.startsWith("/media")?"/media":"/portal"}function A(i){const t=J(i);window.location.pathname!==t&&window.history.pushState({},"",t),S=t,_()}function _(){L?.destroy(),L=null,S==="/cast"?L=new lt({container:O,ws:M,getInfo:()=>F,navigate:A}):S==="/media"?L=new ht({container:O,navigate:A}):L=new ft({container:O,getConfig:()=>j,getInfo:()=>F,isWsConnected:()=>M.isConnected(),navigate:A})}function wt(i=0){return new Promise(t=>{let e="";const s=document.createElement("div");s.className="cos-modal-backdrop",s.innerHTML=`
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
    `,document.body.appendChild(s);const o=s.querySelector("#pinDots"),n=s.querySelector("#pinErr"),a=()=>{o.querySelectorAll(".pin-dot").forEach((c,r)=>{c.classList.toggle("filled",r<e.length)})},d=async()=>{n.textContent="验证中...";try{const l=await fetch("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:e})}),c=await l.json().catch(()=>({}));if(l.ok&&c.ok){X(e),s.remove(),t();return}e="",a(),l.status===429&&c.lockedSeconds?n.textContent=`尝试次数过多，请 ${c.lockedSeconds} 秒后再试`:typeof c.remainingAttempts=="number"?n.textContent=`安全码错误，还可重试 ${c.remainingAttempts} 次`:n.textContent=c.error||"安全码校验失败"}catch{n.textContent="连接宿主机失败，请检查热点或 Wi-Fi"}};s.querySelector("#pinKeypad")?.addEventListener("click",l=>{const c=l.target.closest("button[data-k]");if(!c)return;const r=c.dataset.k||"";r==="清空"?(e="",n.textContent=""):r==="⌫"?e=e.slice(0,-1):e.length<6&&(e+=r,n.textContent=""),a(),e.length===6&&d()})})}function kt(){try{if(localStorage.getItem(q)==="1")return}catch{return}const i=document.createElement("div");i.className="cos-modal-backdrop",i.innerHTML=`
    <div class="cos-modal-card">
      <div class="cos-modal-title">🚗 行车安全与隐私须知</div>
      <div class="cos-modal-body">
        <p><strong>安全驾驶红线：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。请在<strong>安全驻车（P 挡）</strong>状态下，或由副驾驶/后排乘客操作。</p>
        <p><strong>隐私保护声明：</strong>JY Cast v${G} 采用 100% 本地局域网点对点直连，零云端服务器、零个人数据上传。</p>
      </div>
      <div class="cos-modal-actions">
        <button class="cos-primary-btn" id="safetyAckBtn" style="height:46px;padding:0 26px;font-size:15px;">我已了解并遵守安全规范</button>
      </div>
    </div>
  `,document.body.appendChild(i),i.querySelector("#safetyAckBtn")?.addEventListener("click",()=>{try{localStorage.setItem(q,"1")}catch{}i.remove()})}async function Et(){Z();try{const i=await k("/api/auth/status");if(i.ok){const t=await i.json();t.pinRequired&&!t.authenticated&&await wt(t.lockedSeconds||0)}}catch{}try{const[i,t]=await Promise.all([k("/api/info"),k("/api/config")]);i.ok&&(F=await i.json()),t.ok&&(j=U(await t.json()))}catch{}M.onJson(i=>{i.type==="status"&&i.info?(F=i.info,S==="/portal"&&L?.render?.()):i.type==="config_updated"&&i.config&&(j=U(i.config),S==="/portal"&&L?.render?.())}),M.onState(()=>{S==="/portal"&&L?.render?.()}),window.addEventListener("popstate",()=>{S=J(window.location.pathname),_()}),M.connect(),_(),kt()}Et();
