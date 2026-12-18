(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))s(i);new MutationObserver(i=>{for(const n of i)if(n.type==="childList")for(const a of n.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&s(a)}).observe(document,{childList:!0,subtree:!0});function e(i){const n={};return i.integrity&&(n.integrity=i.integrity),i.referrerPolicy&&(n.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?n.credentials="include":i.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function s(i){if(i.ep)return;i.ep=!0;const n=e(i);fetch(i.href,n)}})();function H(o,t,e,s,i,n="contain"){if(e.width<=0||e.height<=0||s<=0||i<=0)return{x:0,y:0,inside:!1};const a=e.width/e.height,c=s/i;let d,r;n==="contain"?c>a?(d=e.width,r=e.width/c):(r=e.height,d=e.height*c):c>a?(r=e.height,d=e.height*c):(d=e.width,r=e.width/c);const u=e.left+(e.width-d)/2,h=e.top+(e.height-r)/2,v=(o-u)/d,m=(t-h)/r,f=v>=0&&v<=1&&m>=0&&m<=1;return{x:Math.min(1,Math.max(0,v)),y:Math.min(1,Math.max(0,m)),inside:f}}class A{constructor(t=48e3,e=2){this.ctx=null,this.nextPlayTime=0,this.enabled=!1,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const t=window.AudioContext||window.webkitAudioContext;this.ctx=new t({sampleRate:this.sampleRate,latencyHint:"interactive"})}this.ctx.state==="suspended"&&await this.ctx.resume(),this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0}disable(){this.enabled=!1,this.nextPlayTime=0}isEnabled(){return this.enabled}pushInt16Interleaved(t){if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;const e=new Int16Array(t),s=Math.floor(e.length/this.channels);if(s<=0)return;const i=this.ctx.createBuffer(this.channels,s,this.sampleRate);for(let c=0;c<this.channels;c++){const d=i.getChannelData(c);for(let r=0;r<s;r++)d[r]=e[r*this.channels+c]/32768}const n=this.ctx.currentTime;(this.nextPlayTime<n||this.nextPlayTime-n>.18)&&(this.nextPlayTime=n+.04);const a=this.ctx.createBufferSource();a.buffer=i,a.connect(this.ctx.destination),a.start(this.nextPlayTime),this.nextPlayTime+=i.duration}destroy(){this.enabled=!1,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}class D{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.soundUnlocked=!1,this.showStats=!1,this.hudOpen=!1,this.hudTimer=null,this.statsTimer=null,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.pcmPlayer=new A(48e3,2),this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.opts=t,this.buildDom(),this.bindEvents(),this.joinIfReady()}buildDom(){const e=this.opts.getInfo()?.platform==="android",s='<svg viewBox="0 0 1024 1024" width="54" height="54" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>';this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>
        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${s}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 CarCast App 中启动独立虚拟副屏或主屏投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱主页</button>
        </div>
        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>
        <button class="cast-edge-handle" id="castEdgeHandle" title="展开控制栏" aria-label="展开控制栏">
          <span class="cast-edge-pill"></span>
        </button>
        <div class="cast-hud dim" id="castHud">
          <div class="cast-hud-head">
            <span class="cast-hud-title">控制栏</span>
            <button class="btn cast-hud-close" id="hudCloseBtn">✕</button>
          </div>
          <div class="cast-hud-group">
            <button class="btn" id="hudHomeBtn">← 桌面</button>
            <button class="btn warn" id="hudMuteBtn">🔇 声音</button>
            <button class="btn ok" id="hudControlBtn">👆 反控: 开</button>
            <button class="btn" id="hudFitBtn">比例: 完整</button>
            <button class="btn" id="hudFsBtn">⛶ 全屏</button>
            <button class="btn" id="hudStatsBtn">指标: 关</button>
          </div>
          <div class="cast-hud-divider"></div>
          <div class="cast-hud-group" id="hudKeysGroup">
            ${e?`<button class="btn" data-key="BACK">◀ 返回</button>
                   <button class="btn" data-key="HOME">● 桌面</button>
                   <button class="btn" data-key="RECENTS">■ 多任务</button>`:`<button class="btn" data-key="ESC">ESC</button>
                   <button class="btn" data-key="SPACE">空格/暂停</button>`}
          </div>
        </div>
      </div>
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.statsEl=document.getElementById("castStats"),this.hudEl=document.getElementById("castHud"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("hudHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),this.muteBtn.addEventListener("click",async()=>{this.soundUnlocked=!this.soundUnlocked,this.videoEl.muted=!this.soundUnlocked,this.opts.ws.sendJson({type:"rtc_audio",enabled:this.soundUnlocked}),this.soundUnlocked?(this.videoEl.play().catch(()=>{}),await this.pcmPlayer.enable().catch(()=>{}),this.muteBtn.textContent="🔊 声音已开启",this.muteBtn.className="btn ok"):(this.pcmPlayer.disable(),this.muteBtn.textContent="🔇 点击开启声音",this.muteBtn.className="btn warn"),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.textContent=this.controlActive?"👆 反控: 开":"🚫 反控: 关",this.controlBtn.className=this.controlActive?"btn ok":"btn",this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.videoEl.classList.toggle("cover",this.objectFit==="cover"),this.fitBtn.textContent=this.objectFit==="contain"?"比例: 完整":"比例: 铺满",this.bumpHud()}),document.getElementById("hudFsBtn")?.addEventListener("click",()=>{const t=document.getElementById("castShell");document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):t?.requestFullscreen?.().catch(()=>{}),this.bumpHud()}),document.getElementById("hudStatsBtn")?.addEventListener("click",t=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none";const e=t.currentTarget;e&&(e.textContent=this.showStats?"指标: 开":"指标: 关"),this.bumpHud()}),document.getElementById("hudKeysGroup")?.addEventListener("click",t=>{const e=t.target.closest("button[data-key]");if(!e)return;const s=e.dataset.key;this.sendControl({t:"key",code:s}),this.bumpHud()}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),document.getElementById("castEdgeHandle")?.addEventListener("click",()=>this.setHudOpen(!this.hudOpen)),this.bindTouchControl(),this.unsubJson=this.opts.ws.onJson(t=>this.handleWsMessage(t)),this.unsubBin=this.opts.ws.onBinary(t=>{this.soundUnlocked&&this.pcmPlayer.pushInt16Interleaved(t)}),this.unsubState=this.opts.ws.onState(t=>{t&&this.joinIfReady()}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.setHudOpen(!1)}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(i,n)=>{if(!this.controlActive)return;const a=this.videoEl.getBoundingClientRect(),c=H(n.clientX,n.clientY,a,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!c.inside&&i==="down"||this.sendControl({t:"touch",action:i,x:c.x,y:c.y,id:n.pointerId||0})};t.addEventListener("pointerdown",i=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,t.setPointerCapture?.(i.pointerId),e("down",i)}),t.addEventListener("pointermove",i=>{if(!this.pointerDown)return;const n=performance.now();n-this.lastMoveSentTs<16||(this.lastMoveSentTs=n,e("move",i))});const s=i=>{this.pointerDown&&(this.pointerDown=!1,e("up",i))};t.addEventListener("pointerup",s),t.addEventListener("pointercancel",s),t.addEventListener("wheel",i=>{if(!this.controlActive)return;i.preventDefault();const n=this.videoEl.getBoundingClientRect(),a=H(i.clientX,i.clientY,n,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);a.inside&&this.sendControl({t:"wheel",dx:i.deltaX,dy:i.deltaY,x:a.x,y:a.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.soundUnlocked})}async handleWsMessage(t){const e=t.type;if(e==="status"){const s=t.info;s?.casting&&!this.pc?this.joinIfReady():s&&!s.casting&&this.closePeer();return}if(e==="rtc_offer"){const s=Number(t.sessionId||0),i=t.sdp;if(!i)return;await this.acceptOffer(s,i);return}if(e==="rtc_ice"){const s=Number(t.sessionId||0),i=t.candidate;this.pc&&s===this.activeSessionId&&i&&this.pc.addIceCandidate(i).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const s=new RTCPeerConnection({iceServers:[]});this.pc=s,s.ondatachannel=n=>{n.channel.label==="control"&&(this.dc=n.channel)},s.ontrack=n=>{const a=n.receiver;if(a){try{a.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in a&&(a.jitterBufferTarget=0)}catch{}}const c=n.streams&&n.streams[0]?n.streams[0]:new MediaStream([n.track]);this.videoEl.srcObject=c,this.videoEl.muted=!this.soundUnlocked,this.videoEl.disablePictureInPicture=!0,this.videoEl.play().catch(()=>{}),this.placeholderEl.style.display="none",this.setHudOpen(!1)},s.onicecandidate=n=>{n.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:n.candidate})},s.onconnectionstatechange=()=>{(s.connectionState==="disconnected"||s.connectionState==="failed"||s.connectionState==="closed")&&(this.placeholderEl.style.display="flex")},await s.setRemoteDescription(e);try{const n=RTCRtpReceiver.getCapabilities?.("video");if(n?.codecs?.length){const a=n.codecs.filter(d=>d.mimeType.toLowerCase()==="video/h264"),c=n.codecs.filter(d=>d.mimeType.toLowerCase()!=="video/h264");a.length>0&&s.getTransceivers().forEach(d=>{d.receiver?.track?.kind==="video"&&typeof d.setCodecPreferences=="function"&&d.setCodecPreferences([...a,...c])})}}catch{}const i=await s.createAnswer();await s.setLocalDescription(i),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:s.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.videoEl.srcObject=null,this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.hudEl.classList.toggle("dim",!t),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t&&(this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},5e3))}bumpHud(){this.setHudOpen(!0)}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let s="--",i="0/0";if(t){const d=(e-this.lastStatsTs)/1e3;d>.2&&t.totalVideoFrames>=this.lastFrames&&(s=((t.totalVideoFrames-this.lastFrames)/d).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,i=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const d=await this.pc.getStats(),r=new Map;let u=null;if(d.forEach(h=>{h.type==="codec"&&typeof h.mimeType=="string"?r.set(h.id,h.mimeType.replace(/^video\//i,"").toUpperCase()):h.type==="inbound-rtp"&&(h.kind==="video"||h.mediaType==="video")&&(u=h)}),u){const h=u.codecId;typeof h=="string"&&r.has(h)&&(this.activeCodec=r.get(h)||"");const v=Number(u.bytesReceived||0),m=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&m>.2&&v>=this.lastBytesReceived){const f=(v-this.lastBytesReceived)*8/(m*1e6);this.activeBitrateMbps=`${f.toFixed(1)}Mbps`}this.lastBytesReceived=v,this.lastBytesTs=e}}catch{}const n=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",a=this.dc?.readyState==="open"?"DC就绪":"WS反控",c=[this.activeCodec,n,`${s} FPS`,this.activeBitrateMbps,`丢帧 ${i}`,a].filter(Boolean);this.statsEl.textContent=c.join(" · ")}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}class O{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentPlayingPath="",this.opts=t,this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
    `,this.videoEl=document.getElementById("mediaPlayer"),this.nowTitleEl=document.getElementById("mediaNowTitle"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp()),document.getElementById("mediaFsBtn")?.addEventListener("click",()=>{this.videoEl.requestFullscreen?.().catch(()=>{})}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),this.videoEl.addEventListener("ended",()=>this.playRelative(1)),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await fetch("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机/Mac App 中添加本地影音文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认宿主服务在线</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn"+(e.id===this.activeRootId?" primary":""),s.textContent=`📁 ${e.name}`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await fetch(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}renderList(){const t=document.getElementById("mediaList");if(t.innerHTML="",this.items.length===0){t.innerHTML='<div class="media-item">当前目录为空</div>';return}for(const e of this.items){const s=document.createElement("div");s.className="media-item"+(e.path===this.currentPlayingPath?" active":"");const i=e.isDir?"📁":e.kind==="video"?"🎬":e.kind==="audio"?"🎵":"📄",n=e.isDir?"":U(e.size);s.innerHTML=`<span>${i} ${V(e.name)}</span><span style="color:#94a3b8;font-size:12px">${n}</span>`,s.onclick=()=>{e.isDir?(this.currentPath=e.path,this.loadList()):(e.kind==="video"||e.kind==="audio")&&this.playItem(e)},t.appendChild(s)}}playItem(t){this.currentPlayingPath=t.path;const e=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=`/api/media/stream?${e.toString()}`,this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:"CarCast 本地影音"})),this.renderList()}playRelative(t){const e=this.items.filter(n=>!n.isDir&&(n.kind==="video"||n.kind==="audio"));if(e.length===0)return;const s=e.findIndex(n=>n.path===this.currentPlayingPath),i=s<0?0:(s+t+e.length)%e.length;this.playItem(e[i])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}destroy(){this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function U(o){return o>=1024*1024*1024?(o/(1024*1024*1024)).toFixed(1)+" GB":o>=1024*1024?(o/(1024*1024)).toFixed(1)+" MB":o>=1024?Math.round(o/1024)+" KB":o+" B"}function V(o){return o.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const F={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function P(o){if(!o||typeof o!="object")return structuredClone(F);const t=Array.isArray(o.widgets)?o.widgets.filter(e=>!!(e&&typeof e.id=="string"&&typeof e.title=="string")).map((e,s)=>({id:e.id,type:e.type??"link",title:e.title,subtitle:e.subtitle??"",url:e.url,color:e.color||"#1e293b",enabled:e.enabled!==!1,order:typeof e.order=="number"?e.order:s})).sort((e,s)=>e.order-s.order):structuredClone(F.widgets);return{portalMode:o.portalMode==="custom_site"?"custom_site":"dashboard",theme:o.theme==="amoled"?"amoled":o.theme==="light"?"light":"dark",showClock:o.showClock!==!1,showStatusBar:o.showStatusBar!==!1,customSiteEntry:typeof o.customSiteEntry=="string"&&o.customSiteEntry.trim()?o.customSiteEntry.trim():"index.html",widgets:t}}function W(o){return[...o.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const x=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,q='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';class J{constructor(t){this.clockTimer=null,this.localTheme=null,this.opts=t,this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3)}render(){const t=this.opts.getConfig(),e=this.opts.getInfo(),s=this.opts.isWsConnected(),i=W(t),n=this.localTheme??t.theme;document.body.classList.toggle("amoled",n==="amoled"),document.body.classList.toggle("light",n==="light");const a=this.opts.container;a.innerHTML="";const c=document.createElement("div");c.className="cos-shell";const d=document.createElement("aside");d.className="cos-dock";const r=s?e?.casting?"dot live":"dot on":"dot";d.innerHTML=`
      <div class="dock-clock-wrap">
        ${t.showClock?`<div class="dock-clock" id="dockClock">${L()}</div>`:""}
        <div class="dock-pulse"><span class="${r}"></span><span>${e?.casting?"LIVE":s?"在线":"离线"}</span></div>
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
      <div class="dock-brand-badge">${x}</div>
    `,c.appendChild(d);const u=document.createElement("main");if(u.className="cos-main",t.showStatusBar){const l=document.createElement("div");l.className="cos-topbar";const C=e?`${e.deviceName} · ${e.casting?e.sourceName||"正在实时投屏":"CarCast 智联已就绪"}`:s?"CarCast 宿主机已连接":"正在搜索宿主机...",N=e?.ips?.[0]?`${e.ips[0]}:${e.port}`:window.location.host,j=n==="light"?"☀️ 凝光浅色":n==="amoled"?"🌑 纯黑 AMOLED":"🌙 光场深色";l.innerHTML=`
        <div class="cos-fluid-cloud ${e?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${x}</span>
          <div class="fluid-text-group">
            <span class="${r}"></span>
            <span>${p(C)}</span>
          </div>
          <span class="fluid-cta">${e?.casting?"立即观看 →":"打开投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${p(N)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${j}</button>
          <div class="cos-chip" id="topDateChip">${_()}</div>
        </div>
      `,u.appendChild(l)}const h=i.find(l=>l.type==="cast")||{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟硬解音画同步 · 独立副屏 / 主屏镜像 · 触摸反控",enabled:!0,order:0},v=i.find(l=>l.type==="media"),m=i.filter(l=>l.type!=="cast"&&l.type!=="media"),f=document.createElement("div");f.className="cos-cockpit-grid",f.appendChild(this.buildHeroStage(h,e,t.showClock));const b=document.createElement("div");if(b.className="cos-right-stack",v)b.appendChild(this.buildMediaHeroCard(v));else if(m.length>0){const l=m.shift();b.appendChild(this.buildMiniCard(l,e))}const w=document.createElement("div");w.className="cos-mini-grid";const B=m.length,R=B<=1?"1":B===2?"2":B<=4?"4":"many";if(w.setAttribute("data-layout",R),m.length===0){const l=document.createElement("div");l.className="cos-mini-card",l.innerHTML=`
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
      `,w.appendChild(l)}else for(const l of m)w.appendChild(this.buildMiniCard(l,e));b.appendChild(w),f.appendChild(b),u.appendChild(f),c.appendChild(u),a.appendChild(c),d.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),d.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),d.querySelector("#dockFsBtn")?.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen?.().catch(()=>{}):document.documentElement.requestFullscreen?.().catch(()=>{})}),u.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),u.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const l=["dark","light","amoled"],C=l[(l.indexOf(n)+1)%l.length];this.localTheme=C,this.render()})}buildHeroStage(t,e,s){const i=!!e?.casting,n=document.createElement("section");n.className="cos-hero-stage"+(i?" live":"");const a=i?`LIVE 投屏中 · ${e?.sourceName||"实时画面"}`:"待机就绪 · 60fps H.264 硬件管线",c=e?`${e.deviceName} · ${e.controlEnabled?"触摸反控已就绪":"反控待授权"}`:"请保持车机与手机处于同一热点或局域网";return n.innerHTML=`
      <div class="hero-top-row">
        <span class="cos-badge ${i?"live":""}">
          <span class="dot ${i?"live":"on"}"></span>
          <span>${p(a)}</span>
        </span>
        <div class="hero-specs">
          <span class="spec-pill">H.264 硬解</span>
          <span class="spec-pill">零缓冲反控</span>
        </div>
      </div>

      <div class="hero-center">
        <div class="hero-flux-clock-wrap">
          ${s?`<div class="hero-flux-time" id="heroFluxClock">${L()}</div>`:""}
          <div class="hero-flux-date" id="heroFluxDate">${z()}</div>
          <div class="hero-flux-host">${p(c)}</div>
        </div>
        <div class="hero-orb">
          <div class="hero-orb-ring r1"></div>
          <div class="hero-orb-ring r2"></div>
          <div class="hero-orb-core">${x}</div>
        </div>
      </div>

      <div class="hero-bottom-bar">
        <div>
          <div class="hero-title">${p(t.title)}</div>
          <div class="hero-sub">${p(t.subtitle||"低延迟音画同步 · 独立副屏 / 主屏镜像 · 触摸精准反控")}</div>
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
        <div class="card-title">${p(t.title)}</div>
        <div class="card-sub">${p(t.subtitle||"HTTP 206 范围流 · 手机与 Mac 本地高清影片、无损音乐秒开播放")}</div>
      </div>

      <div class="media-hero-foot">
        <div class="hero-specs">
          <span class="spec-pill">MP4 / MKV</span>
          <span class="spec-pill">无损音乐</span>
        </div>
        <span class="cos-soft-btn">打开影音库 →</span>
      </div>
    `,e.onclick=()=>this.opts.navigate("/media"),e}buildMiniCard(t,e){const s=document.createElement("div");s.className="cos-mini-card";let i="快捷应用",n=!1,a='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';t.type==="custom"&&(i=e?.customSiteConfigured?"已挂载站点":"本地 HTML",n=!!e?.customSiteConfigured,a='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>');const c=t.color||"#6b21d9",d=`background:linear-gradient(145deg,${p(c)}d8,${p(c)}68);border-color:rgba(255,255,255,0.28);`;return s.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle" style="${d}">${a}</div>
        <span class="card-tag ${n?"live":""}">${p(i)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="card-title">${p(t.title)}</div>
          <div class="card-sub">${p(t.subtitle||t.url||"")}</div>
        </div>
        <span class="mini-arrow">${q}</span>
      </div>
    `,s.onclick=()=>{if(t.type==="custom"){const r=this.opts.getConfig().customSiteEntry||"index.html";window.location.href=`/custom/${encodeURI(r)}`}else t.url&&(window.location.href=t.url)},s}updateClock(){const t=L(),e=document.getElementById("dockClock");e&&(e.textContent=t);const s=document.getElementById("heroFluxClock");s&&(s.textContent=t)}destroy(){this.clockTimer!==null&&(window.clearInterval(this.clockTimer),this.clockTimer=null)}}function L(){const o=new Date;return`${String(o.getHours()).padStart(2,"0")}:${String(o.getMinutes()).padStart(2,"0")}`}function _(){const o=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${o.getMonth()+1}月${o.getDate()}日 · ${t[o.getDay()]}`}function z(){const o=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${o.getMonth()+1}月${o.getDate()}日 · ${t[o.getDay()]}`}function p(o){return o.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class G{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const e=`${window.location.protocol==="https:"?"wss:":"ws:"}//${window.location.host}/ws`;try{const s=new WebSocket(e);s.binaryType="arraybuffer",this.ws=s,s.onopen=()=>{this.setConnected(!0)},s.onmessage=i=>{if(typeof i.data=="string")try{const n=JSON.parse(i.data);this.jsonListeners.forEach(a=>a(n))}catch{}else i.data instanceof ArrayBuffer&&this.binaryListeners.forEach(n=>n(i.data))},s.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}const S=document.getElementById("app"),k=new G;let I=structuredClone(F),E=null,y=null,g=$(window.location.pathname);function $(o){return o.startsWith("/cast")?"/cast":o.startsWith("/media")?"/media":"/portal"}function T(o){const t=$(o);window.location.pathname!==t&&window.history.pushState({},"",t),g=t,M()}function M(){y?.destroy(),y=null,g==="/cast"?y=new D({container:S,ws:k,getInfo:()=>E,navigate:T}):g==="/media"?y=new O({container:S,navigate:T}):y=new J({container:S,getConfig:()=>I,getInfo:()=>E,isWsConnected:()=>k.isConnected(),navigate:T})}async function K(){try{const[o,t]=await Promise.all([fetch("/api/info"),fetch("/api/config")]);o.ok&&(E=await o.json()),t.ok&&(I=P(await t.json()))}catch{}k.onJson(o=>{o.type==="status"&&o.info?(E=o.info,g==="/portal"&&y?.render?.()):o.type==="config_updated"&&o.config&&(I=P(o.config),g==="/portal"&&y?.render?.())}),k.onState(()=>{g==="/portal"&&y?.render?.()}),window.addEventListener("popstate",()=>{g=$(window.location.pathname),M()}),k.connect(),M()}K();
