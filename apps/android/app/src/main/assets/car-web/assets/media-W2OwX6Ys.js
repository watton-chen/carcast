import{j as n,r as B,o as T,t as k,s as u,a as v,b as L,i as I}from"./index-qCQ8evaE.js";const E="jycast_media_pos_v1",m=[1,1.25,1.5,2];class S{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentItem=null,this.speedIdx=0,this.singleLoop=!1,this.lastSavedAt=0,this.sidebarCollapsed=!1,this.gestureFlashTimer=null,this.lastTapTs=0,this.lastTapZone=null,this.singleTapTimer=null,this.unsubFs=null,this.unsubDockDrag=null,this.handleKeyDownBound=e=>{const s=e.target?.tagName;s==="INPUT"||s==="TEXTAREA"||this.currentItem&&(e.code==="Space"?(e.preventDefault(),this.togglePlayPauseWithFlash()):e.code==="ArrowLeft"?(e.preventDefault(),this.seekRelative(-10,"left")):e.code==="ArrowRight"&&(e.preventDefault(),this.seekRelative(10,"right")))},this.opts=t,this.filter=t.initialFilter??"all",this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
      <div class="cos-shell">
        <aside class="cos-dock" id="mediaDock">
          <button class="dock-brand-badge" id="mediaBrandHomeBtn" title="返回桌面">
            <svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none"><path d="M352 308 Q512 214 672 308" stroke="#fff" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M424 374 Q512 318 600 374" stroke="#fff" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M216 446 L434 446 L512 586 L590 446 L808 446 L732 544 L626 544 L512 746 L398 544 L292 544 Z" fill="#fff"/><circle cx="512" cy="456" r="28" fill="#fff"/></svg>
          </button>
          <span class="dock-sep" aria-hidden="true"></span>
          <div class="dock-nav">
            <button class="dock-icon-btn" id="mediaBackBtn" title="返回桌面">
              ${n("portal",21,"dock-icon-svg")}
              <span class="dock-icon-label">桌面</span>
            </button>
            <button class="dock-icon-btn" id="mediaUpBtn" title="上级目录">
              ${n("chevronUp",21,"dock-icon-svg")}
              <span class="dock-icon-label">上级</span>
            </button>
            <button class="dock-icon-btn" id="mediaFsBtn" title="全屏播放">
              ${n("fullscreen",21,"dock-icon-svg")}
              <span class="dock-icon-label">全屏</span>
            </button>
          </div>
          <span class="dock-sep" aria-hidden="true"></span>
          <div class="dock-clock-wrap">
            <div class="dock-pulse"><span class="dot on"></span><span>影音</span></div>
          </div>
        </aside>
        <main class="cos-main">
          <div class="cos-topbar">
            <div class="cos-fluid-cloud" style="cursor:default;">
              <div class="fluid-text-group" style="padding-left:4px;">
                <span class="dot on"></span>
                <span>本地影音</span>
              </div>
            </div>
            <div class="cos-top-right">
              <button class="stage-sub-pill" id="mediaToggleSidebarBtn" type="button" title="收起或展开片单">收起片单</button>
              <div class="media-filter-pills" id="mediaFilterPills">
                <button class="stage-sub-pill ${this.filter==="all"?"active":""}" data-mfilter="all">全部</button>
                <button class="stage-sub-pill ${this.filter==="video"?"active":""}" data-mfilter="video">${n("film",15)}<span>电影</span></button>
                <button class="stage-sub-pill ${this.filter==="audio"?"active":""}" data-mfilter="audio">${n("music",15)}<span>音乐</span></button>
              </div>
            </div>
          </div>
          <div class="media-body" id="mediaBody">
            <div class="media-sidebar">
              <div class="media-roots" id="mediaRoots"></div>
              <div class="media-list" id="mediaList"></div>
            </div>
            <div class="media-player-pane">
              <div class="media-stage-box">
                <video id="mediaPlayer" controls playsinline></video>
                <div class="media-empty-stage" id="mediaEmptyStage">
                  <div class="media-empty-halo" aria-hidden="true">${n("film",34)}</div>
                  <div class="media-empty-title">极越影院 · 原画直放</div>
                  <div class="media-empty-sub">选择影片或无损音乐，双击左右快退 / 快进 10 秒</div>
                </div>
                <div class="media-gesture-layer" id="mediaGestureLayer" aria-hidden="true"></div>
                <div class="media-gesture-flash" id="mediaGestureFlash" aria-hidden="true"></div>
                <div class="media-audio-stage" id="mediaAudioStage" style="display:none;">
                  <div class="media-disc" id="mediaDisc">
                    <div class="media-disc-core">${n("music",34)}</div>
                  </div>
                  <div class="media-audio-title" id="mediaAudioTitle">无损音乐台</div>
                  <div class="media-audio-meta" id="mediaAudioMeta">本地局域网无损原声直出</div>
                </div>
              </div>
              <div class="media-now-bar">
                <span class="media-now-title" id="mediaNowTitle">请选择左侧电影或无损音乐</span>
                <div class="media-controls-bar">
                  <button class="btn jy-btn-inline" id="mediaSeekBackBtn" title="快退 15 秒">${n("rewind",16)}<span>15s</span></button>
                  <button class="btn jy-btn-inline" id="mediaPrevBtn" title="上一曲">${n("prev",18)}</button>
                  <button class="btn primary jy-btn-inline" id="mediaPlayToggleBtn" title="播放/暂停">${n("playPause",18)}</button>
                  <button class="btn jy-btn-inline" id="mediaNextBtn" title="下一曲">${n("next",18)}</button>
                  <button class="btn jy-btn-inline" id="mediaSeekFwdBtn" title="快进 15 秒"><span>15s</span>${n("forward",16)}</button>
                  <button class="btn" id="mediaSpeedBtn" title="切换倍速">1.0x</button>
                  <button class="btn jy-btn-inline" id="mediaLoopBtn" title="切换循环模式">${n("repeatAll",16)}<span>连播</span></button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    `,this.videoEl=document.getElementById("mediaPlayer"),this.audioStageEl=document.getElementById("mediaAudioStage"),this.audioTitleEl=document.getElementById("mediaAudioTitle"),this.audioMetaEl=document.getElementById("mediaAudioMeta"),this.audioDiscEl=document.getElementById("mediaDisc"),this.nowTitleEl=document.getElementById("mediaNowTitle"),this.playToggleBtn=document.getElementById("mediaPlayToggleBtn"),this.speedBtn=document.getElementById("mediaSpeedBtn"),this.loopBtn=document.getElementById("mediaLoopBtn"),this.sidebarToggleBtn=document.getElementById("mediaToggleSidebarBtn"),this.mediaBodyEl=document.getElementById("mediaBody"),this.gestureFlashEl=document.getElementById("mediaGestureFlash"),this.sidebarToggleBtn.addEventListener("click",()=>{this.sidebarCollapsed=!this.sidebarCollapsed,this.mediaBodyEl.classList.toggle("sidebar-collapsed",this.sidebarCollapsed),this.sidebarToggleBtn.textContent=this.sidebarCollapsed?"展开片单":"收起片单",this.sidebarToggleBtn.classList.toggle("active",this.sidebarCollapsed)});const t=document.getElementById("mediaGestureLayer");t?.addEventListener("click",i=>{if(!this.currentItem||this.currentItem.kind!=="video")return;const d=t.getBoundingClientRect();if(d.width<=0)return;const r=(i.clientX-d.left)/d.width,l=r<.34?"left":r>.66?"right":"center",c=performance.now();if(l!=="center"&&this.lastTapZone===l&&c-this.lastTapTs<340){this.singleTapTimer!==null&&(window.clearTimeout(this.singleTapTimer),this.singleTapTimer=null),this.lastTapTs=0,this.lastTapZone=null,this.seekRelative(l==="left"?-10:10,l);return}this.lastTapTs=c,this.lastTapZone=l,this.singleTapTimer!==null&&window.clearTimeout(this.singleTapTimer),this.singleTapTimer=window.setTimeout(()=>{this.singleTapTimer=null,this.togglePlayPauseWithFlash()},l==="center"?40:260)}),window.addEventListener("keydown",this.handleKeyDownBound),document.getElementById("mediaBrandHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal"));const e=document.getElementById("mediaDock");e&&(this.unsubDockDrag=B(e)),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp());const s=document.getElementById("mediaFsBtn"),a=()=>{if(!s)return;const i=I();s.classList.toggle("active",i);const d=s.querySelector(".dock-icon-label");d&&(d.textContent=i?"退出":"全屏")};this.unsubFs=T(a),a(),s?.addEventListener("click",()=>{const i=this.currentItem?.kind==="video"?this.videoEl:document.documentElement;k(i).then(a)}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),document.getElementById("mediaSeekBackBtn")?.addEventListener("click",()=>{this.seekRelative(-15,"left")}),document.getElementById("mediaSeekFwdBtn")?.addEventListener("click",()=>{this.seekRelative(15,"right")}),this.playToggleBtn.addEventListener("click",()=>{this.togglePlayPauseWithFlash()}),this.speedBtn.addEventListener("click",()=>{this.speedIdx=(this.speedIdx+1)%m.length;const i=m[this.speedIdx];this.videoEl.playbackRate=i;const d=`${i.toFixed(i%1===0?1:2)}x`;this.speedBtn.textContent=d,u(`播放倍速：${d}`,"info",1600)}),this.loopBtn.addEventListener("click",()=>{this.singleLoop=!this.singleLoop,this.videoEl.loop=this.singleLoop,this.loopBtn.innerHTML=this.singleLoop?`${n("repeatOne",16)}<span>单曲</span>`:`${n("repeatAll",16)}<span>连播</span>`,u(this.singleLoop?"已切换为单曲循环":"已切换为列表连播","info",1600)}),document.querySelectorAll("[data-mfilter]").forEach(i=>{i.addEventListener("click",()=>{const d=i.dataset.mfilter;d&&(this.filter=d,document.querySelectorAll("[data-mfilter]").forEach(r=>r.classList.toggle("active",r.dataset.mfilter===d)),this.renderList())})}),this.videoEl.addEventListener("play",()=>{this.playToggleBtn.innerHTML=n("pause",18),this.audioDiscEl.classList.add("spinning")}),this.videoEl.addEventListener("pause",()=>{this.playToggleBtn.innerHTML=n("play",18),this.audioDiscEl.classList.remove("spinning"),this.saveCurrentProgress(!0)}),this.videoEl.addEventListener("timeupdate",()=>this.saveCurrentProgress(!1)),this.videoEl.addEventListener("ended",()=>{this.clearCurrentProgress(),this.singleLoop||this.playRelative(1)}),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await v("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机 JY Cast 的「座舱 → 本地影音库」添加电影或音乐文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认手机端 JY Cast 服务已开启</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn jy-btn-inline"+(e.id===this.activeRootId?" primary":""),s.innerHTML=`${n("folder",15)}<span>${p(e.name)}</span>`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await v(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}getVisibleItems(){return this.filter==="all"?this.items:this.items.filter(t=>t.isDir||t.kind===this.filter)}renderList(){const t=document.getElementById("mediaList");t.innerHTML="";const e=this.getVisibleItems();if(e.length===0){t.innerHTML='<div class="media-item">当前目录暂无匹配文件，可切换上方筛选或进入子文件夹</div>';return}const s=h();for(const a of e){const i=document.createElement("div"),d=this.currentItem?.path===a.path;i.className="media-item"+(d?" active":"");const r=a.isDir?n("folder",16):a.kind==="video"?n("film",16):a.kind==="audio"?n("music",16):n("code",16),l=s[this.progressKeyFor(a.path)],c=!a.isDir&&l&&l>10?` · 续播 ${f(l)}`:"",b=a.isDir?"":y(a.size)+c;i.innerHTML=`<span class="media-row-name">${r}<span>${p(a.name)}</span></span><span class="media-row-meta">${p(b)}</span>`,i.onclick=()=>{a.isDir?(this.currentPath=a.path,this.loadList()):(a.kind==="video"||a.kind==="audio")&&this.playItem(a)},t.appendChild(i)}}playItem(t){this.saveCurrentProgress(!0),this.currentItem=t;const e=document.getElementById("mediaEmptyStage");e&&(e.style.display="none");const s=t.kind==="audio";if(this.audioStageEl.style.display=s?"flex":"none",s){const d=t.name.includes(".")?t.name.split(".").pop().toUpperCase():"AUDIO";this.audioTitleEl.textContent=t.name.replace(/\.[^.]+$/,""),this.audioMetaEl.textContent=`${d} · ${y(t.size)} · 本地无损直出`}const a=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=L(`/api/media/stream?${a.toString()}`),this.videoEl.playbackRate=m[this.speedIdx],this.videoEl.loop=this.singleLoop;const i=h()[this.progressKeyFor(t.path)];if(i&&i>8&&t.kind==="video"){const d=()=>{Number.isFinite(this.videoEl.duration)&&i<this.videoEl.duration-10&&(this.videoEl.currentTime=i,u(`已从 ${f(i)} 断点续播`,"success",2200)),this.videoEl.removeEventListener("loadedmetadata",d)};this.videoEl.addEventListener("loadedmetadata",d)}this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:s?"JY Cast 无损音乐台":"JY Cast 本地车机影院"})),this.renderList()}playRelative(t){const e=this.getVisibleItems().filter(i=>!i.isDir&&(i.kind==="video"||i.kind==="audio"));if(e.length===0)return;const s=e.findIndex(i=>i.path===this.currentItem?.path),a=s<0?0:(s+t+e.length)%e.length;this.playItem(e[a])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}progressKeyFor(t){return`${this.activeRootId}:${t}`}saveCurrentProgress(t){if(!this.currentItem||this.currentItem.kind!=="video")return;const e=performance.now();if(!t&&e-this.lastSavedAt<3e3)return;const s=this.videoEl.currentTime||0,a=this.videoEl.duration||0;if(s<8||a>0&&s/a>.96)return;this.lastSavedAt=e;const i=h();i[this.progressKeyFor(this.currentItem.path)]=Math.floor(s),g(i)}clearCurrentProgress(){if(!this.currentItem)return;const t=h();delete t[this.progressKeyFor(this.currentItem.path)],g(t)}togglePlayPauseWithFlash(){this.videoEl.paused?(this.videoEl.play().catch(()=>{}),this.flashGesture("继续播放","center")):(this.videoEl.pause(),this.flashGesture("已暂停","center"))}seekRelative(t,e){const s=Number.isFinite(this.videoEl.duration)?this.videoEl.duration:1/0,a=Math.max(0,Math.min(s,(this.videoEl.currentTime||0)+t));this.videoEl.currentTime=a,this.flashGesture(t>0?`+${t}s`:`${t}s`,e)}flashGesture(t,e){this.gestureFlashEl&&(this.gestureFlashEl.textContent=t,this.gestureFlashEl.dataset.pos=e,this.gestureFlashEl.classList.add("show"),this.gestureFlashTimer!==null&&window.clearTimeout(this.gestureFlashTimer),this.gestureFlashTimer=window.setTimeout(()=>{this.gestureFlashEl.classList.remove("show"),this.gestureFlashTimer=null},680))}destroy(){window.removeEventListener("keydown",this.handleKeyDownBound),this.gestureFlashTimer!==null&&window.clearTimeout(this.gestureFlashTimer),this.singleTapTimer!==null&&window.clearTimeout(this.singleTapTimer),this.saveCurrentProgress(!0),this.unsubDockDrag?.(),this.unsubDockDrag=null,this.unsubFs?.(),this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function h(){try{const o=localStorage.getItem(E);if(o)return JSON.parse(o)}catch{}return{}}function g(o){try{const t=Object.entries(o).slice(-60);localStorage.setItem(E,JSON.stringify(Object.fromEntries(t)))}catch{}}function f(o){const t=Math.floor(o/60),e=Math.floor(o%60);return`${t}:${String(e).padStart(2,"0")}`}function y(o){return o>=1024*1024*1024?(o/(1024*1024*1024)).toFixed(1)+" GB":o>=1024*1024?(o/(1024*1024)).toFixed(1)+" MB":o>=1024?Math.round(o/1024)+" KB":o+" B"}function p(o){return o.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}export{S as MediaView};
