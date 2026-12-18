(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))s(i);new MutationObserver(i=>{for(const n of i)if(n.type==="childList")for(const c of n.addedNodes)c.tagName==="LINK"&&c.rel==="modulepreload"&&s(c)}).observe(document,{childList:!0,subtree:!0});function e(i){const n={};return i.integrity&&(n.integrity=i.integrity),i.referrerPolicy&&(n.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?n.credentials="include":i.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function s(i){if(i.ep)return;i.ep=!0;const n=e(i);fetch(i.href,n)}})();function D(o,t,e,s,i,n="contain"){if(e.width<=0||e.height<=0||s<=0||i<=0)return{x:0,y:0,inside:!1};const c=e.width/e.height,d=s/i;let a,l;n==="contain"?d>c?(a=e.width,l=e.width/d):(l=e.height,a=e.height*d):d>c?(l=e.height,a=e.height*d):(a=e.width,l=e.width/d);const h=e.left+(e.width-a)/2,r=e.top+(e.height-l)/2,p=(o-h)/a,v=(t-r)/l,m=p>=0&&p<=1&&v>=0&&v<=1;return{x:Math.min(1,Math.max(0,p)),y:Math.min(1,Math.max(0,v)),inside:m}}function w(o,t,e){return e<t?t:Math.min(e,Math.max(t,o))}function U(o,t,e,s,i,n=10,c=24){const d=Math.max(e,i+c*2),a=Math.max(s,i+c*2),l=Math.max(0,o),h=Math.max(0,d-o),r=Math.max(0,t),p=Math.max(0,a-t),v=Math.min(l,h,r,p);let m="left";v===l?m="left":v===h?m="right":v===r?m="top":m="bottom";const f=c,b=Math.max(f,d-i-c),y=c,E=Math.max(y,a-i-c);let u=n,k=w(t-i/2,y,E),L=E>y?(k-y)/(E-y):.5;return m==="right"?(u=d-i-n,k=w(t-i/2,y,E),L=E>y?(k-y)/(E-y):.5):m==="top"?(u=w(o-i/2,f,b),k=n,L=b>f?(u-f)/(b-f):.5):m==="bottom"&&(u=w(o-i/2,f,b),k=a-i-n,L=b>f?(u-f)/(b-f):.5),{edge:m,ratio:w(L,0,1),x:u,y:k}}function W(o,t,e,s,i=10,n=24){const c=Math.max(t,s+n*2),d=Math.max(e,s+n*2),a=n,l=Math.max(a,c-s-n),h=n,r=Math.max(h,d-s-n),p=w(o.ratio,0,1);switch(o.edge){case"left":return{x:i,y:h+p*(r-h)};case"right":return{x:c-s-i,y:h+p*(r-h)};case"top":return{x:a+p*(l-a),y:i};case"bottom":return{x:a+p*(l-a),y:d-s-i}}}function Y(o,t,e,s,i,n,c,d,a=12,l=16){let h=l,r=l;return o==="left"?(h=t+s+a,r=e+s/2-n/2):o==="right"?(h=t-i-a,r=e+s/2-n/2):o==="top"?(h=t+s/2-i/2,r=e+s+a):(h=t+s/2-i/2,r=e-n-a),{x:w(h,l,Math.max(l,c-i-l)),y:w(r,l,Math.max(l,d-n-l))}}class X{constructor(t=48e3,e=2){this.ctx=null,this.nextPlayTime=0,this.enabled=!1,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const t=window.AudioContext||window.webkitAudioContext;this.ctx=new t({sampleRate:this.sampleRate,latencyHint:"interactive"})}this.ctx.state==="suspended"&&await this.ctx.resume(),this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0}disable(){this.enabled=!1,this.nextPlayTime=0}isEnabled(){return this.enabled}pushInt16Interleaved(t){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const e=new Int16Array(t),s=Math.floor(e.length/this.channels);if(s<=0)return;const i=this.ctx.createBuffer(this.channels,s,this.sampleRate);for(let d=0;d<this.channels;d++){const a=i.getChannelData(d);for(let l=0;l<s;l++)a[l]=e[l*this.channels+d]/32768}const n=this.ctx.currentTime;(this.nextPlayTime<n||this.nextPlayTime-n>.18)&&(this.nextPlayTime=n+.04);const c=this.ctx.createBufferSource();c.buffer=i,c.connect(this.ctx.destination),c.start(this.nextPlayTime),this.nextPlayTime+=i.duration}destroy(){this.enabled=!1,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}const x=54,V="carcast_fab_dock_v1",O='<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>';class J{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.soundUnlocked=!1,this.showStats=!1,this.hudOpen=!1,this.moreOpen=!1,this.hudTimer=null,this.statsTimer=null,this.dockState=q(),this.fabX=10,this.fabY=400,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.pcmPlayer=new X(48e3,2),this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.handleResizeBound=()=>this.applyDockedPosition(!1),this.opts=t,this.buildDom(),this.bindEvents(),this.applyDockedPosition(!1),this.joinIfReady()}buildDom(){const e=this.opts.getInfo()?.platform==="android";this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${O}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 CarCast App 中启动独立虚拟副屏或主屏投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>

        <!-- ColorOS 17 可自由拖动四边自动磁吸悬浮球 -->
        <button class="cast-fab" id="castFab" title="拖动可吸附四边，点击展开控制" aria-label="悬浮控制球">
          <span class="cast-fab-mark">${O}</span>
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
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.statsEl=document.getElementById("castStats"),this.fabEl=document.getElementById("castFab"),this.hudEl=document.getElementById("castHud"),this.moreBodyEl=document.getElementById("hudMoreBody"),this.moreArrowEl=document.getElementById("hudMoreArrow"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn"),this.fsBtn=document.getElementById("hudFsBtn"),this.statsBtn=document.getElementById("hudStatsBtn")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),this.muteBtn.addEventListener("click",async()=>{this.soundUnlocked=!this.soundUnlocked,this.videoEl.muted=!this.soundUnlocked,this.opts.ws.sendJson({type:"rtc_audio",enabled:this.soundUnlocked}),this.soundUnlocked?(this.videoEl.play().catch(()=>{}),await this.pcmPlayer.enable().catch(()=>{}),this.muteBtn.className="cast-tile-btn ok",this.muteBtn.innerHTML='<span class="tile-ico">🔊</span><span class="tile-txt">声音已开</span>'):(this.pcmPlayer.disable(),this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML='<span class="tile-ico">🔇</span><span class="tile-txt">开启声音</span>'),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.className=this.controlActive?"cast-tile-btn ok":"cast-tile-btn",this.controlBtn.innerHTML=this.controlActive?'<span class="tile-ico">👆</span><span class="tile-txt">反控: 开</span>':'<span class="tile-ico">🚫</span><span class="tile-txt">反控: 关</span>',this.bumpHud()}),document.getElementById("hudMoreToggle")?.addEventListener("click",()=>{this.moreOpen=!this.moreOpen,this.moreBodyEl.style.display=this.moreOpen?"flex":"none",this.moreArrowEl.textContent=this.moreOpen?"▴":"▾",this.positionPopover(),this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.videoEl.classList.toggle("cover",this.objectFit==="cover"),this.fitBtn.textContent=this.objectFit==="contain"?"完整显示":"铺满画面",this.fitBtn.classList.toggle("active",this.objectFit==="cover"),this.bumpHud()}),this.fsBtn.addEventListener("click",()=>{const t=document.getElementById("castShell");document.fullscreenElement?(document.exitFullscreen?.().catch(()=>{}),this.fsBtn.textContent="进入全屏",this.fsBtn.classList.remove("active")):(t?.requestFullscreen?.().catch(()=>{}),this.fsBtn.textContent="退出全屏",this.fsBtn.classList.add("active")),this.bumpHud()}),this.statsBtn.addEventListener("click",()=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none",this.statsBtn.textContent=this.showStats?"已开启":"关闭",this.statsBtn.classList.toggle("active",this.showStats),this.bumpHud()}),document.getElementById("hudResetFabBtn")?.addEventListener("click",()=>{this.dockState={edge:"left",ratio:.5},A(this.dockState),this.applyDockedPosition(!0),this.bumpHud()}),document.getElementById("hudKeysGroup")?.addEventListener("click",t=>{const e=t.target.closest("button[data-key]");if(!e)return;const s=e.dataset.key;this.sendControl({t:"key",code:s}),this.bumpHud()}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),this.bindDraggableFab(),this.bindTouchControl(),window.addEventListener("resize",this.handleResizeBound),document.addEventListener("fullscreenchange",this.handleResizeBound),this.unsubJson=this.opts.ws.onJson(t=>this.handleWsMessage(t)),this.unsubBin=this.opts.ws.onBinary(t=>{this.soundUnlocked&&this.pcmPlayer.pushInt16Interleaved(t)}),this.unsubState=this.opts.ws.onState(t=>{t&&this.joinIfReady()}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.setHudOpen(!1)}bindDraggableFab(){let t=!1,e=!1,s=0,i=0,n=0,c=0;this.fabEl.addEventListener("pointerdown",a=>{a.stopPropagation(),t=!0,e=!1,s=a.clientX,i=a.clientY,n=this.fabX,c=this.fabY,this.fabEl.setPointerCapture?.(a.pointerId),this.fabEl.classList.add("dragging"),this.fabEl.classList.remove("snapping")}),this.fabEl.addEventListener("pointermove",a=>{if(!t)return;const l=a.clientX-s,h=a.clientY-i;if(!e&&Math.hypot(l,h)>8&&(e=!0,this.hudOpen&&this.setHudOpen(!1)),!e)return;const r=window.innerWidth,p=window.innerHeight;this.fabX=w(n+l,4,Math.max(4,r-x-4)),this.fabY=w(c+h,4,Math.max(4,p-x-4)),this.fabEl.style.transform=`translate3d(${this.fabX}px, ${this.fabY}px, 0)`});const d=a=>{if(!t)return;t=!1,this.fabEl.classList.remove("dragging");try{this.fabEl.releasePointerCapture?.(a.pointerId)}catch{}if(!e){this.setHudOpen(!this.hudOpen);return}const l=this.fabX+x/2,h=this.fabY+x/2,r=U(l,h,window.innerWidth,window.innerHeight,x);this.dockState={edge:r.edge,ratio:r.ratio},this.fabX=r.x,this.fabY=r.y,A(this.dockState),this.fabEl.dataset.edge=r.edge,this.fabEl.classList.add("snapping"),this.fabEl.style.transform=`translate3d(${this.fabX}px, ${this.fabY}px, 0)`};this.fabEl.addEventListener("pointerup",d),this.fabEl.addEventListener("pointercancel",d)}applyDockedPosition(t){const e=W(this.dockState,window.innerWidth,window.innerHeight,x);this.fabX=e.x,this.fabY=e.y,this.fabEl.dataset.edge=this.dockState.edge,this.fabEl.classList.toggle("snapping",t),this.fabEl.style.transform=`translate3d(${this.fabX}px, ${this.fabY}px, 0)`,this.hudOpen&&this.positionPopover()}positionPopover(){const t=this.hudEl.getBoundingClientRect(),e=t.width>40?t.width:292,s=t.height>40?t.height:320,i=Y(this.dockState.edge,this.fabX,this.fabY,x,e,s,window.innerWidth,window.innerHeight);this.hudEl.style.left=`${i.x}px`,this.hudEl.style.top=`${i.y}px`}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(i,n)=>{if(!this.controlActive)return;const c=this.videoEl.getBoundingClientRect(),d=D(n.clientX,n.clientY,c,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!d.inside&&i==="down"||this.sendControl({t:"touch",action:i,x:d.x,y:d.y,id:n.pointerId||0})};t.addEventListener("pointerdown",i=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,t.setPointerCapture?.(i.pointerId),e("down",i)}),t.addEventListener("pointermove",i=>{if(!this.pointerDown)return;const n=performance.now();n-this.lastMoveSentTs<16||(this.lastMoveSentTs=n,e("move",i))});const s=i=>{this.pointerDown&&(this.pointerDown=!1,e("up",i))};t.addEventListener("pointerup",s),t.addEventListener("pointercancel",s),t.addEventListener("wheel",i=>{if(!this.controlActive)return;i.preventDefault();const n=this.videoEl.getBoundingClientRect(),c=D(i.clientX,i.clientY,n,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);c.inside&&this.sendControl({t:"wheel",dx:i.deltaX,dy:i.deltaY,x:c.x,y:c.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.soundUnlocked})}async handleWsMessage(t){const e=t.type;if(e==="status"){const s=t.info;s?.casting&&!this.pc?this.joinIfReady():s&&!s.casting&&this.closePeer();return}if(e==="rtc_offer"){const s=Number(t.sessionId||0),i=t.sdp;if(!i)return;await this.acceptOffer(s,i);return}if(e==="rtc_ice"){const s=Number(t.sessionId||0),i=t.candidate;this.pc&&s===this.activeSessionId&&i&&this.pc.addIceCandidate(i).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const s=new RTCPeerConnection({iceServers:[]});this.pc=s,s.ondatachannel=n=>{n.channel.label==="control"&&(this.dc=n.channel)},s.ontrack=n=>{const c=n.receiver;if(c){try{c.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in c&&(c.jitterBufferTarget=0)}catch{}}const d=n.streams&&n.streams[0]?n.streams[0]:new MediaStream([n.track]);this.videoEl.srcObject=d,this.videoEl.muted=!this.soundUnlocked,this.videoEl.disablePictureInPicture=!0,this.videoEl.play().catch(()=>{}),this.placeholderEl.style.display="none",this.setHudOpen(!1)},s.onicecandidate=n=>{n.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:n.candidate})},s.onconnectionstatechange=()=>{(s.connectionState==="disconnected"||s.connectionState==="failed"||s.connectionState==="closed")&&(this.placeholderEl.style.display="flex")},await s.setRemoteDescription(e);try{const n=RTCRtpReceiver.getCapabilities?.("video");if(n?.codecs?.length){const c=n.codecs.filter(a=>a.mimeType.toLowerCase()==="video/h264"),d=n.codecs.filter(a=>a.mimeType.toLowerCase()!=="video/h264");c.length>0&&s.getTransceivers().forEach(a=>{a.receiver?.track?.kind==="video"&&typeof a.setCodecPreferences=="function"&&a.setCodecPreferences([...c,...d])})}}catch{}const i=await s.createAnswer();await s.setLocalDescription(i),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:s.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.videoEl.srcObject=null,this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.fabEl.classList.toggle("open",t),t?(this.hudEl.classList.remove("dim"),this.positionPopover()):this.hudEl.classList.add("dim"),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t&&(this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500))}bumpHud(){this.setHudOpen(!0)}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let s="--",i="0/0";if(t){const a=(e-this.lastStatsTs)/1e3;a>.2&&t.totalVideoFrames>=this.lastFrames&&(s=((t.totalVideoFrames-this.lastFrames)/a).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,i=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const a=await this.pc.getStats(),l=new Map;let h=null;if(a.forEach(r=>{r.type==="codec"&&typeof r.mimeType=="string"?l.set(r.id,r.mimeType.replace(/^video\//i,"").toUpperCase()):r.type==="inbound-rtp"&&(r.kind==="video"||r.mediaType==="video")&&(h=r)}),h){const r=h.codecId;typeof r=="string"&&l.has(r)&&(this.activeCodec=l.get(r)||"");const p=Number(h.bytesReceived||0),v=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&v>.2&&p>=this.lastBytesReceived){const m=(p-this.lastBytesReceived)*8/(v*1e6);this.activeBitrateMbps=`${m.toFixed(1)}Mbps`}this.lastBytesReceived=p,this.lastBytesTs=e}}catch{}const n=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",c=this.dc?.readyState==="open"?"DC就绪":"WS反控",d=[this.activeCodec,n,`${s} FPS`,this.activeBitrateMbps,`丢帧 ${i}`,c].filter(Boolean);this.statsEl.textContent=d.join(" · ")}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),window.removeEventListener("resize",this.handleResizeBound),document.removeEventListener("fullscreenchange",this.handleResizeBound),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}function q(){try{const o=localStorage.getItem(V);if(o){const t=JSON.parse(o);if(t.edge==="left"||t.edge==="right"||t.edge==="top"||t.edge==="bottom")return{edge:t.edge,ratio:typeof t.ratio=="number"?w(t.ratio,0,1):.5}}}catch{}return{edge:"left",ratio:.5}}function A(o){try{localStorage.setItem(V,JSON.stringify(o))}catch{}}class G{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentPlayingPath="",this.opts=t,this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
    `,this.videoEl=document.getElementById("mediaPlayer"),this.nowTitleEl=document.getElementById("mediaNowTitle"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp()),document.getElementById("mediaFsBtn")?.addEventListener("click",()=>{this.videoEl.requestFullscreen?.().catch(()=>{})}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),this.videoEl.addEventListener("ended",()=>this.playRelative(1)),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await fetch("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机/Mac App 中添加本地影音文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认宿主服务在线</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn"+(e.id===this.activeRootId?" primary":""),s.textContent=`📁 ${e.name}`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await fetch(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}renderList(){const t=document.getElementById("mediaList");if(t.innerHTML="",this.items.length===0){t.innerHTML='<div class="media-item">当前目录为空</div>';return}for(const e of this.items){const s=document.createElement("div");s.className="media-item"+(e.path===this.currentPlayingPath?" active":"");const i=e.isDir?"📁":e.kind==="video"?"🎬":e.kind==="audio"?"🎵":"📄",n=e.isDir?"":K(e.size);s.innerHTML=`<span>${i} ${Q(e.name)}</span><span style="color:#94a3b8;font-size:12px">${n}</span>`,s.onclick=()=>{e.isDir?(this.currentPath=e.path,this.loadList()):(e.kind==="video"||e.kind==="audio")&&this.playItem(e)},t.appendChild(s)}}playItem(t){this.currentPlayingPath=t.path;const e=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=`/api/media/stream?${e.toString()}`,this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:"CarCast 本地影音"})),this.renderList()}playRelative(t){const e=this.items.filter(n=>!n.isDir&&(n.kind==="video"||n.kind==="audio"));if(e.length===0)return;const s=e.findIndex(n=>n.path===this.currentPlayingPath),i=s<0?0:(s+t+e.length)%e.length;this.playItem(e[i])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}destroy(){this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function K(o){return o>=1024*1024*1024?(o/(1024*1024*1024)).toFixed(1)+" GB":o>=1024*1024?(o/(1024*1024)).toFixed(1)+" MB":o>=1024?Math.round(o/1024)+" KB":o+" B"}function Q(o){return o.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const $={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function j(o){if(!o||typeof o!="object")return structuredClone($);const t=Array.isArray(o.widgets)?o.widgets.filter(e=>!!(e&&typeof e.id=="string"&&typeof e.title=="string")).map((e,s)=>({id:e.id,type:e.type??"link",title:e.title,subtitle:e.subtitle??"",url:e.url,color:e.color||"#1e293b",enabled:e.enabled!==!1,order:typeof e.order=="number"?e.order:s})).sort((e,s)=>e.order-s.order):structuredClone($.widgets);return{portalMode:o.portalMode==="custom_site"?"custom_site":"dashboard",theme:o.theme==="amoled"?"amoled":o.theme==="light"?"light":"dark",showClock:o.showClock!==!1,showStatusBar:o.showStatusBar!==!1,customSiteEntry:typeof o.customSiteEntry=="string"&&o.customSiteEntry.trim()?o.customSiteEntry.trim():"index.html",widgets:t}}function Z(o){return[...o.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const F=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,z='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';class tt{constructor(t){this.clockTimer=null,this.localTheme=null,this.opts=t,this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3)}render(){const t=this.opts.getConfig(),e=this.opts.getInfo(),s=this.opts.isWsConnected(),i=Z(t),n=this.localTheme??t.theme;document.body.classList.toggle("amoled",n==="amoled"),document.body.classList.toggle("light",n==="light");const c=this.opts.container;c.innerHTML="";const d=document.createElement("div");d.className="cos-shell";const a=document.createElement("aside");a.className="cos-dock";const l=s?e?.casting?"dot live":"dot on":"dot";a.innerHTML=`
      <div class="dock-clock-wrap">
        ${t.showClock?`<div class="dock-clock" id="dockClock">${M()}</div>`:""}
        <div class="dock-pulse"><span class="${l}"></span><span>${e?.casting?"LIVE":s?"在线":"离线"}</span></div>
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
      <div class="dock-brand-badge">${F}</div>
    `,d.appendChild(a);const h=document.createElement("main");if(h.className="cos-main",t.showStatusBar){const u=document.createElement("div");u.className="cos-topbar";const k=e?`${e.deviceName} · ${e.casting?e.sourceName||"正在实时投屏":"CarCast 智联已就绪"}`:s?"CarCast 宿主机已连接":"正在搜索宿主机...",L=e?.ips?.[0]?`${e.ips[0]}:${e.port}`:window.location.host,_=n==="light"?"☀️ 凝光浅色":n==="amoled"?"🌑 纯黑 AMOLED":"🌙 光场深色";u.innerHTML=`
        <div class="cos-fluid-cloud ${e?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${F}</span>
          <div class="fluid-text-group">
            <span class="${l}"></span>
            <span>${g(k)}</span>
          </div>
          <span class="fluid-cta">${e?.casting?"立即观看 →":"打开投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${g(L)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${_}</button>
          <div class="cos-chip" id="topDateChip">${et()}</div>
        </div>
      `,h.appendChild(u)}const r=i.find(u=>u.type==="cast")||{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟硬解音画同步 · 独立副屏 / 主屏镜像 · 触摸反控",enabled:!0,order:0},p=i.find(u=>u.type==="media"),v=i.filter(u=>u.type!=="cast"&&u.type!=="media"),m=document.createElement("div");m.className="cos-cockpit-grid",m.appendChild(this.buildHeroStage(r,e,t.showClock));const f=document.createElement("div");if(f.className="cos-right-stack",p)f.appendChild(this.buildMediaHeroCard(p));else if(v.length>0){const u=v.shift();f.appendChild(this.buildMiniCard(u,e))}const b=document.createElement("div");b.className="cos-mini-grid";const y=v.length,E=y<=1?"1":y===2?"2":y<=4?"4":"many";if(b.setAttribute("data-layout",E),v.length===0){const u=document.createElement("div");u.className="cos-mini-card",u.innerHTML=`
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
      `,b.appendChild(u)}else for(const u of v)b.appendChild(this.buildMiniCard(u,e));f.appendChild(b),m.appendChild(f),h.appendChild(m),d.appendChild(h),c.appendChild(d),a.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),a.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),a.querySelector("#dockFsBtn")?.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}),h.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),h.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const u=["dark","light","amoled"],k=u[(u.indexOf(n)+1)%u.length];this.localTheme=k,this.render()})}buildHeroStage(t,e,s){const i=!!e?.casting,n=document.createElement("section");n.className="cos-hero-stage"+(i?" live":"");const c=i?`LIVE 投屏中 · ${e?.sourceName||"实时画面"}`:"待机就绪 · 60fps H.264 硬件管线",d=e?`${e.deviceName} · ${e.controlEnabled?"触摸反控已就绪":"反控待授权"}`:"请保持车机与手机处于同一热点或局域网";return n.innerHTML=`
      <div class="hero-top-row">
        <span class="cos-badge ${i?"live":""}">
          <span class="dot ${i?"live":"on"}"></span>
          <span>${g(c)}</span>
        </span>
        <div class="hero-specs">
          <span class="spec-pill">H.264 硬解</span>
          <span class="spec-pill">零缓冲反控</span>
        </div>
      </div>

      <div class="hero-center">
        <div class="hero-flux-clock-wrap">
          ${s?`<div class="hero-flux-time" id="heroFluxClock">${M()}</div>`:""}
          <div class="hero-flux-date" id="heroFluxDate">${st()}</div>
          <div class="hero-flux-host">${g(d)}</div>
        </div>
        <div class="hero-orb">
          <div class="hero-orb-ring r1"></div>
          <div class="hero-orb-ring r2"></div>
          <div class="hero-orb-core">${F}</div>
        </div>
      </div>

      <div class="hero-bottom-bar">
        <div>
          <div class="hero-title">${g(t.title)}</div>
          <div class="hero-sub">${g(t.subtitle||"低延迟音画同步 · 独立副屏 / 主屏镜像 · 触摸精准反控")}</div>
        </div>
        <button class="cos-primary-btn" id="heroEnterCastBtn">
          <span>${i?"进入直播画面":"进入实时投屏"}</span>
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
        <div class="card-title">${g(t.title)}</div>
        <div class="card-sub">${g(t.subtitle||"HTTP 206 范围流 · 手机与 Mac 本地高清影片、无损音乐秒开播放")}</div>
      </div>

      <div class="media-hero-foot">
        <div class="hero-specs">
          <span class="spec-pill">MP4 / MKV</span>
          <span class="spec-pill">无损音乐</span>
        </div>
        <span class="cos-soft-btn">打开影音库 →</span>
      </div>
    `,e.onclick=()=>this.opts.navigate("/media"),e}buildMiniCard(t,e){const s=document.createElement("div");s.className="cos-mini-card";let i="快捷应用",n=!1,c='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';t.type==="custom"&&(i=e?.customSiteConfigured?"已挂载站点":"本地 HTML",n=!!e?.customSiteConfigured,c='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>');const d=t.color||"#6b21d9",a=`background:linear-gradient(145deg,${g(d)}d8,${g(d)}68);border-color:rgba(255,255,255,0.28);`;return s.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="${a}">${c}</div>
        <span class="card-tag ${n?"live":""}">${g(i)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="card-title">${g(t.title)}</div>
          <div class="card-sub">${g(t.subtitle||t.url||"")}</div>
        </div>
        <span class="mini-arrow">${z}</span>
      </div>
    `,s.onclick=()=>{if(t.type==="custom"){const l=this.opts.getConfig().customSiteEntry||"index.html";window.location.href=`/custom/${encodeURI(l)}`}else t.url&&(window.location.href=t.url)},s}updateClock(){const t=M(),e=document.getElementById("dockClock");e&&(e.textContent=t);const s=document.getElementById("heroFluxClock");s&&(s.textContent=t)}destroy(){this.clockTimer!==null&&(window.clearInterval(this.clockTimer),this.clockTimer=null)}}function M(){const o=new Date;return`${String(o.getHours()).padStart(2,"0")}:${String(o.getMinutes()).padStart(2,"0")}`}function et(){const o=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${o.getMonth()+1}月${o.getDate()}日 · ${t[o.getDay()]}`}function st(){const o=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${o.getMonth()+1}月${o.getDate()}日 · ${t[o.getDay()]}`}function g(o){return o.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class it{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const e=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws`;try{const s=new WebSocket(e);s.binaryType="arraybuffer",this.ws=s,s.onopen=()=>{this.setConnected(!0)},s.onmessage=i=>{if(typeof i.data=="string")try{const n=JSON.parse(i.data);this.jsonListeners.forEach(c=>c(n))}catch{}else i.data instanceof ArrayBuffer&&this.binaryListeners.forEach(n=>n(i.data))},s.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}const I=document.getElementById("app"),T=new it;let H=structuredClone($),S=null,B=null,C=N(window.location.pathname);function N(o){return o.startsWith("/cast")?"/cast":o.startsWith("/media")?"/media":"/portal"}function P(o){const t=N(o);window.location.pathname!==t&&window.history.pushState({},"",t),C=t,R()}function R(){B?.destroy(),B=null,C==="/cast"?B=new J({container:I,ws:T,getInfo:()=>S,navigate:P}):C==="/media"?B=new G({container:I,navigate:P}):B=new tt({container:I,getConfig:()=>H,getInfo:()=>S,isWsConnected:()=>T.isConnected(),navigate:P})}async function nt(){try{const[o,t]=await Promise.all([fetch("/api/info"),fetch("/api/config")]);o.ok&&(S=await o.json()),t.ok&&(H=j(await t.json()))}catch{}T.onJson(o=>{o.type==="status"&&o.info?(S=o.info,C==="/portal"&&B?.render?.()):o.type==="config_updated"&&o.config&&(H=j(o.config),C==="/portal"&&B?.render?.())}),T.onState(()=>{C==="/portal"&&B?.render?.()}),window.addEventListener("popstate",()=>{C=N(window.location.pathname),R()}),T.connect(),R()}nt();
