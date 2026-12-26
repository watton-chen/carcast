import{j as n,p as y,o as b,t as k,a as m,b as B,i as L}from"./index-DsHAgOrv.js";const v="jycast_media_pos_v1",c=[1,1.25,1.5,2];class x{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentItem=null,this.speedIdx=0,this.singleLoop=!1,this.lastSavedAt=0,this.unsubFs=null,this.unsubDockDrag=null,this.opts=t,this.filter=t.initialFilter??"all",this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
              <div class="media-filter-pills" id="mediaFilterPills">
                <button class="stage-sub-pill ${this.filter==="all"?"active":""}" data-mfilter="all">全部</button>
                <button class="stage-sub-pill ${this.filter==="video"?"active":""}" data-mfilter="video">${n("film",15)}<span>电影</span></button>
                <button class="stage-sub-pill ${this.filter==="audio"?"active":""}" data-mfilter="audio">${n("music",15)}<span>音乐</span></button>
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
    `,this.videoEl=document.getElementById("mediaPlayer"),this.audioStageEl=document.getElementById("mediaAudioStage"),this.audioTitleEl=document.getElementById("mediaAudioTitle"),this.audioMetaEl=document.getElementById("mediaAudioMeta"),this.audioDiscEl=document.getElementById("mediaDisc"),this.nowTitleEl=document.getElementById("mediaNowTitle"),this.playToggleBtn=document.getElementById("mediaPlayToggleBtn"),this.speedBtn=document.getElementById("mediaSpeedBtn"),this.loopBtn=document.getElementById("mediaLoopBtn"),document.getElementById("mediaBrandHomeBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal"));const t=document.getElementById("mediaDock");t&&(this.unsubDockDrag=y(t)),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp());const i=document.getElementById("mediaFsBtn"),a=()=>{if(!i)return;const e=L();i.classList.toggle("active",e);const s=i.querySelector(".dock-icon-label");s&&(s.textContent=e?"退出":"全屏")};this.unsubFs=b(a),a(),i?.addEventListener("click",()=>{const e=this.currentItem?.kind==="video"?this.videoEl:document.documentElement;k(e).then(a)}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),document.getElementById("mediaSeekBackBtn")?.addEventListener("click",()=>{this.videoEl.currentTime=Math.max(0,(this.videoEl.currentTime||0)-15)}),document.getElementById("mediaSeekFwdBtn")?.addEventListener("click",()=>{const e=Number.isFinite(this.videoEl.duration)?this.videoEl.duration:1/0;this.videoEl.currentTime=Math.min(e,(this.videoEl.currentTime||0)+15)}),this.playToggleBtn.addEventListener("click",()=>{this.videoEl.paused?this.videoEl.play().catch(()=>{}):this.videoEl.pause()}),this.speedBtn.addEventListener("click",()=>{this.speedIdx=(this.speedIdx+1)%c.length;const e=c[this.speedIdx];this.videoEl.playbackRate=e,this.speedBtn.textContent=`${e.toFixed(e%1===0?1:2)}x`}),this.loopBtn.addEventListener("click",()=>{this.singleLoop=!this.singleLoop,this.videoEl.loop=this.singleLoop,this.loopBtn.innerHTML=this.singleLoop?`${n("repeatOne",16)}<span>单曲</span>`:`${n("repeatAll",16)}<span>连播</span>`}),document.querySelectorAll("[data-mfilter]").forEach(e=>{e.addEventListener("click",()=>{const s=e.dataset.mfilter;s&&(this.filter=s,document.querySelectorAll("[data-mfilter]").forEach(d=>d.classList.toggle("active",d.dataset.mfilter===s)),this.renderList())})}),this.videoEl.addEventListener("play",()=>{this.playToggleBtn.innerHTML=n("pause",18),this.audioDiscEl.classList.add("spinning")}),this.videoEl.addEventListener("pause",()=>{this.playToggleBtn.innerHTML=n("play",18),this.audioDiscEl.classList.remove("spinning"),this.saveCurrentProgress(!0)}),this.videoEl.addEventListener("timeupdate",()=>this.saveCurrentProgress(!1)),this.videoEl.addEventListener("ended",()=>{this.clearCurrentProgress(),this.singleLoop||this.playRelative(1)}),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await m("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机 JY Cast 的「座舱 → 本地影音库」添加电影或音乐文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认手机端 JY Cast 服务已开启</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const i of this.roots){const a=document.createElement("button");a.className="btn jy-btn-inline"+(i.id===this.activeRootId?" primary":""),a.innerHTML=`${n("folder",15)}<span>${h(i.name)}</span>`,a.onclick=()=>{this.activeRootId=i.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(a)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),a=await(await m(`/api/media/list?${t.toString()}`)).json();this.items=a.items||[],this.renderList()}getVisibleItems(){return this.filter==="all"?this.items:this.items.filter(t=>t.isDir||t.kind===this.filter)}renderList(){const t=document.getElementById("mediaList");t.innerHTML="";const i=this.getVisibleItems();if(i.length===0){t.innerHTML='<div class="media-item">当前目录暂无匹配文件，可切换上方筛选或进入子文件夹</div>';return}const a=l();for(const e of i){const s=document.createElement("div"),d=this.currentItem?.path===e.path;s.className="media-item"+(d?" active":"");const g=e.isDir?n("folder",16):e.kind==="video"?n("film",16):e.kind==="audio"?n("music",16):n("code",16),r=a[this.progressKeyFor(e.path)],E=!e.isDir&&r&&r>10?` · 续播 ${I(r)}`:"",f=e.isDir?"":p(e.size)+E;s.innerHTML=`<span class="media-row-name">${g}<span>${h(e.name)}</span></span><span class="media-row-meta">${h(f)}</span>`,s.onclick=()=>{e.isDir?(this.currentPath=e.path,this.loadList()):(e.kind==="video"||e.kind==="audio")&&this.playItem(e)},t.appendChild(s)}}playItem(t){this.saveCurrentProgress(!0),this.currentItem=t;const i=t.kind==="audio";if(this.audioStageEl.style.display=i?"flex":"none",i){const s=t.name.includes(".")?t.name.split(".").pop().toUpperCase():"AUDIO";this.audioTitleEl.textContent=t.name.replace(/\.[^.]+$/,""),this.audioMetaEl.textContent=`${s} · ${p(t.size)} · 本地无损直出`}const a=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=B(`/api/media/stream?${a.toString()}`),this.videoEl.playbackRate=c[this.speedIdx],this.videoEl.loop=this.singleLoop;const e=l()[this.progressKeyFor(t.path)];if(e&&e>8&&t.kind==="video"){const s=()=>{Number.isFinite(this.videoEl.duration)&&e<this.videoEl.duration-10&&(this.videoEl.currentTime=e),this.videoEl.removeEventListener("loadedmetadata",s)};this.videoEl.addEventListener("loadedmetadata",s)}this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:i?"JY Cast 无损音乐台":"JY Cast 本地车机影院"})),this.renderList()}playRelative(t){const i=this.getVisibleItems().filter(s=>!s.isDir&&(s.kind==="video"||s.kind==="audio"));if(i.length===0)return;const a=i.findIndex(s=>s.path===this.currentItem?.path),e=a<0?0:(a+t+i.length)%i.length;this.playItem(i[e])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}progressKeyFor(t){return`${this.activeRootId}:${t}`}saveCurrentProgress(t){if(!this.currentItem||this.currentItem.kind!=="video")return;const i=performance.now();if(!t&&i-this.lastSavedAt<3e3)return;const a=this.videoEl.currentTime||0,e=this.videoEl.duration||0;if(a<8||e>0&&a/e>.96)return;this.lastSavedAt=i;const s=l();s[this.progressKeyFor(this.currentItem.path)]=Math.floor(a),u(s)}clearCurrentProgress(){if(!this.currentItem)return;const t=l();delete t[this.progressKeyFor(this.currentItem.path)],u(t)}destroy(){this.saveCurrentProgress(!0),this.unsubDockDrag?.(),this.unsubDockDrag=null,this.unsubFs?.(),this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function l(){try{const o=localStorage.getItem(v);if(o)return JSON.parse(o)}catch{}return{}}function u(o){try{const t=Object.entries(o).slice(-60);localStorage.setItem(v,JSON.stringify(Object.fromEntries(t)))}catch{}}function I(o){const t=Math.floor(o/60),i=Math.floor(o%60);return`${t}:${String(i).padStart(2,"0")}`}function p(o){return o>=1024*1024*1024?(o/(1024*1024*1024)).toFixed(1)+" GB":o>=1024*1024?(o/(1024*1024)).toFixed(1)+" MB":o>=1024?Math.round(o/1024)+" KB":o+" B"}function h(o){return o.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}export{x as MediaView};
