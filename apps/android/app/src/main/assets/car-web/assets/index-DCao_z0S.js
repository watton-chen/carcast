(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))s(n);new MutationObserver(n=>{for(const o of n)if(o.type==="childList")for(const c of o.addedNodes)c.tagName==="LINK"&&c.rel==="modulepreload"&&s(c)}).observe(document,{childList:!0,subtree:!0});function e(n){const o={};return n.integrity&&(o.integrity=n.integrity),n.referrerPolicy&&(o.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?o.credentials="include":n.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function s(n){if(n.ep)return;n.ep=!0;const o=e(n);fetch(n.href,o)}})();function j(i,t,e,s,n,o="contain"){if(e.width<=0||e.height<=0||s<=0||n<=0)return{x:0,y:0,inside:!1};const c=e.width/e.height,l=s/n;let a,d;o==="contain"?l>c?(a=e.width,d=e.width/l):(d=e.height,a=e.height*l):l>c?(d=e.height,a=e.height*l):(a=e.width,d=e.width/l);const r=e.left+(e.width-a)/2,h=e.top+(e.height-d)/2,p=(i-r)/a,v=(t-h)/d,m=p>=0&&p<=1&&v>=0&&v<=1;return{x:Math.min(1,Math.max(0,p)),y:Math.min(1,Math.max(0,v)),inside:m}}function w(i,t,e){return e<t?t:Math.min(e,Math.max(t,i))}function G(i,t,e,s,n,o=10,c=24){const l=Math.max(e,n+c*2),a=Math.max(s,n+c*2),d=Math.max(0,i),r=Math.max(0,l-i),h=Math.max(0,t),p=Math.max(0,a-t),v=Math.min(d,r,h,p);let m="left";v===d?m="left":v===r?m="right":v===h?m="top":m="bottom";const f=c,b=Math.max(f,l-n-c),g=c,E=Math.max(g,a-n-c);let u=o,k=w(t-n/2,g,E),L=E>g?(k-g)/(E-g):.5;return m==="right"?(u=l-n-o,k=w(t-n/2,g,E),L=E>g?(k-g)/(E-g):.5):m==="top"?(u=w(i-n/2,f,b),k=o,L=b>f?(u-f)/(b-f):.5):m==="bottom"&&(u=w(i-n/2,f,b),k=a-n-o,L=b>f?(u-f)/(b-f):.5),{edge:m,ratio:w(L,0,1),x:u,y:k}}function Q(i,t,e,s,n=10,o=24){const c=Math.max(t,s+o*2),l=Math.max(e,s+o*2),a=o,d=Math.max(a,c-s-o),r=o,h=Math.max(r,l-s-o),p=w(i.ratio,0,1);switch(i.edge){case"left":return{x:n,y:r+p*(h-r)};case"right":return{x:c-s-n,y:r+p*(h-r)};case"top":return{x:a+p*(d-a),y:n};case"bottom":return{x:a+p*(d-a),y:l-s-n}}}function Z(i,t,e,s,n,o,c,l,a=12,d=16){let r=d,h=d;return i==="left"?(r=t+s+a,h=e+s/2-o/2):i==="right"?(r=t-n-a,h=e+s/2-o/2):i==="top"?(r=t+s/2-n/2,h=e+s+a):(r=t+s/2-n/2,h=e-o-a),{x:w(r,d,Math.max(d,c-n-d)),y:w(h,d,Math.max(d,l-o-d))}}class z{constructor(t=48e3,e=2){this.ctx=null,this.nextPlayTime=0,this.enabled=!1,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const t=window.AudioContext||window.webkitAudioContext;this.ctx=new t({sampleRate:this.sampleRate,latencyHint:"interactive"})}this.ctx.state==="suspended"&&await this.ctx.resume(),this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0}disable(){this.enabled=!1,this.nextPlayTime=0}isEnabled(){return this.enabled}pushInt16Interleaved(t){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const e=new Int16Array(t),s=Math.floor(e.length/this.channels);if(s<=0)return;const n=this.ctx.createBuffer(this.channels,s,this.sampleRate);for(let l=0;l<this.channels;l++){const a=n.getChannelData(l);for(let d=0;d<s;d++)a[d]=e[d*this.channels+l]/32768}const o=this.ctx.currentTime;(this.nextPlayTime<o||this.nextPlayTime-o>.18)&&(this.nextPlayTime=o+.04);const c=this.ctx.createBufferSource();c.buffer=n,c.connect(this.ctx.destination),c.start(this.nextPlayTime),this.nextPlayTime+=n.duration}destroy(){this.enabled=!1,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}const C=54,W="carcast_fab_dock_v1",_='<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>';class tt{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.soundUnlocked=!1,this.showStats=!1,this.hudOpen=!1,this.moreOpen=!1,this.hudTimer=null,this.statsTimer=null,this.dockState=et(),this.fabX=10,this.fabY=400,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.pcmPlayer=new z(48e3,2),this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.handleResizeBound=()=>this.applyDockedPosition(!1),this.opts=t,this.buildDom(),this.bindEvents(),this.applyDockedPosition(!1),this.joinIfReady()}buildDom(){const e=this.opts.getInfo()?.platform==="android";this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${_}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 CarCast App 中启动独立虚拟副屏或主屏投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>

        <!-- ColorOS 17 可自由拖动四边自动磁吸悬浮球 -->
        <button class="cast-fab" id="castFab" title="拖动可吸附四边，点击展开控制" aria-label="悬浮控制球">
          <span class="cast-fab-mark">${_}</span>
        </button>

        <!-- ColorOS 17 分层级悬浮控制面板（一级高频 + 二级画面与更多设置） -->
        <div class="cast-popover dim" id="castHud">
          <div class="cast-pop-head">
            <div class="cast-pop-title-wrap">
              <span class="cast-pop-dot"></span>
              <span class="cast-pop-title">智联控制</span>
            </div>
            <button class="cast-pop-close" id="hudCloseBtn" aria-label="收起">✕</button>
          </div>

          <!-- 一级区域 1：高频系统导航键 -->
          <div class="cast-tier-label">快捷导航</div>
          <div class="cast-nav-row" id="hudKeysGroup">
            ${e?`<button class="cast-key-btn" data-key="BACK">◀ 返回</button>
                   <button class="cast-key-btn" data-key="HOME">● 桌面</button>
                   <button class="cast-key-btn" data-key="RECENTS">■ 任务</button>`:`<button class="cast-key-btn" data-key="ESC">ESC</button>
                   <button class="cast-key-btn" data-key="SPACE">空格 / 暂停</button>`}
          </div>

          <!-- 一级区域 2：核心开关双磁贴 -->
          <div class="cast-tier-label">核心控制</div>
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

          <button class="cast-exit-btn" id="hudHomeBtn">← 返回车机座舱桌面</button>

          <!-- 二级折叠区：画面与进阶设置 -->
          <button class="cast-more-toggle" id="hudMoreToggle">
            <span>画面与进阶设置</span>
            <span class="cast-more-arrow" id="hudMoreArrow">▾</span>
          </button>

          <div class="cast-more-body" id="hudMoreBody" style="display:none;">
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
              <span class="sub-label">悬浮球归位</span>
              <button class="cast-pill-btn" id="hudResetFabBtn">重置左侧</button>
            </div>
          </div>
        </div>
      </div>
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.statsEl=document.getElementById("castStats"),this.fabEl=document.getElementById("castFab"),this.hudEl=document.getElementById("castHud"),this.moreBodyEl=document.getElementById("hudMoreBody"),this.moreArrowEl=document.getElementById("hudMoreArrow"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn"),this.fsBtn=document.getElementById("hudFsBtn"),this.statsBtn=document.getElementById("hudStatsBtn")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),this.muteBtn.addEventListener("click",async()=>{this.soundUnlocked=!this.soundUnlocked,this.videoEl.muted=!this.soundUnlocked,this.opts.ws.sendJson({type:"rtc_audio",enabled:this.soundUnlocked}),this.soundUnlocked?(this.videoEl.play().catch(()=>{}),await this.pcmPlayer.enable().catch(()=>{}),this.muteBtn.className="cast-tile-btn ok",this.muteBtn.innerHTML='<span class="tile-ico">🔊</span><span class="tile-txt">声音已开</span>'):(this.pcmPlayer.disable(),this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML='<span class="tile-ico">🔇</span><span class="tile-txt">开启声音</span>'),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.className=this.controlActive?"cast-tile-btn ok":"cast-tile-btn",this.controlBtn.innerHTML=this.controlActive?'<span class="tile-ico">👆</span><span class="tile-txt">反控: 开</span>':'<span class="tile-ico">🚫</span><span class="tile-txt">反控: 关</span>',this.bumpHud()}),document.getElementById("hudMoreToggle")?.addEventListener("click",()=>{this.moreOpen=!this.moreOpen,this.moreBodyEl.style.display=this.moreOpen?"flex":"none",this.moreArrowEl.textContent=this.moreOpen?"▴":"▾",this.positionPopover(),this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.videoEl.classList.toggle("cover",this.objectFit==="cover"),this.fitBtn.textContent=this.objectFit==="contain"?"完整显示":"铺满画面",this.fitBtn.classList.toggle("active",this.objectFit==="cover"),this.bumpHud()}),this.fsBtn.addEventListener("click",()=>{const t=document.getElementById("castShell");document.fullscreenElement?(document.exitFullscreen?.().catch(()=>{}),this.fsBtn.textContent="进入全屏",this.fsBtn.classList.remove("active")):(t?.requestFullscreen?.().catch(()=>{}),this.fsBtn.textContent="退出全屏",this.fsBtn.classList.add("active")),this.bumpHud()}),this.statsBtn.addEventListener("click",()=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none",this.statsBtn.textContent=this.showStats?"已开启":"关闭",this.statsBtn.classList.toggle("active",this.showStats),this.bumpHud()}),document.getElementById("hudResetFabBtn")?.addEventListener("click",()=>{this.dockState={edge:"left",ratio:.5},V(this.dockState),this.applyDockedPosition(!0),this.bumpHud()}),document.getElementById("hudKeysGroup")?.addEventListener("click",t=>{const e=t.target.closest("button[data-key]");if(!e)return;const s=e.dataset.key;this.sendControl({t:"key",code:s}),this.bumpHud()}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),this.bindDraggableFab(),this.bindTouchControl(),window.addEventListener("resize",this.handleResizeBound),document.addEventListener("fullscreenchange",this.handleResizeBound),this.unsubJson=this.opts.ws.onJson(t=>this.handleWsMessage(t)),this.unsubBin=this.opts.ws.onBinary(t=>{this.soundUnlocked&&this.pcmPlayer.pushInt16Interleaved(t)}),this.unsubState=this.opts.ws.onState(t=>{t&&this.joinIfReady()}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.setHudOpen(!1)}bindDraggableFab(){let t=!1,e=!1,s=0,n=0,o=0,c=0;this.fabEl.addEventListener("pointerdown",a=>{a.stopPropagation(),t=!0,e=!1,s=a.clientX,n=a.clientY,o=this.fabX,c=this.fabY,this.fabEl.setPointerCapture?.(a.pointerId),this.fabEl.classList.add("dragging"),this.fabEl.classList.remove("snapping")}),this.fabEl.addEventListener("pointermove",a=>{if(!t)return;const d=a.clientX-s,r=a.clientY-n;if(!e&&Math.hypot(d,r)>8&&(e=!0,this.hudOpen&&this.setHudOpen(!1)),!e)return;const h=window.innerWidth,p=window.innerHeight;this.fabX=w(o+d,4,Math.max(4,h-C-4)),this.fabY=w(c+r,4,Math.max(4,p-C-4)),this.fabEl.style.transform=`translate3d(${this.fabX}px, ${this.fabY}px, 0)`});const l=a=>{if(!t)return;t=!1,this.fabEl.classList.remove("dragging");try{this.fabEl.releasePointerCapture?.(a.pointerId)}catch{}if(!e){this.setHudOpen(!this.hudOpen);return}const d=this.fabX+C/2,r=this.fabY+C/2,h=G(d,r,window.innerWidth,window.innerHeight,C);this.dockState={edge:h.edge,ratio:h.ratio},this.fabX=h.x,this.fabY=h.y,V(this.dockState),this.fabEl.dataset.edge=h.edge,this.fabEl.classList.add("snapping"),this.fabEl.style.transform=`translate3d(${this.fabX}px, ${this.fabY}px, 0)`};this.fabEl.addEventListener("pointerup",l),this.fabEl.addEventListener("pointercancel",l)}applyDockedPosition(t){const e=Q(this.dockState,window.innerWidth,window.innerHeight,C);this.fabX=e.x,this.fabY=e.y,this.fabEl.dataset.edge=this.dockState.edge,this.fabEl.classList.toggle("snapping",t),this.fabEl.style.transform=`translate3d(${this.fabX}px, ${this.fabY}px, 0)`,this.hudOpen&&this.positionPopover()}positionPopover(){const t=this.hudEl.getBoundingClientRect(),e=t.width>40?t.width:292,s=t.height>40?t.height:320,n=Z(this.dockState.edge,this.fabX,this.fabY,C,e,s,window.innerWidth,window.innerHeight);this.hudEl.style.left=`${n.x}px`,this.hudEl.style.top=`${n.y}px`}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(n,o)=>{if(!this.controlActive)return;const c=this.videoEl.getBoundingClientRect(),l=j(o.clientX,o.clientY,c,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!l.inside&&n==="down"||this.sendControl({t:"touch",action:n,x:l.x,y:l.y,id:o.pointerId||0})};t.addEventListener("pointerdown",n=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,t.setPointerCapture?.(n.pointerId),e("down",n)}),t.addEventListener("pointermove",n=>{if(!this.pointerDown)return;const o=performance.now();o-this.lastMoveSentTs<16||(this.lastMoveSentTs=o,e("move",n))});const s=n=>{this.pointerDown&&(this.pointerDown=!1,e("up",n))};t.addEventListener("pointerup",s),t.addEventListener("pointercancel",s),t.addEventListener("wheel",n=>{if(!this.controlActive)return;n.preventDefault();const o=this.videoEl.getBoundingClientRect(),c=j(n.clientX,n.clientY,o,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);c.inside&&this.sendControl({t:"wheel",dx:n.deltaX,dy:n.deltaY,x:c.x,y:c.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.soundUnlocked})}async handleWsMessage(t){const e=t.type;if(e==="status"){const s=t.info;s?.casting&&!this.pc?this.joinIfReady():s&&!s.casting&&this.closePeer();return}if(e==="rtc_offer"){const s=Number(t.sessionId||0),n=t.sdp;if(!n)return;await this.acceptOffer(s,n);return}if(e==="rtc_ice"){const s=Number(t.sessionId||0),n=t.candidate;this.pc&&s===this.activeSessionId&&n&&this.pc.addIceCandidate(n).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const s=new RTCPeerConnection({iceServers:[]});this.pc=s,s.ondatachannel=o=>{o.channel.label==="control"&&(this.dc=o.channel)},s.ontrack=o=>{const c=o.receiver;if(c){try{c.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in c&&(c.jitterBufferTarget=0)}catch{}}const l=o.streams&&o.streams[0]?o.streams[0]:new MediaStream([o.track]);this.videoEl.srcObject=l,this.videoEl.muted=!this.soundUnlocked,this.videoEl.disablePictureInPicture=!0,this.videoEl.play().catch(()=>{}),this.placeholderEl.style.display="none",this.setHudOpen(!1)},s.onicecandidate=o=>{o.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:o.candidate})},s.onconnectionstatechange=()=>{(s.connectionState==="disconnected"||s.connectionState==="failed"||s.connectionState==="closed")&&(this.placeholderEl.style.display="flex")},await s.setRemoteDescription(e);try{const o=RTCRtpReceiver.getCapabilities?.("video");if(o?.codecs?.length){const c=o.codecs.filter(a=>a.mimeType.toLowerCase()==="video/h264"),l=o.codecs.filter(a=>a.mimeType.toLowerCase()!=="video/h264");c.length>0&&s.getTransceivers().forEach(a=>{a.receiver?.track?.kind==="video"&&typeof a.setCodecPreferences=="function"&&a.setCodecPreferences([...c,...l])})}}catch{}const n=await s.createAnswer();await s.setLocalDescription(n),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:s.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.videoEl.srcObject=null,this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.fabEl.classList.toggle("open",t),t?(this.hudEl.classList.remove("dim"),this.positionPopover()):this.hudEl.classList.add("dim"),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t&&(this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500))}bumpHud(){this.setHudOpen(!0)}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let s="--",n="0/0";if(t){const a=(e-this.lastStatsTs)/1e3;a>.2&&t.totalVideoFrames>=this.lastFrames&&(s=((t.totalVideoFrames-this.lastFrames)/a).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,n=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const a=await this.pc.getStats(),d=new Map;let r=null;if(a.forEach(h=>{h.type==="codec"&&typeof h.mimeType=="string"?d.set(h.id,h.mimeType.replace(/^video\//i,"").toUpperCase()):h.type==="inbound-rtp"&&(h.kind==="video"||h.mediaType==="video")&&(r=h)}),r){const h=r.codecId;typeof h=="string"&&d.has(h)&&(this.activeCodec=d.get(h)||"");const p=Number(r.bytesReceived||0),v=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&v>.2&&p>=this.lastBytesReceived){const m=(p-this.lastBytesReceived)*8/(v*1e6);this.activeBitrateMbps=`${m.toFixed(1)}Mbps`}this.lastBytesReceived=p,this.lastBytesTs=e}}catch{}const o=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",c=this.dc?.readyState==="open"?"DC就绪":"WS反控",l=[this.activeCodec,o,`${s} FPS`,this.activeBitrateMbps,`丢帧 ${n}`,c].filter(Boolean);this.statsEl.textContent=l.join(" · ")}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),window.removeEventListener("resize",this.handleResizeBound),document.removeEventListener("fullscreenchange",this.handleResizeBound),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}function et(){try{const i=localStorage.getItem(W);if(i){const t=JSON.parse(i);if(t.edge==="left"||t.edge==="right"||t.edge==="top"||t.edge==="bottom")return{edge:t.edge,ratio:typeof t.ratio=="number"?w(t.ratio,0,1):.5}}}catch{}return{edge:"left",ratio:.5}}function V(i){try{localStorage.setItem(W,JSON.stringify(i))}catch{}}const H="carcast_session_pin_v1",Y="1.0.0";function st(){try{const i=new URL(window.location.href),t=i.searchParams.get("pin")?.trim();if(t)return X(t),i.searchParams.delete("pin"),window.history.replaceState({},"",i.pathname+i.search+i.hash),t}catch{}return O()}function O(){try{const i=sessionStorage.getItem(H)?.trim();return i||null}catch{return null}}function X(i){try{i&&i.trim()?sessionStorage.setItem(H,i.trim()):sessionStorage.removeItem(H)}catch{}}function J(i){const t=O();if(!t)return i;const e=i.includes("?")?"&":"?";return`${i}${e}pin=${encodeURIComponent(t)}`}function S(i,t={}){const e=O(),s=new Headers(t.headers||{});return e&&s.set("X-CarCast-Pin",e),fetch(i,{...t,headers:s})}class it{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentPlayingPath="",this.opts=t,this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
    `,this.videoEl=document.getElementById("mediaPlayer"),this.nowTitleEl=document.getElementById("mediaNowTitle"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp()),document.getElementById("mediaFsBtn")?.addEventListener("click",()=>{this.videoEl.requestFullscreen?.().catch(()=>{})}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),this.videoEl.addEventListener("ended",()=>this.playRelative(1)),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await S("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机/Mac App 中添加本地影音文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认宿主服务在线</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn"+(e.id===this.activeRootId?" primary":""),s.textContent=`📁 ${e.name}`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await S(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}renderList(){const t=document.getElementById("mediaList");if(t.innerHTML="",this.items.length===0){t.innerHTML='<div class="media-item">当前目录为空</div>';return}for(const e of this.items){const s=document.createElement("div");s.className="media-item"+(e.path===this.currentPlayingPath?" active":"");const n=e.isDir?"📁":e.kind==="video"?"🎬":e.kind==="audio"?"🎵":"📄",o=e.isDir?"":nt(e.size);s.innerHTML=`<span>${n} ${ot(e.name)}</span><span style="color:#94a3b8;font-size:12px">${o}</span>`,s.onclick=()=>{e.isDir?(this.currentPath=e.path,this.loadList()):(e.kind==="video"||e.kind==="audio")&&this.playItem(e)},t.appendChild(s)}}playItem(t){this.currentPlayingPath=t.path;const e=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=J(`/api/media/stream?${e.toString()}`),this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:"CarCast 本地影音"})),this.renderList()}playRelative(t){const e=this.items.filter(o=>!o.isDir&&(o.kind==="video"||o.kind==="audio"));if(e.length===0)return;const s=e.findIndex(o=>o.path===this.currentPlayingPath),n=s<0?0:(s+t+e.length)%e.length;this.playItem(e[n])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}destroy(){this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function nt(i){return i>=1024*1024*1024?(i/(1024*1024*1024)).toFixed(1)+" GB":i>=1024*1024?(i/(1024*1024)).toFixed(1)+" MB":i>=1024?Math.round(i/1024)+" KB":i+" B"}function ot(i){return i.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const R={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function q(i){if(!i||typeof i!="object")return structuredClone(R);const t=Array.isArray(i.widgets)?i.widgets.filter(e=>!!(e&&typeof e.id=="string"&&typeof e.title=="string")).map((e,s)=>({id:e.id,type:e.type??"link",title:e.title,subtitle:e.subtitle??"",url:e.url,color:e.color||"#1e293b",enabled:e.enabled!==!1,order:typeof e.order=="number"?e.order:s})).sort((e,s)=>e.order-s.order):structuredClone(R.widgets);return{portalMode:i.portalMode==="custom_site"?"custom_site":"dashboard",theme:i.theme==="amoled"?"amoled":i.theme==="light"?"light":"dark",showClock:i.showClock!==!1,showStatusBar:i.showStatusBar!==!1,customSiteEntry:typeof i.customSiteEntry=="string"&&i.customSiteEntry.trim()?i.customSiteEntry.trim():"index.html",widgets:t}}function at(i){return[...i.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const F=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,ct='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';class dt{constructor(t){this.clockTimer=null,this.localTheme=null,this.opts=t,this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3)}render(){const t=this.opts.getConfig(),e=this.opts.getInfo(),s=this.opts.isWsConnected(),n=at(t),o=this.localTheme??t.theme;document.body.classList.toggle("amoled",o==="amoled"),document.body.classList.toggle("light",o==="light");const c=this.opts.container;c.innerHTML="";const l=document.createElement("div");l.className="cos-shell";const a=document.createElement("aside");a.className="cos-dock";const d=s?e?.casting?"dot live":"dot on":"dot";a.innerHTML=`
      <div class="dock-clock-wrap">
        ${t.showClock?`<div class="dock-clock" id="dockClock">${P()}</div>`:""}
        <div class="dock-pulse"><span class="${d}"></span><span>${e?.casting?"LIVE":s?"在线":"离线"}</span></div>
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
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 CarCast · 帮助与合规">${F}</button>
    `,l.appendChild(a);const r=document.createElement("main");if(r.className="cos-main",t.showStatusBar){const u=document.createElement("div");u.className="cos-topbar";const k=e?`${e.deviceName} · ${e.casting?e.sourceName||"正在实时投屏":"CarCast 智联已就绪"}`:s?"CarCast 宿主机已连接":"正在搜索宿主机...",L=e?.ips?.[0]?`${e.ips[0]}:${e.port}`:window.location.host,K=o==="light"?"☀️ 凝光浅色":o==="amoled"?"🌑 纯黑 AMOLED":"🌙 光场深色";u.innerHTML=`
        <div class="cos-fluid-cloud ${e?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${F}</span>
          <div class="fluid-text-group">
            <span class="${d}"></span>
            <span>${y(k)}</span>
          </div>
          <span class="fluid-cta">${e?.casting?"立即观看 →":"打开投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${y(L)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${K}</button>
          <div class="cos-chip" id="topDateChip">${lt()}</div>
        </div>
      `,r.appendChild(u)}const h=n.find(u=>u.type==="cast")||{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟硬解音画同步 · 独立副屏 / 主屏镜像 · 触摸反控",enabled:!0,order:0},p=n.find(u=>u.type==="media"),v=n.filter(u=>u.type!=="cast"&&u.type!=="media"),m=document.createElement("div");m.className="cos-cockpit-grid",m.appendChild(this.buildHeroStage(h,e,t.showClock));const f=document.createElement("div");if(f.className="cos-right-stack",p)f.appendChild(this.buildMediaHeroCard(p));else if(v.length>0){const u=v.shift();f.appendChild(this.buildMiniCard(u,e))}const b=document.createElement("div");b.className="cos-mini-grid";const g=v.length,E=g<=1?"1":g===2?"2":g<=4?"4":"many";if(b.setAttribute("data-layout",E),v.length===0){const u=document.createElement("div");u.className="cos-mini-card",u.innerHTML=`
        <div class="card-head">
          <div class="card-icon-squircle">✨</div>
          <span class="card-tag">自定义扩展</span>
        </div>
        <div class="mini-card-foot">
          <div>
            <div class="card-title">自定义快捷卡片</div>
            <div class="card-sub">可在手机 CarCast App「页面」中随时添加快捷网址或 HTML 站点</div>
          </div>
        </div>
      `,b.appendChild(u)}else for(const u of v)b.appendChild(this.buildMiniCard(u,e));f.appendChild(b),m.appendChild(f),r.appendChild(m),l.appendChild(r),c.appendChild(l),a.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),a.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),a.querySelector("#dockFsBtn")?.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}),a.querySelector("#dockAboutBtn")?.addEventListener("click",()=>this.openAboutModal(e)),r.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),r.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const u=["dark","light","amoled"],k=u[(u.indexOf(o)+1)%u.length];this.localTheme=k,this.render()})}buildHeroStage(t,e,s){const n=!!e?.casting,o=document.createElement("section");o.className="cos-hero-stage"+(n?" live":"");const c=n?`LIVE 投屏中 · ${e?.sourceName||"实时画面"}`:"待机就绪 · 60fps H.264 硬件管线",l=e?`${e.deviceName} · ${e.controlEnabled?"触摸反控已就绪":"反控待授权"}`:"请保持车机与手机处于同一热点或局域网";return o.innerHTML=`
      <div class="hero-top-row">
        <span class="cos-badge ${n?"live":""}">
          <span class="dot ${n?"live":"on"}"></span>
          <span>${y(c)}</span>
        </span>
        <div class="hero-specs">
          <span class="spec-pill">H.264 硬解</span>
          <span class="spec-pill">零缓冲反控</span>
        </div>
      </div>

      <div class="hero-center">
        <div class="hero-flux-clock-wrap">
          ${s?`<div class="hero-flux-time" id="heroFluxClock">${P()}</div>`:""}
          <div class="hero-flux-date" id="heroFluxDate">${rt()}</div>
          <div class="hero-flux-host">${y(l)}</div>
        </div>
        <div class="hero-orb">
          <div class="hero-orb-ring r1"></div>
          <div class="hero-orb-ring r2"></div>
          <div class="hero-orb-core">${F}</div>
        </div>
      </div>

      <div class="hero-bottom-bar">
        <div>
          <div class="hero-title">${y(t.title)}</div>
          <div class="hero-sub">${y(t.subtitle||"低延迟音画同步 · 独立副屏 / 主屏镜像 · 触摸精准反控")}</div>
        </div>
        <button class="cos-primary-btn" id="heroEnterCastBtn">
          <span>${n?"进入直播画面":"进入实时投屏"}</span>
          <span>→</span>
        </button>
      </div>
    `,o.onclick=()=>this.opts.navigate("/cast"),o}buildMediaHeroCard(t){const e=document.createElement("section");e.className="cos-media-hero";const s='<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15 10 9"/></svg>';return e.innerHTML=`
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
    `,e.onclick=()=>this.opts.navigate("/media"),e}buildMiniCard(t,e){const s=document.createElement("div");s.className="cos-mini-card";let n="快捷应用",o=!1,c='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';t.type==="custom"&&(n=e?.customSiteConfigured?"已挂载站点":"本地 HTML",o=!!e?.customSiteConfigured,c='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>');const l=t.color||"#6b21d9",a=`background:linear-gradient(145deg,${y(l)}d8,${y(l)}68);border-color:rgba(255,255,255,0.28);`;return s.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="${a}">${c}</div>
        <span class="card-tag ${o?"live":""}">${y(n)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="card-title">${y(t.title)}</div>
          <div class="card-sub">${y(t.subtitle||t.url||"")}</div>
        </div>
        <span class="mini-arrow">${ct}</span>
      </div>
    `,s.onclick=()=>{if(t.type==="custom"){const d=this.opts.getConfig().customSiteEntry||"index.html";window.location.href=`/custom/${encodeURI(d)}`}else t.url&&(window.location.href=t.url)},s}openAboutModal(t){document.getElementById("carcastAboutModal")?.remove();const e=document.createElement("div");e.id="carcastAboutModal",e.className="cos-modal-backdrop";const s=t?.pinRequired?"🔒 已开启 6 位局域网访问安全码":"局域网直连（可在手机/Mac 端开启安全码）";e.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">CarCast 智联座舱 · v${y(t?.version||Y)}</div>
            <div class="cos-modal-sub">ColorOS 17 光场座舱 · 纯局域网零云端上传</div>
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
    `,document.body.appendChild(e);const n=()=>e.remove();e.querySelector("#aboutCloseBtn")?.addEventListener("click",n),e.querySelector("#aboutOkBtn")?.addEventListener("click",n),e.addEventListener("click",o=>{o.target===e&&n()})}updateClock(){const t=P(),e=document.getElementById("dockClock");e&&(e.textContent=t);const s=document.getElementById("heroFluxClock");s&&(s.textContent=t)}destroy(){this.clockTimer!==null&&(window.clearInterval(this.clockTimer),this.clockTimer=null)}}function P(){const i=new Date;return`${String(i.getHours()).padStart(2,"0")}:${String(i.getMinutes()).padStart(2,"0")}`}function lt(){const i=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${i.getMonth()+1}月${i.getDate()}日 · ${t[i.getDay()]}`}function rt(){const i=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${i.getMonth()+1}月${i.getDate()}日 · ${t[i.getDay()]}`}function y(i){return i.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class ht{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=J(`${t}//${window.location.host}/ws`);try{const s=new WebSocket(e);s.binaryType="arraybuffer",this.ws=s,s.onopen=()=>{this.setConnected(!0)},s.onmessage=n=>{if(typeof n.data=="string")try{const o=JSON.parse(n.data);this.jsonListeners.forEach(c=>c(o))}catch{}else n.data instanceof ArrayBuffer&&this.binaryListeners.forEach(o=>o(n.data))},s.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}const $=document.getElementById("app"),T=new ht,U="carcast_driving_safety_ack_v1";let A=structuredClone(R),M=null,B=null,x=D(window.location.pathname);function D(i){return i.startsWith("/cast")?"/cast":i.startsWith("/media")?"/media":"/portal"}function I(i){const t=D(i);window.location.pathname!==t&&window.history.pushState({},"",t),x=t,N()}function N(){B?.destroy(),B=null,x==="/cast"?B=new tt({container:$,ws:T,getInfo:()=>M,navigate:I}):x==="/media"?B=new it({container:$,navigate:I}):B=new dt({container:$,getConfig:()=>A,getInfo:()=>M,isWsConnected:()=>T.isConnected(),navigate:I})}function ut(i=0){return new Promise(t=>{let e="";const s=document.createElement("div");s.className="cos-modal-backdrop",s.innerHTML=`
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
          ${["1","2","3","4","5","6","7","8","9","清空","0","⌫"].map(a=>`<button class="pin-key" data-k="${a}">${a}</button>`).join("")}
        </div>
      </div>
    `,document.body.appendChild(s);const n=s.querySelector("#pinDots"),o=s.querySelector("#pinErr"),c=()=>{n.querySelectorAll(".pin-dot").forEach((d,r)=>{d.classList.toggle("filled",r<e.length)})},l=async()=>{o.textContent="验证中...";try{const a=await fetch("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:e})}),d=await a.json().catch(()=>({}));if(a.ok&&d.ok){X(e),s.remove(),t();return}e="",c(),a.status===429&&d.lockedSeconds?o.textContent=`尝试次数过多，请 ${d.lockedSeconds} 秒后再试`:typeof d.remainingAttempts=="number"?o.textContent=`安全码错误，还可重试 ${d.remainingAttempts} 次`:o.textContent=d.error||"安全码校验失败"}catch{o.textContent="连接宿主机失败，请检查热点或 Wi-Fi"}};s.querySelector("#pinKeypad")?.addEventListener("click",a=>{const d=a.target.closest("button[data-k]");if(!d)return;const r=d.dataset.k||"";r==="清空"?(e="",o.textContent=""):r==="⌫"?e=e.slice(0,-1):e.length<6&&(e+=r,o.textContent=""),c(),e.length===6&&l()})})}function pt(){try{if(localStorage.getItem(U)==="1")return}catch{return}const i=document.createElement("div");i.className="cos-modal-backdrop",i.innerHTML=`
    <div class="cos-modal-card">
      <div class="cos-modal-title">🚗 行车安全与隐私须知</div>
      <div class="cos-modal-body">
        <p><strong>安全驾驶红线：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。请在<strong>安全驻车（P 挡）</strong>状态下，或由副驾驶/后排乘客操作。</p>
        <p><strong>隐私保护声明：</strong>CarCast v${Y} 采用 100% 本地局域网点对点直连，零云端服务器、零个人数据上传。</p>
      </div>
      <div class="cos-modal-actions">
        <button class="cos-primary-btn" id="safetyAckBtn" style="height:46px;padding:0 26px;font-size:15px;">我已了解并遵守安全规范</button>
      </div>
    </div>
  `,document.body.appendChild(i),i.querySelector("#safetyAckBtn")?.addEventListener("click",()=>{try{localStorage.setItem(U,"1")}catch{}i.remove()})}async function mt(){st();try{const i=await S("/api/auth/status");if(i.ok){const t=await i.json();t.pinRequired&&!t.authenticated&&await ut(t.lockedSeconds||0)}}catch{}try{const[i,t]=await Promise.all([S("/api/info"),S("/api/config")]);i.ok&&(M=await i.json()),t.ok&&(A=q(await t.json()))}catch{}T.onJson(i=>{i.type==="status"&&i.info?(M=i.info,x==="/portal"&&B?.render?.()):i.type==="config_updated"&&i.config&&(A=q(i.config),x==="/portal"&&B?.render?.())}),T.onState(()=>{x==="/portal"&&B?.render?.()}),window.addEventListener("popstate",()=>{x=D(window.location.pathname),N()}),T.connect(),N(),pt()}mt();
