(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))i(o);new MutationObserver(o=>{for(const n of o)if(n.type==="childList")for(const a of n.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&i(a)}).observe(document,{childList:!0,subtree:!0});function e(o){const n={};return o.integrity&&(n.integrity=o.integrity),o.referrerPolicy&&(n.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?n.credentials="include":o.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function i(o){if(o.ep)return;o.ep=!0;const n=e(o);fetch(o.href,n)}})();function J(s,t,e,i,o,n="contain"){if(e.width<=0||e.height<=0||i<=0||o<=0)return{x:0,y:0,inside:!1};const a=e.width/e.height,r=i/o;let d,c;n==="contain"?r>a?(d=e.width,c=e.width/r):(c=e.height,d=e.height*r):r>a?(c=e.height,d=e.height*r):(d=e.width,c=e.width/r);const l=e.left+(e.width-d)/2,h=e.top+(e.height-c)/2,u=(s-l)/d,m=(t-h)/c,f=u>=0&&u<=1&&m>=0&&m<=1;return{x:Math.min(1,Math.max(0,u)),y:Math.min(1,Math.max(0,m)),inside:f}}function k(s,t,e){return e<t?t:Math.min(e,Math.max(t,s))}function Y(s,t,e){return s==="top"||s==="bottom"?{width:e,height:t}:{width:t,height:e}}function Z(s,t,e,i,o,n=o,a=10,r=20){const d=Math.max(e,n+r*2),c=Math.max(i,n+r*2),l=Math.max(0,s),h=Math.max(0,d-s),u=Math.max(0,t),m=Math.max(0,c-t),f=Math.min(l,h,u,m);let v="left";f===l?v="left":f===h?v="right":f===u?v="top":v="bottom";const{width:y,height:E}=Y(v,o,n),w=r,p=Math.max(w,d-y-r),b=r,B=Math.max(b,c-E-r);let x=a,S=k(t-E/2,b,B),$=B>b?(S-b)/(B-b):.5;return v==="right"?(x=d-y-a,S=k(t-E/2,b,B),$=B>b?(S-b)/(B-b):.5):v==="top"?(x=k(s-y/2,w,p),S=a,$=p>w?(x-w)/(p-w):.5):v==="bottom"&&(x=k(s-y/2,w,p),S=c-E-a,$=p>w?(x-w)/(p-w):.5),{edge:v,ratio:k($,0,1),x,y:S,width:y,height:E}}function tt(s,t,e,i,o=i,n=10,a=20){const r=Math.max(t,o+a*2),d=Math.max(e,o+a*2),{width:c,height:l}=Y(s.edge,i,o),h=a,u=Math.max(h,r-c-a),m=a,f=Math.max(m,d-l-a),v=k(s.ratio,0,1);switch(s.edge){case"left":return{x:n,y:m+v*(f-m),width:c,height:l};case"right":return{x:r-c-n,y:m+v*(f-m),width:c,height:l};case"top":return{x:h+v*(u-h),y:n,width:c,height:l};case"bottom":return{x:h+v*(u-h),y:d-l-n,width:c,height:l}}}function et(s,t,e,i,o,n,a,r,d,c=12,l=16){let h=l,u=l;return s==="left"?(h=t+i+c,u=e+o/2-a/2):s==="right"?(h=t-n-c,u=e+o/2-a/2):s==="top"?(h=t+i/2-n/2,u=e+o+c):(h=t+i/2-n/2,u=e-a-c),{x:k(h,l,Math.max(l,r-n-l)),y:k(u,l,Math.max(l,d-a-l))}}class st{constructor(t=48e3,e=2){this.ctx=null,this.nextPlayTime=0,this.enabled=!1,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const t=window.AudioContext||window.webkitAudioContext;this.ctx=new t({sampleRate:this.sampleRate,latencyHint:"interactive"})}this.ctx.state==="suspended"&&await this.ctx.resume(),this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0}disable(){this.enabled=!1,this.nextPlayTime=0}isEnabled(){return this.enabled}pushInt16Interleaved(t){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const e=new Int16Array(t),i=Math.floor(e.length/this.channels);if(i<=0)return;const o=this.ctx.createBuffer(this.channels,i,this.sampleRate);for(let r=0;r<this.channels;r++){const d=o.getChannelData(r);for(let c=0;c<i;c++)d[c]=e[c*this.channels+r]/32768}const n=this.ctx.currentTime;(this.nextPlayTime<n||this.nextPlayTime-n>.18)&&(this.nextPlayTime=n+.04);const a=this.ctx.createBufferSource();a.buffer=o,a.connect(this.ctx.destination),a.start(this.nextPlayTime),this.nextPlayTime+=o.duration}destroy(){this.enabled=!1,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}const F=54,P=212,X="carcast_fab_dock_v2",it='<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>',nt='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',ot='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="7"/></svg>',at='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>',ct='<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg>';class dt{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.soundUnlocked=!1,this.showStats=!1,this.hudOpen=!1,this.hudTimer=null,this.statsTimer=null,this.dockState=rt(),this.barX=10,this.barY=360,this.barW=F,this.barH=P,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.pcmPlayer=new st(48e3,2),this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.handleResizeBound=()=>this.applyDockedPosition(!1),this.opts=t,this.buildDom(),this.bindEvents(),this.applyDockedPosition(!1),this.joinIfReady()}buildDom(){const e=this.opts.getInfo()?.platform!=="macos";this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${it}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 JY Cast App 中启动独立虚拟副屏或主屏投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>

        <!-- 自由拖动 + 四边自动磁吸悬浮导航条：3 枚导航键 + 1 枚三点更多键 -->
        <div class="cast-dock-bar" id="castDockBar" data-edge="left">
          <button class="cast-dock-btn" data-nav="${e?"BACK":"ESC"}" title="${e?"返回":"ESC"}" aria-label="返回">${nt}</button>
          <button class="cast-dock-btn" data-nav="${e?"HOME":"SPACE"}" title="${e?"桌面":"空格/暂停"}" aria-label="桌面">${ot}</button>
          <button class="cast-dock-btn" data-nav="${e?"RECENTS":"PORTAL"}" title="${e?"多任务":"返回座舱"}" aria-label="多任务">${at}</button>
          <button class="cast-dock-btn cast-dock-more" id="castMoreBtn" data-action="more" title="更多控制" aria-label="更多">${ct}</button>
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

          <button class="cast-exit-btn" id="hudHomeBtn">← 返回车机座舱桌面</button>
        </div>
      </div>
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.statsEl=document.getElementById("castStats"),this.barEl=document.getElementById("castDockBar"),this.moreBtnEl=document.getElementById("castMoreBtn"),this.hudEl=document.getElementById("castHud"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn"),this.fsBtn=document.getElementById("hudFsBtn"),this.statsBtn=document.getElementById("hudStatsBtn")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),this.muteBtn.addEventListener("click",async()=>{this.soundUnlocked=!this.soundUnlocked,this.videoEl.muted=!this.soundUnlocked,this.opts.ws.sendJson({type:"rtc_audio",enabled:this.soundUnlocked}),this.soundUnlocked?(this.videoEl.play().catch(()=>{}),await this.pcmPlayer.enable().catch(()=>{}),this.muteBtn.className="cast-tile-btn ok",this.muteBtn.innerHTML='<span class="tile-ico">🔊</span><span class="tile-txt">声音已开</span>'):(this.pcmPlayer.disable(),this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML='<span class="tile-ico">🔇</span><span class="tile-txt">开启声音</span>'),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.className=this.controlActive?"cast-tile-btn ok":"cast-tile-btn",this.controlBtn.innerHTML=this.controlActive?'<span class="tile-ico">👆</span><span class="tile-txt">反控: 开</span>':'<span class="tile-ico">🚫</span><span class="tile-txt">反控: 关</span>',this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.videoEl.classList.toggle("cover",this.objectFit==="cover"),this.fitBtn.textContent=this.objectFit==="contain"?"完整显示":"铺满画面",this.fitBtn.classList.toggle("active",this.objectFit==="cover"),this.bumpHud()}),this.fsBtn.addEventListener("click",()=>{const t=document.getElementById("castShell");document.fullscreenElement?(document.exitFullscreen?.().catch(()=>{}),this.fsBtn.textContent="进入全屏",this.fsBtn.classList.remove("active")):(t?.requestFullscreen?.().catch(()=>{}),this.fsBtn.textContent="退出全屏",this.fsBtn.classList.add("active")),this.bumpHud()}),this.statsBtn.addEventListener("click",()=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none",this.statsBtn.textContent=this.showStats?"已开启":"关闭",this.statsBtn.classList.toggle("active",this.showStats),this.bumpHud()}),document.getElementById("hudResetFabBtn")?.addEventListener("click",()=>{this.dockState={edge:"left",ratio:.5},q(this.dockState),this.applyDockedPosition(!0),this.bumpHud()}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),this.bindDraggableDockBar(),this.bindTouchControl(),window.addEventListener("resize",this.handleResizeBound),document.addEventListener("fullscreenchange",this.handleResizeBound),this.unsubJson=this.opts.ws.onJson(t=>this.handleWsMessage(t)),this.unsubBin=this.opts.ws.onBinary(t=>{this.soundUnlocked&&this.pcmPlayer.pushInt16Interleaved(t)}),this.unsubState=this.opts.ws.onState(t=>{t&&this.joinIfReady()}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.setHudOpen(!1)}bindDraggableDockBar(){let t=!1,e=!1,i=0,o=0,n=0,a=0,r=null;this.barEl.addEventListener("pointerdown",c=>{c.stopPropagation(),t=!0,e=!1,i=c.clientX,o=c.clientY,n=this.barX,a=this.barY,r=c.target.closest("button"),this.barEl.setPointerCapture?.(c.pointerId),this.barEl.classList.add("dragging"),this.barEl.classList.remove("snapping")}),this.barEl.addEventListener("pointermove",c=>{if(!t)return;const l=c.clientX-i,h=c.clientY-o;if(!e&&Math.hypot(l,h)>8&&(e=!0,this.hudOpen&&this.setHudOpen(!1)),!e)return;const u=window.innerWidth,m=window.innerHeight;this.barX=k(n+l,4,Math.max(4,u-this.barW-4)),this.barY=k(a+h,4,Math.max(4,m-this.barH-4)),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`});const d=c=>{if(!t)return;t=!1,this.barEl.classList.remove("dragging");try{this.barEl.releasePointerCapture?.(c.pointerId)}catch{}if(!e){this.handleBarButtonClick(r),r=null;return}r=null;const l=this.barX+this.barW/2,h=this.barY+this.barH/2,u=Z(l,h,window.innerWidth,window.innerHeight,F,P);this.dockState={edge:u.edge,ratio:u.ratio},this.barX=u.x,this.barY=u.y,this.barW=u.width,this.barH=u.height,q(this.dockState),this.barEl.dataset.edge=u.edge,this.barEl.classList.add("snapping"),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`};this.barEl.addEventListener("pointerup",d),this.barEl.addEventListener("pointercancel",d)}handleBarButtonClick(t){if(!t)return;if(t.dataset.action==="more"){this.setHudOpen(!this.hudOpen);return}const e=t.dataset.nav;if(!e)return;if(e==="PORTAL"){this.opts.navigate("/portal");return}const i=e;this.sendControl({t:"key",code:i})}applyDockedPosition(t){const e=tt(this.dockState,window.innerWidth,window.innerHeight,F,P);this.barX=e.x,this.barY=e.y;const i=Y(this.dockState.edge,F,P);this.barW=i.width,this.barH=i.height,this.barEl.dataset.edge=this.dockState.edge,this.barEl.classList.toggle("snapping",t),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`,this.hudOpen&&this.positionPopover()}positionPopover(){const t=this.hudEl.getBoundingClientRect(),e=t.width>40?t.width:284,i=t.height>40?t.height:320,o=et(this.dockState.edge,this.barX,this.barY,this.barW,this.barH,e,i,window.innerWidth,window.innerHeight);this.hudEl.style.left=`${o.x}px`,this.hudEl.style.top=`${o.y}px`}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(o,n)=>{if(!this.controlActive)return;const a=this.videoEl.getBoundingClientRect(),r=J(n.clientX,n.clientY,a,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!r.inside&&o==="down"||this.sendControl({t:"touch",action:o,x:r.x,y:r.y,id:n.pointerId||0})};t.addEventListener("pointerdown",o=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,t.setPointerCapture?.(o.pointerId),e("down",o)}),t.addEventListener("pointermove",o=>{if(!this.pointerDown)return;const n=performance.now();n-this.lastMoveSentTs<16||(this.lastMoveSentTs=n,e("move",o))});const i=o=>{this.pointerDown&&(this.pointerDown=!1,e("up",o))};t.addEventListener("pointerup",i),t.addEventListener("pointercancel",i),t.addEventListener("wheel",o=>{if(!this.controlActive)return;o.preventDefault();const n=this.videoEl.getBoundingClientRect(),a=J(o.clientX,o.clientY,n,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);a.inside&&this.sendControl({t:"wheel",dx:o.deltaX,dy:o.deltaY,x:a.x,y:a.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.soundUnlocked})}async handleWsMessage(t){const e=t.type;if(e==="status"){const i=t.info;i?.casting&&!this.pc?this.joinIfReady():i&&!i.casting&&this.closePeer();return}if(e==="rtc_offer"){const i=Number(t.sessionId||0),o=t.sdp;if(!o)return;await this.acceptOffer(i,o);return}if(e==="rtc_ice"){const i=Number(t.sessionId||0),o=t.candidate;this.pc&&i===this.activeSessionId&&o&&this.pc.addIceCandidate(o).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const i=new RTCPeerConnection({iceServers:[]});this.pc=i,i.ondatachannel=n=>{n.channel.label==="control"&&(this.dc=n.channel)},i.ontrack=n=>{const a=n.receiver;if(a){try{a.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in a&&(a.jitterBufferTarget=0)}catch{}}const r=n.streams&&n.streams[0]?n.streams[0]:new MediaStream([n.track]);this.videoEl.srcObject=r,this.videoEl.muted=!this.soundUnlocked,this.videoEl.disablePictureInPicture=!0,this.videoEl.play().catch(()=>{}),this.placeholderEl.style.display="none",this.setHudOpen(!1)},i.onicecandidate=n=>{n.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:n.candidate})},i.onconnectionstatechange=()=>{(i.connectionState==="disconnected"||i.connectionState==="failed"||i.connectionState==="closed")&&(this.placeholderEl.style.display="flex")},await i.setRemoteDescription(e);try{const n=RTCRtpReceiver.getCapabilities?.("video");if(n?.codecs?.length){const a=n.codecs.filter(d=>d.mimeType.toLowerCase()==="video/h264"),r=n.codecs.filter(d=>d.mimeType.toLowerCase()!=="video/h264");a.length>0&&i.getTransceivers().forEach(d=>{d.receiver?.track?.kind==="video"&&typeof d.setCodecPreferences=="function"&&d.setCodecPreferences([...a,...r])})}}catch{}const o=await i.createAnswer();await i.setLocalDescription(o),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:i.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.videoEl.srcObject=null,this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.moreBtnEl.classList.toggle("active",t),t?(this.hudEl.classList.remove("dim"),this.positionPopover()):this.hudEl.classList.add("dim"),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t&&(this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500))}bumpHud(){this.setHudOpen(!0)}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let i="--",o="0/0";if(t){const d=(e-this.lastStatsTs)/1e3;d>.2&&t.totalVideoFrames>=this.lastFrames&&(i=((t.totalVideoFrames-this.lastFrames)/d).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,o=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const d=await this.pc.getStats(),c=new Map;let l=null;if(d.forEach(h=>{h.type==="codec"&&typeof h.mimeType=="string"?c.set(h.id,h.mimeType.replace(/^video\//i,"").toUpperCase()):h.type==="inbound-rtp"&&(h.kind==="video"||h.mediaType==="video")&&(l=h)}),l){const h=l.codecId;typeof h=="string"&&c.has(h)&&(this.activeCodec=c.get(h)||"");const u=Number(l.bytesReceived||0),m=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&m>.2&&u>=this.lastBytesReceived){const f=(u-this.lastBytesReceived)*8/(m*1e6);this.activeBitrateMbps=`${f.toFixed(1)}Mbps`}this.lastBytesReceived=u,this.lastBytesTs=e}}catch{}const n=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",a=this.dc?.readyState==="open"?"DC就绪":"WS反控",r=[this.activeCodec,n,`${i} FPS`,this.activeBitrateMbps,`丢帧 ${o}`,a].filter(Boolean);this.statsEl.textContent=r.join(" · ")}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),window.removeEventListener("resize",this.handleResizeBound),document.removeEventListener("fullscreenchange",this.handleResizeBound),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}function rt(){try{const s=localStorage.getItem(X);if(s){const t=JSON.parse(s);if(t.edge==="left"||t.edge==="right"||t.edge==="top"||t.edge==="bottom")return{edge:t.edge,ratio:typeof t.ratio=="number"?k(t.ratio,0,1):.5}}}catch{}return{edge:"left",ratio:.5}}function q(s){try{localStorage.setItem(X,JSON.stringify(s))}catch{}}const D="carcast_session_pin_v1",K="1.0.0";function lt(){try{const s=new URL(window.location.href),t=s.searchParams.get("pin")?.trim();if(t)return G(t),s.searchParams.delete("pin"),window.history.replaceState({},"",s.pathname+s.search+s.hash),t}catch{}return W()}function W(){try{const s=sessionStorage.getItem(D)?.trim();return s||null}catch{return null}}function G(s){try{s&&s.trim()?sessionStorage.setItem(D,s.trim()):sessionStorage.removeItem(D)}catch{}}function Q(s){const t=W();if(!t)return s;const e=s.includes("?")?"&":"?";return`${s}${e}pin=${encodeURIComponent(t)}`}function T(s,t={}){const e=W(),i=new Headers(t.headers||{});return e&&i.set("X-CarCast-Pin",e),fetch(s,{...t,headers:i})}class ht{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentPlayingPath="",this.opts=t,this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
    `,this.videoEl=document.getElementById("mediaPlayer"),this.nowTitleEl=document.getElementById("mediaNowTitle"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp()),document.getElementById("mediaFsBtn")?.addEventListener("click",()=>{this.videoEl.requestFullscreen?.().catch(()=>{})}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),this.videoEl.addEventListener("ended",()=>this.playRelative(1)),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await T("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机/Mac App 中添加本地影音文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认宿主服务在线</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const i=document.createElement("button");i.className="btn"+(e.id===this.activeRootId?" primary":""),i.textContent=`📁 ${e.name}`,i.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(i)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),i=await(await T(`/api/media/list?${t.toString()}`)).json();this.items=i.items||[],this.renderList()}renderList(){const t=document.getElementById("mediaList");if(t.innerHTML="",this.items.length===0){t.innerHTML='<div class="media-item">当前目录为空</div>';return}for(const e of this.items){const i=document.createElement("div");i.className="media-item"+(e.path===this.currentPlayingPath?" active":"");const o=e.isDir?"📁":e.kind==="video"?"🎬":e.kind==="audio"?"🎵":"📄",n=e.isDir?"":ut(e.size);i.innerHTML=`<span>${o} ${pt(e.name)}</span><span style="color:#94a3b8;font-size:12px">${n}</span>`,i.onclick=()=>{e.isDir?(this.currentPath=e.path,this.loadList()):(e.kind==="video"||e.kind==="audio")&&this.playItem(e)},t.appendChild(i)}}playItem(t){this.currentPlayingPath=t.path;const e=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=Q(`/api/media/stream?${e.toString()}`),this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:"JY Cast 本地影音"})),this.renderList()}playRelative(t){const e=this.items.filter(n=>!n.isDir&&(n.kind==="video"||n.kind==="audio"));if(e.length===0)return;const i=e.findIndex(n=>n.path===this.currentPlayingPath),o=i<0?0:(i+t+e.length)%e.length;this.playItem(e[o])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}destroy(){this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function ut(s){return s>=1024*1024*1024?(s/(1024*1024*1024)).toFixed(1)+" GB":s>=1024*1024?(s/(1024*1024)).toFixed(1)+" MB":s>=1024?Math.round(s/1024)+" KB":s+" B"}function pt(s){return s.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const O={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function U(s){if(!s||typeof s!="object")return structuredClone(O);const t=Array.isArray(s.widgets)?s.widgets.filter(e=>!!(e&&typeof e.id=="string"&&typeof e.title=="string")).map((e,i)=>({id:e.id,type:e.type??"link",title:e.title,subtitle:e.subtitle??"",url:e.url,color:e.color||"#1e293b",enabled:e.enabled!==!1,order:typeof e.order=="number"?e.order:i})).sort((e,i)=>e.order-i.order):structuredClone(O.widgets);return{portalMode:s.portalMode==="custom_site"?"custom_site":"dashboard",theme:s.theme==="amoled"?"amoled":s.theme==="light"?"light":"dark",showClock:s.showClock!==!1,showStatusBar:s.showStatusBar!==!1,customSiteEntry:typeof s.customSiteEntry=="string"&&s.customSiteEntry.trim()?s.customSiteEntry.trim():"index.html",widgets:t}}function mt(s){return[...s.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const R=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,vt='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';class ft{constructor(t){this.clockTimer=null,this.localTheme=null,this.opts=t,this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3)}render(){const t=this.opts.getConfig(),e=this.opts.getInfo(),i=this.opts.isWsConnected(),o=mt(t),n=this.localTheme??t.theme;document.body.classList.toggle("amoled",n==="amoled"),document.body.classList.toggle("light",n==="light");const a=this.opts.container;a.innerHTML="";const r=document.createElement("div");r.className="cos-shell";const d=document.createElement("aside");d.className="cos-dock";const c=i?e?.casting?"dot live":"dot on":"dot";d.innerHTML=`
      <div class="dock-clock-wrap">
        ${t.showClock?`<div class="dock-clock" id="dockClock">${H()}</div>`:""}
        <div class="dock-pulse"><span class="${c}"></span><span>${e?.casting?"LIVE":i?"在线":"离线"}</span></div>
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
    `,r.appendChild(d);const l=document.createElement("main");if(l.className="cos-main",t.showStatusBar){const p=document.createElement("div");p.className="cos-topbar";const b=e?`${e.deviceName} · ${e.casting?e.sourceName||"正在实时投屏":"JY Cast 已就绪"}`:i?"JY Cast 宿主机已连接":"正在搜索宿主机...",B=e?.ips?.[0]?`${e.ips[0]}:${e.port}`:window.location.host,x=n==="light"?"☀️ 凝光浅色":n==="amoled"?"🌑 纯黑 AMOLED":"🌙 光场深色";p.innerHTML=`
        <div class="cos-fluid-cloud ${e?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${R}</span>
          <div class="fluid-text-group">
            <span class="${c}"></span>
            <span>${g(b)}</span>
          </div>
          <span class="fluid-cta">${e?.casting?"立即观看 →":"打开投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${g(B)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${x}</button>
          <div class="cos-chip" id="topDateChip">${gt()}</div>
        </div>
      `,l.appendChild(p)}const h=o.find(p=>p.type==="cast")||{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟硬解音画同步 · 独立副屏 / 主屏镜像 · 触摸反控",enabled:!0,order:0},u=o.find(p=>p.type==="media"),m=o.filter(p=>p.type!=="cast"&&p.type!=="media"),f=document.createElement("div");f.className="cos-cockpit-grid",f.appendChild(this.buildHeroStage(h,e,t.showClock));const v=document.createElement("div");if(v.className="cos-right-stack",u)v.appendChild(this.buildMediaHeroCard(u));else if(m.length>0){const p=m.shift();v.appendChild(this.buildMiniCard(p,e))}const y=document.createElement("div");y.className="cos-mini-grid";const E=m.length,w=E<=1?"1":E===2?"2":E<=4?"4":"many";if(y.setAttribute("data-layout",w),m.length===0){const p=document.createElement("div");p.className="cos-mini-card",p.innerHTML=`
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
      `,y.appendChild(p)}else for(const p of m)y.appendChild(this.buildMiniCard(p,e));v.appendChild(y),f.appendChild(v),l.appendChild(f),r.appendChild(l),a.appendChild(r),d.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),d.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),d.querySelector("#dockFsBtn")?.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}),d.querySelector("#dockAboutBtn")?.addEventListener("click",()=>this.openAboutModal(e)),l.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),l.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const p=["dark","light","amoled"],b=p[(p.indexOf(n)+1)%p.length];this.localTheme=b,this.render()})}buildHeroStage(t,e,i){const o=!!e?.casting,n=document.createElement("section");n.className="cos-hero-stage"+(o?" live":"");const a=o?`LIVE 投屏中 · ${e?.sourceName||"实时画面"}`:"待机就绪 · 60fps H.264 硬件管线",r=e?`${e.deviceName} · ${e.controlEnabled?"触摸反控已就绪":"反控待授权"}`:"请保持车机与手机处于同一热点或局域网";return n.innerHTML=`
      <div class="hero-top-row">
        <span class="cos-badge ${o?"live":""}">
          <span class="dot ${o?"live":"on"}"></span>
          <span>${g(a)}</span>
        </span>
        <div class="hero-specs">
          <span class="spec-pill">H.264 硬解</span>
          <span class="spec-pill">零缓冲反控</span>
        </div>
      </div>

      <div class="hero-center">
        <div class="hero-flux-clock-wrap">
          ${i?`<div class="hero-flux-time" id="heroFluxClock">${H()}</div>`:""}
          <div class="hero-flux-date" id="heroFluxDate">${bt()}</div>
          <div class="hero-flux-host">${g(r)}</div>
        </div>
        <div class="hero-orb">
          <div class="hero-orb-ring r1"></div>
          <div class="hero-orb-ring r2"></div>
          <div class="hero-orb-core">${R}</div>
        </div>
      </div>

      <div class="hero-bottom-bar">
        <div>
          <div class="hero-title">${g(t.title)}</div>
          <div class="hero-sub">${g(t.subtitle||"低延迟音画同步 · 独立副屏 / 主屏镜像 · 触摸精准反控")}</div>
        </div>
        <button class="cos-primary-btn" id="heroEnterCastBtn">
          <span>${o?"进入直播画面":"进入实时投屏"}</span>
          <span>→</span>
        </button>
      </div>
    `,n.onclick=()=>this.opts.navigate("/cast"),n}buildMediaHeroCard(t){const e=document.createElement("section");e.className="cos-media-hero";const i='<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15 10 9"/></svg>';return e.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="background:linear-gradient(145deg,#10b981cc,#05966988);border-color:rgba(167,243,208,0.42);">
          ${i}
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
    `,e.onclick=()=>this.opts.navigate("/media"),e}buildMiniCard(t,e){const i=document.createElement("div");i.className="cos-mini-card";let o="快捷应用",n=!1,a='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';t.type==="custom"&&(o=e?.customSiteConfigured?"已挂载站点":"本地 HTML",n=!!e?.customSiteConfigured,a='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>');const r=t.color||"#6b21d9",d=`background:linear-gradient(145deg,${g(r)}d8,${g(r)}68);border-color:rgba(255,255,255,0.28);`;return i.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="${d}">${a}</div>
        <span class="card-tag ${n?"live":""}">${g(o)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="card-title">${g(t.title)}</div>
          <div class="card-sub">${g(t.subtitle||t.url||"")}</div>
        </div>
        <span class="mini-arrow">${vt}</span>
      </div>
    `,i.onclick=()=>{if(t.type==="custom"){const c=this.opts.getConfig().customSiteEntry||"index.html";window.location.href=`/custom/${encodeURI(c)}`}else t.url&&(window.location.href=t.url)},i}openAboutModal(t){document.getElementById("carcastAboutModal")?.remove();const e=document.createElement("div");e.id="carcastAboutModal",e.className="cos-modal-backdrop";const i=t?.pinRequired?"🔒 已开启 6 位局域网访问安全码":"局域网直连（可在手机/Mac 端开启安全码）";e.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${g(t?.version||K)}</div>
            <div class="cos-modal-sub">JY Cast 光场座舱 · 纯局域网零云端上传</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${g(i)}</p>
          <p><strong>操控技巧：</strong>投屏页的紫色悬浮球支持<strong>全屏自由拖动并自动吸附四边</strong>；点击画面反控时面板自动收起不挡屏。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及 WebRTC / Vite / Ktor / Shizuku 开源许可。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `,document.body.appendChild(e);const o=()=>e.remove();e.querySelector("#aboutCloseBtn")?.addEventListener("click",o),e.querySelector("#aboutOkBtn")?.addEventListener("click",o),e.addEventListener("click",n=>{n.target===e&&o()})}updateClock(){const t=H(),e=document.getElementById("dockClock");e&&(e.textContent=t);const i=document.getElementById("heroFluxClock");i&&(i.textContent=t)}destroy(){this.clockTimer!==null&&(window.clearInterval(this.clockTimer),this.clockTimer=null)}}function H(){const s=new Date;return`${String(s.getHours()).padStart(2,"0")}:${String(s.getMinutes()).padStart(2,"0")}`}function gt(){const s=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${s.getMonth()+1}月${s.getDate()}日 · ${t[s.getDay()]}`}function bt(){const s=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${s.getMonth()+1}月${s.getDate()}日 · ${t[s.getDay()]}`}function g(s){return s.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class yt{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=Q(`${t}//${window.location.host}/ws`);try{const i=new WebSocket(e);i.binaryType="arraybuffer",this.ws=i,i.onopen=()=>{this.setConnected(!0)},i.onmessage=o=>{if(typeof o.data=="string")try{const n=JSON.parse(o.data);this.jsonListeners.forEach(a=>a(n))}catch{}else o.data instanceof ArrayBuffer&&this.binaryListeners.forEach(n=>n(o.data))},i.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},i.onerror=()=>{try{i.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}const N=document.getElementById("app"),M=new yt,z="carcast_driving_safety_ack_v1";let j=structuredClone(O),I=null,C=null,L=V(window.location.pathname);function V(s){return s.startsWith("/cast")?"/cast":s.startsWith("/media")?"/media":"/portal"}function A(s){const t=V(s);window.location.pathname!==t&&window.history.pushState({},"",t),L=t,_()}function _(){C?.destroy(),C=null,L==="/cast"?C=new dt({container:N,ws:M,getInfo:()=>I,navigate:A}):L==="/media"?C=new ht({container:N,navigate:A}):C=new ft({container:N,getConfig:()=>j,getInfo:()=>I,isWsConnected:()=>M.isConnected(),navigate:A})}function wt(s=0){return new Promise(t=>{let e="";const i=document.createElement("div");i.className="cos-modal-backdrop",i.innerHTML=`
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
        <div class="pin-error" id="pinErr">${s>0?`尝试次数过多，请 ${s} 秒后再试`:""}</div>
        <div class="pin-keypad" id="pinKeypad">
          ${["1","2","3","4","5","6","7","8","9","清空","0","⌫"].map(d=>`<button class="pin-key" data-k="${d}">${d}</button>`).join("")}
        </div>
      </div>
    `,document.body.appendChild(i);const o=i.querySelector("#pinDots"),n=i.querySelector("#pinErr"),a=()=>{o.querySelectorAll(".pin-dot").forEach((c,l)=>{c.classList.toggle("filled",l<e.length)})},r=async()=>{n.textContent="验证中...";try{const d=await fetch("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:e})}),c=await d.json().catch(()=>({}));if(d.ok&&c.ok){G(e),i.remove(),t();return}e="",a(),d.status===429&&c.lockedSeconds?n.textContent=`尝试次数过多，请 ${c.lockedSeconds} 秒后再试`:typeof c.remainingAttempts=="number"?n.textContent=`安全码错误，还可重试 ${c.remainingAttempts} 次`:n.textContent=c.error||"安全码校验失败"}catch{n.textContent="连接宿主机失败，请检查热点或 Wi-Fi"}};i.querySelector("#pinKeypad")?.addEventListener("click",d=>{const c=d.target.closest("button[data-k]");if(!c)return;const l=c.dataset.k||"";l==="清空"?(e="",n.textContent=""):l==="⌫"?e=e.slice(0,-1):e.length<6&&(e+=l,n.textContent=""),a(),e.length===6&&r()})})}function kt(){try{if(localStorage.getItem(z)==="1")return}catch{return}const s=document.createElement("div");s.className="cos-modal-backdrop",s.innerHTML=`
    <div class="cos-modal-card">
      <div class="cos-modal-title">🚗 行车安全与隐私须知</div>
      <div class="cos-modal-body">
        <p><strong>安全驾驶红线：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。请在<strong>安全驻车（P 挡）</strong>状态下，或由副驾驶/后排乘客操作。</p>
        <p><strong>隐私保护声明：</strong>JY Cast v${K} 采用 100% 本地局域网点对点直连，零云端服务器、零个人数据上传。</p>
      </div>
      <div class="cos-modal-actions">
        <button class="cos-primary-btn" id="safetyAckBtn" style="height:46px;padding:0 26px;font-size:15px;">我已了解并遵守安全规范</button>
      </div>
    </div>
  `,document.body.appendChild(s),s.querySelector("#safetyAckBtn")?.addEventListener("click",()=>{try{localStorage.setItem(z,"1")}catch{}s.remove()})}async function Et(){lt();try{const s=await T("/api/auth/status");if(s.ok){const t=await s.json();t.pinRequired&&!t.authenticated&&await wt(t.lockedSeconds||0)}}catch{}try{const[s,t]=await Promise.all([T("/api/info"),T("/api/config")]);s.ok&&(I=await s.json()),t.ok&&(j=U(await t.json()))}catch{}M.onJson(s=>{s.type==="status"&&s.info?(I=s.info,L==="/portal"&&C?.render?.()):s.type==="config_updated"&&s.config&&(j=U(s.config),L==="/portal"&&C?.render?.())}),M.onState(()=>{L==="/portal"&&C?.render?.()}),window.addEventListener("popstate",()=>{L=V(window.location.pathname),_()}),M.connect(),_(),kt()}Et();
