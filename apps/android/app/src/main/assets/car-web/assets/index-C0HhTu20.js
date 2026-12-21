(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))s(i);new MutationObserver(i=>{for(const n of i)if(n.type==="childList")for(const o of n.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&s(o)}).observe(document,{childList:!0,subtree:!0});function e(i){const n={};return i.integrity&&(n.integrity=i.integrity),i.referrerPolicy&&(n.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?n.credentials="include":i.crossOrigin==="anonymous"?n.credentials="omit":n.credentials="same-origin",n}function s(i){if(i.ep)return;i.ep=!0;const n=e(i);fetch(i.href,n)}})();const mt=[{id:"soda_music",title:"汽水音乐",subtitle:"优先直连车载版 · 支持官网下载车载 APK",url:"https://music.douyin.com/qishui",icon:"soda",color:"#00c896",tag:"着重支持",embeddable:!1,isSoda:!0},{id:"netease_web",title:"网易云音乐网页版",subtitle:"music.163.com · 底部完整播控条 · 支持内嵌",url:"https://music.163.com/",icon:"music",color:"#e11d48",tag:"网页直放",embeddable:!0},{id:"qqmusic_web",title:"QQ音乐网页版",subtitle:"y.qq.com · 歌单与新歌 · 扫码同步曲库",url:"https://y.qq.com/",icon:"musicWave",color:"#16a34a",tag:"网页直放",embeddable:!0},{id:"apple_music_web",title:"Apple Music 网页版",subtitle:"music.apple.com · Apple ID 资料库与电台",url:"https://music.apple.com/cn/new",icon:"musicDouble",color:"#fa243c",tag:"网页直放",embeddable:!1},{id:"kugou_web",title:"酷狗音乐网页版",subtitle:"www.kugou.com · 浏览器全屏打开",url:"https://www.kugou.com/",icon:"headphones",color:"#0284c7",tag:"网页版",embeddable:!1},{id:"ximalaya_web",title:"喜马拉雅网页版",subtitle:"www.ximalaya.com · 听书播客广播",url:"https://www.ximalaya.com/",icon:"radio",color:"#ea580c",tag:"听书电台",embeddable:!1}],Le="jycast_pinned_apps_v1",Ae="jycast_launch_mode_v1",Ie="jycast_nav_shortcuts_v1";function $e(){try{const a=localStorage.getItem(Le);if(a){const t=JSON.parse(a);if(Array.isArray(t))return new Set(t.filter(e=>typeof e=="string"))}}catch{}return new Set}function De(a){try{localStorage.setItem(Le,JSON.stringify(Array.from(a)))}catch{}}function es(){try{const a=localStorage.getItem(Ae);if(a==="auto"||a==="fullscreen"||a==="freeform")return a}catch{}return"fullscreen"}function ss(a){try{localStorage.setItem(Ae,a)}catch{}}function is(){try{const a=localStorage.getItem(Ie);if(a){const t=JSON.parse(a);return{home:typeof t.home=="string"?t.home.trim():"",work:typeof t.work=="string"?t.work.trim():"",provider:t.provider==="amap"||t.provider==="baidu"?t.provider:"auto"}}}catch{}return{home:"",work:"",provider:"auto"}}function as(a){try{localStorage.setItem(Ie,JSON.stringify(a))}catch{}}function Rt(a,t,e,s){const i=e.trim().toLowerCase();let n=a.filter(o=>!!o.carEdition);return i?n=n.filter(o=>o.label.toLowerCase().includes(i)||o.packageName.toLowerCase().includes(i)):t!=="car"&&t!=="all"&&(n=n.filter(o=>o.category===t)),n.sort((o,r)=>{const l=s.has(o.packageName)?0:1,c=s.has(r.packageName)?0:1;if(l!==c)return l-c;const d=o.packageName==="com.luna.music.car"?0:1,p=r.packageName==="com.luna.music.car"?0:1;return d!==p?d-p:0})}function Re(a){const t=new Map;let e=null;try{const s=a();if(s){const i="__jycast_storage_probe__";s.setItem(i,"1"),s.removeItem(i),e=s}}catch{e=null}return{get isMemoryFallback(){return e===null},getItem(s){if(e)try{return e.getItem(s)}catch{}return t.has(s)?t.get(s):null},setItem(s,i){if(e)try{e.setItem(s,i);return}catch{}t.set(s,String(i))},removeItem(s){if(e)try{e.removeItem(s);return}catch{}t.delete(s)}}}const F=Re(()=>typeof window<"u"?window.localStorage:void 0),Ft=Re(()=>typeof window<"u"?window.sessionStorage:void 0),Ot="carcast_session_pin_v1",Fe="1.11.0";function ns(){try{const a=new URL(window.location.href),t=a.searchParams.get("pin")?.trim();if(t)return Oe(t),a.searchParams.delete("pin"),window.history.replaceState({},"",a.pathname+a.search+a.hash),t}catch{}return Zt()}function Zt(){const a=Ft.getItem(Ot)?.trim();return a||null}function Oe(a){a&&a.trim()?Ft.setItem(Ot,a.trim()):Ft.removeItem(Ot)}function H(a){const t=Zt();if(!t)return a;const e=a.includes("?")?"&":"?";return`${a}${e}pin=${encodeURIComponent(t)}`}function B(a,t={}){const e=Zt(),s=new Headers(t.headers||{});return e&&s.set("X-CarCast-Pin",e),fetch(a,{...t,headers:s})}const os=4500,ls=1e4,rs=5e3,le=[1500,3e3,5e3];class cs{constructor(){this.lastPackets=0,this.lastPacketAtMs=null,this.lastDecoded=0,this.lastDecodedAtMs=null,this.waitStartedAtMs=null,this.idrRequestedAtMs=null,this.compatSuggested=!1,this.stableSinceMs=null,this.reconnectAttempt=0}reset(){this.lastPackets=0,this.lastPacketAtMs=null,this.lastDecoded=0,this.lastDecodedAtMs=null,this.waitStartedAtMs=null,this.idrRequestedAtMs=null,this.compatSuggested=!1,this.stableSinceMs=null}nextReconnectDelayMs(){const t=Math.min(this.reconnectAttempt,le.length-1);return this.reconnectAttempt+=1,le[t]}getReconnectAttempt(){return this.reconnectAttempt}evaluate(t){const{nowMs:e}=t;if(!t.casting)return this.reset(),{status:"idle",action:"none",headline:"等待手机开始投屏",detail:"请在手机 JY Cast 中开始投屏，或返回座舱主屏使用音乐与本地影院"};if(!t.wsConnected)return this.stableSinceMs=null,{status:"disconnected",action:"none",headline:"正在恢复与手机的连接",detail:"请检查手机热点或局域网连接，网络恢复后将自动续接画面"};if(!t.pageVisible)return this.waitStartedAtMs=null,this.idrRequestedAtMs=null,{status:"idle",action:"none",headline:"页面在后台",detail:"切回前台后将自动恢复实时画面"};t.packetsReceived>this.lastPackets&&(this.lastPackets=t.packetsReceived,this.lastPacketAtMs=e),t.framesDecoded>this.lastDecoded&&(this.lastDecoded=t.framesDecoded,this.lastDecodedAtMs=e);const s=t.lastPresentedAtMs!==null&&e-t.lastPresentedAtMs<2e3,i=this.lastDecodedAtMs!==null&&e-this.lastDecodedAtMs<2e3,n=t.lastPresentedAtMs!==null&&this.lastPacketAtMs!==null&&e-this.lastPacketAtMs>=1500&&this.lastPacketAtMs<=t.lastPresentedAtMs;if(t.videoReadyState>=2&&!t.videoPaused&&(s||i||n))return this.waitStartedAtMs=null,this.idrRequestedAtMs=null,this.compatSuggested=!1,this.stableSinceMs===null?this.stableSinceMs=e:e-this.stableSinceMs>=rs&&(this.reconnectAttempt=0),{status:"ready",action:"none",headline:"画面已连接",detail:"60fps 硬件直出中"};if(this.stableSinceMs=null,t.autoplayBlocked)return{status:"autoplay_blocked",action:"none",headline:"需要确认播放画面",detail:"车机浏览器限制了自动播放，请点击「立即播放画面」继续"};this.waitStartedAtMs===null&&(this.waitStartedAtMs=e);const r=e-this.waitStartedAtMs,l=this.lastPackets>0||this.lastPacketAtMs!==null;if(r>=ls){const c=this.compatSuggested?"none":"suggest_compat";return this.compatSuggested=!0,{status:"suggest_compat",action:c,headline:l?"车机解码器长时间未出画":"长时间未收到手机视频流",detail:l?"已收到手机视频包，但当前车机浏览器内核 H.264 硬解异常，建议一键切换「兼容模式」保证正常显示":"请检查手机与车机是否在同一热点，或切换「兼容模式」绕过 WebRTC 限制"}}if(r>=os){const c=this.idrRequestedAtMs===null;return c&&(this.idrRequestedAtMs=e),{status:"recovering_idr",action:c?"request_idr":"none",headline:"正在自动刷新关键帧恢复画面",detail:l?"已收到视频数据，正在向手机请求全新 IDR 关键帧…":"正在重新向手机请求画面同步，请稍候…"}}return{status:l?"waiting_decode":"waiting_packets",action:"none",headline:l?"正在等待车机硬解首帧":"正在建立 60fps 投屏连接",detail:l?"手机画面已送达，等待车机浏览器完成首帧硬解显示…":"正在通过局域网 WebRTC 握手接收手机画面…"}}}function re(a,t,e,s,i,n="contain"){if(e.width<=0||e.height<=0||s<=0||i<=0)return{x:0,y:0,inside:!1};const o=e.width/e.height,r=s/i;let l,c;n==="contain"?r>o?(l=e.width,c=e.width/r):(c=e.height,l=e.height*r):r>o?(c=e.height,l=e.height*r):(l=e.width,c=e.width/r);const d=e.left+(e.width-l)/2,p=e.top+(e.height-c)/2,h=(a-d)/l,u=(t-p)/c,y=h>=0&&h<=1&&u>=0&&u<=1;return{x:Math.min(1,Math.max(0,h)),y:Math.min(1,Math.max(0,u)),inside:y}}function $(a,t,e){return e<t?t:Math.min(e,Math.max(t,a))}function te(a,t,e){return a==="top"||a==="bottom"?{width:e,height:t}:{width:t,height:e}}function ds(a,t,e,s,i,n=i,o=10,r=20){const l=Math.max(e,n+r*2),c=Math.max(s,n+r*2),d=Math.max(0,a),p=Math.max(0,l-a),h=Math.max(0,t),u=Math.max(0,c-t),y=Math.min(d,p,h,u);let v="left";y===d?v="left":y===p?v="right":y===h?v="top":v="bottom";const{width:g,height:w}=te(v,i,n),k=r,M=Math.max(k,l-g-r),T=r,S=Math.max(T,c-w-r);let P=o,x=$(t-w/2,T,S),f=S>T?(x-T)/(S-T):.5;return v==="right"?(P=l-g-o,x=$(t-w/2,T,S),f=S>T?(x-T)/(S-T):.5):v==="top"?(P=$(a-g/2,k,M),x=o,f=M>k?(P-k)/(M-k):.5):v==="bottom"&&(P=$(a-g/2,k,M),x=c-w-o,f=M>k?(P-k)/(M-k):.5),{edge:v,ratio:$(f,0,1),x:P,y:x,width:g,height:w}}function hs(a,t,e,s,i=s,n=10,o=20){const r=Math.max(t,i+o*2),l=Math.max(e,i+o*2),{width:c,height:d}=te(a.edge,s,i),p=o,h=Math.max(p,r-c-o),u=o,y=Math.max(u,l-d-o),v=$(a.ratio,0,1);switch(a.edge){case"left":return{x:n,y:u+v*(y-u),width:c,height:d};case"right":return{x:r-c-n,y:u+v*(y-u),width:c,height:d};case"top":return{x:p+v*(h-p),y:n,width:c,height:d};case"bottom":return{x:p+v*(h-p),y:l-d-n,width:c,height:d}}}function ps(a,t,e,s,i,n,o,r,l,c=14,d=16){let p=d,h=d,u=Math.max(240,l-d*2),y="center";if(a==="left"){p=t+s+c;const v=Math.min(o,u);h=e+i/2-v/2,y="left center"}else if(a==="right"){p=t-n-c;const v=Math.min(o,u);h=e+i/2-v/2,y="right center"}else if(a==="top"){const v=e+i+c;return u=Math.max(220,l-v-d),p=t+s/2-n/2,h=v,y="top center",{x:$(p,d,Math.max(d,r-n-d)),y:$(h,d,Math.max(d,l-Math.min(o,u)-d)),maxHeight:u,origin:y}}else{u=Math.max(220,e-c-d);const v=Math.min(o,u);return p=t+s/2-n/2,h=e-v-c,y="bottom center",{x:$(p,d,Math.max(d,r-n-d)),y:$(h,d,Math.max(d,e-v-c)),maxHeight:u,origin:y}}return{x:$(p,d,Math.max(d,r-n-d)),y:$(h,d,Math.max(d,l-Math.min(o,u)-d)),maxHeight:u,origin:y}}function us(){const a=document;return document.fullscreenElement??a.webkitFullscreenElement??null}function X(){return!!us()}async function pt(a){const t=document,e=a??document.documentElement;try{return X()?(document.exitFullscreen?await document.exitFullscreen():t.webkitExitFullscreen&&await t.webkitExitFullscreen(),!1):(e.requestFullscreen?await e.requestFullscreen():e.webkitRequestFullscreen&&await e.webkitRequestFullscreen(),!0)}catch{return X()}}function ut(a){return document.addEventListener("fullscreenchange",a),document.addEventListener("webkitfullscreenchange",a),()=>{document.removeEventListener("fullscreenchange",a),document.removeEventListener("webkitfullscreenchange",a)}}const ms=74,fs=89,vs=70,ys=52,gs=1,bs=2;function _e(a){if(a.byteLength<=5)return!1;const t=new Uint8Array(a,0,4);return t[0]===ms&&t[1]===fs&&t[2]===vs&&t[3]===ys}function ws(a){return _e(a)?{flags:new Uint8Array(a,0,5)[4],payload:new Uint8Array(a,5)}:null}class ks{constructor(){this.videoEl=null,this.ms=null,this.sb=null,this.objectUrl=null,this.queue=[],this.hasInit=!1,this.awaitingKeyframe=!0,this.firstFrameFired=!1,this.codec='video/mp4; codecs="avc1.640028"',this.callbacks={},this.bytesCounter=0}isActive(){return this.ms!==null}consumeBytesCount(){const t=this.bytesCounter;return this.bytesCounter=0,t}attach(t,e={},s){if(typeof MediaSource>"u")return e.onError?.("当前浏览器不支持 MSE 硬件解码"),!1;this.destroy(),this.videoEl=t,this.callbacks=e,s&&(this.codec=s);const n=[this.codec,'video/mp4; codecs="avc1.640028"','video/mp4; codecs="avc1.4d401f"','video/mp4; codecs="avc1.42e01e"'].find(r=>MediaSource.isTypeSupported(r));if(!n)return e.onError?.("当前车机浏览器不支持 H.264 MSE 播放"),!1;this.codec=n;const o=new MediaSource;return this.ms=o,this.objectUrl=URL.createObjectURL(o),t.srcObject=null,t.src=this.objectUrl,t.muted=!0,t.playsInline=!0,t.disablePictureInPicture=!0,o.addEventListener("sourceopen",()=>{if(this.ms===o)try{const r=o.addSourceBuffer(this.codec);r.mode="segments",this.sb=r,r.addEventListener("updateend",()=>this.onUpdateEnd()),this.pumpQueue()}catch(r){this.callbacks.onError?.(`MSE SourceBuffer 初始化失败: ${String(r)}`)}}),t.play().catch(()=>{}),!0}pushPacket(t){const e=ws(t);if(!e)return!1;this.bytesCounter+=e.payload.byteLength;const s=(e.flags&gs)!==0,i=(e.flags&bs)!==0;if(s)return this.queue=[e.payload],this.hasInit=!0,this.awaitingKeyframe=!0,this.pumpQueue(),!0;if(!this.hasInit)return!0;if(this.awaitingKeyframe){if(!i)return!0;this.awaitingKeyframe=!1}if(this.queue.length>=8)if(i)this.queue=[e.payload];else return this.awaitingKeyframe=!0,!0;else this.queue.push(e.payload);return this.pumpQueue(),!0}pumpQueue(){const t=this.sb;if(!t||t.updating||!this.ms||this.ms.readyState!=="open"||this.queue.length===0)return;const e=this.queue.shift();try{const s=new Uint8Array(e.byteLength);s.set(e),t.appendBuffer(s.buffer)}catch{this.queue=[],this.awaitingKeyframe=!0}}onUpdateEnd(){const t=this.sb,e=this.videoEl;if(!(!t||!e||!this.ms||this.ms.readyState!=="open")){if(e.buffered.length>0){const s=e.buffered.start(0),i=e.buffered.end(e.buffered.length-1);if(i-e.currentTime>.22||e.currentTime<s)try{e.currentTime=Math.max(s,i-.04)}catch{}if(e.paused&&e.play().catch(()=>{}),!this.firstFrameFired&&i>s&&(this.firstFrameFired=!0,this.callbacks.onFirstFrame?.()),!t.updating&&i-s>3.5)try{t.remove(s,i-1.5);return}catch{}}this.pumpQueue()}}destroy(){if(this.queue=[],this.hasInit=!1,this.awaitingKeyframe=!0,this.firstFrameFired=!1,this.bytesCounter=0,this.sb=null,this.ms){try{this.ms.readyState==="open"&&this.ms.endOfStream()}catch{}this.ms=null}if(this.videoEl){try{this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}catch{}this.videoEl=null}if(this.objectUrl){try{URL.revokeObjectURL(this.objectUrl)}catch{}this.objectUrl=null}}}const Es={portal:'<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',media:'<rect x="3" y="4.5" width="18" height="15" rx="3"/><polygon points="10 9 15.5 12 10 15 10 9"/>',cast:'<path d="M3 9V6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5H13"/><path d="M3 13a7 7 0 0 1 7 7"/><path d="M3 17a3 3 0 0 1 3 3"/><circle cx="3.2" cy="19.8" r="0.6" fill="currentColor"/>',fullscreen:'<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',exitFullscreen:'<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>',sun:'<circle cx="12" cy="12" r="4.5"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/>',moon:'<path d="M15.2 4.2a7.6 7.6 0 1 0 4.6 11.4 6.2 6.2 0 0 1-4.6-11.4z"/>',amoled:'<circle cx="12" cy="12" r="8.2"/><path d="M12 3.8a8.2 8.2 0 0 0 0 16.4V3.8z" fill="currentColor" stroke="none" opacity="0.88"/>',wallpaper:'<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.8" cy="9.5" r="1.5"/><path d="M4.2 17.6l4.6-4.4a1.4 1.4 0 0 1 2 0l2.1 2.1 2.3-2.3a1.4 1.4 0 0 1 2 0l2.6 2.6"/>',compass:'<circle cx="12" cy="12" r="8.8"/><polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2"/>',home:'<path d="M3.5 10.8L12 4l8.5 6.8"/><path d="M5.5 9.6V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9.6"/><path d="M9.8 20.5v-5.2a2.2 2.2 0 0 1 4.4 0v5.2"/>',building:'<rect x="4.5" y="3.5" width="11" height="17" rx="1.8"/><path d="M15.5 9.5H18a1.5 1.5 0 0 1 1.5 1.5v9.5h-4"/><path d="M8 7.5h1.2M11.2 7.5h1.2M8 11h1.2M11.2 11h1.2M8 14.5h1.2M11.2 14.5h1.2"/>',tune:'<path d="M3.8 7.8h16.4"/><circle cx="8.8" cy="7.8" r="2.1" fill="currentColor"/><path d="M3.8 16.2h16.4"/><circle cx="15.2" cy="16.2" r="2.1" fill="currentColor"/>',music:'<path d="M9 17.5V6.5l10-2v11"/><circle cx="6.8" cy="17.5" r="2.3"/><circle cx="16.8" cy="15.5" r="2.3"/>',musicDouble:'<path d="M8.5 17.8V6.2l10.5-2.2v11.6"/><path d="M8.5 9.8l10.5-2.2"/><circle cx="6.2" cy="17.8" r="2.3"/><circle cx="16.7" cy="15.6" r="2.3"/>',musicWave:'<path d="M4 12v0M7.5 8.5v7M11 5.5v13M14.5 7.5v9M18 10v4M21 12v0"/>',soda:'<path d="M7 8.5h10l-1.2 10.2a2 2 0 0 1-2 1.8h-3.6a2 2 0 0 1-2-1.8L7 8.5z"/><path d="M6 8.5h12"/><path d="M13 8.5l1.6-4.5h2.6"/><circle cx="10.8" cy="13.2" r="0.8" fill="currentColor"/><circle cx="13.5" cy="15.6" r="0.8" fill="currentColor"/>',film:'<rect x="3" y="4.5" width="18" height="15" rx="2.6"/><path d="M7.5 4.5v15M16.5 4.5v15M3 9.5h4.5M16.5 9.5H21M3 14.5h4.5M16.5 14.5H21"/>',disc:'<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="2.8"/><path d="M12 6.8a5.2 5.2 0 0 1 5.2 5.2"/>',headphones:'<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3.5" y="13" width="3.6" height="6.2" rx="1.6"/><rect x="16.9" y="13" width="3.6" height="6.2" rx="1.6"/>',radio:'<circle cx="12" cy="12" r="2.2"/><path d="M8.4 8.4a5.1 5.1 0 0 0 0 7.2M15.6 8.4a5.1 5.1 0 0 1 0 7.2"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',code:'<polyline points="8.5 8 4 12 8.5 16"/><polyline points="15.5 8 20 12 15.5 16"/><line x1="13.5" y1="6.5" x2="10.5" y2="17.5"/>',globe:'<circle cx="12" cy="12" r="8.8"/><path d="M3.5 12h17"/><path d="M12 3.2c2.5 2.4 3.8 5.4 3.8 8.8s-1.3 6.4-3.8 8.8c-2.5-2.4-3.8-5.4-3.8-8.8s1.3-6.4 3.8-8.8z"/>',car:'<path d="M5 13.5l1.6-4.6A2.2 2.2 0 0 1 8.7 7.5h6.6a2.2 2.2 0 0 1 2.1 1.4L19 13.5"/><rect x="3.5" y="13.2" width="17" height="4.8" rx="2"/><circle cx="7.2" cy="15.6" r="0.9" fill="currentColor"/><circle cx="16.8" cy="15.6" r="0.9" fill="currentColor"/><path d="M6 18v1.8M18 18v1.8"/>',phone:'<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><line x1="10.5" y1="17.5" x2="13.5" y2="17.5"/>',volDown:'<polygon points="4 9.5 8.2 9.5 13 5.2 13 18.8 8.2 14.5 4 14.5 4 9.5"/><path d="M16.2 9.4a3.6 3.6 0 0 1 0 5.2"/>',volUp:'<polygon points="3.5 9.5 7.7 9.5 12.5 5.2 12.5 18.8 7.7 14.5 3.5 14.5 3.5 9.5"/><path d="M15.6 9.4a3.6 3.6 0 0 1 0 5.2"/><path d="M18.2 6.8a7 7 0 0 1 0 10.4"/>',volMute:'<polygon points="3.5 9.5 7.7 9.5 12.5 5.2 12.5 18.8 7.7 14.5 3.5 14.5 3.5 9.5"/><line x1="16" y1="9.5" x2="20.5" y2="14.5"/><line x1="20.5" y1="9.5" x2="16" y2="14.5"/>',prev:'<line x1="6" y1="6.5" x2="6" y2="17.5"/><polygon points="18 6.8 10 12 18 17.2 18 6.8"/>',next:'<line x1="18" y1="6.5" x2="18" y2="17.5"/><polygon points="6 6.8 14 12 6 17.2 6 6.8"/>',play:'<polygon points="7.5 5.5 18.5 12 7.5 18.5 7.5 5.5"/>',pause:'<rect x="6.5" y="5.5" width="3.8" height="13" rx="1.2"/><rect x="13.7" y="5.5" width="3.8" height="13" rx="1.2"/>',playPause:'<polygon points="4.5 6.8 12.2 12 4.5 17.2 4.5 6.8"/><line x1="15.5" y1="6.8" x2="15.5" y2="17.2"/><line x1="19.5" y1="6.8" x2="19.5" y2="17.2"/>',solidPrev:'<rect x="5" y="5.5" width="2.6" height="13" rx="1.2" fill="currentColor" stroke="none"/><path d="M18.6 6.4a1.1 1.1 0 0 0-1.66-.95l-8.4 5.6a1.1 1.1 0 0 0 0 1.9l8.4 5.6a1.1 1.1 0 0 0 1.66-.95V6.4z" fill="currentColor" stroke="none"/>',solidNext:'<rect x="16.4" y="5.5" width="2.6" height="13" rx="1.2" fill="currentColor" stroke="none"/><path d="M5.4 6.4a1.1 1.1 0 0 1 1.66-.95l8.4 5.6a1.1 1.1 0 0 1 0 1.9l-8.4 5.6a1.1 1.1 0 0 1-1.66-.95V6.4z" fill="currentColor" stroke="none"/>',solidPlay:'<path d="M8 5.6a1.2 1.2 0 0 1 1.82-1.03l10.2 6.4a1.2 1.2 0 0 1 0 2.06l-10.2 6.4A1.2 1.2 0 0 1 8 18.4V5.6z" fill="currentColor" stroke="none"/>',solidPause:'<rect x="6.5" y="5.2" width="4" height="13.6" rx="1.6" fill="currentColor" stroke="none"/><rect x="13.5" y="5.2" width="4" height="13.6" rx="1.6" fill="currentColor" stroke="none"/>',rewind:'<polygon points="11.5 7.2 4.5 12 11.5 16.8 11.5 7.2"/><polygon points="19.5 7.2 12.5 12 19.5 16.8 19.5 7.2"/>',forward:'<polygon points="4.5 7.2 11.5 12 4.5 16.8 4.5 7.2"/><polygon points="12.5 7.2 19.5 12 12.5 16.8 12.5 7.2"/>',repeatAll:'<polyline points="16.5 4.2 19.5 7.2 16.5 10.2"/><path d="M4.5 12V9.8A2.6 2.6 0 0 1 7.1 7.2h12.4"/><polyline points="7.5 19.8 4.5 16.8 7.5 13.8"/><path d="M19.5 12v2.2a2.6 2.6 0 0 1-2.6 2.6H4.5"/>',repeatOne:'<polyline points="16.5 4.2 19.5 7.2 16.5 10.2"/><path d="M4.5 12V9.8A2.6 2.6 0 0 1 7.1 7.2h12.4"/><polyline points="7.5 19.8 4.5 16.8 7.5 13.8"/><path d="M19.5 12v2.2a2.6 2.6 0 0 1-2.6 2.6H4.5"/><path d="M12 10.2v3.8"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2.4"/>',folder:'<path d="M3.5 7.2V18a1.8 1.8 0 0 0 1.8 1.8h13.4a1.8 1.8 0 0 0 1.8-1.8V9.2a1.8 1.8 0 0 0-1.8-1.8h-6.8l-1.9-2H5.3a1.8 1.8 0 0 0-1.8 1.8z"/>',touch:'<circle cx="12" cy="10" r="5.5"/><circle cx="12" cy="10" r="1.8" fill="currentColor"/><line x1="12" y1="15.5" x2="12" y2="20.5"/>',keyboard:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M7 9.5h1M11.5 9.5h1M16 9.5h1M7 13h1M11.5 13h1M16 13h1M8.5 16h7"/>',shield:'<path d="M12 3.2L19.5 6v6c0 4.4-3.2 7.4-7.5 8.8-4.3-1.4-7.5-4.4-7.5-8.8V6L12 3.2z"/><polyline points="8.8 12.2 11.1 14.5 15.5 10"/>',refresh:'<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><polyline points="17.5 3.8 19.6 7.5 15.5 7.5"/>',clock:'<circle cx="12" cy="12" r="8.8"/><polyline points="12 7.2 12 12 15.5 14"/>',camera:'<path d="M4 8.5A2.2 2.2 0 0 1 6.2 6.3h2l1.3-1.8h5l1.3 1.8h2A2.2 2.2 0 0 1 20 8.5v8.8a2.2 2.2 0 0 1-2.2 2.2H6.2A2.2 2.2 0 0 1 4 17.3V8.5z"/><circle cx="12" cy="12.8" r="3.2"/>',lock:'<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/>',sparkle:'<path d="M12 3.2l1.8 5.2 5.2 1.8-5.2 1.8L12 17.2l-1.8-5.2-5.2-1.8 5.2-1.8L12 3.2z"/>',star:'<polygon points="12 3.8 14.5 8.9 20.1 9.7 16 13.7 17 19.3 12 16.6 7 19.3 8 13.7 3.9 9.7 9.5 8.9 12 3.8"/>',starFilled:'<polygon points="12 3.8 14.5 8.9 20.1 9.7 16 13.7 17 19.3 12 16.6 7 19.3 8 13.7 3.9 9.7 9.5 8.9 12 3.8" fill="currentColor"/>',chevronLeft:'<polyline points="15 18 9 12 15 6"/>',chevronUp:'<polyline points="18 15 12 9 6 15"/>',arrowUpRight:'<line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>'};function m(a,t=18,e=""){return`<svg class="${e?`jy-svg ${e}`:"jy-svg"}" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.92" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Es[a]}</svg>`}function ft(a,t){const e=a.replace("#","").trim();if(e.length!==6)return`rgba(107, 33, 217, ${t})`;const s=parseInt(e.slice(0,2),16),i=parseInt(e.slice(2,4),16),n=parseInt(e.slice(4,6),16);return Number.isNaN(s)||Number.isNaN(i)||Number.isNaN(n)?`rgba(107, 33, 217, ${t})`:`rgba(${s}, ${i}, ${n}, ${t})`}function Ss(a){const t=a.replace("#","").trim();if(t.length!==6)return"#a78bfa";const e=parseInt(t.slice(0,2),16),s=parseInt(t.slice(2,4),16),i=parseInt(t.slice(4,6),16);if(Number.isNaN(e)||Number.isNaN(s)||Number.isNaN(i))return"#a78bfa";const n=o=>Math.round(o+(255-o)*.28);return`rgb(${n(e)}, ${n(s)}, ${n(i)})`}function J(a){return`--icon-bg-dark:${ft(a,.2)};--icon-bd-dark:${ft(a,.34)};--icon-fg-dark:${Ss(a)};--icon-bg-light:${ft(a,.13)};--icon-bd-light:${ft(a,.24)};--icon-fg-light:${a};`}const Cs=74,Ms=89,Ts=65,Bs=49,_t=12,xs=new Int8Array([-1,-1,-1,-1,2,4,6,8,-1,-1,-1,-1,2,4,6,8]),Ps=new Int16Array([7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767]);function Ls(a){return a>32767?32767:a<-32768?-32768:a}function Nt(a){return a<0?0:a>88?88:a}function Ne(a){if(a.byteLength<_t)return!1;const t=new Uint8Array(a,0,4);return t[0]===Cs&&t[1]===Ms&&t[2]===Ts&&t[3]===Bs}function ce(a,t,e){const s=Ps[e];let i=s>>3;a&4&&(i+=s),a&2&&(i+=s>>1),a&1&&(i+=s>>2);const n=Ls(a&8?t-i:t+i),o=Nt(e+xs[a&15]);return[n,o]}function As(a){if(!Ne(a))return null;const t=new DataView(a),e=new Uint8Array(a),s=a.byteLength-_t,i=s+1,n=new Float32Array(i),o=new Float32Array(i);let r=t.getInt16(4,!0),l=Nt(e[6]),c=t.getInt16(8,!0),d=Nt(e[10]);n[0]=r/32768,o[0]=c/32768;for(let p=0;p<s;p++){const h=e[_t+p],[u,y]=ce(h&15,r,l),[v,g]=ce(h>>4&15,c,d);r=u,l=y,c=v,d=g,n[p+1]=r/32768,o[p+1]=c/32768}return{left:n,right:o,frameCount:i}}class Is{constructor(t=48e3,e=2){this.ctx=null,this.gain=null,this.nextPlayTime=0,this.enabled=!1,this.muted=!1,this.lastPacketAtMs=0,this.sampleRate=t,this.channels=e}async enable(){if(!this.ctx){const e=window.AudioContext||window.webkitAudioContext;this.ctx=new e({sampleRate:this.sampleRate,latencyHint:"interactive"}),this.gain=this.ctx.createGain(),this.gain.gain.value=this.muted?0:1,this.gain.connect(this.ctx.destination)}this.ctx.state==="suspended"&&await this.ctx.resume();const t=this.ctx.state==="running";return this.nextPlayTime=this.ctx.currentTime+.04,this.enabled=!0,t}disable(){this.enabled=!1,this.muted=!1,this.nextPlayTime=0,this.gain&&(this.gain.gain.value=1)}setMuted(t){this.muted=t,this.gain&&(this.gain.gain.value=t?0:1)}isMuted(){return this.muted}isEnabled(){return this.enabled}isRunning(){return this.enabled&&!!this.ctx&&this.ctx.state==="running"}hasRecentPackets(t=performance.now()){return this.lastPacketAtMs>0&&t-this.lastPacketAtMs<2e3}pushPacket(t){if(this.lastPacketAtMs=performance.now(),!this.enabled||!this.ctx||!this.gain||this.ctx.state!=="running")return;let e;if(Ne(t)){const n=As(t);if(!n||n.frameCount<=0)return;e=this.ctx.createBuffer(2,n.frameCount,this.sampleRate),e.getChannelData(0).set(n.left),e.getChannelData(1).set(n.right)}else{const n=new Int16Array(t),o=Math.floor(n.length/this.channels);if(o<=0)return;e=this.ctx.createBuffer(this.channels,o,this.sampleRate);for(let r=0;r<this.channels;r++){const l=e.getChannelData(r);for(let c=0;c<o;c++)l[c]=n[c*this.channels+r]/32768}}const s=this.ctx.currentTime;(this.nextPlayTime<s||this.nextPlayTime-s>.18)&&(this.nextPlayTime=s+.04);const i=this.ctx.createBufferSource();i.buffer=e,i.connect(this.gain),i.start(this.nextPlayTime),this.nextPlayTime+=e.duration}pushInt16Interleaved(t){this.pushPacket(t)}destroy(){this.enabled=!1,this.muted=!1,this.gain=null,this.ctx&&(this.ctx.close().catch(()=>{}),this.ctx=null)}}const vt=72,$s=404,de=212,He="carcast_fab_dock_v2",Ds='<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>',Rs='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',Fs='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="7"/></svg>',Os='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>',_s='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',he='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',Ns='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>',Hs='<svg width="25" height="25" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>';class qs{constructor(t){this.pc=null,this.dc=null,this.activeSessionId=0,this.objectFit="contain",this.controlActive=!0,this.audioMode="phone",this.audioPlayBlocked=!1,this.autoplayBlocked=!1,this.preemptedByPeer=!1,this.showStats=!1,this.hudOpen=!1,this.hudTimer=null,this.dockIdleTimer=null,this.statsTimer=null,this.healthTimer=null,this.reconnectTimer=null,this.viewportTimer=null,this.toastTimer=null,this.lastViewportKey="",this.lastPresentedAtMs=null,this.lastPacketsReceived=0,this.lastFramesDecoded=0,this.rvfcActiveSession=0,this.recovery=new cs,this.cachedApps=[],this.pinnedPkgs=$e(),this.launchMode=es(),this.activeAppTab="car",this.currentScreenOff=!1,this.currentVirtualDpi=200,this.forceLandscapeOn=!0,this.dockState=Vs(),this.isMirrorNavMode=!1,this.barX=10,this.barY=360,this.barW=vt,this.barH=de,this.lastFrames=0,this.lastStatsTs=performance.now(),this.lastBytesReceived=0,this.lastBytesTs=performance.now(),this.activeCodec="",this.activeBitrateMbps="",this.lastMoveSentTs=0,this.pointerDown=!1,this.cachedVideoRect=null,this.dragRafId=null,this.pcmPlayer=new Is(48e3,2),this.fmp4Player=new ks,this.unsubJson=null,this.unsubBin=null,this.unsubState=null,this.unsubFs=null,this.resizeObserver=null,this.handleResizeBound=()=>{this.cachedVideoRect=null,this.applyDockedPosition(!1),this.scheduleViewportReport()},this.handleVisibilityBound=()=>{if(document.visibilityState!=="visible"||(this.scheduleViewportReport(),this.preemptedByPeer)||!this.opts.getInfo()?.casting)return;const s=this.pc?.connectionState;!this.pc||s==="failed"||s==="disconnected"||s==="closed"?this.joinIfReady():this.videoEl.paused&&this.videoEl.play().catch(()=>{})},this.handlePageHideBound=()=>{this.opts.ws.sendJson({type:"rtc_leave"});try{fetch(H("/api/cast/release"),{method:"POST",keepalive:!0}).catch(()=>{})}catch{}},this.opts=t,this.buildDom(),this.bindEvents(),this.syncHostCapabilities(this.opts.getInfo()),this.applyDockedPosition(!1),this.joinIfReady()}currentBarLong(){return this.isMirrorNavMode?$s:de}buildDom(){this.opts.container.innerHTML=`
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${Ds}</div>
          <h2 id="castPlaceholderTitle">等待手机开始投屏</h2>
          <p id="castPlaceholderDesc">请在手机 JY Cast 中开始投屏，或返回座舱主屏使用音乐与本地影院</p>
          <div class="cast-placeholder-actions">
            <button class="btn primary" id="castPlayOverlayBtn" style="display:none;">立即播放画面</button>
            <button class="btn primary" id="castTakeoverBtn" style="display:none;">接管投屏到当前页</button>
            <button class="btn warn" id="castCompatBtn" style="display:none;">切换老旧车机兼容模式</button>
            <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
          </div>
        </div>

        <button class="cast-audio-unlock-pill" id="castAudioUnlockBtn" style="display:none;">${m("volUp",16)}<span>点击开启车机声音</span></button>
        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>
        <div class="cast-toast" id="castToast" style="display:none;"></div>

        <!-- 菜单展开时的全屏透明挡板：防止点击空白收起气泡时误穿透到底层手机画面 -->
        <div class="cast-hud-shield" id="castHudShield" style="display:none;" aria-hidden="true"></div>

        <!-- 自由拖动 + 四边自动磁吸悬浮控制条：仅主屏镜像时展示手机 3 导航键（6 键），专属副屏与待机自动收敛为 3 键 -->
        <div class="cast-dock-bar" id="castDockBar" data-edge="left" data-mode="compact">
          <button class="cast-dock-btn cast-nav-only" data-nav="BACK" title="返回" aria-label="返回">${Rs}</button>
          <button class="cast-dock-btn cast-nav-only" data-nav="HOME" title="手机桌面" aria-label="手机桌面">${Fs}</button>
          <button class="cast-dock-btn cast-nav-only" data-nav="RECENTS" title="多任务" aria-label="多任务">${Os}</button>
          <span class="cast-dock-sep" aria-hidden="true"></span>
          <button class="cast-dock-btn cast-dock-portal" id="castPortalBtn" data-action="portal" title="切回座舱主屏" aria-label="切回座舱主屏">${_s}</button>
          <button class="cast-dock-btn cast-dock-fs" id="castFsBtn" data-action="fullscreen" title="全屏显示" aria-label="全屏显示">${he}</button>
          <button class="cast-dock-btn cast-dock-more" id="castMoreBtn" data-action="more" title="更多控制" aria-label="更多控制">${Hs}</button>
        </div>

        <!-- 点击三点「更多」展开的宽屏大触控控制气泡 -->
        <div class="cast-popover dim" id="castHud">
          <div class="cast-pop-head">
            <div class="cast-pop-title-wrap">
              <span class="cast-pop-dot"></span>
              <span class="cast-pop-title">更多控制</span>
              <span class="cast-pop-vp" id="hudViewportLabel"></span>
            </div>
            <button class="cast-pop-close" id="hudCloseBtn" aria-label="收起">✕</button>
          </div>

          <div class="cast-primary-grid">
            <button class="cast-tile-btn warn" id="hudMuteBtn">
              <span class="tile-ico">${m("volMute",20)}</span>
              <span class="tile-txt">车机出声: 关</span>
            </button>
            <button class="cast-tile-btn ok" id="hudControlBtn">
              <span class="tile-ico">${m("touch",20)}</span>
              <span class="tile-txt">触控手机: 开</span>
            </button>
          </div>
          <button class="cast-audio-return-btn" id="hudPhoneAudioBtn" style="display:none;">切回手机 / 车载蓝牙输出（释放车机声音）</button>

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
            <button class="cast-quick-btn" id="hudCompatModeBtn">
              <span class="quick-lbl">老旧车机兜底</span>
              <strong class="quick-val">兼容模式</strong>
            </button>
          </div>

          <!-- Shizuku 高级增强区（仅在手机端连点版本号 5 次解锁且 Shizuku 就绪时显示） -->
          <div class="cast-pro-section" id="castProSection" style="display:none;">
            <div class="cast-tier-label">媒体切歌与快捷控制</div>
            <div class="cast-media-bar">
              <button class="cast-media-btn" data-media="VOL_DOWN" title="音量减">${m("volDown",18)}</button>
              <button class="cast-media-btn" data-media="VOL_UP" title="音量加">${m("volUp",18)}</button>
              <button class="cast-media-btn" data-media="MUTE" title="静音">${m("volMute",18)}</button>
              <button class="cast-media-btn" data-media="MEDIA_PREV" title="上一曲">${m("prev",18)}</button>
              <button class="cast-media-btn" data-media="MEDIA_PLAY_PAUSE" title="播放/暂停">${m("playPause",18)}</button>
              <button class="cast-media-btn" data-media="MEDIA_NEXT" title="下一曲">${m("next",18)}</button>
            </div>
            <div class="cast-pro-grid">
              <button class="cast-pro-btn" id="hudAppsBtn">${m("portal",15)}<span>应用抽屉</span></button>
              <button class="cast-pro-btn" id="hudTextBtn">${m("keyboard",15)}<span>发文字</span></button>
              <button class="cast-pro-btn" id="hudScreenBtn">${m("moon",15)}<span>物理熄屏</span></button>
            </div>
            <div class="cast-more-body" id="castVirtualRows" style="display:none;">
              <div class="cast-sub-row">
                <span class="sub-label">副屏应用操作</span>
                <button class="cast-pill-btn" id="hudVirtualBackBtn">返回上一级</button>
              </div>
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

          <button class="cast-exit-btn" id="hudReturnPortalBtn">${m("portal",16)}<span>返回座舱主页</span></button>
          <button class="cast-exit-btn danger" id="hudStopVirtualBtn" style="display:none;">${m("stop",16)}<span>返回主屏并关闭副屏省电</span></button>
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
                <button class="cast-tab-pill active" data-app-tab="car">${m("car",15)}<span>全部车机/HD</span></button>
                <button class="cast-tab-pill" data-app-tab="nav">${m("compass",15)}<span>导航</span></button>
                <button class="cast-tab-pill" data-app-tab="music">${m("music",15)}<span>音乐</span></button>
                <button class="cast-tab-pill" data-app-tab="video">${m("film",15)}<span>影音</span></button>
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
    `,this.videoEl=document.getElementById("castVideo"),this.placeholderEl=document.getElementById("castPlaceholder"),this.placeholderTitleEl=document.getElementById("castPlaceholderTitle"),this.placeholderDescEl=document.getElementById("castPlaceholderDesc"),this.playOverlayBtn=document.getElementById("castPlayOverlayBtn"),this.compatFallbackBtn=document.getElementById("castCompatBtn"),this.takeoverBtn=document.getElementById("castTakeoverBtn"),this.audioUnlockBtn=document.getElementById("castAudioUnlockBtn"),this.hudShieldEl=document.getElementById("castHudShield"),this.hudViewportLabelEl=document.getElementById("hudViewportLabel"),this.hudPhoneAudioBtn=document.getElementById("hudPhoneAudioBtn"),this.statsEl=document.getElementById("castStats"),this.barEl=document.getElementById("castDockBar"),this.dockFsBtnEl=document.getElementById("castFsBtn"),this.moreBtnEl=document.getElementById("castMoreBtn"),this.hudEl=document.getElementById("castHud"),this.muteBtn=document.getElementById("hudMuteBtn"),this.controlBtn=document.getElementById("hudControlBtn"),this.fitBtn=document.getElementById("hudFitBtn"),this.fsBtn=document.getElementById("hudFsBtn"),this.statsBtn=document.getElementById("hudStatsBtn"),this.proSectionEl=document.getElementById("castProSection"),this.virtualRowsEl=document.getElementById("castVirtualRows"),this.textBtn=document.getElementById("hudTextBtn"),this.screenBtn=document.getElementById("hudScreenBtn"),this.dpiBtn=document.getElementById("hudDpiBtn"),this.landscapeBtn=document.getElementById("hudLandscapeBtn"),this.stopVirtualBtn=document.getElementById("hudStopVirtualBtn"),this.toastEl=document.getElementById("castToast"),this.appsModalEl=document.getElementById("castAppsModal"),this.appsGridEl=document.getElementById("castAppsGrid"),this.appsSearchEl=document.getElementById("appsSearchInput"),this.appsDpiBarEl=document.getElementById("appsDpiBar"),this.textModalEl=document.getElementById("castTextModal"),this.textInputEl=document.getElementById("castTextInput")}returnToPortal(t=!1){this.setHudOpen(!1),this.closeModals(),t&&B("/api/shizuku/stop-virtual",{method:"POST",keepalive:!0}).catch(()=>{}),this.opts.navigate("/portal")}bindEvents(){document.getElementById("castBackHomeBtn")?.addEventListener("click",s=>{s.stopPropagation(),this.returnToPortal(!1)}),document.getElementById("hudReturnPortalBtn")?.addEventListener("click",s=>{s.stopPropagation(),this.returnToPortal(!1)}),document.getElementById("hudVirtualBackBtn")?.addEventListener("click",()=>{this.sendControl({t:"key",code:"BACK"}),this.bumpHud()}),this.stopVirtualBtn.addEventListener("click",s=>{s.stopPropagation(),this.returnToPortal(!0)}),document.getElementById("hudCloseBtn")?.addEventListener("click",()=>this.setHudOpen(!1)),this.hudShieldEl.addEventListener("pointerdown",s=>{s.stopPropagation(),s.preventDefault()}),this.hudShieldEl.addEventListener("click",s=>{s.stopPropagation(),s.preventDefault(),this.setHudOpen(!1)}),this.playOverlayBtn.addEventListener("click",s=>{s.stopPropagation(),this.autoplayBlocked=!1,this.playOverlayBtn.style.display="none",this.videoEl.muted=this.audioMode!=="browser",this.videoEl.play().then(()=>{this.placeholderEl.style.display="none"}).catch(()=>{this.videoEl.muted=!0,this.videoEl.play().catch(()=>{})})}),this.takeoverBtn.addEventListener("click",s=>{s.stopPropagation(),this.preemptedByPeer=!1,this.takeoverBtn.style.display="none",this.joinIfReady(!0)});const t=()=>{window.location.href=H("/compat.html")};this.compatFallbackBtn.addEventListener("click",s=>{s.stopPropagation(),t()}),document.getElementById("hudCompatModeBtn")?.addEventListener("click",()=>{t()});const e=async()=>{this.audioMode="browser",this.audioPlayBlocked=!1,this.pcmPlayer.setMuted(!1),this.videoEl.muted=!1,this.opts.ws.sendJson({type:"rtc_audio",enabled:!0}),this.videoEl.play().catch(()=>{});try{const s=await this.pcmPlayer.enable();this.audioPlayBlocked=!s}catch{this.audioPlayBlocked=!0}this.syncAudioButtons()};if(this.muteBtn.addEventListener("click",async()=>{this.audioMode==="phone"?await e():this.audioMode==="browser"&&!this.audioPlayBlocked?(this.audioMode="browser_muted",this.pcmPlayer.setMuted(!0),this.videoEl.muted=!0,this.syncAudioButtons()):await e(),this.bumpHud()}),this.audioUnlockBtn.addEventListener("click",s=>{s.stopPropagation(),e()}),this.hudPhoneAudioBtn.addEventListener("click",()=>{this.audioMode="phone",this.audioPlayBlocked=!1,this.pcmPlayer.disable(),this.videoEl.muted=!0,this.opts.ws.sendJson({type:"rtc_audio",enabled:!1}),this.syncAudioButtons(),this.showToast("声音已切回手机 / 车载蓝牙输出"),this.bumpHud()}),this.controlBtn.addEventListener("click",()=>{this.controlActive=!this.controlActive,this.controlBtn.className=this.controlActive?"cast-tile-btn ok":"cast-tile-btn",this.controlBtn.innerHTML=this.controlActive?`<span class="tile-ico">${m("touch",20)}</span><span class="tile-txt">触控手机: 开</span>`:`<span class="tile-ico">${m("lock",20)}</span><span class="tile-txt">触控手机: 关</span>`,this.bumpHud()}),this.fitBtn.addEventListener("click",()=>{this.objectFit=this.objectFit==="contain"?"cover":"contain",this.cachedVideoRect=null,this.videoEl.classList.toggle("cover",this.objectFit==="cover");const s=this.fitBtn.querySelector(".quick-val");s&&(s.textContent=this.objectFit==="contain"?"完整显示":"铺满画面"),this.fitBtn.classList.toggle("active",this.objectFit==="cover"),this.bumpHud()}),this.fsBtn.addEventListener("click",()=>{this.handleToggleFullscreen(),this.bumpHud()}),this.statsBtn.addEventListener("click",()=>{this.showStats=!this.showStats,this.statsEl.style.display=this.showStats?"block":"none";const s=this.statsBtn.querySelector(".quick-val");s&&(s.textContent=this.showStats?"已开启":"关闭"),this.statsBtn.classList.toggle("active",this.showStats),this.bumpHud()}),document.getElementById("hudCompatModeBtn")?.blur(),this.proSectionEl.querySelectorAll("[data-media]").forEach(s=>{s.addEventListener("click",()=>{const i=s.dataset.media;i&&this.sendControl({t:"key",code:i}),this.bumpHud()})}),document.getElementById("hudAppsBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openAppsDrawer()}),document.getElementById("hudTextBtn")?.addEventListener("click",()=>{this.setHudOpen(!1),this.openTextModal()}),this.screenBtn.addEventListener("click",()=>{this.toggleRemoteScreenPower()}),this.dpiBtn.addEventListener("click",()=>{this.cycleVirtualDpi()}),this.landscapeBtn.addEventListener("click",()=>{this.toggleForceLandscape()}),document.getElementById("appsCloseBtn")?.addEventListener("click",()=>this.closeModals()),document.getElementById("textCloseBtn")?.addEventListener("click",()=>this.closeModals()),this.appsModalEl.addEventListener("click",s=>{s.target===this.appsModalEl&&this.closeModals()}),this.textModalEl.addEventListener("click",s=>{s.target===this.textModalEl&&this.closeModals()}),this.appsSearchEl.addEventListener("input",()=>this.renderAppsGrid(this.appsSearchEl.value)),document.querySelectorAll("[data-app-tab]").forEach(s=>{s.addEventListener("click",()=>{const i=s.dataset.appTab;i&&(this.activeAppTab=i,this.syncDrawerToolbar(),this.renderAppsGrid(this.appsSearchEl.value))})}),document.querySelectorAll("[data-launch-mode]").forEach(s=>{s.addEventListener("click",()=>{const i=s.dataset.launchMode;if(!i)return;this.launchMode=i,ss(i),this.syncDrawerToolbar(),this.renderAppsGrid(this.appsSearchEl.value);const n=i==="auto"?"智能适配：横屏 App 全屏铺满，竖屏 App 浮窗打开":i==="fullscreen"?"强制横屏：所有 App 强制拉伸铺满车机宽屏":"自由浮窗：所有 App 以独立浮窗打开，可与导航同屏";this.showToast(n)})}),document.querySelectorAll("[data-quick-dpi]").forEach(s=>{s.addEventListener("click",()=>{const i=Number(s.dataset.quickDpi||200);this.applyVirtualDpi(i)})}),this.syncDrawerToolbar(),document.getElementById("textCopyOnlyBtn")?.addEventListener("click",()=>void this.submitRemoteText(!1)),document.getElementById("textSendPasteBtn")?.addEventListener("click",()=>void this.submitRemoteText(!0)),this.textInputEl.addEventListener("keydown",s=>{s.key==="Enter"&&(s.preventDefault(),this.submitRemoteText(!0))}),this.hudEl.addEventListener("pointerdown",()=>this.bumpHud()),this.bindDraggableDockBar(),this.bindTouchControl(),window.addEventListener("resize",this.handleResizeBound),window.addEventListener("pagehide",this.handlePageHideBound),document.addEventListener("visibilitychange",this.handleVisibilityBound),typeof ResizeObserver<"u"){const s=document.getElementById("castShell");s&&(this.resizeObserver=new ResizeObserver(()=>this.scheduleViewportReport()),this.resizeObserver.observe(s))}this.unsubFs=ut(()=>{this.cachedVideoRect=null,this.syncFullscreenButtons(),this.applyDockedPosition(!1),this.scheduleViewportReport()}),this.syncFullscreenButtons(),this.syncAudioButtons(),this.unsubJson=this.opts.ws.onJson(s=>this.handleWsMessage(s)),this.unsubBin=this.opts.ws.onBinary(s=>{if(_e(s)){this.fmp4Player.isActive()||(this.activeCodec="H264-MSE",this.fmp4Player.attach(this.videoEl,{onFirstFrame:()=>{this.lastPresentedAtMs=performance.now(),this.autoplayBlocked=!1,this.playOverlayBtn.style.display="none",this.compatFallbackBtn.style.display="none",this.placeholderEl.style.display="none"},onError:i=>this.showToast(i)})),this.fmp4Player.pushPacket(s),this.lastPresentedAtMs=performance.now();return}this.audioMode!=="phone"&&this.pcmPlayer.pushPacket(s)}),this.unsubState=this.opts.ws.onState(s=>{s&&(this.scheduleViewportReport(!0),this.preemptedByPeer||this.joinIfReady())}),this.statsTimer=window.setInterval(()=>{this.updateStats()},1500),this.healthTimer=window.setInterval(()=>{this.pollStreamHealth()},500),this.setHudOpen(!1),this.scheduleDockIdleDim(),this.scheduleViewportReport(!0)}syncAudioButtons(){this.audioMode==="phone"?(this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML=`<span class="tile-ico">${m("volMute",20)}</span><span class="tile-txt">车机出声: 关</span>`,this.hudPhoneAudioBtn.style.display="none",this.audioUnlockBtn.style.display="none"):this.audioMode==="browser_muted"?(this.muteBtn.className="cast-tile-btn warn",this.muteBtn.innerHTML=`<span class="tile-ico">${m("volMute",20)}</span><span class="tile-txt">车机已静音</span>`,this.hudPhoneAudioBtn.style.display="block",this.audioUnlockBtn.style.display="none"):(this.muteBtn.className="cast-tile-btn ok",this.muteBtn.innerHTML=`<span class="tile-ico">${m("volUp",20)}</span><span class="tile-txt">${this.audioPlayBlocked?"点击开启声音":"车机出声: 开"}</span>`,this.hudPhoneAudioBtn.style.display="block",this.audioUnlockBtn.style.display=this.audioPlayBlocked?"inline-flex":"none")}scheduleViewportReport(t=!1){this.viewportTimer!==null&&(window.clearTimeout(this.viewportTimer),this.viewportTimer=null);const e=()=>{const s=Math.max(1,Math.min(4,window.devicePixelRatio||1)),i=Math.max(320,Math.round(window.innerWidth)),n=Math.max(240,Math.round(window.innerHeight)),o=Math.round(i*s/2)*2,r=Math.round(n*s/2)*2;this.hudViewportLabelEl.textContent=`${o}×${r}`;const l=`${o}x${r}@${s.toFixed(2)}`;!t&&l===this.lastViewportKey||(this.lastViewportKey=l,this.opts.ws.sendJson({type:"client_viewport",width:o,height:r,cssWidth:i,cssHeight:n,dpr:s}))};t?e():this.viewportTimer=window.setTimeout(e,250)}async pollStreamHealth(){if(this.preemptedByPeer)return;const e=!!this.opts.getInfo()?.casting;if(this.pc)try{(await this.pc.getStats()).forEach(n=>{if(n.type==="inbound-rtp"&&(n.kind==="video"||n.mediaType==="video")){const o=n,r=Number(o.packetsReceived||0),l=Number(o.framesDecoded||0);Number.isFinite(r)&&(this.lastPacketsReceived=r),Number.isFinite(l)&&(this.lastFramesDecoded=l)}})}catch{}const s=this.recovery.evaluate({nowMs:performance.now(),casting:e,pageVisible:document.visibilityState==="visible",wsConnected:this.opts.ws.isConnected(),packetsReceived:this.lastPacketsReceived,framesDecoded:this.lastFramesDecoded,lastPresentedAtMs:this.lastPresentedAtMs,videoReadyState:this.videoEl.readyState,videoPaused:this.videoEl.paused,autoplayBlocked:this.autoplayBlocked});if(s.status==="ready"){this.placeholderEl.style.display!=="none"&&(this.placeholderEl.style.display="none"),this.playOverlayBtn.style.display="none",this.compatFallbackBtn.style.display="none";return}e&&s.status!=="idle"?(this.placeholderTitleEl.textContent=s.headline,this.placeholderDescEl.textContent=s.detail,this.playOverlayBtn.style.display=s.status==="autoplay_blocked"?"inline-flex":"none",this.compatFallbackBtn.style.display=s.status==="suggest_compat"?"inline-flex":"none",(this.lastPresentedAtMs===null||s.status==="suggest_compat"||s.status==="autoplay_blocked")&&(this.placeholderEl.style.display="flex")):e||(this.placeholderTitleEl.textContent="等待手机开始投屏",this.placeholderDescEl.textContent="请在手机 JY Cast 中开始投屏，或返回座舱主屏使用音乐与本地影院",this.playOverlayBtn.style.display="none",this.compatFallbackBtn.style.display="none"),s.action==="request_idr"&&(this.opts.ws.sendJson({type:"rtc_recover_video",sessionId:this.activeSessionId}),this.showToast("检测到画面卡顿，正在自动刷新关键帧…"))}wakeDockBar(){this.barEl.classList.remove("idle-dim"),this.scheduleDockIdleDim()}scheduleDockIdleDim(){this.dockIdleTimer!==null&&window.clearTimeout(this.dockIdleTimer),!this.hudOpen&&(this.dockIdleTimer=window.setTimeout(()=>{!this.hudOpen&&!this.barEl.classList.contains("dragging")&&this.barEl.classList.add("idle-dim")},6e3))}bindDraggableDockBar(){let t=!1,e=!1,s=!1,i=0,n=0,o=0,r=0;this.barEl.addEventListener("click",c=>{if(c.stopPropagation(),s){s=!1;return}const d=c.target.closest("button");this.wakeDockBar(),this.handleBarButtonClick(d)}),this.barEl.addEventListener("pointerdown",c=>{c.stopPropagation(),this.wakeDockBar(),t=!0,e=!1,s=!1,i=c.clientX,n=c.clientY,o=this.barX,r=this.barY,this.barEl.classList.remove("snapping")}),this.barEl.addEventListener("pointermove",c=>{if(!t)return;const d=c.clientX-i,p=c.clientY-n;if(!e&&Math.hypot(d,p)>=18&&(e=!0,s=!0,this.barEl.setPointerCapture?.(c.pointerId),this.barEl.classList.add("dragging"),this.hudOpen&&this.setHudOpen(!1)),!e)return;const h=window.innerWidth,u=window.innerHeight;this.barX=$(o+d,4,Math.max(4,h-this.barW-4)),this.barY=$(r+p,4,Math.max(4,u-this.barH-4)),this.dragRafId===null&&(this.dragRafId=window.requestAnimationFrame(()=>{this.dragRafId=null,this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`}))});const l=c=>{if(!t)return;if(t=!1,this.dragRafId!==null&&(window.cancelAnimationFrame(this.dragRafId),this.dragRafId=null),this.barEl.classList.remove("dragging"),e)try{this.barEl.releasePointerCapture?.(c.pointerId)}catch{}else return;const d=this.currentBarLong(),p=this.barX+this.barW/2,h=this.barY+this.barH/2,u=ds(p,h,window.innerWidth,window.innerHeight,vt,d);this.dockState={edge:u.edge,ratio:u.ratio},this.barX=u.x,this.barY=u.y,this.barW=u.width,this.barH=u.height,Us(this.dockState),this.barEl.dataset.edge=u.edge,this.barEl.classList.add("snapping"),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`,window.setTimeout(()=>{s=!1},120)};this.barEl.addEventListener("pointerup",l),this.barEl.addEventListener("pointercancel",l)}handleBarButtonClick(t){if(!t)return;if(t.dataset.action==="more"){this.setHudOpen(!this.hudOpen);return}if(t.dataset.action==="portal"){this.returnToPortal(!1);return}if(t.dataset.action==="fullscreen"){this.handleToggleFullscreen();return}const e=t.dataset.nav;if(!e)return;if(e==="PORTAL"){this.returnToPortal(!1);return}const s=e;this.sendControl({t:"key",code:s})}async handleToggleFullscreen(){await pt(document.documentElement),this.syncFullscreenButtons()}syncFullscreenButtons(){const t=X();this.dockFsBtnEl.classList.toggle("active",t),this.dockFsBtnEl.innerHTML=t?Ns:he,this.dockFsBtnEl.title=t?"退出全屏":"全屏显示";const e=this.fsBtn.querySelector(".quick-val");e&&(e.textContent=t?"退出全屏":"进入全屏"),this.fsBtn.classList.toggle("active",t)}applyDockedPosition(t){const e=this.currentBarLong(),s=hs(this.dockState,window.innerWidth,window.innerHeight,vt,e);this.barX=s.x,this.barY=s.y;const i=te(this.dockState.edge,vt,e);this.barW=i.width,this.barH=i.height,this.barEl.dataset.edge=this.dockState.edge,this.barEl.classList.toggle("snapping",t),this.barEl.style.transform=`translate3d(${this.barX}px, ${this.barY}px, 0)`,this.hudOpen&&this.positionPopover()}positionPopover(){this.hudEl.style.maxHeight="";const t=this.hudEl.offsetWidth>60?this.hudEl.offsetWidth:420,e=this.hudEl.offsetHeight>60?this.hudEl.offsetHeight:460,s=ps(this.dockState.edge,this.barX,this.barY,this.barW,this.barH,t,e,window.innerWidth,window.innerHeight);this.hudEl.style.maxHeight=`${s.maxHeight}px`,this.hudEl.style.transformOrigin=s.origin,this.hudEl.style.left=`${s.x}px`,this.hudEl.style.top=`${s.y}px`}bindTouchControl(){const t=document.getElementById("castTouchLayer"),e=(i,n)=>{if(!this.controlActive)return;const o=this.cachedVideoRect??this.videoEl.getBoundingClientRect(),r=re(n.clientX,n.clientY,o,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);!r.inside&&i==="down"||this.sendControl({t:"touch",action:i,x:r.x,y:r.y,id:n.pointerId||0})};t.addEventListener("pointerdown",i=>{this.hudOpen&&this.setHudOpen(!1),this.pointerDown=!0,this.cachedVideoRect=this.videoEl.getBoundingClientRect(),t.setPointerCapture?.(i.pointerId),e("down",i)}),t.addEventListener("pointermove",i=>{if(!this.pointerDown)return;const n=performance.now();n-this.lastMoveSentTs<10||(this.lastMoveSentTs=n,e("move",i))});const s=i=>{this.pointerDown&&(this.pointerDown=!1,e("up",i),this.cachedVideoRect=null)};t.addEventListener("pointerup",s),t.addEventListener("pointercancel",s),t.addEventListener("wheel",i=>{if(!this.controlActive)return;i.preventDefault();const n=this.videoEl.getBoundingClientRect(),o=re(i.clientX,i.clientY,n,this.videoEl.videoWidth,this.videoEl.videoHeight,this.objectFit);o.inside&&this.sendControl({t:"wheel",dx:i.deltaX,dy:i.deltaY,x:o.x,y:o.y})},{passive:!1})}sendControl(t){const e=JSON.stringify(t);this.dc&&this.dc.readyState==="open"?this.dc.send(e):this.opts.ws.sendJson({type:"control",payload:t})}joinIfReady(t=!1){this.opts.ws.isConnected()&&this.opts.ws.sendJson({type:"rtc_join",wantAudio:this.audioMode!=="phone",forceTakeover:t})}async handleWsMessage(t){const e=t.type;if(e==="status"){const s=t.info;this.syncHostCapabilities(s??null),s?.casting&&!this.pc&&!this.fmp4Player.isActive()&&!this.preemptedByPeer?this.joinIfReady():s&&!s.casting&&(this.preemptedByPeer=!1,this.takeoverBtn.style.display="none",this.closePeer());return}if(e==="fmp4_init"){const s=typeof t.codec=="string"?t.codec:void 0;this.activeCodec="H264-MSE",this.fmp4Player.attach(this.videoEl,{onFirstFrame:()=>{this.lastPresentedAtMs=performance.now(),this.autoplayBlocked=!1,this.playOverlayBtn.style.display="none",this.compatFallbackBtn.style.display="none",this.placeholderEl.style.display="none"},onError:i=>this.showToast(i)},s);return}if(e==="rtc_preempted"){this.preemptedByPeer=!0,this.closePeer(),this.placeholderEl.style.display="flex",this.placeholderTitleEl.textContent="已在其他车机标签页接管投屏",this.placeholderDescEl.textContent="为避免多标签页争抢局域网带宽导致卡顿，当前页已暂停接收",this.takeoverBtn.style.display="inline-flex",this.compatFallbackBtn.style.display="none";return}if(e==="rtc_offer"){this.preemptedByPeer=!1,this.takeoverBtn.style.display="none";const s=Number(t.sessionId||0),i=t.sdp;if(!i)return;await this.acceptOffer(s,i);return}if(e==="rtc_ice"){const s=Number(t.sessionId||0),i=t.candidate;this.pc&&s===this.activeSessionId&&i&&this.pc.addIceCandidate(i).catch(()=>{});return}e==="rtc_closed"&&this.closePeer()}async acceptOffer(t,e){this.closePeer(),this.activeSessionId=t;const s=new RTCPeerConnection({iceServers:[]});this.pc=s,s.ondatachannel=r=>{r.channel.label==="control"&&(this.dc=r.channel)},s.ontrack=r=>{const l=r.receiver;if(l){try{l.playoutDelayHint=0}catch{}try{"jitterBufferTarget"in l&&(l.jitterBufferTarget=0)}catch{}}try{"contentHint"in r.track&&(r.track.contentHint="motion")}catch{}const c=r.streams&&r.streams[0]?r.streams[0]:new MediaStream([r.track]),d=()=>{s===this.pc&&(this.lastPresentedAtMs=performance.now(),this.autoplayBlocked=!1,this.playOverlayBtn.style.display="none",this.compatFallbackBtn.style.display="none",this.placeholderEl.style.display="none")},p=()=>{const u=this.videoEl.play();u&&typeof u.catch=="function"&&u.catch(y=>{y?.name==="NotAllowedError"&&(this.videoEl.muted=!0,this.videoEl.play().catch(()=>{this.autoplayBlocked=!0,this.playOverlayBtn.style.display="inline-flex",this.placeholderEl.style.display="flex"}))})};this.videoEl.srcObject=c,this.videoEl.muted=this.audioMode!=="browser",this.videoEl.disablePictureInPicture=!0,this.videoEl.onloadedmetadata=p,this.videoEl.onplaying=d,r.track.onunmute=p;const h=this.videoEl;if(typeof h.requestVideoFrameCallback=="function"){const u=t;this.rvfcActiveSession=u;const y=()=>{if(!(s!==this.pc||this.rvfcActiveSession!==u))try{h.requestVideoFrameCallback(()=>{s!==this.pc||this.rvfcActiveSession!==u||(this.lastPresentedAtMs=performance.now(),this.placeholderEl.style.display!=="none"&&(this.placeholderEl.style.display="none"),y())})}catch{d()}};y()}p(),this.setHudOpen(!1)},s.onicecandidate=r=>{r.candidate&&this.opts.ws.sendJson({type:"rtc_ice",sessionId:t,candidate:r.candidate})};let i=!1;const n=()=>{if(s!==this.pc)return;const r=s.connectionState,l=s.iceConnectionState;if(r==="failed"||l==="failed"){if(this.placeholderEl.style.display="flex",!i&&this.opts.getInfo()?.casting&&!this.preemptedByPeer){i=!0;const c=this.recovery.nextReconnectDelayMs();this.reconnectTimer!==null&&window.clearTimeout(this.reconnectTimer),this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,s===this.pc&&this.opts.getInfo()?.casting&&!this.preemptedByPeer&&this.joinIfReady()},c)}}else(r==="disconnected"||r==="closed")&&(this.placeholderEl.style.display="flex")};s.onconnectionstatechange=n,s.oniceconnectionstatechange=n,await s.setRemoteDescription(e);try{const r=RTCRtpReceiver.getCapabilities?.("video");if(r?.codecs?.length){const l=r.codecs.filter(d=>d.mimeType.toLowerCase()==="video/h264"),c=r.codecs.filter(d=>d.mimeType.toLowerCase()!=="video/h264");l.length>0&&s.getTransceivers().forEach(d=>{d.receiver?.track?.kind==="video"&&typeof d.setCodecPreferences=="function"&&d.setCodecPreferences([...l,...c])})}}catch{}const o=await s.createAnswer();await s.setLocalDescription(o),this.opts.ws.sendJson({type:"rtc_answer",sessionId:t,sdp:s.localDescription})}closePeer(){if(this.dc){try{this.dc.close()}catch{}this.dc=null}if(this.pc){try{this.pc.close()}catch{}this.pc=null}this.fmp4Player.destroy(),this.videoEl.srcObject=null,this.rvfcActiveSession=0,this.lastPresentedAtMs=null,this.lastPacketsReceived=0,this.lastFramesDecoded=0,this.autoplayBlocked=!1,this.recovery.reset(),this.lastBytesReceived=0,this.activeCodec="",this.activeBitrateMbps="",this.placeholderEl.style.display="flex"}setHudOpen(t){this.hudOpen=t,this.moreBtnEl.classList.toggle("active",t),this.hudShieldEl.style.display=t?"block":"none",t?(this.hudEl.classList.remove("dim"),this.positionPopover()):this.hudEl.classList.add("dim"),this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),t?(this.barEl.classList.remove("idle-dim"),this.dockIdleTimer!==null&&window.clearTimeout(this.dockIdleTimer),this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500)):this.scheduleDockIdleDim()}bumpHud(){this.hudOpen&&(this.hudTimer!==null&&(window.clearTimeout(this.hudTimer),this.hudTimer=null),this.hudTimer=window.setTimeout(()=>{this.pc&&this.setHudOpen(!1)},6500))}async updateStats(){if(!this.showStats)return;const t=this.videoEl.getVideoPlaybackQuality?.(),e=performance.now();let s="--",i="0/0";if(t){const l=(e-this.lastStatsTs)/1e3;l>.2&&t.totalVideoFrames>=this.lastFrames&&(s=((t.totalVideoFrames-this.lastFrames)/l).toFixed(1)),this.lastFrames=t.totalVideoFrames,this.lastStatsTs=e,i=`${t.droppedVideoFrames}/${t.totalVideoFrames}`}if(this.pc)try{const l=await this.pc.getStats(),c=new Map;let d=null;if(l.forEach(p=>{p.type==="codec"&&typeof p.mimeType=="string"?c.set(p.id,p.mimeType.replace(/^video\//i,"").toUpperCase()):p.type==="inbound-rtp"&&(p.kind==="video"||p.mediaType==="video")&&(d=p)}),d){const p=d.codecId;typeof p=="string"&&c.has(p)&&(this.activeCodec=c.get(p)||"");const h=Number(d.bytesReceived||0),u=(e-this.lastBytesTs)/1e3;if(this.lastBytesReceived>0&&u>.2&&h>=this.lastBytesReceived){const y=(h-this.lastBytesReceived)*8/(u*1e6);this.activeBitrateMbps=`${y.toFixed(1)}Mbps`}this.lastBytesReceived=h,this.lastBytesTs=e}}catch{}const n=this.videoEl.videoWidth?`${this.videoEl.videoWidth}x${this.videoEl.videoHeight}`:"--",o=this.dc?.readyState==="open"?"DC就绪":"WS反控",r=[this.activeCodec,n,`${s} FPS`,this.activeBitrateMbps,`丢帧 ${i}`,o].filter(Boolean);this.statsEl.textContent=r.join(" · ")}syncHostCapabilities(t){const e=t?.platform==="ios",s=!!(t&&(t.platform==="android"||t.appsAvailable)),i=!!(t?.advancedEnabled&&t?.shizukuReady),n=!!(i&&t?.virtualMode),o=!!(t?.casting&&!t?.virtualMode&&!e);(o!==this.isMirrorNavMode||this.barEl.dataset.mode!==(o?"mirror":"compact"))&&(this.isMirrorNavMode=o,this.barEl.dataset.mode=o?"mirror":"compact",this.applyDockedPosition(!1)),e?(this.controlActive=!1,this.controlBtn.className="cast-tile-btn",this.controlBtn.disabled=!0,this.controlBtn.innerHTML=`<span class="tile-ico">${m("lock",20)}</span><span class="tile-txt">iOS 仅观看</span>`):this.controlBtn.disabled=!1,this.proSectionEl.style.display=s?"flex":"none",this.textBtn.style.display=i?"inline-flex":"none",this.screenBtn.style.display=i?"inline-flex":"none",this.virtualRowsEl.style.display=n?"flex":"none",this.appsDpiBarEl.style.display=n?"flex":"none",this.stopVirtualBtn.style.display=n?"inline-flex":"none",this.currentScreenOff=!!t?.screenOff,this.screenBtn.innerHTML=this.currentScreenOff?`${m("sun",15)}<span>唤醒手机</span>`:`${m("moon",15)}<span>物理熄屏</span>`,this.screenBtn.classList.toggle("active",this.currentScreenOff),typeof t?.virtualDpi=="number"&&t.virtualDpi>0&&(this.currentVirtualDpi=t.virtualDpi,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`),typeof t?.forceLandscape=="boolean"&&(this.forceLandscapeOn=t.forceLandscape,this.landscapeBtn.textContent=this.forceLandscapeOn?"已强制横屏":"默认",this.landscapeBtn.classList.toggle("active",this.forceLandscapeOn)),this.syncDrawerToolbar(),this.hudOpen&&this.positionPopover()}syncDrawerToolbar(){document.querySelectorAll("[data-app-tab]").forEach(t=>{t.classList.toggle("active",t.dataset.appTab===this.activeAppTab)}),document.querySelectorAll("[data-launch-mode]").forEach(t=>{t.classList.toggle("active",t.dataset.launchMode===this.launchMode)}),document.querySelectorAll("[data-quick-dpi]").forEach(t=>{t.classList.toggle("active",Number(t.dataset.quickDpi)===this.currentVirtualDpi)})}showToast(t){this.toastEl.textContent=t,this.toastEl.style.display="block",this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{this.toastEl.style.display="none"},2200)}closeModals(){this.appsModalEl.style.display="none",this.textModalEl.style.display="none"}async openAppsDrawer(){this.closeModals(),this.appsModalEl.style.display="flex",this.appsSearchEl.value="",this.cachedApps.length===0&&(this.appsGridEl.innerHTML='<div class="cast-apps-empty">正在加载手机应用列表...</div>');try{const t=await B("/api/apps");if(!t.ok)throw new Error(`HTTP ${t.status}`);this.cachedApps=await t.json(),this.renderAppsGrid("")}catch{this.appsGridEl.innerHTML='<div class="cast-apps-empty">读取应用列表失败，请确认手机端 JY Cast 服务在线</div>'}}renderAppsGrid(t){const e=Rt(this.cachedApps,this.activeAppTab,t,this.pinnedPkgs);if(e.length===0){this.appsGridEl.innerHTML='<div class="cast-apps-empty">未检测到车机版或 HD 版应用（推荐安装汽水音乐车载版、高德车机版、QQ音乐车机版、B站 HD）</div>';return}this.appsGridEl.innerHTML="";for(const s of e){const i=this.pinnedPkgs.has(s.packageName),n=document.createElement("div");n.className="cast-app-item",n.setAttribute("role","button"),n.tabIndex=0;const o=document.createElement("button");o.className=`cast-app-pin${i?" pinned":""}`,o.title=i?"取消置顶":"置顶到横屏优选",o.innerHTML=m(i?"starFilled":"star",14),o.addEventListener("click",h=>{h.stopPropagation(),this.pinnedPkgs.has(s.packageName)?this.pinnedPkgs.delete(s.packageName):this.pinnedPkgs.add(s.packageName),De(this.pinnedPkgs),this.renderAppsGrid(this.appsSearchEl.value)});const r=document.createElement("span");r.className="cast-app-badge",r.style.background=s.color||"#6B21D9";const l=Array.from(s.label)[0]||"A",c=document.createElement("img");c.className="cast-app-icon",c.alt="",c.loading="lazy",c.src=H(`/api/apps/icon?pkg=${encodeURIComponent(s.packageName)}`),c.addEventListener("error",()=>{c.remove(),r.textContent=l}),r.appendChild(c);const d=document.createElement("span");d.className="cast-app-label",d.textContent=s.label;const p=document.createElement("span");p.className="cast-app-tag",p.textContent=s.categoryLabel||"车机/HD",n.append(o,r,d,p),n.addEventListener("click",()=>void this.launchRemoteApp(s)),this.appsGridEl.appendChild(n)}}async launchRemoteApp(t){this.closeModals();try{const s=await(await B("/api/apps/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageName:t.packageName,activityName:t.activityName,mode:"fullscreen"})})).json();this.showToast(s.ok?`已切换至：${t.label}`:`切换 ${t.label} 失败${s.error?`：${s.error}`:""}`)}catch{this.showToast(`切换 ${t.label} 失败`)}}openTextModal(){this.closeModals(),this.textModalEl.style.display="flex",this.textInputEl.value="",window.setTimeout(()=>this.textInputEl.focus(),60)}async submitRemoteText(t){const e=this.textInputEl.value;if(!e.trim()){this.showToast("请输入要发送的文字");return}try{const s=await B("/api/shizuku/text",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:e,paste:t})});if(!s.ok)throw new Error(`HTTP ${s.status}`);this.closeModals(),this.showToast(t?"已发送并粘贴到手机":"已写入手机剪贴板")}catch{this.showToast("发送文字失败，请检查高级模式连接")}}async toggleRemoteScreenPower(){const t=this.currentScreenOff;try{const s=await(await B("/api/shizuku/screen",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({on:t})})).json();s.ok?(this.currentScreenOff=!!s.screenOff,this.screenBtn.innerHTML=this.currentScreenOff?`${m("sun",15)}<span>唤醒手机</span>`:`${m("moon",15)}<span>物理熄屏</span>`,this.screenBtn.classList.toggle("active",this.currentScreenOff),this.showToast(this.currentScreenOff?"手机屏幕已熄灭（投屏与触控不受影响）":"已唤醒手机屏幕")):this.showToast("当前设备不支持物理熄屏")}catch{this.showToast("切换手机物理屏幕失败")}this.bumpHud()}async cycleVirtualDpi(){const t=[160,180,200,240,280],e=t.indexOf(this.currentVirtualDpi),s=t[(e+1)%t.length];await this.applyVirtualDpi(s),this.bumpHud()}async applyVirtualDpi(t){try{const s=await(await B("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dpi:t})})).json();this.currentVirtualDpi=s.dpi||t,this.dpiBtn.textContent=`${this.currentVirtualDpi} DPI`,this.syncDrawerToolbar(),this.showToast(`副屏缩放已切换为 ${this.currentVirtualDpi} DPI`)}catch{this.showToast("调整副屏 DPI 失败")}}async toggleForceLandscape(){const t=!this.forceLandscapeOn;try{(await(await B("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({forceLandscape:t})})).json()).ok?(this.forceLandscapeOn=t,this.landscapeBtn.textContent=t?"已强制横屏":"默认",this.landscapeBtn.classList.toggle("active",t),this.showToast(t?"已开启副屏强制横屏":"已恢复默认旋转策略")):this.showToast("仅独立虚拟副屏支持强制横屏")}catch{this.showToast("设置强制横屏失败")}this.bumpHud()}destroy(){this.opts.ws.sendJson({type:"rtc_leave"}),this.closePeer(),this.pcmPlayer.destroy(),this.dragRafId!==null&&(window.cancelAnimationFrame(this.dragRafId),this.dragRafId=null),window.removeEventListener("resize",this.handleResizeBound),window.removeEventListener("pagehide",this.handlePageHideBound),document.removeEventListener("visibilitychange",this.handleVisibilityBound),this.resizeObserver?.disconnect(),this.resizeObserver=null,this.unsubFs?.(),this.hudTimer!==null&&window.clearTimeout(this.hudTimer),this.dockIdleTimer!==null&&window.clearTimeout(this.dockIdleTimer),this.statsTimer!==null&&window.clearInterval(this.statsTimer),this.healthTimer!==null&&window.clearInterval(this.healthTimer),this.reconnectTimer!==null&&window.clearTimeout(this.reconnectTimer),this.viewportTimer!==null&&window.clearTimeout(this.viewportTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.unsubJson?.(),this.unsubBin?.(),this.unsubState?.()}}function Vs(){try{const a=F.getItem(He);if(a){const t=JSON.parse(a);if(t.edge==="left"||t.edge==="right"||t.edge==="top"||t.edge==="bottom")return{edge:t.edge,ratio:typeof t.ratio=="number"?$(t.ratio,0,1):.5}}}catch{}return{edge:"left",ratio:.5}}function Us(a){F.setItem(He,JSON.stringify(a))}const qe="jycast_media_pos_v1",Mt=[1,1.25,1.5,2];class Ws{constructor(t){this.roots=[],this.activeRootId="",this.currentPath="",this.items=[],this.currentItem=null,this.speedIdx=0,this.singleLoop=!1,this.lastSavedAt=0,this.unsubFs=null,this.opts=t,this.filter=t.initialFilter??"all",this.buildDom(),this.loadRoots()}buildDom(){this.opts.container.innerHTML=`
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
                <button class="stage-sub-pill ${this.filter==="video"?"active":""}" data-mfilter="video">${m("film",15)}<span>电影</span></button>
                <button class="stage-sub-pill ${this.filter==="audio"?"active":""}" data-mfilter="audio">${m("music",15)}<span>音乐</span></button>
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
                    <div class="media-disc-core">${m("music",34)}</div>
                  </div>
                  <div class="media-audio-title" id="mediaAudioTitle">无损音乐台</div>
                  <div class="media-audio-meta" id="mediaAudioMeta">本地局域网无损原声直出</div>
                </div>
              </div>
              <div class="media-now-bar">
                <span class="media-now-title" id="mediaNowTitle">请选择左侧电影或无损音乐</span>
                <div class="media-controls-bar">
                  <button class="btn jy-btn-inline" id="mediaSeekBackBtn" title="快退 15 秒">${m("rewind",16)}<span>15s</span></button>
                  <button class="btn jy-btn-inline" id="mediaPrevBtn" title="上一曲">${m("prev",18)}</button>
                  <button class="btn primary jy-btn-inline" id="mediaPlayToggleBtn" title="播放/暂停">${m("playPause",18)}</button>
                  <button class="btn jy-btn-inline" id="mediaNextBtn" title="下一曲">${m("next",18)}</button>
                  <button class="btn jy-btn-inline" id="mediaSeekFwdBtn" title="快进 15 秒"><span>15s</span>${m("forward",16)}</button>
                  <button class="btn" id="mediaSpeedBtn" title="切换倍速">1.0x</button>
                  <button class="btn jy-btn-inline" id="mediaLoopBtn" title="切换循环模式">${m("repeatAll",16)}<span>连播</span></button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    `,this.videoEl=document.getElementById("mediaPlayer"),this.audioStageEl=document.getElementById("mediaAudioStage"),this.audioTitleEl=document.getElementById("mediaAudioTitle"),this.audioMetaEl=document.getElementById("mediaAudioMeta"),this.audioDiscEl=document.getElementById("mediaDisc"),this.nowTitleEl=document.getElementById("mediaNowTitle"),this.playToggleBtn=document.getElementById("mediaPlayToggleBtn"),this.speedBtn=document.getElementById("mediaSpeedBtn"),this.loopBtn=document.getElementById("mediaLoopBtn"),document.getElementById("mediaBackBtn")?.addEventListener("click",()=>this.opts.navigate("/portal")),document.getElementById("mediaUpBtn")?.addEventListener("click",()=>this.goUp());const t=document.getElementById("mediaFsBtn"),e=()=>{if(!t)return;const s=X();t.classList.toggle("active",s);const i=t.querySelector(".dock-icon-label");i&&(i.textContent=s?"退出":"全屏")};this.unsubFs=ut(e),e(),t?.addEventListener("click",()=>{const s=this.currentItem?.kind==="video"?this.videoEl:document.documentElement;pt(s).then(e)}),document.getElementById("mediaPrevBtn")?.addEventListener("click",()=>this.playRelative(-1)),document.getElementById("mediaNextBtn")?.addEventListener("click",()=>this.playRelative(1)),document.getElementById("mediaSeekBackBtn")?.addEventListener("click",()=>{this.videoEl.currentTime=Math.max(0,(this.videoEl.currentTime||0)-15)}),document.getElementById("mediaSeekFwdBtn")?.addEventListener("click",()=>{const s=Number.isFinite(this.videoEl.duration)?this.videoEl.duration:1/0;this.videoEl.currentTime=Math.min(s,(this.videoEl.currentTime||0)+15)}),this.playToggleBtn.addEventListener("click",()=>{this.videoEl.paused?this.videoEl.play().catch(()=>{}):this.videoEl.pause()}),this.speedBtn.addEventListener("click",()=>{this.speedIdx=(this.speedIdx+1)%Mt.length;const s=Mt[this.speedIdx];this.videoEl.playbackRate=s,this.speedBtn.textContent=`${s.toFixed(s%1===0?1:2)}x`}),this.loopBtn.addEventListener("click",()=>{this.singleLoop=!this.singleLoop,this.videoEl.loop=this.singleLoop,this.loopBtn.innerHTML=this.singleLoop?`${m("repeatOne",16)}<span>单曲</span>`:`${m("repeatAll",16)}<span>连播</span>`}),document.querySelectorAll("[data-mfilter]").forEach(s=>{s.addEventListener("click",()=>{const i=s.dataset.mfilter;i&&(this.filter=i,document.querySelectorAll("[data-mfilter]").forEach(n=>n.classList.toggle("active",n.dataset.mfilter===i)),this.renderList())})}),this.videoEl.addEventListener("play",()=>{this.playToggleBtn.innerHTML=m("pause",18),this.audioDiscEl.classList.add("spinning")}),this.videoEl.addEventListener("pause",()=>{this.playToggleBtn.innerHTML=m("play",18),this.audioDiscEl.classList.remove("spinning"),this.saveCurrentProgress(!0)}),this.videoEl.addEventListener("timeupdate",()=>this.saveCurrentProgress(!1)),this.videoEl.addEventListener("ended",()=>{this.clearCurrentProgress(),this.singleLoop||this.playRelative(1)}),"mediaSession"in navigator&&(navigator.mediaSession.setActionHandler("previoustrack",()=>this.playRelative(-1)),navigator.mediaSession.setActionHandler("nexttrack",()=>this.playRelative(1)),navigator.mediaSession.setActionHandler("play",()=>this.videoEl.play().catch(()=>{})),navigator.mediaSession.setActionHandler("pause",()=>this.videoEl.pause()))}async loadRoots(){try{const t=await B("/api/media/roots");this.roots=await t.json(),this.renderRoots(),this.roots.length>0?(this.activeRootId=this.roots[0].id,this.currentPath="",await this.loadList()):document.getElementById("mediaList").innerHTML='<div class="media-item">尚未在手机 JY Cast 的「影音」页添加本地电影或音乐文件夹</div>'}catch{document.getElementById("mediaList").innerHTML='<div class="media-item">加载目录失败，请确认手机端 JY Cast 服务已开启</div>'}}renderRoots(){const t=document.getElementById("mediaRoots");t.innerHTML="";for(const e of this.roots){const s=document.createElement("button");s.className="btn jy-btn-inline"+(e.id===this.activeRootId?" primary":""),s.innerHTML=`${m("folder",15)}<span>${Tt(e.name)}</span>`,s.onclick=()=>{this.activeRootId=e.id,this.currentPath="",this.renderRoots(),this.loadList()},t.appendChild(s)}}async loadList(){const t=new URLSearchParams({rootId:this.activeRootId,path:this.currentPath}),s=await(await B(`/api/media/list?${t.toString()}`)).json();this.items=s.items||[],this.renderList()}getVisibleItems(){return this.filter==="all"?this.items:this.items.filter(t=>t.isDir||t.kind===this.filter)}renderList(){const t=document.getElementById("mediaList");t.innerHTML="";const e=this.getVisibleItems();if(e.length===0){t.innerHTML='<div class="media-item">当前目录暂无匹配文件，可切换上方筛选或进入子文件夹</div>';return}const s=yt();for(const i of e){const n=document.createElement("div"),o=this.currentItem?.path===i.path;n.className="media-item"+(o?" active":"");const r=i.isDir?m("folder",16):i.kind==="video"?m("film",16):i.kind==="audio"?m("music",16):m("code",16),l=s[this.progressKeyFor(i.path)],c=!i.isDir&&l&&l>10?` · 续播 ${Gs(l)}`:"",d=i.isDir?"":ue(i.size)+c;n.innerHTML=`<span class="media-row-name">${r}<span>${Tt(i.name)}</span></span><span class="media-row-meta">${Tt(d)}</span>`,n.onclick=()=>{i.isDir?(this.currentPath=i.path,this.loadList()):(i.kind==="video"||i.kind==="audio")&&this.playItem(i)},t.appendChild(n)}}playItem(t){this.saveCurrentProgress(!0),this.currentItem=t;const e=t.kind==="audio";if(this.audioStageEl.style.display=e?"flex":"none",e){const n=t.name.includes(".")?t.name.split(".").pop().toUpperCase():"AUDIO";this.audioTitleEl.textContent=t.name.replace(/\.[^.]+$/,""),this.audioMetaEl.textContent=`${n} · ${ue(t.size)} · 本地无损直出`}const s=new URLSearchParams({rootId:this.activeRootId,path:t.path});this.videoEl.src=H(`/api/media/stream?${s.toString()}`),this.videoEl.playbackRate=Mt[this.speedIdx],this.videoEl.loop=this.singleLoop;const i=yt()[this.progressKeyFor(t.path)];if(i&&i>8&&t.kind==="video"){const n=()=>{Number.isFinite(this.videoEl.duration)&&i<this.videoEl.duration-10&&(this.videoEl.currentTime=i),this.videoEl.removeEventListener("loadedmetadata",n)};this.videoEl.addEventListener("loadedmetadata",n)}this.videoEl.play().catch(()=>{}),this.nowTitleEl.textContent=t.name,"mediaSession"in navigator&&(navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:e?"JY Cast 无损音乐台":"JY Cast 本地车机影院"})),this.renderList()}playRelative(t){const e=this.getVisibleItems().filter(n=>!n.isDir&&(n.kind==="video"||n.kind==="audio"));if(e.length===0)return;const s=e.findIndex(n=>n.path===this.currentItem?.path),i=s<0?0:(s+t+e.length)%e.length;this.playItem(e[i])}goUp(){if(!this.currentPath)return;const t=this.currentPath.split("/").filter(Boolean);t.pop(),this.currentPath=t.join("/"),this.loadList()}progressKeyFor(t){return`${this.activeRootId}:${t}`}saveCurrentProgress(t){if(!this.currentItem||this.currentItem.kind!=="video")return;const e=performance.now();if(!t&&e-this.lastSavedAt<3e3)return;const s=this.videoEl.currentTime||0,i=this.videoEl.duration||0;if(s<8||i>0&&s/i>.96)return;this.lastSavedAt=e;const n=yt();n[this.progressKeyFor(this.currentItem.path)]=Math.floor(s),pe(n)}clearCurrentProgress(){if(!this.currentItem)return;const t=yt();delete t[this.progressKeyFor(this.currentItem.path)],pe(t)}destroy(){this.saveCurrentProgress(!0),this.unsubFs?.(),this.videoEl.pause(),this.videoEl.removeAttribute("src"),this.videoEl.load()}}function yt(){try{const a=localStorage.getItem(qe);if(a)return JSON.parse(a)}catch{}return{}}function pe(a){try{const t=Object.entries(a).slice(-60);localStorage.setItem(qe,JSON.stringify(Object.fromEntries(t)))}catch{}}function Gs(a){const t=Math.floor(a/60),e=Math.floor(a%60);return`${t}:${String(e).padStart(2,"0")}`}function ue(a){return a>=1024*1024*1024?(a/(1024*1024*1024)).toFixed(1)+" GB":a>=1024*1024?(a/(1024*1024)).toFixed(1)+" MB":a>=1024?Math.round(a/1024)+" KB":a+" B"}function Tt(a){return a.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}const js=new Set(["none","nebula","aurora","sunset","ocean","ltpo_stars","custom"]),Ys=new Set(["none","fluid","weather","music","car","html"]),zs={ia_fluid:"fluid",ia_weather:"weather",ia_music:"music",ia_car:"car",ia_html:"html"},Ht={portalMode:"dashboard",theme:"dark",showClock:!0,showStatusBar:!0,customSiteEntry:"index.html",wallpaper:"none",interactiveOverlay:"none",activeWallpaperId:"",wallpaperDim:45,wallpaperVersion:0,wallpaperBurnInGuard:!0,widgets:[{id:"cast",type:"cast",title:"实时投屏",subtitle:"低延迟音画同步 + 触摸反控",color:"#0284c7",enabled:!0,order:0},{id:"media",type:"media",title:"本地影音库",subtitle:"60fps 硬件直解播放",color:"#16a34a",enabled:!0,order:1},{id:"custom",type:"custom",title:"自定义站点",subtitle:"打开托管的本地 HTML 页面",color:"#7c3aed",enabled:!0,order:2},{id:"bili",type:"link",title:"B站极速版",subtitle:"m.bilibili.com",url:"https://m.bilibili.com",color:"#db2777",enabled:!0,order:3}]};function qt(a){if(!a||typeof a!="object")return structuredClone(Ht);const t=Array.isArray(a.widgets)?a.widgets.filter(p=>!!(p&&typeof p.id=="string"&&typeof p.title=="string")).map((p,h)=>({id:p.id,type:p.type??"link",title:p.title,subtitle:p.subtitle??"",url:p.url,color:p.color||"#1e293b",enabled:p.enabled!==!1,order:typeof p.order=="number"?p.order:h})).sort((p,h)=>p.order-h.order):structuredClone(Ht.widgets),e=typeof a.wallpaper=="string"?a.wallpaper:"",s=zs[e],i=js.has(e)?e:"none",n=typeof a.interactiveOverlay=="string"?a.interactiveOverlay:void 0,o=n&&Ys.has(n)?n:s??"none",r=typeof a.activeWallpaperId=="string"?a.activeWallpaperId.trim():"",l=typeof a.wallpaperDim=="number"&&Number.isFinite(a.wallpaperDim)?a.wallpaperDim:45,c=Math.max(20,Math.min(75,Math.round(l))),d=typeof a.wallpaperVersion=="number"&&Number.isFinite(a.wallpaperVersion)?a.wallpaperVersion:0;return{portalMode:a.portalMode==="custom_site"?"custom_site":"dashboard",theme:a.theme==="frost"?"frost":a.theme==="amoled"?"amoled":a.theme==="light"?"light":"dark",showClock:a.showClock!==!1,showStatusBar:a.showStatusBar!==!1,customSiteEntry:typeof a.customSiteEntry=="string"&&a.customSiteEntry.trim()?a.customSiteEntry.trim():"index.html",wallpaper:i,interactiveOverlay:o,activeWallpaperId:r,wallpaperDim:c,wallpaperVersion:d,wallpaperBurnInGuard:a.wallpaperBurnInGuard!==!1,widgets:t}}function Xs(a){return[...a.widgets].filter(t=>t.enabled).sort((t,e)=>t.order-e.order)}const me="cosEdgeVignette",Js=6,Ks=18;function Qs(a){if(typeof document>"u"||!document.body)return null;let t=document.getElementById(me);return t||(t=document.createElement("div"),t.id=me,t.className="cos-edge-vignette",t.setAttribute("aria-hidden","true"),document.body.appendChild(t)),t.style.display=a?"none":"block",t}function fe(a,t,e){const s=a.indexOf(t),i=a.indexOf(e);return s<0||i<0||i>=s?"right":"left"}function gt(a,t){const e=a.querySelectorAll(t),s=Math.min(e.length,Js);for(let i=0;i<s;i++){const n=e[i];n.style.animationDelay=`${i*Ks}ms`,n.classList.add("cos-stagger-in"),n.addEventListener("animationend",()=>{n.classList.remove("cos-stagger-in"),n.style.animationDelay=""},{once:!0})}}function j(a,t){if(!a){t?.();return}a.dataset.closing!=="1"&&(a.dataset.closing="1",a.classList.add("cos-modal-closing"),window.setTimeout(()=>{a.remove(),t?.()},170))}const Ve=[{id:"frost",label:"雾影琉璃",shortDesc:"息屏相框同款高透烟熏毛玻璃 · 壁纸直透"},{id:"light",label:"冰透凝霜",shortDesc:"昼间冰蓝釉面双层玻璃 · 清透高对比"},{id:"dark",label:"曜夜光场",shortDesc:"夜间深海冰曜玻璃 · 低眩光护眼"},{id:"amoled",label:"纯黑 LTPO",shortDesc:"95%+ 纯黑省电像素 · 极致防烧屏"}],Ue="jycast_web_theme_v1",Bt=[[0,0],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];let ee="dark",xt=0,ve=null;function Zs(a){return a==="frost"?"frost":a==="light"?"light":a==="amoled"?"amoled":"dark"}function ti(a){return Ve.find(t=>t.id===a)?.label||"曜夜光场"}function ei(){const a=F.getItem(Ue);return a==="frost"||a==="dark"||a==="light"||a==="amoled"?a:null}function si(a){F.setItem(Ue,a)}function ct(){return ee}function Y(a,t=!1){const e=Zs(a);ee=e,t&&si(e);const s=document.documentElement,i=document.body;s.classList.toggle("theme-frost",e==="frost"),s.classList.toggle("theme-light",e==="light"),s.classList.toggle("theme-amoled",e==="amoled"),s.classList.toggle("theme-dark",e==="dark"),i.classList.toggle("frost",e==="frost"),i.classList.toggle("light",e==="light"),i.classList.toggle("amoled",e==="amoled");const n=e==="light"?"light only":"dark only";s.style.colorScheme=n,i.style.colorScheme=n;const o=document.getElementById("metaThemeColor");o&&(o.content=e==="light"?"#e7f0fa":e==="amoled"?"#000000":e==="frost"?"#0a0e18":"#080b12")}function ii(a=ee){return a==="frost"?"light":a==="light"?"dark":a==="dark"?"amoled":"frost"}function ai(){if(ve!==null)return;const a=()=>{const[t,e]=Bt[xt%Bt.length];document.documentElement.style.setProperty("--ltpo-shift-x",`${t}px`),document.documentElement.style.setProperty("--ltpo-shift-y",`${e}px`),xt=(xt+1)%Bt.length};a(),ve=window.setInterval(a,18e4)}const ni="modulepreload",oi=function(a){return"/"+a},ye={},li=function(t,e,s){let i=Promise.resolve();if(e&&e.length>0){let o=function(c){return Promise.all(c.map(d=>Promise.resolve(d).then(p=>({status:"fulfilled",value:p}),p=>({status:"rejected",reason:p}))))};document.getElementsByTagName("link");const r=document.querySelector("meta[property=csp-nonce]"),l=r?.nonce||r?.getAttribute("nonce");i=o(e.map(c=>{if(c=oi(c),c in ye)return;ye[c]=!0;const d=c.endsWith(".css"),p=d?'[rel="stylesheet"]':"";if(document.querySelector(`link[href="${c}"]${p}`))return;const h=document.createElement("link");if(h.rel=d?"stylesheet":ni,d||(h.as="script"),h.crossOrigin="",h.href=c,l&&h.setAttribute("nonce",l),document.head.appendChild(h),d)return new Promise((u,y)=>{h.addEventListener("load",u),h.addEventListener("error",()=>y(new Error(`Unable to preload CSS for ${c}`)))})}))}function n(o){const r=new Event("vite:preloadError",{cancelable:!0});if(r.payload=o,window.dispatchEvent(r),!r.defaultPrevented)throw o}return i.then(o=>{for(const r of o||[])r.status==="rejected"&&n(r.reason);return t().catch(n)})},Q=[{id:"rgb_border",label:"RGB 四周氛围灯",desc:"贴边流光灯槽随音乐呼吸跑马"},{id:"rgb_led_bar",label:"RGB 悬浮灯条",desc:"底部 48 段 LED 频谱 + 峰值帽倒影"},{id:"side_pillars",label:"双侧对称光柱",desc:"屏幕左右边对称律动不遮挡卡片"},{id:"vinyl_halo",label:"液态声波光环",desc:"封面取色多谐波有机声波圆环"},{id:"silk_wave",label:"底部丝绸声波",desc:"多层透明丝绸示波曲线柔和起伏"}],Z=[{id:"rainbow_rgb",label:"幻彩 RGB"},{id:"cover_sync",label:"封面取色"},{id:"jiyue_purple",label:"极越紫电"},{id:"ice_cyan",label:"冰蓝极光"},{id:"sunset_gold",label:"落日暖金"}];class ri{constructor(){this.barCount=48,this.levels=new Float32Array(48),this.peaks=new Float32Array(48),this.peakVel=new Float32Array(48),this.pulses=[],this.primaryRgb=[139,92,246],this.secondaryRgb=[56,189,248],this.targetPrimary=[139,92,246],this.targetSecondary=[56,189,248],this.sampledArtworkUrl="",this.energy=.35}setNowPlaying(t){const e=t?.active&&t.artworkUrl?t.artworkUrl:"";e&&e!==this.sampledArtworkUrl?(this.sampledArtworkUrl=e,this.sampleArtwork(e)):!e&&this.sampledArtworkUrl&&(this.sampledArtworkUrl="",this.targetPrimary=[139,92,246],this.targetSecondary=[56,189,248])}triggerPulse(t,e){this.pulses.push({x:t,y:e,r:16,maxR:280,alpha:.85}),this.pulses.length>10&&this.pulses.shift(),this.energy=Math.min(1.3,this.energy+.38)}render(t,e,s,i,n,o,r,l,c,d){t.clearRect(0,0,e,s);const p=!!(d?.active&&d.playing),h=!!d?.active,u=p?.96:h?.44:.36;this.energy+=(u-this.energy)*Math.min(1,n*3.8);const y=Math.min(1,n*2.6);for(let g=0;g<3;g++)this.primaryRgb[g]+=(this.targetPrimary[g]-this.primaryRgb[g])*y,this.secondaryRgb[g]+=(this.targetSecondary[g]-this.secondaryRgb[g])*y;this.stepSpectrum(i,n,p);const v=Math.max(.35,Math.min(1,l))*(c==="light"?.86:1);switch(o){case"rgb_border":this.drawRgbBorder(t,e,s,i,r,v,p);break;case"rgb_led_bar":this.drawRgbLedBar(t,e,s,i,r,v,c);break;case"side_pillars":this.drawSidePillars(t,e,s,i,r,v);break;case"vinyl_halo":this.drawVinylHalo(t,e,s,i,r,v,c);break;case"silk_wave":this.drawSilkWave(t,e,s,i,r,v);break}for(let g=this.pulses.length-1;g>=0;g--){const w=this.pulses[g];if(w.r+=(w.maxR-w.r)*Math.min(.24,n*4.5)+2.2,w.alpha*=Math.pow(.92,n*60),w.alpha<.02){this.pulses.splice(g,1);continue}t.save(),t.strokeStyle=this.colorAt(.3+g*.12,i,r,w.alpha*v),t.lineWidth=2.6,t.beginPath(),t.arc(w.x,w.y,w.r,0,Math.PI*2),t.stroke(),t.restore()}}stepSpectrum(t,e,s){const i=s?1:.32,n=s?Math.pow(Math.max(0,Math.sin(t*4.2)),4)*.42:.08*Math.sin(t*1.4);for(let o=0;o<this.barCount;o++){const r=o/(this.barCount-1),l=1-Math.abs(r-.5)*.65,c=Math.exp(-r*4.2)*n,d=(.5+.5*Math.sin(o*.42+t*5.2*i))*(.5+.5*Math.cos(o*.27-t*3.1*i))*l,p=.16*(.5+.5*Math.sin(o*1.15-t*8.4*i)),h=Math.min(1,(.14+c+d*.68+p)*this.energy),u=this.levels[o];this.levels[o]=h>u?u+(h-u)*Math.min(1,e*16):u+(h-u)*Math.min(1,e*6.5),this.levels[o]>=this.peaks[o]?(this.peaks[o]=this.levels[o],this.peakVel[o]=0):(this.peakVel[o]+=e*1.15,this.peaks[o]=Math.max(this.levels[o],this.peaks[o]-this.peakVel[o]*e))}}colorAt(t,e,s,i){const n=Math.max(0,Math.min(1,i)).toFixed(3);if(s==="rainbow_rgb")return`hsla(${(((t*300+e*56)%360+360)%360).toFixed(1)}, 96%, 62%, ${n})`;if(s==="cover_sync"){const r=.5+.5*Math.sin(t*Math.PI*2+e*1.1),l=Math.round(this.primaryRgb[0]*(1-r)+this.secondaryRgb[0]*r),c=Math.round(this.primaryRgb[1]*(1-r)+this.secondaryRgb[1]*r),d=Math.round(this.primaryRgb[2]*(1-r)+this.secondaryRgb[2]*r);return`rgba(${l}, ${c}, ${d}, ${n})`}return s==="jiyue_purple"?`hsla(${(258+Math.sin(t*Math.PI*2+e*1.3)*32).toFixed(1)}, 92%, 66%, ${n})`:s==="ice_cyan"?`hsla(${(192+Math.sin(t*Math.PI*2+e*1.2)*26).toFixed(1)}, 94%, 64%, ${n})`:`hsla(${(22+Math.sin(t*Math.PI*2+e*1.1)*24).toFixed(1)}, 96%, 60%, ${n})`}drawRgbBorder(t,e,s,i,n,o,r){const l=this.levels[4]*.5+this.levels[12]*.5,c=(44+l*54)*o,d=3.5+l*3,p=28;t.save(),t.globalCompositeOperation="lighter";for(let u=0;u<p;u++){const y=u/p,v=(u+1)/p,g=y*e,w=(v-y)*e+1.5,k=this.levels[Math.min(this.barCount-1,Math.floor(y*this.barCount))],M=c*(.72+k*.58),T=this.colorAt(y,i,n,(.42+k*.44)*o),S=t.createLinearGradient(0,0,0,M);S.addColorStop(0,T),S.addColorStop(.24,this.colorAt(y,i,n,(.18+k*.16)*o)),S.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=S,t.fillRect(g,0,w,M);const P=this.colorAt(1-y+.35,i,n,(.46+k*.46)*o),x=t.createLinearGradient(0,s,0,s-M*1.15);x.addColorStop(0,P),x.addColorStop(.24,this.colorAt(1-y+.35,i,n,(.2+k*.18)*o)),x.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=x,t.fillRect(g,s-M*1.15,w,M*1.15),t.fillStyle=this.colorAt(y,i,n,(r?.92:.65)*o),t.fillRect(g,0,w,d),t.fillStyle=this.colorAt(1-y+.35,i,n,(r?.92:.65)*o),t.fillRect(g,s-d,w,d)}const h=16;for(let u=0;u<h;u++){const y=u/h,v=(u+1)/h,g=y*s,w=(v-y)*s+1.5,k=this.levels[Math.min(this.barCount-1,Math.floor(y*this.barCount))],M=c*(.76+k*.55),T=t.createLinearGradient(0,0,M,0);T.addColorStop(0,this.colorAt(y+.7,i,n,(.44+k*.42)*o)),T.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=T,t.fillRect(0,g,M,w);const S=t.createLinearGradient(e,0,e-M,0);S.addColorStop(0,this.colorAt(1-y+.2,i,n,(.44+k*.42)*o)),S.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=S,t.fillRect(e-M,g,M,w),t.fillStyle=this.colorAt(y+.7,i,n,(r?.9:.6)*o),t.fillRect(0,g,d,w),t.fillStyle=this.colorAt(1-y+.2,i,n,(r?.9:.6)*o),t.fillRect(e-d,g,d,w)}t.restore()}drawRgbLedBar(t,e,s,i,n,o,r){const l=Math.max(48,e*.08),c=e-l*2,d=5,p=Math.max(6,(c-d*(this.barCount-1))/this.barCount),h=s-34,u=Math.min(220,s*.26),y=6,v=3,g=Math.max(8,Math.floor(u/(y+v)));t.save();const w=t.createLinearGradient(0,h-u*.6,0,s);w.addColorStop(0,"rgba(0,0,0,0)"),w.addColorStop(1,r==="light"?"rgba(20,30,52,0.10)":"rgba(2,6,16,0.48)"),t.fillStyle=w,t.fillRect(0,h-u*.6,e,s-(h-u*.6));for(let k=0;k<this.barCount;k++){const M=k/(this.barCount-1),T=l+k*(p+d),S=Math.max(1,Math.round(this.levels[k]*g)),P=Math.min(g,Math.round(this.peaks[k]*g));for(let b=0;b<S;b++){const nt=h-(b+1)*(y+v),_=b/g;t.fillStyle=this.colorAt(M+_*.14,i,n,(.58+_*.38)*o),t.fillRect(T,nt,p,y)}if(P>1){const b=h-(P+1)*(y+v);t.fillStyle=`rgba(255, 255, 255, ${(.92*o).toFixed(2)})`,t.fillRect(T,b,p,4)}const x=Math.min(22,S*2.2),f=t.createLinearGradient(0,h+4,0,h+4+x);f.addColorStop(0,this.colorAt(M,i,n,.28*o)),f.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=f,t.fillRect(T,h+4,p,x)}t.restore()}drawSidePillars(t,e,s,i,n,o){const c=(s-112)/24,d=Math.min(180,e*.11);t.save(),t.globalCompositeOperation="lighter";for(let p=0;p<24;p++){const h=p/23,u=56+p*c,v=(18+this.levels[Math.floor(h*(this.barCount-1))]*d)*o,g=Math.max(4,c*.48),w=t.createLinearGradient(0,u,v,u);w.addColorStop(0,this.colorAt(h,i,n,.9*o)),w.addColorStop(1,this.colorAt(h+.12,i,n,.04)),t.fillStyle=w,t.fillRect(0,u,v,g);const k=t.createLinearGradient(e,u,e-v,u);k.addColorStop(0,this.colorAt(1-h+.3,i,n,.9*o)),k.addColorStop(1,this.colorAt(1-h+.42,i,n,.04)),t.fillStyle=k,t.fillRect(e-v,u,v,g)}t.restore()}drawVinylHalo(t,e,s,i,n,o,r){const l=e*.5,c=s*.5,d=Math.min(e,s)*.28;t.save(),t.globalCompositeOperation=r==="light"?"source-over":"lighter";const p=t.createRadialGradient(l,c,d*.45,l,c,d*1.9);p.addColorStop(0,this.colorAt(.15,i,n,.24*this.energy*o)),p.addColorStop(.55,this.colorAt(.62,i,n,.14*this.energy*o)),p.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=p,t.fillRect(0,0,e,s);for(let h=0;h<2;h++){t.beginPath();const u=96;for(let y=0;y<=u;y++){const v=y/u,g=v*Math.PI*2+i*(h===0?.22:-.16),w=this.levels[Math.floor(v*2%1*(this.barCount-1))],k=d*(.92+h*.14)+w*(48+h*22)*o,M=l+Math.cos(g)*k,T=c+Math.sin(g)*k;y===0?t.moveTo(M,T):t.lineTo(M,T)}t.closePath(),t.strokeStyle=this.colorAt(h*.45,i,n,(.78-h*.24)*o),t.lineWidth=h===0?3.2:2,t.stroke()}t.restore()}drawSilkWave(t,e,s,i,n,o){t.save(),t.globalCompositeOperation="lighter";for(let r=0;r<3;r++){const l=s-78-r*24,c=t.createLinearGradient(0,l-110,0,s);c.addColorStop(0,this.colorAt(r*.28,i,n,(.44-r*.1)*o)),c.addColorStop(1,"rgba(0,0,0,0)"),t.beginPath(),t.moveTo(0,s);const d=48;for(let p=0;p<=d;p++){const h=p/d,u=h*e,y=this.levels[Math.min(this.barCount-1,Math.floor(h*this.barCount))],v=Math.sin(h*9+i*(2.6+r*.7)+r)*(24+y*72)*o;t.lineTo(u,l-y*42+v)}t.lineTo(e,s),t.closePath(),t.fillStyle=c,t.fill(),t.strokeStyle=this.colorAt(r*.28+.1,i,n,(.76-r*.16)*o),t.lineWidth=2,t.stroke()}t.restore()}sampleArtwork(t){try{const e=new Image;e.crossOrigin="anonymous",e.onload=()=>{try{const s=document.createElement("canvas");s.width=16,s.height=16;const i=s.getContext("2d");if(!i)return;i.drawImage(e,0,0,16,16);const n=i.getImageData(0,0,16,16).data;let o=0,r=0,l=0,c=0,d=0,p=0,h=0,u=0;for(let y=0;y<n.length;y+=4){const v=n[y],g=n[y+1],w=n[y+2];Math.max(v,g,w)-Math.min(v,g,w)<20||(y<n.length/2?(o+=v,r+=g,l+=w,c++):(d+=v,p+=g,h+=w,u++))}c>0&&(this.targetPrimary=[Math.min(255,Math.round(o/c*1.15)),Math.min(255,Math.round(r/c*1.15)),Math.min(255,Math.round(l/c*1.15))]),u>0&&(this.targetSecondary=[Math.min(255,Math.round(d/u*1.15)),Math.min(255,Math.round(p/u*1.15)),Math.min(255,Math.round(h/u*1.15))])}catch{}},e.src=t}catch{}}}const ci=`
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`,di=`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uLight;
uniform sampler2D uFogTex;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 rainLayer(vec2 uv, float t, float scale) {
  vec2 aspect = vec2(2.0, 1.0);
  vec2 st = uv * scale * aspect;
  st.y += t * 0.24;
  vec2 id = floor(st);
  float n = hash12(id);
  st.y += n;
  id = floor(st);
  vec2 gv = fract(st) - 0.5;

  float ti = t + n * 6.2831;
  float y = -sin(ti + sin(ti + sin(ti) * 0.5)) * 0.42;
  float x = (hash12(id + 13.7) - 0.5) * 0.65;
  float w = uv.y * 10.0;
  x += (0.4 - abs(x)) * sin(3.0 * w) * pow(sin(w), 6.0) * 0.28;

  vec2 p = (gv - vec2(x, y)) / aspect;
  float d = length(p);
  float drop = smoothstep(0.055, 0.018, d);

  // 拖尾细水珠
  vec2 trailPos = (gv - vec2(x, t * 0.24)) / aspect;
  trailPos.y = (fract(trailPos.y * 8.0) - 0.5) / 8.0;
  float trailMask = smoothstep(-0.02, 0.04, gv.y - y) * smoothstep(0.48, y, gv.y);
  float trailDrop = smoothstep(0.026, 0.008, length(trailPos)) * trailMask * 0.85;

  // 湿润水痕
  float fogTrail = smoothstep(-0.04, 0.04, gv.y - y) * smoothstep(0.5, y, gv.y);
  fogTrail *= smoothstep(0.048, 0.015, abs(gv.x - x));

  // 水珠法线近似用于折射高光
  vec2 normal = p * drop * 16.0 + trailPos * trailDrop * 18.0;
  float mask = clamp(drop + trailDrop, 0.0, 1.0);
  return vec3(normal, mask + fogTrail * 0.35);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 uvA = vec2(uv.x * aspect, uv.y);

  // 采样离屏手指擦雾蒙版（1 = 有雾气，0 = 已被手指擦净）
  float fogMask = texture2D(uFogTex, vec2(uv.x, 1.0 - uv.y)).r;

  // 静止微凝水珠层
  vec2 sUv = uvA * 18.0;
  vec2 sId = floor(sUv);
  vec2 sGv = fract(sUv) - 0.5;
  float sn = hash12(sId);
  vec2 sOff = vec2(sn - 0.5, fract(sn * 31.7) - 0.5) * 0.58;
  float sRad = 0.06 + fract(sn * 17.3) * 0.09;
  float sDist = length(sGv - sOff);
  float staticDrop = smoothstep(sRad, sRad * 0.25, sDist) * smoothstep(0.25, 0.9, sn);
  vec2 staticNorm = (sGv - sOff) * staticDrop * 6.0;

  // 两层重力滑落大雨滴
  vec3 l1 = rainLayer(uvA, uTime * 0.82, 3.2);
  vec3 l2 = rainLayer(uvA + vec2(1.7, 0.4), uTime * 0.62, 5.4);

  vec2 norm = staticNorm * 0.45 + l1.xy * 1.1 + l2.xy * 0.78;
  float dropBody = clamp(staticDrop * 0.55 + l1.z + l2.z * 0.85, 0.0, 1.0);
  float wetClear = clamp(l1.z * 1.15 + l2.z * 0.85, 0.0, 1.0);

  // 雾气凝结感（水滴滑过或手指擦过的轨迹自动变清透）
  float effectiveFog = fogMask * (1.0 - wetClear * 0.78);
  vec3 fogTint = mix(vec3(0.76, 0.85, 0.96), vec3(0.92, 0.96, 1.0), uLight);
  float grain = (hash12(uv * uRes * 0.35 + fract(uTime) * 0.1) - 0.5) * 0.05;

  // 水珠顶部菲涅尔高光 + 底部深色焦散阴影（让水珠在任意壁纸上极具立体玻璃感）
  vec2 lightDir = normalize(vec2(-0.45, 0.85));
  float spec = pow(max(0.0, dot(normalize(vec3(norm, 0.55)), normalize(vec3(lightDir, 0.72)))), 18.0);
  float rim = smoothstep(0.08, 0.65, length(norm));
  float bottomShade = smoothstep(0.0, 0.55, -norm.y) * rim;

  vec3 waterColor = mix(vec3(0.06, 0.12, 0.22), vec3(0.92, 0.97, 1.0), clamp(0.45 + spec * 1.6 - bottomShade * 0.65, 0.0, 1.0));
  waterColor += vec3(0.85, 0.95, 1.0) * spec * 1.25;

  // 擦雾边缘湿润微光
  float edgeGlow = smoothstep(0.05, 0.4, fogMask) * smoothstep(0.85, 0.35, fogMask) * 0.12;

  float fogAlpha = effectiveFog * mix(0.40, 0.34, uLight) + edgeGlow;
  float dropAlpha = clamp(rim * 0.68 + spec * 0.92 + bottomShade * 0.34, 0.0, 0.94);

  vec3 outCol = mix(fogTint + grain, waterColor, clamp(dropAlpha / max(0.001, fogAlpha + dropAlpha), 0.0, 1.0));
  float outAlpha = clamp(fogAlpha + dropAlpha * (1.0 - fogAlpha * 0.45), 0.0, 0.92);

  gl_FragColor = vec4(outCol * outAlpha, outAlpha);
}
`,hi=`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uLight;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float pDist = length(uv - uPointer);
  float bend = exp(-pDist * 3.8) * 0.16;

  vec3 accum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float speed = 0.14 + fi * 0.05;
    vec2 q = vec2(uv.x * (2.2 + fi * 0.7) + uTime * speed, uv.y * 1.4 - fi * 0.3);
    float n = fbm(q + vec2(fbm(q * 1.3 - uTime * 0.08), bend * 2.4));
    float ribbonY = 0.42 + fi * 0.16 + (n - 0.5) * 0.34 + sin(uv.x * 4.5 + uTime * 0.4 + fi) * 0.06;
    float curtain = exp(-abs(uv.y - ribbonY) * (7.5 - fi * 1.1));
    float verticalRays = 0.55 + 0.45 * noise(vec2(uv.x * 26.0 + uTime * 0.6, fi * 5.0));
    float intensity = curtain * verticalRays * smoothstep(0.05, 0.35, uv.y) * smoothstep(0.98, 0.62, uv.y);

    vec3 colA = vec3(0.08, 0.92, 0.64); // 极光翡翠
    vec3 colB = vec3(0.22, 0.68, 0.98); // 冰川青蓝
    vec3 colC = vec3(0.66, 0.34, 0.98); // 极越幻紫
    vec3 bandCol = mix(colA, colB, clamp(uv.x + fi * 0.2, 0.0, 1.0));
    bandCol = mix(bandCol, colC, clamp((uv.y - 0.45) * 1.8, 0.0, 1.0));
    accum += bandCol * intensity * (0.58 - fi * 0.1);
  }

  // 触控微光增强
  accum += vec3(0.45, 0.85, 1.0) * exp(-pDist * 6.5) * 0.32;
  float alpha = clamp(max(accum.r, max(accum.g, accum.b)) * mix(0.88, 0.58, uLight), 0.0, 0.86);
  gl_FragColor = vec4(accum * alpha, alpha);
}
`,pi=`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uLight;
uniform float uIntensity;
uniform vec4 uTrails[12]; // xy = uv, z = age, w = strength

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = vec2(vUv.x * aspect, vUv.y);

  // Domain-warped 流体丝绸速度场
  vec2 q = vec2(fbm(p * 1.45 + vec2(uTime * 0.14, -uTime * 0.09)), fbm(p * 1.45 + vec2(5.2, 1.3) - uTime * 0.11));
  vec2 r = vec2(fbm(p * 1.8 + 2.6 * q + vec2(1.7, 9.2) + uTime * 0.12), fbm(p * 1.8 + 2.6 * q + vec2(8.3, 2.8) - uTime * 0.10));
  float f = fbm(p * 1.5 + 2.2 * r);

  // 丝绸折光脊线
  float silk = pow(clamp(sin(f * 8.5 + r.x * 3.0) * 0.5 + 0.5, 0.0, 1.0), 3.0);
  vec3 c1 = mix(vec3(0.22, 0.74, 0.98), vec3(0.08, 0.52, 0.92), uLight);
  vec3 c2 = mix(vec3(0.58, 0.28, 0.98), vec3(0.48, 0.26, 0.88), uLight);
  vec3 c3 = mix(vec3(0.12, 0.88, 0.68), vec3(0.16, 0.72, 0.74), uLight);

  vec3 col = mix(c1, c2, clamp(q.x * 1.25, 0.0, 1.0));
  col = mix(col, c3, clamp(r.y * 0.9, 0.0, 1.0));
  vec3 silkGlow = col * (silk * 0.52 + f * 0.22) * uIntensity;

  // 触控尾迹流光与水波焦散环
  vec3 touchAccum = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    vec4 tr = uTrails[i];
    if (tr.w <= 0.001) continue;
    vec2 tp = vec2(tr.x * aspect, tr.y);
    float d = length(p - tp);
    float fade = exp(-tr.z * 1.35) * tr.w;
    float orb = exp(-d * 6.5) * fade * 0.85;
    float rippleR = 0.04 + tr.z * 0.34;
    float ring = exp(-pow((d - rippleR) * 26.0, 2.0)) * fade * 0.72;
    vec3 tCol = mix(vec3(0.45, 0.88, 1.0), vec3(0.82, 0.48, 1.0), clamp(tr.z * 0.6, 0.0, 1.0));
    touchAccum += tCol * (orb + ring);
  }

  vec3 finalCol = silkGlow + touchAccum;
  float alpha = clamp(max(finalCol.r, max(finalCol.g, finalCol.b)) * mix(0.76, 0.48, uLight), 0.0, 0.86);
  gl_FragColor = vec4(finalCol * alpha, alpha);
}
`;function ge(a,t,e){const s=a.createShader(t);return s?(a.shaderSource(s,e),a.compileShader(s),a.getShaderParameter(s,a.COMPILE_STATUS)?s:(a.deleteShader(s),null)):null}function Pt(a,t){const e=ge(a,a.VERTEX_SHADER,ci),s=ge(a,a.FRAGMENT_SHADER,t);if(!e||!s)return null;const i=a.createProgram();return i?(a.attachShader(i,e),a.attachShader(i,s),a.linkProgram(i),a.deleteShader(e),a.deleteShader(s),a.getProgramParameter(i,a.LINK_STATUS)?i:(a.deleteProgram(i),null)):null}class ui{constructor(){this.canvas=null,this.gl=null,this.quadBuf=null,this.programs={},this.fogCanvas=null,this.fogCtx=null,this.fogTex=null,this.fogDirty=!0,this.trails=[],this.pointerUvX=.5,this.pointerUvY=.5,this.ready=!1}mount(t){this.canvas=t;try{const e=t.getContext("webgl",{alpha:!0,premultipliedAlpha:!0,antialias:!1,preserveDrawingBuffer:!1})||t.getContext("experimental-webgl",{alpha:!0,premultipliedAlpha:!0});if(!e)return!1;this.gl=e;const s=Pt(e,di),i=Pt(e,hi),n=Pt(e,pi);return!s||!i||!n?!1:(this.programs={rain:s,aurora:i,fluid:n},this.quadBuf=e.createBuffer(),e.bindBuffer(e.ARRAY_BUFFER,this.quadBuf),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW),this.fogCanvas=document.createElement("canvas"),this.fogCanvas.width=512,this.fogCanvas.height=256,this.fogCtx=this.fogCanvas.getContext("2d"),this.resetFog(),this.fogTex=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.fogTex),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),this.uploadFogTexture(),this.ready=!0,!0)}catch{return this.ready=!1,!1}}isReady(){return this.ready&&!!this.gl}resize(t,e,s){if(!this.canvas||!this.gl)return;const i=Math.max(1,Math.floor(t*s)),n=Math.max(1,Math.floor(e*s));(this.canvas.width!==i||this.canvas.height!==n)&&(this.canvas.width=i,this.canvas.height=n),this.gl.viewport(0,0,i,n)}resetFog(){!this.fogCanvas||!this.fogCtx||(this.fogCtx.globalCompositeOperation="source-over",this.fogCtx.fillStyle="#d8d8d8",this.fogCtx.fillRect(0,0,this.fogCanvas.width,this.fogCanvas.height),this.fogDirty=!0)}wipeFogUv(t,e,s,i){if(!this.fogCanvas||!this.fogCtx)return;const n=t*this.fogCanvas.width,o=e*this.fogCanvas.height,r=Math.max(10,s/Math.max(1,i)*this.fogCanvas.width),l=this.fogCtx.createRadialGradient(n,o,r*.15,n,o,r);l.addColorStop(0,"rgba(0,0,0,0.95)"),l.addColorStop(.65,"rgba(0,0,0,0.55)"),l.addColorStop(1,"rgba(0,0,0,0)"),this.fogCtx.save(),this.fogCtx.globalCompositeOperation="source-over",this.fogCtx.fillStyle=l,this.fogCtx.beginPath(),this.fogCtx.arc(n,o,r,0,Math.PI*2),this.fogCtx.fill(),this.fogCtx.restore(),this.fogDirty=!0}pushTrail(t,e,s=1){this.pointerUvX=t,this.pointerUvY=1-e,this.trails.unshift({x:t,y:1-e,age:0,strength:s}),this.trails.length>12&&this.trails.pop()}setPointer(t,e){this.pointerUvX=t,this.pointerUvY=1-e}render(t,e,s,i,n=.85){const o=this.gl,r=this.programs[t];if(!o||!r||!this.canvas||!this.quadBuf)return;for(let h=this.trails.length-1;h>=0;h--)this.trails[h].age+=s,this.trails[h].age>3.2&&this.trails.splice(h,1);t==="rain"&&this.fogCanvas&&this.fogCtx&&(this.fogCtx.globalCompositeOperation="source-over",this.fogCtx.fillStyle=`rgba(216, 216, 216, ${(s*.055).toFixed(4)})`,this.fogCtx.fillRect(0,0,this.fogCanvas.width,this.fogCanvas.height),this.fogDirty=!0,this.fogDirty&&this.uploadFogTexture()),o.clearColor(0,0,0,0),o.clear(o.COLOR_BUFFER_BIT),o.useProgram(r),o.bindBuffer(o.ARRAY_BUFFER,this.quadBuf);const l=o.getAttribLocation(r,"aPos");o.enableVertexAttribArray(l),o.vertexAttribPointer(l,2,o.FLOAT,!1,0,0);const c=o.getUniformLocation(r,"uRes"),d=o.getUniformLocation(r,"uTime"),p=o.getUniformLocation(r,"uLight");if(c&&o.uniform2f(c,this.canvas.width,this.canvas.height),d&&o.uniform1f(d,e),p&&o.uniform1f(p,i==="light"?1:0),t==="rain"&&this.fogTex){o.activeTexture(o.TEXTURE0),o.bindTexture(o.TEXTURE_2D,this.fogTex);const h=o.getUniformLocation(r,"uFogTex");h&&o.uniform1i(h,0)}else if(t==="aurora"){const h=o.getUniformLocation(r,"uPointer");h&&o.uniform2f(h,this.pointerUvX,this.pointerUvY)}else if(t==="fluid"){const h=o.getUniformLocation(r,"uIntensity");h&&o.uniform1f(h,n);const u=new Float32Array(48);for(let v=0;v<Math.min(12,this.trails.length);v++)u[v*4+0]=this.trails[v].x,u[v*4+1]=this.trails[v].y,u[v*4+2]=this.trails[v].age,u[v*4+3]=this.trails[v].strength;const y=o.getUniformLocation(r,"uTrails");y&&o.uniform4fv(y,u)}o.drawArrays(o.TRIANGLE_STRIP,0,4)}uploadFogTexture(){!this.gl||!this.fogTex||!this.fogCanvas||(this.gl.bindTexture(this.gl.TEXTURE_2D,this.fogTex),this.gl.texImage2D(this.gl.TEXTURE_2D,0,this.gl.RGBA,this.gl.RGBA,this.gl.UNSIGNED_BYTE,this.fogCanvas),this.fogDirty=!1)}destroy(){this.gl&&(Object.values(this.programs).forEach(t=>{t&&this.gl?.deleteProgram(t)}),this.quadBuf&&this.gl.deleteBuffer(this.quadBuf),this.fogTex&&this.gl.deleteTexture(this.fogTex)),this.programs={},this.ready=!1}}const mi=new Set(["weather","fluid","music","car","html"]),We=[{id:"weather",name:"真实雨雾天气",shortName:"雨雾天气",desc:"WebGL 折射水珠叠在壁纸之上 · 划屏擦雾透出高清底图",hint:"划屏擦雾 · 透出底图",badge:"WebGL 折射",previewCss:"radial-gradient(circle at 74% 24%, rgba(56,189,248,0.62), transparent 54%), radial-gradient(circle at 26% 74%, rgba(16,185,129,0.48), transparent 58%), linear-gradient(155deg, #061224 0%, #0e273d 60%, #050f1d 100%)",lightPreviewCss:"radial-gradient(circle at 74% 24%, rgba(56,189,248,0.46), transparent 54%), linear-gradient(155deg, #dbeafe 0%, #e0f2fe 60%, #f0f9ff 100%)"},{id:"music",name:"RGB 音乐律动",shortName:"RGB 律动",desc:"5 套样式自由切换：四周 RGB 灯条 / 48 段 LED 频谱 / 双侧光柱",hint:"5 套 RGB 灯效 · 叠加壁纸",badge:"RGB 灯条",previewCss:"linear-gradient(135deg, rgba(244,63,94,0.72) 0%, rgba(139,92,246,0.74) 48%, rgba(56,189,248,0.76) 100%)",lightPreviewCss:"linear-gradient(135deg, rgba(244,63,94,0.48) 0%, rgba(139,92,246,0.48) 48%, rgba(56,189,248,0.52) 100%)"},{id:"fluid",name:"流体丝绸光场",shortName:"流体丝绸",desc:"GPU Curl-Noise 液态丝绸与水波焦散涟漪叠合在壁纸之上",hint:"划屏流体 · 焦散波纹",badge:"GPU 流体",previewCss:"radial-gradient(circle at 24% 28%, rgba(56,189,248,0.78), transparent 56%), radial-gradient(circle at 76% 68%, rgba(168,85,247,0.78), transparent 58%), linear-gradient(135deg, #040b18 0%, #110c2a 100%)",lightPreviewCss:"radial-gradient(circle at 24% 28%, rgba(56,189,248,0.52), transparent 58%), radial-gradient(circle at 76% 68%, rgba(139,92,246,0.44), transparent 58%), linear-gradient(135deg, #e0f2fe 0%, #ede9fe 100%)"},{id:"car",name:"极越 3D 车模",shortName:"极越 3D",desc:"Three.js PBR 金属清漆 · 极越 07 / 01 曲面车模 + 自定义 GLB",hint:"360° 赏车 · 尾翼 & AI 灯语",badge:"PBR 3D",previewCss:"radial-gradient(ellipse 68% 44% at 50% 62%, rgba(124,58,237,0.72), transparent 66%), radial-gradient(circle at 50% 22%, rgba(56,189,248,0.42), transparent 55%), linear-gradient(160deg, #050814 0%, #111932 58%, #040710 100%)",lightPreviewCss:"radial-gradient(ellipse 68% 44% at 50% 62%, rgba(99,102,241,0.38), transparent 66%), linear-gradient(160deg, #e2ecfb 0%, #f1f5fe 58%, #dbeafe 100%)"},{id:"html",name:"HTML 交互壁纸",shortName:"HTML 活壁纸",desc:"手机导入本地 HTML / ZIP 交互壁纸包（可透明叠加或全屏）",hint:"沙盒运行 · 无限玩法",badge:"自定义包",previewCss:"linear-gradient(135deg, rgba(16,185,129,0.58) 0%, rgba(14,165,233,0.54) 48%, rgba(124,58,237,0.64) 100%)",lightPreviewCss:"linear-gradient(135deg, rgba(16,185,129,0.36) 0%, rgba(56,189,248,0.38) 48%, rgba(139,92,246,0.40) 100%)"}],Ge=[{id:"rain",label:"细雨擦雾"},{id:"aurora",label:"体积极光"},{id:"snow",label:"景深飘雪"},{id:"auto",label:"随时间"},{id:"clear",label:"晴空微尘"}],tt=[{id:"jiyue_07",label:"极越 07"},{id:"jiyue_01",label:"极越 01"},{id:"custom_glb",label:"自定义 GLB"}],et=[{id:"purple",label:"星河紫"},{id:"white",label:"宇幻白"},{id:"ice",label:"冰川蓝"},{id:"orange",label:"星辉橙"},{id:"obsidian",label:"极夜黑"}],je="jycast_interactive_wp_opts_v2",D={weatherMode:"rain",fluidIntensity:.85,musicStyle:"rgb_border",musicPalette:"rainbow_rgb",musicIntensity:.88,carModel:"jiyue_07",carColor:"purple",carLights:!0,carAiPulse:!0,carSpoilerUp:!0,carWindTunnel:!1,carBackdrop:"transparent"};function V(a){return!!(a&&mi.has(a))}function kt(a){if(V(a))return We.find(t=>t.id===a)}function fi(){try{const a=F.getItem(je);if(!a)return{...D};const t=JSON.parse(a),e=t.weatherMode==="auto"||t.weatherMode==="clear"||t.weatherMode==="rain"||t.weatherMode==="aurora"||t.weatherMode==="snow"?t.weatherMode:D.weatherMode,s=t.musicStyle==="rgb_border"||t.musicStyle==="rgb_led_bar"||t.musicStyle==="side_pillars"||t.musicStyle==="vinyl_halo"||t.musicStyle==="silk_wave"?t.musicStyle:D.musicStyle,i=t.musicPalette==="rainbow_rgb"||t.musicPalette==="cover_sync"||t.musicPalette==="ice_cyan"||t.musicPalette==="jiyue_purple"||t.musicPalette==="sunset_gold"?t.musicPalette:D.musicPalette,n=t.carModel==="jiyue_07"||t.carModel==="jiyue_01"||t.carModel==="custom_glb"?t.carModel:D.carModel,o=t.carColor==="purple"||t.carColor==="white"||t.carColor==="orange"||t.carColor==="obsidian"||t.carColor==="ice"?t.carColor:D.carColor,r=(l,c)=>typeof l=="number"&&Number.isFinite(l)?Math.max(.35,Math.min(1,l)):c;return{weatherMode:e,fluidIntensity:r(t.fluidIntensity,D.fluidIntensity),musicStyle:s,musicPalette:i,musicIntensity:r(t.musicIntensity,D.musicIntensity),carModel:n,carColor:o,carLights:typeof t.carLights=="boolean"?t.carLights:D.carLights,carAiPulse:typeof t.carAiPulse=="boolean"?t.carAiPulse:D.carAiPulse,carSpoilerUp:typeof t.carSpoilerUp=="boolean"?t.carSpoilerUp:D.carSpoilerUp,carWindTunnel:typeof t.carWindTunnel=="boolean"?t.carWindTunnel:D.carWindTunnel,carBackdrop:t.carBackdrop==="studio"?"studio":"transparent"}}catch{return{...D}}}function vi(a){F.setItem(je,JSON.stringify(a))}function yi(a,t,e){return e?0:a<8e3?60:a<45e3?24:t?8:30}function gi(a){const t=(a%24+24)%24;return t>=5&&t<8?"dawn":t>=8&&t<17?"day":t>=17&&t<20?"sunset":"night"}function be(a,t){if(a!=="auto")return a;const e=gi(t);return e==="night"?"aurora":e==="sunset"?"rain":"clear"}const bi=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display",sans-serif;touch-action:none;user-select:none;}
  canvas{display:block;width:100%;height:100%;}
  .hud{position:fixed;right:24px;top:22px;padding:7px 14px;border-radius:999px;background:rgba(10,14,26,0.44);border:1px solid rgba(255,255,255,0.16);color:rgba(241,245,255,0.88);font-size:12px;backdrop-filter:blur(12px);pointer-events:none;}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud" id="hud">HTML 透明叠加示例 · 手机可导入自定义 HTML / ZIP 交互壁纸</div>
<script>
(() => {
  const c = document.getElementById('c');
  const ctx = c.getContext('2d');
  const hud = document.getElementById('hud');
  let w = 0, h = 0, paused = false, playing = false;
  let px = 0.5, py = 0.5, pulse = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    c.width = Math.max(1, Math.floor(w * dpr)); c.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', e => { px = e.clientX / Math.max(1, w); py = e.clientY / Math.max(1, h); });
  window.addEventListener('pointerdown', e => { px = e.clientX / Math.max(1, w); py = e.clientY / Math.max(1, h); pulse = 1.0; });
  window.addEventListener('message', ev => {
    const d = ev.data || {};
    if (d.type === 'jycast:state') {
      paused = Boolean(d.paused);
      playing = Boolean(d.playing);
      if (d.title) hud.textContent = (playing ? '♪ ' : '') + d.title + ' · HTML 透明叠加沙盒';
    }
  });
  let t = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    if (paused) return;
    t += playing ? 0.028 : 0.014;
    pulse *= 0.93;
    ctx.clearRect(0, 0, w, h);
    const cols = 20, rows = 9;
    const cx = px * w, cy = py * h;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      for (let col = 0; col <= cols; col++) {
        const bx = (col / cols) * w, by = (r / rows) * h;
        const dx = bx - cx, dy = by - cy, dist = Math.hypot(dx, dy);
        const pull = Math.exp(-dist / 260) * (36 + pulse * 58);
        const wave = Math.sin(col * 0.45 + t * 1.6 + r * 0.5) * (8 + (playing ? 8 : 0));
        const x = bx + (dist > 1 ? (dx / dist) * pull * 0.35 : 0);
        const y = by + wave + (dist > 1 ? (dy / dist) * pull * 0.55 : 0);
        if (col === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(125, 211, 252,' + (0.12 + (r / rows) * 0.22).toFixed(2) + ')';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  };
  loop();
})();
<\/script>
</body>
</html>`;class wi{constructor(){this.glCanvas=null,this.canvas2d=null,this.ctx2d=null,this.car3dHost=null,this.htmlHost=null,this.htmlIframe=null,this.loadedHtmlKey="",this.webgl=new ui,this.musicViz=new ri,this.threeCar=null,this.threeLoading=!1,this.state=null,this.options=fi(),this.nowPlaying=null,this.paused=!1,this.rafId=null,this.lastFrameTs=0,this.lastInteractionTs=Date.now(),this.animTime=0,this.width=1280,this.height=720,this.dpr=1,this.pointerDown=!1,this.pointerVx=0,this.lastPointerX=0,this.lastPointerY=0,this.dragStartX=0,this.dragStartY=0,this.dragMoved=!1,this.snowFlakes=[],this.listenersBound=!1,this.onResizeBound=()=>this.resizeAll(),this.onPointerDownBound=t=>this.handlePointerDown(t),this.onPointerMoveBound=t=>this.handlePointerMove(t),this.onPointerUpBound=()=>this.handlePointerUp()}mount(t,e,s,i){this.glCanvas=t,this.canvas2d=e,this.ctx2d=e.getContext("2d",{alpha:!0}),this.car3dHost=s,this.htmlHost=i,this.webgl.mount(t),this.resizeAll(),this.bindListeners()}getOptions(){return{...this.options}}updateOptions(t){if(this.options={...this.options,...t},vi(this.options),this.lastInteractionTs=Date.now(),t.weatherMode==="rain"&&this.webgl.resetFog(),this.state&&this.state.overlay==="car"&&this.threeCar&&this.threeCar.syncOptions(this.options,this.state.customCarModelConfigured,this.state.customCarModelVersion),this.state){this.syncSurfaceVisibility(this.state);const e=document.getElementById("cosWallpaperOverlayLayer");e&&(e.dataset.musicStyle=this.state.overlay==="music"?this.options.musicStyle:"")}return this.getOptions()}resetCarView(){this.threeCar?.resetView(),this.lastInteractionTs=Date.now()}resetWeatherFog(){this.webgl.resetFog(),this.lastInteractionTs=Date.now()}setNowPlaying(t){this.nowPlaying=t,this.musicViz.setNowPlaying(t),this.postHtmlState()}apply(t){if(this.state=t,!(!this.glCanvas||!this.canvas2d||!this.car3dHost||!this.htmlHost)){if(!t){this.stopLoop(),this.glCanvas.style.display="none",this.canvas2d.style.display="none",this.car3dHost.style.display="none",this.htmlHost.style.display="none",this.htmlHost.classList.remove("interactive-direct"),this.teardownHtmlIframe();return}if(this.lastInteractionTs=Date.now(),this.syncSurfaceVisibility(t),t.overlay==="html"){this.stopLoop(),this.ensureHtmlIframe(t),this.postHtmlState();return}this.teardownHtmlIframe(),this.resizeAll(),t.overlay==="car"?this.ensureThreeCar(t):t.overlay==="weather"&&this.ensureSnowSeeds(),this.paused||this.startLoop()}}setPaused(t){this.paused=t,t?this.stopLoop():this.state&&this.state.overlay!=="html"&&(this.lastInteractionTs=Date.now(),this.startLoop()),this.postHtmlState()}setFullscreenStage(t){this.state&&(this.state={...this.state,fullscreenStage:t},this.htmlHost&&this.state.overlay==="html"&&this.htmlHost.classList.toggle("interactive-direct",t),this.lastInteractionTs=Date.now())}isActive(){return!!this.state}isRunningLoop(){return this.rafId!==null}destroy(){this.stopLoop(),this.teardownHtmlIframe(),this.webgl.destroy(),this.threeCar?.destroy(),this.threeCar=null,this.listenersBound&&(window.removeEventListener("resize",this.onResizeBound),window.removeEventListener("pointerdown",this.onPointerDownBound),window.removeEventListener("pointermove",this.onPointerMoveBound),window.removeEventListener("pointerup",this.onPointerUpBound),window.removeEventListener("pointercancel",this.onPointerUpBound),this.listenersBound=!1)}syncSurfaceVisibility(t){if(!this.glCanvas||!this.canvas2d||!this.car3dHost||!this.htmlHost)return;const e=be(this.options.weatherMode,new Date().getHours()),s=this.webgl.isReady()&&(t.overlay==="fluid"||t.overlay==="weather"&&(e==="rain"||e==="aurora")),i=t.overlay==="music"||t.overlay==="weather"&&!s||t.overlay==="fluid"&&!s,n=t.overlay==="car",o=t.overlay==="html";this.glCanvas.style.display=s?"block":"none",this.canvas2d.style.display=i?"block":"none",this.car3dHost.style.display=n?"block":"none",this.htmlHost.style.display=o?"block":"none",this.htmlHost.classList.toggle("interactive-direct",o&&t.fullscreenStage)}async ensureThreeCar(t){if(this.threeCar){this.threeCar.syncOptions(this.options,t.customCarModelConfigured,t.customCarModelVersion);return}if(!(this.threeLoading||!this.car3dHost)){this.threeLoading=!0;try{const e=await li(()=>import("./threeCarShowcase-DTQ5x922.js"),[]);if(!this.car3dHost)return;const s=new e.ThreeCarShowcase;s.mount(this.car3dHost)&&(this.threeCar=s,s.resize(this.width,this.height),s.syncOptions(this.options,this.state?.customCarModelConfigured??t.customCarModelConfigured,this.state?.customCarModelVersion??t.customCarModelVersion))}catch{}finally{this.threeLoading=!1}}}bindListeners(){this.listenersBound||(this.listenersBound=!0,window.addEventListener("resize",this.onResizeBound,{passive:!0}),window.addEventListener("pointerdown",this.onPointerDownBound,{passive:!0}),window.addEventListener("pointermove",this.onPointerMoveBound,{passive:!0}),window.addEventListener("pointerup",this.onPointerUpBound,{passive:!0}),window.addEventListener("pointercancel",this.onPointerUpBound,{passive:!0}))}resizeAll(){this.width=Math.max(320,window.innerWidth||1280),this.height=Math.max(240,window.innerHeight||720),this.dpr=Math.min(window.devicePixelRatio||1,1.5),this.webgl.isReady()&&this.webgl.resize(this.width,this.height,this.dpr),this.canvas2d&&this.ctx2d&&(this.canvas2d.width=Math.floor(this.width*this.dpr),this.canvas2d.height=Math.floor(this.height*this.dpr),this.ctx2d.setTransform(this.dpr,0,0,this.dpr,0,0)),this.threeCar&&this.threeCar.resize(this.width,this.height)}isBlockedUiTarget(t){return t instanceof HTMLElement?!!(t.closest(".cos-modal-backdrop, .cos-web-shell-overlay, .pf-controls-bar, .pf-media-card, .pf-ia-dock")||!this.state?.fullscreenStage&&t.closest("button, a, input, select, textarea, .bento-card, .cos-dock")):!1}handlePointerDown(t){if(!this.state||this.paused||this.state.overlay==="html"||this.isBlockedUiTarget(t.target))return;this.lastInteractionTs=Date.now(),this.pointerDown=!0,this.lastPointerX=t.clientX,this.lastPointerY=t.clientY,this.dragStartX=t.clientX,this.dragStartY=t.clientY,this.dragMoved=!1;const e=t.clientX/Math.max(1,this.width),s=t.clientY/Math.max(1,this.height);this.state.overlay==="fluid"?this.webgl.pushTrail(e,s,1.25):this.state.overlay==="weather"?(this.webgl.setPointer(e,s),this.webgl.wipeFogUv(e,s,76,this.width)):this.state.overlay==="music"&&this.musicViz.triggerPulse(t.clientX,t.clientY)}handlePointerMove(t){if(!this.state||this.paused||this.state.overlay==="html"||t.target instanceof HTMLElement&&t.target.closest(".cos-modal-backdrop, .cos-web-shell-overlay"))return;const e=t.clientX-this.lastPointerX,s=t.clientY-this.lastPointerY;this.pointerVx=e,this.lastPointerX=t.clientX,this.lastPointerY=t.clientY,this.pointerDown&&Math.hypot(t.clientX-this.dragStartX,t.clientY-this.dragStartY)>8&&(this.dragMoved=!0);const i=t.clientX/Math.max(1,this.width),n=t.clientY/Math.max(1,this.height);this.state.overlay==="weather"?(this.webgl.setPointer(i,n),this.pointerDown&&(this.lastInteractionTs=Date.now(),this.webgl.wipeFogUv(i,n,68,this.width))):this.state.overlay==="fluid"?(this.pointerDown||t.pointerType==="mouse"&&Math.hypot(e,s)>4)&&(this.lastInteractionTs=Date.now(),this.webgl.pushTrail(i,n,this.pointerDown?1:.45)):this.state.overlay==="car"&&this.pointerDown&&this.threeCar&&(this.lastInteractionTs=Date.now(),this.threeCar.drag(e,s))}handlePointerUp(){if(!this.pointerDown)return;const t=!this.dragMoved;if(this.pointerDown=!1,t&&this.state?.overlay==="car"){const e=this.width*.5,s=this.height*.55;Math.hypot(this.dragStartX-e,this.dragStartY-s)<Math.min(this.width,this.height)*.34&&this.updateOptions({carLights:!this.options.carLights})}}ensureSnowSeeds(){if(!(this.snowFlakes.length>0))for(let t=0;t<88;t++){const e=.3+Math.random()*.9;this.snowFlakes.push({x:Math.random()*this.width,y:Math.random()*this.height,vx:(Math.random()-.5)*.5,vy:.7+e*1.5,r:2.2+e*6.4,depth:e,phase:Math.random()*Math.PI*2})}}ensureHtmlIframe(t){if(!this.htmlHost)return;const e=t.htmlConfigured?`hosted:${t.htmlVersion}`:"builtin:demo";if(this.htmlIframe&&this.loadedHtmlKey===e)return;this.teardownHtmlIframe();const s=document.createElement("iframe");s.className="cos-wallpaper-html-frame",s.setAttribute("sandbox","allow-scripts allow-same-origin"),s.setAttribute("title","自定义 HTML 交互叠加壁纸"),t.htmlConfigured?s.src=H(`/wp-html/index.html?v=${t.htmlVersion||1}`):s.srcdoc=bi,s.addEventListener("load",()=>this.postHtmlState()),this.htmlHost.appendChild(s),this.htmlIframe=s,this.loadedHtmlKey=e}teardownHtmlIframe(){this.htmlIframe&&(this.htmlIframe.remove(),this.htmlIframe=null,this.loadedHtmlKey="")}postHtmlState(){if(!(!this.htmlIframe?.contentWindow||!this.state))try{this.htmlIframe.contentWindow.postMessage({type:"jycast:state",theme:this.state.theme,paused:this.paused,burnInGuard:this.state.burnInGuard,playing:!!(this.nowPlaying?.active&&this.nowPlaying.playing),title:this.nowPlaying?.title||"",artist:this.nowPlaying?.artist||""},"*")}catch{}}startLoop(){if(this.rafId!==null)return;this.lastFrameTs=performance.now();const t=e=>{if(!this.state||this.paused||this.state.overlay==="html"){this.rafId=null;return}this.rafId=window.requestAnimationFrame(t);const s=Date.now()-this.lastInteractionTs,n=this.state.overlay==="music"&&!!(this.nowPlaying?.active&&this.nowPlaying.playing)?60:yi(s,this.state.burnInGuard,this.paused);if(n<=0)return;const o=1e3/n,r=e-this.lastFrameTs;if(r<o-1)return;this.lastFrameTs=e;const l=Math.min(.08,Math.max(.008,r/1e3));this.animTime+=l,this.renderFrame(l,this.state)};this.rafId=window.requestAnimationFrame(t)}stopLoop(){this.rafId!==null&&(window.cancelAnimationFrame(this.rafId),this.rafId=null)}renderFrame(t,e){if(e.overlay==="music"){if(!this.ctx2d)return;this.musicViz.render(this.ctx2d,this.width,this.height,this.animTime,t,this.options.musicStyle,this.options.musicPalette,this.options.musicIntensity,e.theme,this.nowPlaying);return}if(e.overlay==="car"){this.threeCar&&this.threeCar.render(t,this.options,this.pointerDown,e.fullscreenStage);return}if(e.overlay==="fluid"){this.webgl.isReady()&&this.webgl.render("fluid",this.animTime,t,e.theme,this.options.fluidIntensity);return}if(e.overlay==="weather"){const s=be(this.options.weatherMode,new Date().getHours());if(this.webgl.isReady()&&(s==="rain"||s==="aurora")){this.webgl.render(s,this.animTime,t,e.theme,1);return}this.ctx2d&&this.renderBokehSnowOrClear(this.ctx2d,t,s==="snow")}}renderBokehSnowOrClear(t,e,s){const i=this.width,n=this.height;t.clearRect(0,0,i,n);const o=e*60,r=this.pointerDown?Math.max(-4.5,Math.min(4.5,this.pointerVx*.16)):Math.sin(this.animTime*.45)*.45;t.save();for(const l of this.snowFlakes){l.x+=(l.vx+r*l.depth+Math.sin(this.animTime*1.1+l.phase)*.45)*o,l.y+=(s?l.vy:-l.vy*.28)*o,l.y>n+20&&(l.y=-20,l.x=Math.random()*i),l.y<-20&&(l.y=n+20,l.x=Math.random()*i),l.x<-20&&(l.x=i+20),l.x>i+20&&(l.x=-20);const c=s?l.r:l.r*.65,d=t.createRadialGradient(l.x,l.y,c*.1,l.x,l.y,c);s?(d.addColorStop(0,`rgba(255,255,255,${(.72*l.depth).toFixed(2)})`),d.addColorStop(.45,`rgba(224,242,254,${(.32*l.depth).toFixed(2)})`),d.addColorStop(1,"rgba(255,255,255,0)")):(d.addColorStop(0,`rgba(254,249,195,${(.48*l.depth).toFixed(2)})`),d.addColorStop(1,"rgba(255,255,255,0)")),t.fillStyle=d,t.beginPath(),t.arc(l.x,l.y,c,0,Math.PI*2),t.fill()}t.restore()}}const C=new wi,Ye=[{id:"none",name:"默认光场",desc:"跟随当前浅色 / 深色 / 纯黑主题",ltpoBadge:"随主题",backgroundCss:"",previewCss:"radial-gradient(circle at 28% 24%, rgba(139,70,247,0.45), transparent 60%), linear-gradient(145deg, #0a0f1c 0%, #151b2e 100%)",lightBackgroundCss:"",lightPreviewCss:"radial-gradient(circle at 28% 24%, rgba(139,70,247,0.22), transparent 62%), linear-gradient(145deg, #f3f5fc 0%, #e7ecf8 100%)"},{id:"nebula",name:"极越星云",desc:"日夜双态星云流光 · 低眩光柔光底色",ltpoBadge:"日夜双态",backgroundCss:["radial-gradient(ellipse 68% 58% at 20% 18%, rgba(124, 58, 237, 0.52) 0%, rgba(10, 12, 22, 0) 68%)","radial-gradient(ellipse 56% 52% at 84% 26%, rgba(56, 189, 248, 0.30) 0%, rgba(10, 12, 22, 0) 64%)","radial-gradient(ellipse 64% 60% at 62% 88%, rgba(168, 85, 247, 0.34) 0%, rgba(10, 12, 22, 0) 70%)","linear-gradient(150deg, #06070f 0%, #110b24 52%, #080d1a 100%)"].join(", "),previewCss:"radial-gradient(circle at 22% 24%, rgba(139,70,247,0.72), transparent 58%), radial-gradient(circle at 82% 76%, rgba(56,189,248,0.42), transparent 56%), linear-gradient(145deg, #080916 0%, #190e38 100%)",lightBackgroundCss:["radial-gradient(ellipse 68% 58% at 20% 18%, rgba(139, 92, 246, 0.34) 0%, rgba(244, 246, 252, 0) 68%)","radial-gradient(ellipse 56% 52% at 84% 26%, rgba(56, 189, 248, 0.28) 0%, rgba(244, 246, 252, 0) 64%)","radial-gradient(ellipse 64% 60% at 62% 88%, rgba(192, 132, 252, 0.30) 0%, rgba(244, 246, 252, 0) 70%)","linear-gradient(150deg, #f5f3ff 0%, #ede9fe 52%, #eef6ff 100%)"].join(", "),lightPreviewCss:"radial-gradient(circle at 22% 24%, rgba(139,92,246,0.48), transparent 60%), radial-gradient(circle at 82% 76%, rgba(56,189,248,0.36), transparent 58%), linear-gradient(145deg, #f5f3ff 0%, #e0e7ff 100%)"},{id:"aurora",name:"极地极光",desc:"昼间薄荷清岚 · 夜间青绿极光护眼",ltpoBadge:"日夜双态",backgroundCss:["radial-gradient(ellipse 76% 42% at 24% 20%, rgba(16, 185, 129, 0.42) 0%, rgba(4, 14, 18, 0) 68%)","radial-gradient(ellipse 64% 48% at 78% 30%, rgba(14, 165, 233, 0.36) 0%, rgba(4, 14, 18, 0) 66%)","radial-gradient(ellipse 54% 48% at 48% 86%, rgba(99, 102, 241, 0.28) 0%, rgba(4, 14, 18, 0) 70%)","linear-gradient(160deg, #030a0e 0%, #071923 48%, #040914 100%)"].join(", "),previewCss:"radial-gradient(circle at 26% 24%, rgba(16,185,129,0.68), transparent 58%), radial-gradient(circle at 78% 36%, rgba(14,165,233,0.52), transparent 56%), linear-gradient(150deg, #030b10 0%, #09202c 100%)",lightBackgroundCss:["radial-gradient(ellipse 76% 44% at 24% 20%, rgba(16, 185, 129, 0.28) 0%, rgba(240, 253, 250, 0) 68%)","radial-gradient(ellipse 64% 48% at 78% 30%, rgba(14, 165, 233, 0.26) 0%, rgba(240, 253, 250, 0) 66%)","linear-gradient(160deg, #ecfdf5 0%, #e0f2fe 52%, #eef2ff 100%)"].join(", "),lightPreviewCss:"radial-gradient(circle at 26% 24%, rgba(16,185,129,0.44), transparent 60%), radial-gradient(circle at 78% 36%, rgba(14,165,233,0.38), transparent 58%), linear-gradient(150deg, #ecfdf5 0%, #e0f2fe 100%)"},{id:"sunset",name:"落日熔金",desc:"昼间晨曦香槟 · 夜间暖琥珀地平线",ltpoBadge:"日夜双态",backgroundCss:["radial-gradient(ellipse 74% 52% at 78% 24%, rgba(245, 158, 11, 0.36) 0%, rgba(18, 10, 14, 0) 64%)","radial-gradient(ellipse 68% 54% at 32% 76%, rgba(225, 29, 72, 0.32) 0%, rgba(18, 10, 14, 0) 68%)","radial-gradient(ellipse 62% 52% at 14% 22%, rgba(124, 58, 237, 0.28) 0%, rgba(18, 10, 14, 0) 66%)","linear-gradient(155deg, #0d0812 0%, #23111c 52%, #130b0e 100%)"].join(", "),previewCss:"radial-gradient(circle at 76% 24%, rgba(245,158,11,0.62), transparent 58%), radial-gradient(circle at 28% 78%, rgba(225,29,72,0.50), transparent 58%), linear-gradient(145deg, #120916 0%, #291320 100%)",lightBackgroundCss:["radial-gradient(ellipse 74% 52% at 78% 24%, rgba(251, 146, 60, 0.30) 0%, rgba(255, 247, 237, 0) 66%)","radial-gradient(ellipse 68% 54% at 32% 76%, rgba(244, 114, 182, 0.24) 0%, rgba(255, 247, 237, 0) 68%)","linear-gradient(155deg, #fff7ed 0%, #fef2f2 52%, #fdf4ff 100%)"].join(", "),lightPreviewCss:"radial-gradient(circle at 76% 24%, rgba(251,146,60,0.46), transparent 60%), radial-gradient(circle at 28% 78%, rgba(244,114,182,0.34), transparent 58%), linear-gradient(145deg, #fff7ed 0%, #fce7f3 100%)"},{id:"ocean",name:"深海静谧",desc:"昼间冰川晴空 · 夜间深蓝潜航微光",ltpoBadge:"日夜双态",backgroundCss:["radial-gradient(ellipse 70% 56% at 76% 18%, rgba(37, 99, 235, 0.42) 0%, rgba(4, 10, 22, 0) 66%)","radial-gradient(ellipse 64% 54% at 18% 82%, rgba(6, 182, 212, 0.30) 0%, rgba(4, 10, 22, 0) 66%)","linear-gradient(155deg, #030812 0%, #07162c 54%, #030915 100%)"].join(", "),previewCss:"radial-gradient(circle at 74% 24%, rgba(37,99,235,0.68), transparent 58%), radial-gradient(circle at 22% 78%, rgba(6,182,212,0.46), transparent 56%), linear-gradient(145deg, #030914 0%, #081c38 100%)",lightBackgroundCss:["radial-gradient(ellipse 70% 56% at 76% 18%, rgba(59, 130, 246, 0.28) 0%, rgba(239, 246, 255, 0) 66%)","radial-gradient(ellipse 64% 54% at 18% 82%, rgba(6, 182, 212, 0.24) 0%, rgba(239, 246, 255, 0) 66%)","linear-gradient(155deg, #eff6ff 0%, #e0f2fe 54%, #f0f9ff 100%)"].join(", "),lightPreviewCss:"radial-gradient(circle at 74% 24%, rgba(59,130,246,0.44), transparent 58%), radial-gradient(circle at 22% 78%, rgba(6,182,212,0.34), transparent 56%), linear-gradient(145deg, #eff6ff 0%, #dbeafe 100%)"},{id:"ltpo_stars",name:"纯黑星点 LTPO",desc:"95%+ 纯黑省电像素 · 极致 OLED 防烧屏",ltpoBadge:"最强护屏",backgroundCss:["radial-gradient(1.5px 1.5px at 14% 22%, rgba(226, 232, 248, 0.58) 0%, transparent 100%)","radial-gradient(1.5px 1.5px at 31% 68%, rgba(196, 181, 253, 0.50) 0%, transparent 100%)","radial-gradient(2px 2px at 58% 18%, rgba(226, 232, 248, 0.48) 0%, transparent 100%)","radial-gradient(1.5px 1.5px at 79% 42%, rgba(147, 197, 253, 0.46) 0%, transparent 100%)","radial-gradient(1.5px 1.5px at 88% 80%, rgba(226, 232, 248, 0.42) 0%, transparent 100%)","radial-gradient(2px 2px at 42% 84%, rgba(167, 139, 250, 0.44) 0%, transparent 100%)","radial-gradient(ellipse 36% 28% at 50% 50%, rgba(107, 33, 217, 0.10) 0%, #000000 72%)","#000000"].join(", "),previewCss:"radial-gradient(2px 2px at 22% 30%, rgba(255,255,255,0.75), transparent 100%), radial-gradient(2px 2px at 72% 28%, rgba(196,181,253,0.72), transparent 100%), radial-gradient(2px 2px at 54% 72%, rgba(147,197,253,0.66), transparent 100%), radial-gradient(circle at 50% 50%, rgba(107,33,217,0.22), #000000 75%)",lightBackgroundCss:["radial-gradient(ellipse 46% 36% at 50% 42%, rgba(139, 92, 246, 0.14) 0%, transparent 72%)","linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #f1f5f9 100%)"].join(", "),lightPreviewCss:"radial-gradient(circle at 50% 45%, rgba(139,92,246,0.22), transparent 65%), linear-gradient(145deg, #f8fafc 0%, #e2e8f0 100%)"}],bt=["nebula","aurora","sunset","ocean","ltpo_stars"],Lt=[[0,0],[3,0],[6,2],[6,5],[3,6],[0,5],[-3,6],[-6,4],[-6,0],[-5,-4],[-2,-6],[3,-5]],we=[[0,0],[18,-10],[24,6],[12,16],[-10,14],[-24,4],[-20,-12],[-4,-16],[14,-14]],ze="jycast_wp_autorotate_v1",Xe="jycast_wp_livemotion_v1";let At=0,lt=null,rt=null,Vt=null,O=null,z=!1,st=[],se=!1,Ut=!1,G="",Wt=!1,Gt=0,jt=!1,Yt=0;function ke(a){const t=Wt!==a.htmlConfigured||Gt!==a.htmlVersion||jt!==a.customCarModelConfigured||Yt!==a.customCarModelVersion;Wt=a.htmlConfigured,Gt=a.htmlVersion,jt=a.customCarModelConfigured,Yt=a.customCarModelVersion,t&&O&&V(O.interactiveOverlay)&&q(O,z)}function ki(a){C.setNowPlaying(a)}function Ee(a){Ut=a,document.body.classList.toggle("pf-interactive-active",a),C.setFullscreenStage(a),O&&q(O,z)}function Et(a){st=Array.isArray(a)?a.filter(t=>t&&typeof t.id=="string"&&t.id.length>0):[]}function zt(){return st}function Ct(a){return a?.mediaType==="video"}function Je(a){return a?.mediaType==="gif"}function Ei(a){if(!(a.wallpaper!=="custom"||st.length===0)){if(a.activeWallpaperId){const t=st.find(e=>e.id===a.activeWallpaperId);if(t)return t}return st[0]}}function it(a,t,e=!1){const s=new URLSearchParams;a&&s.set("id",a),t&&s.set("v",String(t)),e&&s.set("thumb","1");const i=s.toString();return H(i?`/api/wallpaper?${i}`:"/api/wallpaper")}function Ke(a){return Ye.find(t=>t.id===a)}function Si(a,t){const e=a==="custom"?"动态相册":Ke(a)?.name||"默认光场";if(V(t)){const s=kt(t)?.shortName||"特效";return a==="none"?s:`${e} · ${s}`}return e}function Xt(){return F.getItem(ze)==="1"}function Ci(a){F.setItem(ze,a?"1":"0"),ie()}function Jt(){return F.getItem(Xe)==="1"}function Mi(a){F.setItem(Xe,a?"1":"0"),O&&q(O,z)}function Se(a){se=a;const t=document.getElementById("cosWallpaperVideo");t&&(a?t.pause():t.style.display!=="none"&&G&&!z&&t.play().catch(()=>{}))}function Ti(a,t){const e=Math.max(0,Math.min(85,Math.round(a))),s=typeof t=="boolean"?t?"light":"dark":t;return s==="light"?`rgba(235, 243, 253, ${Math.min(.76,Math.max(.32,.24+e/100*.56)).toFixed(2)})`:s==="frost"?`rgba(4, 6, 12, ${Math.min(.3,Math.max(.06,e/100*.42)).toFixed(2)})`:`rgba(4, 6, 12, ${(e/100).toFixed(2)})`}function Qe(a,t=!1){if(a.wallpaper==="none")return{active:!1,isCustomImage:!1,isVideo:!1,videoUrl:"",bgValue:""};if(a.wallpaper==="custom"){const i=Ei(a),n=i?.id||a.activeWallpaperId||"",o=a.wallpaperVersion||i?.addedAt||0;if(Ct(i)){const l=it(n,o,!1),c=it(n,o,!0);return{active:!0,isCustomImage:!0,isVideo:!0,videoUrl:l,bgValue:`url("${c}") center / cover no-repeat`}}return{active:!0,isCustomImage:!0,isVideo:!1,videoUrl:"",bgValue:`url("${it(n,o,!1)}") center / cover no-repeat`}}const e=Ke(a.wallpaper),s=t?e?.lightBackgroundCss:e?.backgroundCss;return!e||!s?{active:!1,isCustomImage:!1,isVideo:!1,videoUrl:"",bgValue:""}:{active:!0,isCustomImage:!1,isVideo:!1,videoUrl:"",bgValue:s}}function Bi(){let a=document.getElementById("cosWallpaperLayer"),t=document.getElementById("cosWallpaperOverlayLayer");if(a||(a=document.createElement("div"),a.id="cosWallpaperLayer",a.className="cos-wallpaper-layer",a.setAttribute("aria-hidden","true"),a.innerHTML='<div class="cos-wallpaper-bg" id="cosWallpaperBg"></div><video class="cos-wallpaper-video" id="cosWallpaperVideo" autoplay loop muted playsinline preload="auto"></video><div class="cos-wallpaper-scrim" id="cosWallpaperScrim"></div>',document.body.insertBefore(a,document.body.firstChild)),!t){t=document.createElement("div"),t.id="cosWallpaperOverlayLayer",t.className="cos-wallpaper-overlay-layer",t.setAttribute("aria-hidden","true"),t.innerHTML='<canvas class="cos-wallpaper-gl-canvas" id="cosWallpaperGlCanvas"></canvas><canvas class="cos-wallpaper-canvas" id="cosWallpaperCanvas"></canvas><div class="cos-wallpaper-3d-host" id="cosWallpaper3dHost"></div><div class="cos-wallpaper-html-host" id="cosWallpaperHtmlHost"></div>',a.insertAdjacentElement("afterend",t);const n=t.querySelector("#cosWallpaperGlCanvas"),o=t.querySelector("#cosWallpaperCanvas"),r=t.querySelector("#cosWallpaper3dHost"),l=t.querySelector("#cosWallpaperHtmlHost");C.mount(n,o,r,l),document.addEventListener("visibilitychange",()=>{C.setPaused(document.hidden||z);const c=document.getElementById("cosWallpaperVideo");!c||c.style.display==="none"||(document.hidden?c.pause():!se&&!z&&G&&c.play().catch(()=>{}))})}const e=a.querySelector("#cosWallpaperBg"),s=a.querySelector("#cosWallpaperVideo"),i=a.querySelector("#cosWallpaperScrim");return{layer:a,bg:e,video:s,scrim:i,overlayLayer:t}}function Ce(){const[a,t]=Lt[At%Lt.length];document.documentElement.style.setProperty("--wp-orbit-x",`${a}px`),document.documentElement.style.setProperty("--wp-orbit-y",`${t}px`),At=(At+1)%Lt.length}function Me(a){if(!a){lt!==null&&(window.clearInterval(lt),lt=null),document.documentElement.style.setProperty("--wp-orbit-x","0px"),document.documentElement.style.setProperty("--wp-orbit-y","0px");return}lt===null&&(Ce(),lt=window.setInterval(Ce,6e4))}function xi(a){Vt=a,ie()}function Pi(a){const t=bt.indexOf(a);return t<0?bt[0]:bt[(t+1)%bt.length]}function Li(a,t){if(a.wallpaper==="custom"&&t.length>=2){const e=t.findIndex(i=>i.id===a.activeWallpaperId);return{wallpaper:"custom",activeWallpaperId:t[(e+1)%t.length].id}}return{wallpaper:Pi(a.wallpaper)}}function ie(){if(!Xt()){rt!==null&&(window.clearInterval(rt),rt=null);return}rt===null&&(rt=window.setInterval(()=>{if(z||!O||!Vt)return;const t=Li(O,st);Vt(t)},3e5))}function q(a,t){O=a,z=t;const e=ct(),s=e==="light",{layer:i,bg:n,video:o,scrim:r,overlayLayer:l}=Bi(),c=Qe(a,s),d=!t&&c.active,p=!t&&V(a.interactiveOverlay);document.body.classList.toggle("has-wallpaper",d||p),document.body.classList.toggle("has-interactive-wallpaper",p),i.style.display=d?"block":"none",l.style.display=p?"block":"none",l.dataset.overlay=p?a.interactiveOverlay:"none",l.dataset.musicStyle=p&&a.interactiveOverlay==="music"?C.getOptions().musicStyle:"",d?(n.style.display="block",n.style.background=c.bgValue,n.classList.toggle("burn-in-guard",a.wallpaperBurnInGuard),n.classList.toggle("is-custom-photo",c.isCustomImage),n.classList.toggle("live-motion",!c.isCustomImage&&Jt()),c.isVideo&&c.videoUrl?(o.style.display="block",o.classList.toggle("burn-in-guard",a.wallpaperBurnInGuard),G!==c.videoUrl&&(G=c.videoUrl,o.muted=!0,o.loop=!0,o.playsInline=!0,o.src=c.videoUrl),!se&&!document.hidden?o.play().catch(()=>{}):o.pause()):(o.pause(),o.style.display="none",G&&(o.removeAttribute("src"),o.load(),G="")),r.style.background=Ut?"transparent":Ti(a.wallpaperDim,e),Me(a.wallpaperBurnInGuard),ie()):(o.pause(),o.style.display="none",G&&(o.removeAttribute("src"),o.load(),G=""),n.classList.remove("live-motion"),Me(!1)),p&&V(a.interactiveOverlay)?(C.setPaused(document.hidden||t),C.apply({overlay:a.interactiveOverlay,theme:e,burnInGuard:a.wallpaperBurnInGuard,fullscreenStage:Ut,htmlConfigured:Wt,htmlVersion:Gt,customCarModelConfigured:jt,customCarModelVersion:Yt})):C.apply(null)}const Ze="jycast_photo_frame_prefs_v1",K={layout:"gallery",fit:"smart",intervalSec:30,brightness:"soft",idleAutoEnterMin:0,autoDimAfter3Min:!0},dt=[{id:"gallery",label:"画廊双屏",desc:"左时钟 + 右无裁切相框（超宽屏首选）"},{id:"full",label:"沉浸满屏",desc:"高清大图跨屏淡入淡出 + 底部微光时钟"},{id:"pure",label:"极简纯图",desc:"零遮挡纯赏照片 + 右下角精致小时钟"},{id:"aod",label:"极暗 OLED",desc:"纯黑 LTPO 省电息屏 + 防烧屏漂移画窗"}],ht=[{sec:15,label:"15秒"},{sec:30,label:"30秒"},{sec:60,label:"1分钟"},{sec:300,label:"5分钟"}],Ai=[{min:0,label:"关闭"},{min:1,label:"1 分钟"},{min:3,label:"3 分钟"},{min:5,label:"5 分钟"}];function Kt(){try{const a=F.getItem(Ze);if(!a)return{...K};const t=JSON.parse(a),e=t.layout==="gallery"||t.layout==="full"||t.layout==="pure"||t.layout==="aod"?t.layout:K.layout,s=t.fit==="cover"?"cover":"smart",i=t.intervalSec===15||t.intervalSec===30||t.intervalSec===60||t.intervalSec===300?t.intervalSec:K.intervalSec,n=t.brightness==="normal"||t.brightness==="soft"||t.brightness==="dim"?t.brightness:K.brightness,o=t.idleAutoEnterMin===0||t.idleAutoEnterMin===1||t.idleAutoEnterMin===3||t.idleAutoEnterMin===5?t.idleAutoEnterMin:K.idleAutoEnterMin;return{layout:e,fit:s,intervalSec:i,brightness:n,idleAutoEnterMin:o,autoDimAfter3Min:typeof t.autoDimAfter3Min=="boolean"?t.autoDimAfter3Min:!0}}catch{return{...K}}}function Ii(a){F.setItem(Ze,JSON.stringify(a))}function $i(a){return dt.find(t=>t.id===a)?.label||"画廊双屏"}function Di(a){return ht.find(t=>t.sec===a)?.label||"30秒"}function Ri(a,t,e){return t<=0?0:((a+e)%t+t)%t}class Fi{constructor(t){this.overlay=null,this.prefs=Kt(),this.album=[],this.cursor=0,this.activeSlot="a",this.paused=!1,this.controlsVisible=!1,this.lastMinute="",this.driftIdx=0,this.clockTimer=null,this.slideTimer=null,this.dimTimer=null,this.controlsTimer=null,this.offFs=null,this.lastTapTs=0,this.onKeyDownBound=e=>{this.overlay&&(e.key==="Escape"?this.close(!0):e.key==="ArrowRight"?this.stepPhoto(1):e.key==="ArrowLeft"?this.stepPhoto(-1):e.key===" "&&(e.preventDefault(),this.togglePause()))},this.opts=t}isOpen(){return!!(this.overlay&&document.body.contains(this.overlay))}getPrefs(){return{...this.prefs}}updatePrefs(t){return this.prefs={...this.prefs,...t},Ii(this.prefs),this.overlay&&(this.applyVisualState(),this.restartSlideTimer(),this.restartDimTimer(),this.syncControlLabels()),this.getPrefs()}open(){this.close(!1),this.prefs=Kt(),this.album=[...zt()];const t=this.opts.getConfig(),e=this.album.findIndex(r=>r.id===t.activeWallpaperId);this.cursor=e>=0?e:0,this.paused=!1,this.activeSlot="a",this.controlsVisible=!1,this.driftIdx=0,this.lastMinute=Te();const s=t.interactiveOverlay,i=V(s),n=s==="car"||s==="html",o=document.createElement("div");o.id="portalPhotoFrame",o.className=n?"pf-overlay is-interactive":i?"pf-overlay has-ia-overlay":"pf-overlay",o.innerHTML=`
      <!-- 双图层全屏模糊氛围底（竖图无裁切/画廊模式使用） -->
      <div class="pf-ambient-layer">
        <div class="pf-ambient-slot active" id="pfAmbA"></div>
        <div class="pf-ambient-slot" id="pfAmbB"></div>
      </div>

      <!-- 满屏/纯图模式双图层高清照片 / 视频 -->
      <div class="pf-stage-full" id="pfStageFull">
        <div class="pf-photo-slot active" id="pfFullA"><img class="pf-img" alt="" decoding="async" /><video class="pf-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
        <div class="pf-photo-slot" id="pfFullB"><img class="pf-img" alt="" decoding="async" /><video class="pf-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
        <div class="pf-preset-fallback" id="pfPresetBg"></div>
      </div>

      <div class="pf-veil" id="pfVeil"></div>

      <!-- 主内容排版层（4 套版式通过 data-layout 切换；息屏相框保持独立暗色毛玻璃主题，不随座舱主题变化） -->
      <div class="pf-layout-body" id="pfLayoutBody">
        <div class="pf-left-stack" id="pfLeftStack">
          <div class="pf-clock-panel" id="pfClockPanel">
            <div class="pf-time" id="pfTime">${this.lastMinute}</div>
            <div class="pf-date" id="pfDate">${Be()}</div>
            <div class="pf-meta-row">
              <span class="pf-meta-badge" id="pfCountBadge"></span>
              <span class="pf-meta-badge pf-ltpo-badge">${m("shield",14)}<span>LTPO 防烧屏</span></span>
            </div>
          </div>

          <!-- 播放多媒体时智能浮现的同款烟熏毛玻璃黑胶播控组件（无媒体播放时自动隐藏） -->
          <div class="pf-media-card" id="pfMediaCard" data-playing="0" data-has-cover="0" style="display:none;">
            <div class="pf-media-disc-box" aria-hidden="true">
              <div class="pf-media-disc" id="pfMediaDisc">
                <div class="pf-media-grooves"></div>
                <div class="pf-media-label"><span class="pf-media-spindle"></span></div>
                <img class="pf-media-cover" id="pfMediaCover" alt="" style="display:none;" />
              </div>
              <span class="pf-media-arm" id="pfMediaArm"></span>
            </div>
            <div class="pf-media-info">
              <div class="pf-media-title" id="pfMediaTitle"></div>
              <div class="pf-media-artist" id="pfMediaArtist"></div>
            </div>
            <div class="pf-media-controls">
              <button class="pf-media-btn pf-media-vol" data-pf-media="VOL_DOWN" title="音量减">${m("volDown",16)}</button>
              <button class="pf-media-btn" data-pf-media="MEDIA_PREV" title="上一首">${m("solidPrev",18)}</button>
              <button class="pf-media-btn primary" id="pfMediaPlayBtn" data-pf-media="MEDIA_PLAY_PAUSE" title="播放/暂停">${m("solidPlay",18)}</button>
              <button class="pf-media-btn" data-pf-media="MEDIA_NEXT" title="下一首">${m("solidNext",18)}</button>
              <button class="pf-media-btn pf-media-vol" data-pf-media="VOL_UP" title="音量加">${m("volUp",16)}</button>
            </div>
          </div>
        </div>

        <!-- 画廊双屏 / 极暗 OLED 专用圆角相框舞台 -->
        <div class="pf-frame-card" id="pfFrameCard">
          <div class="pf-card-slot active" id="pfCardA"><img class="pf-card-img" alt="" decoding="async" /><video class="pf-card-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
          <div class="pf-card-slot" id="pfCardB"><img class="pf-card-img" alt="" decoding="async" /><video class="pf-card-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
          <div class="pf-card-preset" id="pfCardPreset"></div>
          <div class="pf-card-empty" id="pfCardEmpty" style="display:none;">
            <span>${m("camera",34)}</span>
            <strong>在手机 JY Cast 批量导入照片或视频壁纸</strong>
            <small>支持最多 30 个照片 / MP4 视频 / GIF 动态壁纸 · 竖图智能不裁切</small>
          </div>
        </div>
      </div>

      <!-- 底部轻触呼出悬浮控制胶囊 -->
      <div class="pf-controls-bar" id="pfControlsBar">
        <div class="pf-ctrl-group" id="pfNavGroup">
          <button class="pf-ctrl-btn icon" id="pfPrevBtn" title="上一张">${m("prev",18)}</button>
          <button class="pf-ctrl-btn icon" id="pfPauseBtn" title="暂停/继续轮播">${m("pause",18)}</button>
          <button class="pf-ctrl-btn icon" id="pfNextBtn" title="下一张">${m("next",18)}</button>
        </div>
        <div class="pf-ctrl-sep" id="pfNavSep"></div>
        <button class="pf-ctrl-btn" id="pfLayoutBtn"></button>
        <button class="pf-ctrl-btn" id="pfIntervalBtn"></button>
        <button class="pf-ctrl-btn" id="pfFitBtn"></button>
        <button class="pf-ctrl-btn" id="pfBrightBtn"></button>
        <button class="pf-ctrl-btn icon" id="pfFsBtn" title="全屏">${m("fullscreen",18)}</button>
        <button class="pf-ctrl-btn exit" id="pfExitBtn">退出相框</button>
      </div>

      <div class="pf-quick-hint" id="pfQuickHint">${i?`${kt(s)?.name||"交互特效"} · ${kt(s)?.hint||"自由触控交互"}`:"轻触唤出控制 · 左右滑动切图 · 双击返回座舱"}</div>

      ${i?`
        <div class="pf-ia-dock" id="pfIaDock">
          <div class="pf-ia-actions" id="pfIaActions"></div>
          <button class="pf-ctrl-btn exit" id="pfIaExitBtn">退出相框</button>
        </div>
      `:""}
    `,document.body.appendChild(o),this.overlay=o,i?Ee(!0):Se(!0),this.bindOverlayEvents(o),this.applyVisualState(),this.renderCurrentPhoto(!0),this.syncControlLabels(),this.syncInteractiveDock(),this.syncNowPlaying(),i||this.showControlsTemporarily(4200),this.clockTimer=window.setInterval(()=>this.tickClockAndDrift(),5e3),this.restartSlideTimer(),this.restartDimTimer(),window.addEventListener("keydown",this.onKeyDownBound),this.offFs=ut(()=>this.syncFullscreenBtn()),this.syncFullscreenBtn()}refreshAlbumFromStore(){const t=[...zt()],e=this.album[this.cursor]?.id||"";if(this.album=t,!!this.overlay){if(t.length===0)this.cursor=0;else{const s=t.findIndex(i=>i.id===e);this.cursor=s>=0?s:Math.min(this.cursor,t.length-1)}this.renderCurrentPhoto(!1),this.syncControlLabels(),this.restartSlideTimer()}}stepPhoto(t){if(!this.overlay||this.album.length<=1)return;this.cursor=Ri(this.cursor,this.album.length,t),this.renderCurrentPhoto(!1),this.syncControlLabels(),this.restartSlideTimer(),this.wakeFromDeepDim();const e=this.album[this.cursor];e&&this.opts.onSyncActivePhoto?.(e.id)}togglePause(){this.paused=!this.paused,this.syncControlLabels(),this.restartSlideTimer(),this.showControlsTemporarily(4500)}close(t=!0){this.clockTimer!==null&&(window.clearInterval(this.clockTimer),this.clockTimer=null),this.slideTimer!==null&&(window.clearInterval(this.slideTimer),this.slideTimer=null),this.dimTimer!==null&&(window.clearTimeout(this.dimTimer),this.dimTimer=null),this.controlsTimer!==null&&(window.clearTimeout(this.controlsTimer),this.controlsTimer=null),window.removeEventListener("keydown",this.onKeyDownBound),this.offFs?.(),this.offFs=null;const e=this.overlay;this.overlay=null,e&&(e.querySelectorAll("video").forEach(s=>{s.pause(),s.removeAttribute("src"),s.load()}),Se(!1),Ee(!1),t?j(e,()=>this.opts.onClosed?.()):(e.remove(),this.opts.onClosed?.()))}bindOverlayEvents(t){const e=t.querySelector("#pfControlsBar");e.addEventListener("pointerdown",l=>{l.stopPropagation(),this.wakeFromDeepDim(),this.showControlsTemporarily(5500)}),e.addEventListener("click",l=>l.stopPropagation());const s=t.querySelector("#pfMediaCard");s&&(s.addEventListener("pointerdown",l=>{l.stopPropagation(),this.wakeFromDeepDim()}),s.addEventListener("pointerup",l=>l.stopPropagation()),s.addEventListener("click",l=>l.stopPropagation()),s.querySelectorAll("[data-pf-media]").forEach(l=>{l.addEventListener("click",c=>{c.stopPropagation();const d=l.dataset.pfMedia;d&&(this.wakeFromDeepDim(),this.opts.onMediaCommand?.(d),this.syncNowPlaying())})})),t.querySelector("#pfPrevBtn")?.addEventListener("click",()=>{this.stepPhoto(-1),this.showControlsTemporarily(5500)}),t.querySelector("#pfNextBtn")?.addEventListener("click",()=>{this.stepPhoto(1),this.showControlsTemporarily(5500)}),t.querySelector("#pfPauseBtn")?.addEventListener("click",()=>this.togglePause()),t.querySelector("#pfLayoutBtn")?.addEventListener("click",()=>{const l=dt.findIndex(d=>d.id===this.prefs.layout),c=dt[(l+1)%dt.length].id;this.updatePrefs({layout:c}),this.showControlsTemporarily(5500)}),t.querySelector("#pfIntervalBtn")?.addEventListener("click",()=>{const l=ht.findIndex(d=>d.sec===this.prefs.intervalSec),c=ht[(l+1)%ht.length].sec;this.updatePrefs({intervalSec:c}),this.showControlsTemporarily(5500)}),t.querySelector("#pfFitBtn")?.addEventListener("click",()=>{this.updatePrefs({fit:this.prefs.fit==="smart"?"cover":"smart"}),this.showControlsTemporarily(5500)}),t.querySelector("#pfBrightBtn")?.addEventListener("click",()=>{const l=["normal","soft","dim"],c=l[(l.indexOf(this.prefs.brightness)+1)%l.length];this.updatePrefs({brightness:c}),this.showControlsTemporarily(5500)}),t.querySelector("#pfFsBtn")?.addEventListener("click",()=>{pt(document.documentElement).then(()=>this.syncFullscreenBtn()),this.showControlsTemporarily(5500)}),t.querySelector("#pfExitBtn")?.addEventListener("click",()=>this.close(!0)),t.querySelector("#pfIaExitBtn")?.addEventListener("click",()=>this.close(!0));const i=t.querySelector("#pfIaDock");if(i&&(i.addEventListener("pointerdown",l=>{l.stopPropagation(),this.wakeFromDeepDim()}),i.addEventListener("click",l=>l.stopPropagation())),t.classList.contains("is-interactive")||t.classList.contains("has-ia-overlay"))return;let n=0,o=0,r=!1;t.addEventListener("pointerdown",l=>{const c=l.target;c.closest("#pfControlsBar")||c.closest("#pfMediaCard")||(r=!0,n=l.clientX,o=l.clientY)}),t.addEventListener("pointerup",l=>{if(!r)return;r=!1;const c=l.clientX-n,d=l.clientY-o;if(this.wakeFromDeepDim(),Math.abs(c)>=64&&Math.abs(c)>Math.abs(d)*1.4){this.stepPhoto(c<0?1:-1);return}if(Math.hypot(c,d)<18){const p=performance.now();p-this.lastTapTs<340?(this.lastTapTs=0,this.close(!0)):(this.lastTapTs=p,this.controlsVisible?this.hideControls():this.showControlsTemporarily(5500))}})}applyVisualState(){this.overlay&&(this.overlay.dataset.layout=this.prefs.layout,this.overlay.dataset.fit=this.prefs.fit,this.overlay.dataset.brightness=this.prefs.brightness,this.syncActiveVideoPlayback())}syncActiveVideoPlayback(){if(!this.overlay)return;const t=this.prefs.layout==="gallery"||this.prefs.layout==="aod",e=this.overlay.querySelector(this.activeSlot==="a"?"#pfFullA video":"#pfFullB video"),s=this.overlay.querySelector(this.activeSlot==="a"?"#pfCardA video":"#pfCardB video");e&&e.style.display!=="none"&&(t?e.pause():e.play().catch(()=>{})),s&&s.style.display!=="none"&&(t?s.play().catch(()=>{}):s.pause())}renderCurrentPhoto(t){if(!this.overlay)return;const e=this.opts.getConfig(),s=this.album.length>0,i=this.overlay.querySelector("#pfPresetBg"),n=this.overlay.querySelector("#pfCardPreset"),o=this.overlay.querySelector("#pfCardEmpty"),r=this.overlay.querySelector("#pfFullA"),l=this.overlay.querySelector("#pfFullB"),c=this.overlay.querySelector("#pfCardA"),d=this.overlay.querySelector("#pfCardB"),p=this.overlay.querySelector("#pfAmbA"),h=this.overlay.querySelector("#pfAmbB");if(!s){const S=Qe(e.wallpaper==="none"||e.wallpaper==="custom"?{...e,wallpaper:ct()==="amoled"?"ltpo_stars":"nebula"}:e,!1);i.style.display="block",i.style.background=S.bgValue,n.style.display="block",n.style.background=S.bgValue,o.style.display="flex",r.classList.remove("active"),l.classList.remove("active"),c.classList.remove("active"),d.classList.remove("active"),p.style.backgroundImage="none",h.style.backgroundImage="none";return}i.style.display="none",n.style.display="none",o.style.display="none";const u=this.album[this.cursor]||this.album[0],y=e.wallpaperVersion||u.addedAt,v=Ct(u),g=it(u.id,y,!1),w=v?it(u.id,y,!0):g,k=t?"a":this.activeSlot==="a"?"b":"a",M=S=>{const P=S.querySelector("video");P&&(P.pause(),P.style.display="none",P.removeAttribute("src"),P.load())},T=()=>{if(!this.overlay)return;const S=k==="a"?r:l,P=k==="a"?l:r,x=k==="a"?c:d,f=k==="a"?d:c,b=k==="a"?p:h,nt=k==="a"?h:p,_=S.querySelector("img"),ot=x.querySelector("img"),U=S.querySelector("video"),W=x.querySelector("video");v?(_.style.display="none",ot.style.display="none",U.style.display="block",W.style.display="block",U.muted=!0,U.loop=!0,U.playsInline=!0,U.poster=w,U.src=g,W.muted=!0,W.loop=!0,W.playsInline=!0,W.poster=w,W.src=g):(M(S),M(x),_.style.display="block",ot.style.display="block",_.src=g,ot.src=g),b.style.backgroundImage=`url("${w}")`,S.classList.add("active"),P.classList.remove("active"),x.classList.add("active"),f.classList.remove("active"),b.classList.add("active"),nt.classList.remove("active"),P.querySelector("video")?.pause(),f.querySelector("video")?.pause(),this.activeSlot=k,v&&this.syncActiveVideoPlayback()};if(t||v)T();else{const S=new Image;S.onload=()=>T(),S.onerror=()=>T(),S.src=g}}syncNowPlaying(){if(!this.overlay)return;const t=this.overlay.querySelector("#pfMediaCard");if(!t)return;const e=this.opts.getNowPlaying?.()||null;if(!!!(e?.active&&e.title)||!e){t.style.display="none",t.dataset.playing="0";return}t.style.display="flex",t.dataset.playing=e.playing?"1":"0";const i=!!e.artworkUrl;t.dataset.hasCover=i?"1":"0";const n=t.querySelector("#pfMediaTitle"),o=t.querySelector("#pfMediaArtist"),r=t.querySelector("#pfMediaPlayBtn"),l=t.querySelector("#pfMediaCover");n&&(n.textContent=e.title),o&&(o.textContent=e.artist||(e.playing?"正在播放":"已暂停")),r&&(r.innerHTML=m(e.playing?"solidPause":"solidPlay",18)),l&&(i&&e.artworkUrl?(l.dataset.src!==e.artworkUrl&&(l.dataset.src=e.artworkUrl,l.src=e.artworkUrl),l.style.display="block"):l.style.display="none")}tickClockAndDrift(){if(!this.overlay)return;this.syncNowPlaying();const t=Te();if(t===this.lastMinute)return;this.lastMinute=t;const e=this.overlay.querySelector("#pfTime"),s=this.overlay.querySelector("#pfDate"),i=this.overlay.querySelector("#pfClockPanel"),n=this.overlay.querySelector("#pfMediaCard");if(e&&(e.textContent=t),s&&(s.textContent=Be()),i&&this.opts.getConfig().wallpaperBurnInGuard){this.driftIdx=(this.driftIdx+1)%we.length;const[o,r]=we[this.driftIdx];i.style.transform=`translate3d(${o}px, ${r}px, 0)`,n&&n.style.display!=="none"&&(n.style.transform=`translate3d(${Math.round(o*.7)}px, ${Math.round(r*.7)}px, 0)`)}}restartSlideTimer(){this.slideTimer!==null&&(window.clearInterval(this.slideTimer),this.slideTimer=null),!(!this.overlay||this.paused||this.album.length<2)&&(this.slideTimer=window.setInterval(()=>{this.stepPhoto(1)},this.prefs.intervalSec*1e3))}restartDimTimer(){this.dimTimer!==null&&(window.clearTimeout(this.dimTimer),this.dimTimer=null),this.overlay&&(this.overlay.classList.remove("deep-dim"),this.prefs.autoDimAfter3Min&&(this.dimTimer=window.setTimeout(()=>{this.overlay?.classList.add("deep-dim")},18e4)))}wakeFromDeepDim(){this.overlay&&(this.overlay.classList.contains("deep-dim")&&this.overlay.classList.remove("deep-dim"),this.restartDimTimer())}showControlsTemporarily(t){this.overlay&&(this.controlsVisible=!0,this.overlay.classList.add("show-controls"),this.controlsTimer!==null&&window.clearTimeout(this.controlsTimer),this.controlsTimer=window.setTimeout(()=>{this.hideControls()},t))}hideControls(){this.controlsVisible=!1,this.overlay?.classList.remove("show-controls"),this.controlsTimer!==null&&(window.clearTimeout(this.controlsTimer),this.controlsTimer=null)}syncFullscreenBtn(){const t=this.overlay?.querySelector("#pfFsBtn");t&&(t.innerHTML=m(X()?"exitFullscreen":"fullscreen",18))}syncControlLabels(){if(!this.overlay)return;const t=this.album.length>=2,e=this.overlay.querySelector("#pfNavGroup"),s=this.overlay.querySelector("#pfNavSep");e&&(e.style.display=t?"flex":"none"),s&&(s.style.display=t?"block":"none");const i=this.overlay.querySelector("#pfPauseBtn");i&&(i.innerHTML=m(this.paused?"play":"pause",18));const n=this.overlay.querySelector("#pfLayoutBtn");n&&(n.textContent=`版式 · ${$i(this.prefs.layout)}`);const o=this.overlay.querySelector("#pfIntervalBtn");o&&(o.style.display=t?"inline-flex":"none",o.textContent=`轮播 · ${Di(this.prefs.intervalSec)}`);const r=this.overlay.querySelector("#pfFitBtn");r&&(r.textContent=this.prefs.fit==="smart"?"画面 · 不裁切":"画面 · 铺满");const l=this.overlay.querySelector("#pfBrightBtn");if(l){const d=this.prefs.brightness==="normal"?"标准":this.prefs.brightness==="soft"?"柔光":"极暗";l.textContent=`亮度 · ${d}`}const c=this.overlay.querySelector("#pfCountBadge");if(c){const d=this.opts.getConfig(),p=V(d.interactiveOverlay)?` · ${kt(d.interactiveOverlay)?.shortName||"叠加特效"}`:"";if(this.album.length>0){const h=String(this.cursor+1).padStart(2,"0"),u=String(this.album.length).padStart(2,"0"),y=this.album[this.cursor],v=Ct(y)?" · 视频":Je(y)?" · GIF":"";c.textContent=`相册 ${h} / ${u}${v}${p}${this.paused&&t?" · 已暂停":""}`}else c.textContent=p?`座舱光场${p}`:"默认光场壁纸"}}syncInteractiveDock(){if(!this.overlay)return;const t=this.overlay.querySelector("#pfIaActions");if(!t)return;const e=this.opts.getConfig().interactiveOverlay,s=C.getOptions();if(e==="weather")t.innerHTML=Ge.map(i=>`<button class="pf-ctrl-btn ${s.weatherMode===i.id?"ia-active":""}" data-pf-weather="${i.id}">${i.label}</button>`).join("")+(s.weatherMode==="rain"?'<button class="pf-ctrl-btn" id="pfFogResetBtn">重新起雾</button>':""),t.querySelectorAll("[data-pf-weather]").forEach(i=>{i.addEventListener("click",()=>{const n=i.dataset.pfWeather;n&&(C.updateOptions({weatherMode:n}),this.syncInteractiveDock())})}),t.querySelector("#pfFogResetBtn")?.addEventListener("click",()=>{C.resetWeatherFog()});else if(e==="music"){const i=Q.find(o=>o.id===s.musicStyle)||Q[0],n=Z.find(o=>o.id===s.musicPalette)||Z[0];t.innerHTML=`
        <button class="pf-ctrl-btn ia-active" id="pfMusicStyleBtn">样式 · ${i.label}</button>
        <button class="pf-ctrl-btn" id="pfMusicPalBtn">配色 · ${n.label}</button>
        ${this.album.length>=2?'<button class="pf-ctrl-btn" id="pfIaNextPhotoBtn">换底图</button>':""}
      `,t.querySelector("#pfMusicStyleBtn")?.addEventListener("click",()=>{const o=Q.findIndex(l=>l.id===s.musicStyle),r=Q[(o+1)%Q.length].id;C.updateOptions({musicStyle:r}),this.syncInteractiveDock()}),t.querySelector("#pfMusicPalBtn")?.addEventListener("click",()=>{const o=Z.findIndex(l=>l.id===s.musicPalette),r=Z[(o+1)%Z.length].id;C.updateOptions({musicPalette:r}),this.syncInteractiveDock()}),t.querySelector("#pfIaNextPhotoBtn")?.addEventListener("click",()=>this.stepPhoto(1))}else if(e==="car"){const i=tt.find(o=>o.id===s.carModel)||tt[0],n=et.find(o=>o.id===s.carColor)||et[0];t.innerHTML=`
        <button class="pf-ctrl-btn ia-active" id="pfCarModelBtn">${i.label}</button>
        <button class="pf-ctrl-btn" id="pfCarPaintBtn">${n.label}</button>
        <button class="pf-ctrl-btn ${s.carLights?"ia-active":""}" id="pfCarLightBtn">车灯</button>
        <button class="pf-ctrl-btn ${s.carAiPulse?"ia-active":""}" id="pfCarAiBtn">AI灯语</button>
        <button class="pf-ctrl-btn ${s.carSpoilerUp?"ia-active":""}" id="pfCarSpoilerBtn">尾翼</button>
        <button class="pf-ctrl-btn ${s.carBackdrop==="studio"?"ia-active":""}" id="pfCarBgBtn">${s.carBackdrop==="studio"?"影棚底":"叠壁纸"}</button>
        <button class="pf-ctrl-btn" id="pfCarResetBtn">复位</button>
      `,t.querySelector("#pfCarModelBtn")?.addEventListener("click",()=>{const o=tt.findIndex(l=>l.id===s.carModel),r=tt[(o+1)%tt.length].id;C.updateOptions({carModel:r}),this.syncInteractiveDock()}),t.querySelector("#pfCarPaintBtn")?.addEventListener("click",()=>{const o=et.findIndex(l=>l.id===s.carColor),r=et[(o+1)%et.length].id;C.updateOptions({carColor:r}),this.syncInteractiveDock()}),t.querySelector("#pfCarLightBtn")?.addEventListener("click",()=>{C.updateOptions({carLights:!s.carLights}),this.syncInteractiveDock()}),t.querySelector("#pfCarAiBtn")?.addEventListener("click",()=>{C.updateOptions({carAiPulse:!s.carAiPulse}),this.syncInteractiveDock()}),t.querySelector("#pfCarSpoilerBtn")?.addEventListener("click",()=>{C.updateOptions({carSpoilerUp:!s.carSpoilerUp}),this.syncInteractiveDock()}),t.querySelector("#pfCarBgBtn")?.addEventListener("click",()=>{C.updateOptions({carBackdrop:s.carBackdrop==="studio"?"transparent":"studio"}),this.syncInteractiveDock()}),t.querySelector("#pfCarResetBtn")?.addEventListener("click",()=>{C.resetCarView()})}else e==="fluid"?(t.innerHTML=`<span class="pf-ia-tip">划屏生成液态丝绸与焦散波纹</span>${this.album.length>=2?'<button class="pf-ctrl-btn" id="pfIaNextPhotoBtn">换底图</button>':""}`,t.querySelector("#pfIaNextPhotoBtn")?.addEventListener("click",()=>this.stepPhoto(1))):e==="html"&&(t.innerHTML='<span class="pf-ia-tip">HTML 叠加沙盒直触模式</span>')}}function Te(){const a=new Date;return`${String(a.getHours()).padStart(2,"0")}:${String(a.getMinutes()).padStart(2,"0")}`}function Be(){const a=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${a.getMonth()+1}月${a.getDate()}日 · ${t[a.getDay()]}`}const N=new Map,xe=["featured","music","phone","web"],It=`<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`,Oi=m("arrowUpRight",15);class _i{constructor(t){this.clockTimer=null,this.lastClockStr="",this.nowPlayingTimer=null,this.toastTimer=null,this.idleFrameTimer=null,this.unsubFs=null,this.onUserActivityBound=()=>this.resetIdlePhotoFrameTimer(),this.stageTab="featured",this.phoneFilter="car",this.phoneQuery="",this.pinnedPkgs=$e(),this.navShortcuts=is(),this.phoneApps=[],this.phoneAppsLoaded=!1,this.phoneAppsLoading=!1,this.nowPlaying=null,this.vinylProgress=0,this.vinylProgressTickTimer=null,this.renderedAndroidReady=null,this.renderedProReady=null,this.opts=t,this.photoFrame=new Fi({getConfig:()=>this.opts.getConfig(),getNowPlaying:()=>this.nowPlaying,onMediaCommand:e=>this.dispatchMediaKey(e),onSyncActivePhoto:e=>{this.opts.getConfig().wallpaper==="custom"&&this.opts.onUpdateWallpaper?.({wallpaper:"custom",activeWallpaperId:e})},onClosed:()=>this.resetIdlePhotoFrameTimer()}),this.render(),this.clockTimer=window.setInterval(()=>this.updateClock(),1e3),this.ensureProDataIfReady(),this.nowPlayingTimer=window.setInterval(()=>void this.pollNowPlaying(),4e3),this.vinylProgressTickTimer=window.setInterval(()=>this.tickVinylProgress(),1e3),this.unsubFs=ut(()=>this.syncDockFullscreenBtn()),window.addEventListener("pointerdown",this.onUserActivityBound,{passive:!0}),window.addEventListener("keydown",this.onUserActivityBound,{passive:!0}),this.resetIdlePhotoFrameTimer()}handlePhotoFrameCommand(t){t==="enter"?this.photoFrame.open():t==="exit"?this.photoFrame.close(!0):t==="next"?(this.photoFrame.isOpen()||this.photoFrame.open(),this.photoFrame.stepPhoto(1)):t==="prev"&&(this.photoFrame.isOpen()||this.photoFrame.open(),this.photoFrame.stepPhoto(-1))}onAlbumUpdated(){this.photoFrame.refreshAlbumFromStore()}resetIdlePhotoFrameTimer(){this.idleFrameTimer!==null&&(window.clearTimeout(this.idleFrameTimer),this.idleFrameTimer=null);const t=Kt().idleAutoEnterMin;t<=0||this.photoFrame.isOpen()||(this.idleFrameTimer=window.setTimeout(()=>{this.photoFrame.isOpen()||this.opts.getInfo()?.casting||document.querySelector(".cos-modal-backdrop")||document.querySelector(".cos-web-shell-overlay")||this.photoFrame.open()},t*6e4))}syncDockFullscreenBtn(){const t=document.getElementById("dockFsBtn");if(!t)return;const e=X();t.classList.toggle("active",e);const s=t.querySelector(".dock-icon-label");s&&(s.textContent=e?"退出":"全屏")}isAndroidAppsReady(){const t=this.opts.getInfo();return!!(t&&(t.platform==="android"||t.appsAvailable))}isProReady(){const t=this.opts.getInfo();return!!(t?.advancedEnabled&&t?.shizukuReady)}isMobileHost(){const t=this.opts.getInfo();return!!(t&&(t.platform==="android"||t.platform==="ios"||t.appsAvailable))}ensureProDataIfReady(){this.isAndroidAppsReady()&&!this.phoneAppsLoaded&&!this.phoneAppsLoading&&this.fetchPhoneApps(),(this.isMobileHost()||this.isProReady())&&this.pollNowPlaying()}async fetchPhoneApps(){this.phoneAppsLoading=!0;try{const t=await B("/api/apps");t.ok&&(this.phoneApps=await t.json(),this.phoneAppsLoaded=!0,this.renderStageBodyOnly())}catch{}finally{this.phoneAppsLoading=!1}}async pollNowPlaying(){if(!(!this.isMobileHost()&&!this.isProReady()))try{const t=this.isProReady()?"/api/shizuku/now-playing":"/api/now-playing",e=await B(t);if(!e.ok)return;const s=await e.json(),i=this.nowPlaying?.title||"";if(this.nowPlaying=s,!s.active)this.vinylProgress=0;else if(s.durationMs&&s.durationMs>0&&typeof s.positionMs=="number")this.vinylProgress=Math.max(.02,Math.min(.98,s.positionMs/s.durationMs));else if(s.title!==i||this.vinylProgress<=0){const n=s.positionMs||0;this.vinylProgress=n>0?Math.max(.06,Math.min(.94,n%21e4/21e4)):.28}this.updateNowPlayingDom()}catch{}}tickVinylProgress(){if(!this.nowPlaying?.active||!this.nowPlaying.playing)return;const t=this.nowPlaying.durationMs&&this.nowPlaying.durationMs>0?1e3/this.nowPlaying.durationMs:1/210;this.vinylProgress+=t,this.vinylProgress>=.98&&(this.vinylProgress=.04),this.updateVinylRingDom()}updateVinylRingDom(){const t=document.getElementById("vinylProgArc"),e=document.getElementById("vinylProgDot");if(!t||!e)return;const s=!!(this.nowPlaying?.active&&this.nowPlaying.title),i=58,n=2*Math.PI*i;if(!s||this.vinylProgress<=0){t.style.opacity="0",e.style.opacity="0",t.style.strokeDashoffset=String(n);return}const o=Math.max(.02,Math.min(.98,this.vinylProgress));t.style.opacity="1",t.style.strokeDasharray=`${n}`,t.style.strokeDashoffset=String(n*(1-o));const r=(-90+o*360)*(Math.PI/180),l=68+i*Math.cos(r),c=68+i*Math.sin(r);e.setAttribute("cx",l.toFixed(2)),e.setAttribute("cy",c.toFixed(2)),e.style.opacity="1"}updateNowPlayingDom(){const t=document.getElementById("portalVinylCard"),e=document.getElementById("portalNpTitle"),s=document.getElementById("portalNpArtist"),i=document.getElementById("portalNpPlayBtn"),n=document.getElementById("vinylCoverImg");if(!t||!e||!s||!i)return;const o=this.nowPlaying,r=!!(o?.active&&o.title),l=!!(r&&o?.playing),c=!!(r&&o?.artworkUrl),d=r?l?"playing":"paused":"idle";t.dataset.vinylState=d,t.dataset.hasCover=c?"1":"0",r&&o?(e.textContent=o.title,s.textContent=o.artist||"未知艺术家",s.style.display="block",i.innerHTML=m(l?"solidPause":"solidPlay",22),n&&(c&&o.artworkUrl?(n.dataset.src!==o.artworkUrl&&(n.dataset.src=o.artworkUrl,n.src=o.artworkUrl),n.style.display="block"):n.style.display="none")):(e.textContent="未在播放",s.textContent="",s.style.display="none",i.innerHTML=m("solidPlay",22),n&&(n.style.display="none")),this.updateVinylRingDom(),this.photoFrame.syncNowPlaying(),ki(this.nowPlaying)}dispatchMediaKey(t){this.opts.ws.sendJson({type:"control",payload:{t:"key",code:t}}),this.opts.isWsConnected()||B("/api/media-control",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:t})}).catch(()=>{}),t==="MEDIA_PLAY_PAUSE"&&(this.nowPlaying?.active?(this.nowPlaying={...this.nowPlaying,playing:!this.nowPlaying.playing},this.updateNowPlayingDom()):(this.nowPlaying={active:!0,playing:!0,title:"手机音乐播放中",artist:"已连接手机音频",packageName:""},this.vinylProgress=.24,this.updateNowPlayingDom())),window.setTimeout(()=>void this.pollNowPlaying(),650)}render(){const t=document.activeElement?.tagName;if(t==="INPUT"||t==="TEXTAREA"){this.ensureProDataIfReady(),this.updateLiveBadgesOnly();return}const e=this.opts.getConfig(),s=this.opts.getInfo(),i=this.opts.isWsConnected(),n=this.isAndroidAppsReady(),o=this.isProReady();this.renderedAndroidReady=n,this.renderedProReady=o,!n&&this.stageTab==="phone"&&(this.stageTab="featured"),this.ensureProDataIfReady();const r=ct();Y(r,!1);const l=this.opts.container;l.innerHTML="";const c=document.createElement("div");c.className="cos-shell";const d=document.createElement("aside");d.className="cos-dock";const p=i?s?.casting?"dot live":"dot on":"dot";d.innerHTML=`
      <div class="dock-clock-wrap">
        ${e.showClock?`<div class="dock-clock" id="dockClock">${$t()}</div>`:""}
        <div class="dock-pulse"><span class="${p}" id="dockStatusDot"></span><span id="dockStatusTxt">${s?.casting?"LIVE":i?"在线":"离线"}</span></div>
      </div>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          ${m("portal",26,"dock-icon-svg")}
          <span class="dock-icon-label">桌面</span>
        </button>
        <button class="dock-icon-btn" id="dockMediaBtn" title="本地影院与音乐">
          ${m("media",26,"dock-icon-svg")}
          <span class="dock-icon-label">影音</span>
        </button>
        <button class="dock-icon-btn ${s?.casting?"live-ring":""}" id="dockCastBtn" title="实时投屏（增强功能）">
          ${m("cast",26,"dock-icon-svg")}
          <span class="dock-icon-label">投屏</span>
        </button>
        <button class="dock-icon-btn" id="dockFsBtn" title="全屏显示">
          ${m("fullscreen",26,"dock-icon-svg")}
          <span class="dock-icon-label">全屏</span>
        </button>
      </div>
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 JY Cast · 帮助与合规">${It}</button>
    `,c.appendChild(d);const h=document.createElement("main");if(h.className="cos-main",e.showStatusBar){const v=document.createElement("div");v.className="cos-topbar";const g=s?`${s.deviceName} · ${s.casting?s.sourceName||"投屏运行中":o?"原生导航与直达就绪":"座舱互联已就绪"}`:i?"设备已连接":"正在连接手机...",w=s?.ips?.[0]?`${s.ips[0]}:${s.port}`:window.location.host,k=m(r==="frost"?"sparkle":r==="light"?"sun":r==="amoled"?"amoled":"moon",16),M=ti(r),T=e.wallpaper==="none"&&e.interactiveOverlay==="none"?"壁纸":Si(e.wallpaper,e.interactiveOverlay),S=Array.from(N.values()).pop()||null;v.innerHTML=`
        <div class="cos-fluid-cloud ${s?.casting?"live":""}" id="fluidCloudPill">
          <span class="fluid-mark">${It}</span>
          <div class="fluid-text-group">
            <span class="${p}" id="fluidStatusDot"></span>
            <span id="fluidHostTxt">${E(g)}</span>
          </div>
          <span class="fluid-cta" id="fluidCtaTxt">${s?.casting?"切入投屏 →":"实时投屏 →"}</span>
        </div>
        <div class="cos-top-right">
          ${S?`
            <div class="cos-chip cos-bg-app-chip" id="bgAppChip">
              <button class="bg-app-resume" id="bgAppResumeBtn" title="回到后台运行中的应用">${m("music",15)}<span>${E(Dt(S.title,8))} · 后台运行</span></button>
              <button class="bg-app-stop" id="bgAppStopBtn" title="停止后台播放" aria-label="停止后台播放">✕</button>
            </div>
          `:""}
          <div class="cos-chip"><span>${E(w)}</span></div>
          <button class="cos-chip cos-chip-btn ${e.wallpaper!=="none"?"active-chip":""}" id="wallpaperBtn">${m("wallpaper",16)}<span>${E(T)}</span></button>
          <button class="cos-chip cos-chip-btn cos-pf-launch-chip" id="photoFrameBtn" title="一键进入息屏电子相框">${m("clock",16)}<span>息屏相框</span></button>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${k}<span>${M}</span></button>
          <div class="cos-chip" id="topDateChip">${Ni()}</div>
        </div>
      `,h.appendChild(v)}const u=document.createElement("div");u.className="cos-cockpit-grid cos-cockpit-webfirst",u.appendChild(this.buildLeftPillar(e,s,n,o)),u.appendChild(this.buildAppStage(e,s,n,o)),h.appendChild(u),c.appendChild(h);const y=document.createElement("div");y.id="portalToast",y.className="cos-portal-toast",y.style.display="none",c.appendChild(y),l.appendChild(c),d.querySelector("#dockHomeBtn")?.addEventListener("click",()=>{if(this.stageTab!=="featured"){const v=fe(xe,this.stageTab,"featured");this.stageTab="featured",this.syncStageTabButtons(),this.renderStageBodyOnly(v)}}),d.querySelector("#dockCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),d.querySelector("#dockMediaBtn")?.addEventListener("click",()=>this.opts.navigate("/media")),d.querySelector("#dockFsBtn")?.addEventListener("click",()=>{pt(document.documentElement).then(()=>this.syncDockFullscreenBtn())}),this.syncDockFullscreenBtn(),d.querySelector("#dockAboutBtn")?.addEventListener("click",()=>this.openAboutModal(s)),h.querySelector("#fluidCloudPill")?.addEventListener("click",()=>this.opts.navigate("/cast")),h.querySelector("#bgAppResumeBtn")?.addEventListener("click",()=>{const v=Array.from(N.values()).pop();v&&this.openEmbeddedWebShell(v.key,v.title,v.url)}),h.querySelector("#bgAppStopBtn")?.addEventListener("click",v=>{v.stopPropagation();const g=Array.from(N.values()).pop();g&&(this.destroyKeepAliveWebApp(g.key),this.render(),this.showToast(`已停止后台应用：${g.title}`))}),h.querySelector("#wallpaperBtn")?.addEventListener("click",()=>this.openWallpaperModal(s)),h.querySelector("#photoFrameBtn")?.addEventListener("click",()=>this.openWallpaperClockScreen()),h.querySelector("#themeToggleBtn")?.addEventListener("click",()=>{const v=ii(r);this.opts.onSelectTheme?this.opts.onSelectTheme(v):(Y(v,!0),this.render())}),this.renderStageBodyOnly(),this.updateNowPlayingDom()}buildLeftPillar(t,e,s,i){const n=document.createElement("section");n.className="cos-left-pillar";const o=document.createElement("div");o.className="cos-flux-card";const r=e?`${e.deviceName} · ${i?"独立副屏与原生直达就绪":s?"免 Shizuku 车机应用直达就绪":"60fps 纯局域网互联"}`:"请保持车机与手机处于同一局域网";if(o.innerHTML=`
      <div class="flux-row">
        <div class="flux-left">
          ${t.showClock?`<div class="flux-time" id="heroFluxClock">${$t()}</div>`:""}
          <div class="flux-date" id="heroFluxDate">${Hi()}</div>
          <div class="flux-host">${E(r)}</div>
        </div>
        <div class="flux-mini-orb">
          <div class="flux-orb-ring"></div>
          <div class="flux-orb-core">${It}</div>
        </div>
      </div>
    `,n.appendChild(o),s){const d=document.createElement("div");d.className="cos-nav-card";const p=this.navShortcuts.home?Dt(this.navShortcuts.home,10):"点此设置家的地址",h=this.navShortcuts.work?Dt(this.navShortcuts.work,10):"点此设置公司地址";d.innerHTML=`
        <div class="pillar-card-head">
          <span class="pillar-card-title">${m("compass",17)}<span>原生车机导航</span></span>
          <button class="pillar-ghost-btn" id="portalNavSettingsBtn">${m("tune",15)}<span>地址</span></button>
        </div>
        <div class="nav-quick-grid">
          <button class="nav-shortcut-btn" id="portalNavHomeBtn">
            <span class="nav-ico jy-tinted-box" style="${J("#6b21d9")}">${m("home",19)}</span>
            <span class="nav-meta"><strong>导航回家</strong><small>${E(p)}</small></span>
          </button>
          <button class="nav-shortcut-btn" id="portalNavWorkBtn">
            <span class="nav-ico jy-tinted-box" style="${J("#0284c7")}">${m("building",19)}</span>
            <span class="nav-meta"><strong>去公司</strong><small>${E(h)}</small></span>
          </button>
        </div>
        <div class="nav-search-row">
          <input class="nav-search-input" id="portalNavInput" type="text" placeholder="输入目的地，直接拉起高德/百度原生导航..." autocomplete="off" />
          <button class="nav-go-btn" id="portalNavGoBtn">出发 →</button>
        </div>
      `,n.appendChild(d),d.querySelector("#portalNavSettingsBtn")?.addEventListener("click",()=>this.openNavSettingsModal()),d.querySelector("#portalNavHomeBtn")?.addEventListener("click",()=>{this.navShortcuts.home?this.triggerNativeNavigation(this.navShortcuts.home):this.openNavSettingsModal()}),d.querySelector("#portalNavWorkBtn")?.addEventListener("click",()=>{this.navShortcuts.work?this.triggerNativeNavigation(this.navShortcuts.work):this.openNavSettingsModal()});const u=d.querySelector("#portalNavInput"),y=()=>{const g=u.value.trim();if(!g){this.showToast("请输入目的地名称");return}this.triggerNativeNavigation(g)};d.querySelector("#portalNavGoBtn")?.addEventListener("click",y),u.addEventListener("keydown",g=>{g.key==="Enter"&&(g.preventDefault(),y())});const v=document.createElement("div");v.id="portalVinylCard",v.className="cos-now-card vinyl-card",v.dataset.vinylState="idle",v.dataset.hasCover="0",v.innerHTML=`
        <div class="vinyl-deck" aria-hidden="true">
          <svg class="vinyl-progress-svg" viewBox="0 0 136 136">
            <defs>
              <linearGradient id="vinylProgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#38bdf8"/>
                <stop offset="52%" stop-color="#2dd4bf"/>
                <stop offset="100%" stop-color="#7dd3fc"/>
              </linearGradient>
              <filter id="vinylDotGlow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="2.6" result="blur"/>
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>
            <circle class="vinyl-prog-track" cx="68" cy="68" r="58"/>
            <circle class="vinyl-prog-arc" id="vinylProgArc" cx="68" cy="68" r="58" transform="rotate(-90 68 68)" stroke="url(#vinylProgGrad)" stroke-dasharray="364.42" stroke-dashoffset="364.42"/>
            <circle class="vinyl-prog-dot" id="vinylProgDot" cx="68" cy="10" r="3.8" filter="url(#vinylDotGlow)"/>
          </svg>

          <div class="vinyl-disc-wrap">
            <div class="vinyl-disc" id="vinylDisc">
              <div class="vinyl-grooves"></div>
              <div class="vinyl-sheen"></div>
              <div class="vinyl-label-default">
                <span class="vinyl-label-ring"></span>
                <span class="vinyl-spindle"></span>
              </div>
              <img class="vinyl-cover-img" id="vinylCoverImg" alt="" style="display:none;" />
            </div>
          </div>

          <svg class="vinyl-tonearm-svg" id="vinylTonearm" viewBox="0 0 60 124">
            <defs>
              <linearGradient id="armMetal" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#cbd5e1"/>
                <stop offset="48%" stop-color="#f8fafc"/>
                <stop offset="100%" stop-color="#94a3b8"/>
              </linearGradient>
              <linearGradient id="armBase" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#475569"/>
                <stop offset="100%" stop-color="#0f172a"/>
              </linearGradient>
              <linearGradient id="armHead" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#334155"/>
                <stop offset="100%" stop-color="#0f172a"/>
              </linearGradient>
            </defs>
            <!-- 顶枢转轴底座 -->
            <circle cx="30" cy="18" r="10.5" fill="url(#armBase)" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
            <circle cx="30" cy="18" r="5.2" fill="#e2e8f0"/>
            <circle cx="30" cy="18" r="2.2" fill="#1e293b"/>
            <!-- 金属唱臂管身 -->
            <path d="M30 24 L30 74 Q30 85 21 95" fill="none" stroke="rgba(15,23,42,0.28)" stroke-width="6.5" stroke-linecap="round" transform="translate(1.5,2)"/>
            <path d="M30 24 L30 74 Q30 85 21 95" fill="none" stroke="url(#armMetal)" stroke-width="4.4" stroke-linecap="round"/>
            <!-- 唱头与唱针 -->
            <g transform="translate(17 92) rotate(34)">
              <rect x="-5.5" y="-2" width="11" height="17" rx="3.2" fill="url(#armHead)" stroke="rgba(255,255,255,0.35)" stroke-width="0.8"/>
              <rect x="-2.4" y="2.2" width="4.8" height="7" rx="1.2" fill="#cbd5e1" opacity="0.72"/>
              <line x1="0" y1="15" x2="0" y2="18.5" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round"/>
            </g>
          </svg>
        </div>

        <div class="vinyl-body">
          <div class="vinyl-meta-row">
            <div class="vinyl-text-stack">
              <div class="vinyl-title" id="portalNpTitle">未在播放</div>
              <div class="vinyl-artist" id="portalNpArtist" style="display:none;"></div>
            </div>
            <div class="vinyl-vol-mini">
              <button class="vinyl-vol-btn" data-np-key="VOL_DOWN" title="音量减">${m("volDown",15)}</button>
              <button class="vinyl-vol-btn" data-np-key="VOL_UP" title="音量加">${m("volUp",15)}</button>
            </div>
          </div>

          <div class="vinyl-transport-pill">
            <button class="vinyl-ctrl-btn" data-np-key="MEDIA_PREV" title="上一首">${m("solidPrev",22)}</button>
            <button class="vinyl-play-btn" id="portalNpPlayBtn" data-np-key="MEDIA_PLAY_PAUSE" title="播放/暂停">${m("solidPlay",22)}</button>
            <button class="vinyl-ctrl-btn" data-np-key="MEDIA_NEXT" title="下一首">${m("solidNext",22)}</button>
          </div>
        </div>
      `,n.appendChild(v),v.querySelectorAll("[data-np-key]").forEach(g=>{g.addEventListener("click",()=>{const w=g.dataset.npKey;w&&this.dispatchMediaKey(w)})})}else{const d=document.createElement("div");d.className="cos-media-hero",d.innerHTML=`
        <div class="card-head">
          <div class="card-icon-squircle jy-tinted-box" style="${J("#10b981")}">${m("media",24)}</div>
          <span class="card-tag">60fps 硬件直解</span>
        </div>
        <div class="media-hero-mid">
          <div class="card-title">本地车机影院 & 音乐台</div>
          <div class="card-sub">原画直放 · 断点续播 · 倍速切换 · 大封面无损连播</div>
        </div>
        <div class="media-hero-foot">
          <div class="hero-specs">
            <span class="spec-pill">MP4 / MOV</span>
            <span class="spec-pill">FLAC / MP3</span>
          </div>
          <span class="cos-soft-btn">进入影音 →</span>
        </div>
      `,d.addEventListener("click",()=>this.opts.navigate("/media")),n.appendChild(d);const p=document.createElement("div");p.id="portalVinylCard",p.className="cos-now-card vinyl-card",p.dataset.vinylState="idle",p.dataset.hasCover="0",p.innerHTML=`
        <div class="vinyl-deck" aria-hidden="true">
          <svg class="vinyl-progress-svg" viewBox="0 0 136 136">
            <defs>
              <linearGradient id="vinylProgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#38bdf8"/>
                <stop offset="52%" stop-color="#2dd4bf"/>
                <stop offset="100%" stop-color="#7dd3fc"/>
              </linearGradient>
              <filter id="vinylDotGlow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="2.6" result="blur"/>
                <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
            </defs>
            <circle class="vinyl-prog-track" cx="68" cy="68" r="58"/>
            <circle class="vinyl-prog-arc" id="vinylProgArc" cx="68" cy="68" r="58" transform="rotate(-90 68 68)" stroke="url(#vinylProgGrad)" stroke-dasharray="364.42" stroke-dashoffset="364.42"/>
            <circle class="vinyl-prog-dot" id="vinylProgDot" cx="68" cy="10" r="3.8" filter="url(#vinylDotGlow)"/>
          </svg>
          <div class="vinyl-disc-wrap">
            <div class="vinyl-disc" id="vinylDisc">
              <div class="vinyl-grooves"></div>
              <div class="vinyl-sheen"></div>
              <div class="vinyl-label-default"><span class="vinyl-label-ring"></span><span class="vinyl-spindle"></span></div>
              <img class="vinyl-cover-img" id="vinylCoverImg" alt="" style="display:none;" />
            </div>
          </div>
          <svg class="vinyl-tonearm-svg" id="vinylTonearm" viewBox="0 0 60 124">
            <defs>
              <linearGradient id="armMetal" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#cbd5e1"/><stop offset="48%" stop-color="#f8fafc"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient>
              <linearGradient id="armBase" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#475569"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>
              <linearGradient id="armHead" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#334155"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>
            </defs>
            <circle cx="30" cy="18" r="10.5" fill="url(#armBase)" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
            <circle cx="30" cy="18" r="5.2" fill="#e2e8f0"/><circle cx="30" cy="18" r="2.2" fill="#1e293b"/>
            <path d="M30 24 L30 74 Q30 85 21 95" fill="none" stroke="rgba(15,23,42,0.28)" stroke-width="6.5" stroke-linecap="round" transform="translate(1.5,2)"/>
            <path d="M30 24 L30 74 Q30 85 21 95" fill="none" stroke="url(#armMetal)" stroke-width="4.4" stroke-linecap="round"/>
            <g transform="translate(17 92) rotate(34)">
              <rect x="-5.5" y="-2" width="11" height="17" rx="3.2" fill="url(#armHead)" stroke="rgba(255,255,255,0.35)" stroke-width="0.8"/>
              <rect x="-2.4" y="2.2" width="4.8" height="7" rx="1.2" fill="#cbd5e1" opacity="0.72"/>
              <line x1="0" y1="15" x2="0" y2="18.5" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round"/>
            </g>
          </svg>
        </div>
        <div class="vinyl-body">
          <div class="vinyl-meta-row">
            <div class="vinyl-text-stack">
              <div class="vinyl-title" id="portalNpTitle">未在播放</div>
              <div class="vinyl-artist" id="portalNpArtist" style="display:none;"></div>
            </div>
            <div class="vinyl-vol-mini">
              <button class="vinyl-vol-btn" data-np-key="VOL_DOWN" title="音量减">${m("volDown",15)}</button>
              <button class="vinyl-vol-btn" data-np-key="VOL_UP" title="音量加">${m("volUp",15)}</button>
            </div>
          </div>
          <div class="vinyl-transport-pill">
            <button class="vinyl-ctrl-btn" data-np-key="MEDIA_PREV" title="上一首">${m("solidPrev",22)}</button>
            <button class="vinyl-play-btn" id="portalNpPlayBtn" data-np-key="MEDIA_PLAY_PAUSE" title="播放/暂停">${m("solidPlay",22)}</button>
            <button class="vinyl-ctrl-btn" data-np-key="MEDIA_NEXT" title="下一首">${m("solidNext",22)}</button>
          </div>
        </div>
      `,n.appendChild(p),p.querySelectorAll("[data-np-key]").forEach(h=>{h.addEventListener("click",()=>{const u=h.dataset.npKey;u&&this.dispatchMediaKey(u)})})}const l=!!e?.casting,c=document.createElement("div");return c.id="portalCastMiniCard",c.className=`cos-cast-mini-card${l?" live":""}`,c.innerHTML=`
      <div class="cast-mini-left" id="portalEnterCastArea">
        <span class="cast-mini-ico jy-tinted-box" style="${J("#6b21d9")}">${m("cast",22)}</span>
        <div class="cast-mini-text">
          <div class="cast-mini-title" id="portalCastMiniTitle">${l?`LIVE · ${E(e?.sourceName||"投屏运行中")}`:"实时投屏（增强功能）"}</div>
          <div class="cast-mini-sub" id="portalCastMiniSub">${l?"点击立即切入 60fps 投屏画面":"按需观看手机屏幕并触摸反控"}</div>
        </div>
      </div>
      <div class="cast-mini-actions">
        ${l&&e?.virtualMode&&i?`<button class="cast-mini-stop" id="portalStopVirtualBtn" title="关闭后台虚拟副屏省电">${m("stop",16)}</button>`:""}
        <button class="cast-mini-go" id="portalEnterCastBtn">${l?"观看":"进入"} →</button>
      </div>
    `,n.appendChild(c),c.querySelector("#portalEnterCastArea")?.addEventListener("click",()=>this.opts.navigate("/cast")),c.querySelector("#portalEnterCastBtn")?.addEventListener("click",()=>this.opts.navigate("/cast")),c.querySelector("#portalStopVirtualBtn")?.addEventListener("click",async d=>{d.stopPropagation();try{await B("/api/shizuku/stop-virtual",{method:"POST"}),this.showToast("已关闭后台虚拟副屏，手机更省电")}catch{this.showToast("关闭副屏失败")}}),n}buildAppStage(t,e,s,i){const n=document.createElement("section");n.className="cos-app-stage";const o=e?.virtualDpi||200;n.innerHTML=`
      <div class="stage-head">
        <div class="stage-tabs" id="portalStageTabs">
          <button class="stage-tab ${this.stageTab==="featured"?"active":""}" data-stage-tab="featured">${m("sparkle",16)}<span>座舱应用中心</span></button>
          <button class="stage-tab ${this.stageTab==="music"?"active":""}" data-stage-tab="music">${m("music",16)}<span>音乐网页版</span></button>
          ${s?`<button class="stage-tab ${this.stageTab==="phone"?"active":""}" data-stage-tab="phone">${m("phone",16)}<span>车机/HD 原生</span></button>`:""}
          <button class="stage-tab ${this.stageTab==="web"?"active":""}" data-stage-tab="web">${m("globe",16)}<span>本地与站点</span></button>
        </div>
        <div class="stage-head-right" id="portalStageControls">
          ${i?`
            <div class="stage-dpi-pills" title="虚拟副屏布局密度">
              <button class="stage-dpi-btn ${o===180?"active":""}" data-portal-dpi="180">平板180</button>
              <button class="stage-dpi-btn ${o===200?"active":""}" data-portal-dpi="200">推荐200</button>
              <button class="stage-dpi-btn ${o===240?"active":""}" data-portal-dpi="240">大字240</button>
            </div>
          `:`
            <span class="stage-tip-badge">2032×960 原生横屏适配</span>
          `}
        </div>
      </div>

      ${s?`
        <div class="stage-phone-bar" id="portalPhoneBar" style="display:${this.stageTab==="phone"?"flex":"none"};">
          <div class="stage-sub-pills">
            <button class="stage-sub-pill ${this.phoneFilter==="car"?"active":""}" data-phone-filter="car">${m("car",15)}<span>全部车机/HD</span></button>
            <button class="stage-sub-pill ${this.phoneFilter==="nav"?"active":""}" data-phone-filter="nav">${m("compass",15)}<span>导航</span></button>
            <button class="stage-sub-pill ${this.phoneFilter==="music"?"active":""}" data-phone-filter="music">${m("music",15)}<span>音乐</span></button>
            <button class="stage-sub-pill ${this.phoneFilter==="video"?"active":""}" data-phone-filter="video">${m("film",15)}<span>影音</span></button>
          </div>
          <div class="stage-phone-right">
            <input class="stage-search-input" id="portalAppSearch" type="search" value="${E(this.phoneQuery)}" placeholder="搜索已装车机/HD版 App..." autocomplete="off" />
          </div>
        </div>
      `:""}

      <div class="stage-body" id="portalStageBody"></div>
    `,n.querySelectorAll("[data-stage-tab]").forEach(l=>{l.addEventListener("click",()=>{const c=l.dataset.stageTab;if(!c||c===this.stageTab)return;const d=fe(xe,this.stageTab,c);this.stageTab=c,this.syncStageTabButtons(),this.renderStageBodyOnly(d)})}),n.querySelectorAll("[data-phone-filter]").forEach(l=>{l.addEventListener("click",()=>{const c=l.dataset.phoneFilter;c&&(this.phoneFilter=c,n.querySelectorAll("[data-phone-filter]").forEach(d=>d.classList.toggle("active",d.dataset.phoneFilter===c)),this.renderStageBodyOnly())})}),n.querySelectorAll("[data-portal-dpi]").forEach(l=>{l.addEventListener("click",async()=>{const c=Number(l.dataset.portalDpi||200);try{await B("/api/shizuku/display",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dpi:c})}),n.querySelectorAll("[data-portal-dpi]").forEach(d=>d.classList.toggle("active",Number(d.dataset.portalDpi)===c)),this.showToast(`副屏布局密度已设为 ${c} DPI`)}catch{this.showToast("调整副屏 DPI 失败")}})});const r=n.querySelector("#portalAppSearch");return r?.addEventListener("input",()=>{this.phoneQuery=r.value,this.renderStageBodyOnly()}),n}syncStageTabButtons(){document.querySelectorAll("[data-stage-tab]").forEach(e=>e.classList.toggle("active",e.dataset.stageTab===this.stageTab));const t=document.getElementById("portalPhoneBar");t&&(t.style.display=this.stageTab==="phone"?"flex":"none")}renderStageBodyOnly(t=!1){const e=document.getElementById("portalStageBody");if(!e)return;if(e.innerHTML="",t){e.classList.remove("stage-body-swap","stage-swap-left","stage-swap-right"),e.offsetWidth;const h=t==="left"?"stage-swap-left":"stage-swap-right";e.classList.add(h),e.addEventListener("animationend",()=>e.classList.remove(h),{once:!0})}const s=this.opts.getConfig(),i=this.opts.getInfo(),n=this.isAndroidAppsReady(),o=this.isProReady(),l=Xs(s).filter(h=>h.type!=="cast"&&h.type!=="media");if(this.stageTab==="music"){const h=document.createElement("div");h.className="stage-featured-wrap",h.appendChild(this.buildSodaHeroCard(n,o));const u=document.createElement("div");u.className="cos-web-cards-grid";for(const y of mt.filter(v=>!v.isSoda))u.appendChild(this.buildMusicWebCard(y));u.appendChild(this.buildNativeWebCard({icon:"disc",color:"#7c3aed",tag:"本地无损",title:"本地无损音乐台",subtitle:"FLAC / MP3 大封面连播 · 零广告零登录",onClick:()=>this.opts.navigate("/media?filter=audio")})),h.appendChild(u),e.appendChild(h),t&&gt(e,".cos-web-card");return}if(this.stageTab==="phone"&&n){if(!this.phoneAppsLoaded){e.innerHTML='<div class="stage-empty">正在扫描手机上的车机版与 HD 平板版应用...</div>';return}const h=Rt(this.phoneApps,this.phoneFilter,this.phoneQuery,this.pinnedPkgs);if(h.length===0){e.innerHTML=`
          <div class="stage-empty-guide">
            <div class="guide-title">${m("car",20)}<span>仅展示适配车机大屏的「车机版 / HD 版」应用</span></div>
            <div class="guide-desc">为保证原生横屏体验，已自动过滤手机竖屏 App。推荐在手机安装以下原生横屏版本，安装后将自动出现在此处并支持一键直达：</div>
            <div class="guide-chips">
              <span>${m("soda",15)}汽水音乐车载版</span>
              <span>${m("compass",15)}高德地图车机版</span>
              <span>${m("musicWave",15)}QQ音乐车机/HD版</span>
              <span>${m("music",15)}网易云车机版</span>
              <span>${m("film",15)}哔哩哔哩 HD</span>
              <span>${m("radio",15)}喜马拉雅车机版</span>
            </div>
          </div>
        `;return}const u=document.createElement("div");u.className="cos-app-matrix";for(const y of h)u.appendChild(this.buildPhoneAppTile(y));e.appendChild(u),t&&gt(e,".portal-app-tile");return}if(this.stageTab==="web"){const h=document.createElement("div");h.className="cos-web-cards-grid",h.appendChild(this.buildNativeWebCard({icon:"film",color:"#10b981",tag:"60fps 硬解",title:"本地车机影院",subtitle:"MP4/MKV 断点续播 · 倍速 · 零投屏原生流畅",onClick:()=>this.opts.navigate("/media?filter=video")})),h.appendChild(this.buildNativeWebCard({icon:"disc",color:"#0284c7",tag:"无损音乐台",title:"本地无损音乐",subtitle:"FLAC / MP3 大封面连播 · 上下切歌盲操",onClick:()=>this.opts.navigate("/media?filter=audio")}));for(const u of l)h.appendChild(this.buildWidgetWebCard(u,i));e.appendChild(h),t&&gt(e,".cos-web-card");return}const c=document.createElement("div");if(c.className="stage-featured-wrap",c.appendChild(this.buildSodaHeroCard(n,o)),n){const h=Rt(this.phoneApps,"car","",this.pinnedPkgs);if(h.length>0){const u=document.createElement("div");u.className="stage-sec-head",u.innerHTML=`
          <span class="jy-inline-label">${m("phone",16)}<span>车机版 / HD 原生直达 <small>（${o?"独立副屏无感切屏":"免 Shizuku · 点图标直接拉起"}）</small></span></span>
          <button class="pillar-ghost-btn" id="portalSeeAllPhoneBtn">全部 (${h.length}) →</button>
        `,u.querySelector("#portalSeeAllPhoneBtn")?.addEventListener("click",()=>{this.stageTab="phone",this.render()}),c.appendChild(u);const y=document.createElement("div");y.className="cos-app-matrix compact";for(const v of h.slice(0,10))y.appendChild(this.buildPhoneAppTile(v));c.appendChild(y)}}const d=document.createElement("div");d.className="stage-sec-head",d.innerHTML=`
      <span class="jy-inline-label">${m("music",16)}<span>音乐网页版 & 本地影院 <small>（零投屏，车机浏览器直接运行）</small></span></span>
      <button class="pillar-ghost-btn" id="portalSeeMusicHubBtn">更多音乐网站 →</button>
    `,d.querySelector("#portalSeeMusicHubBtn")?.addEventListener("click",()=>{this.stageTab="music",this.render()}),c.appendChild(d);const p=document.createElement("div");p.className="cos-web-cards-grid",p.appendChild(this.buildMusicWebCard(mt[1])),p.appendChild(this.buildMusicWebCard(mt[2])),p.appendChild(this.buildMusicWebCard(mt[3])),p.appendChild(this.buildNativeWebCard({icon:"film",color:"#10b981",tag:"60fps 影院",title:"本地车机影院",subtitle:"断点续播 · 倍速 · MP4/MKV 硬件直解",onClick:()=>this.opts.navigate("/media?filter=video")}));for(const h of l)p.appendChild(this.buildWidgetWebCard(h,i));c.appendChild(p),e.appendChild(c),t&&gt(e,".cos-web-card, .portal-app-tile")}findSodaCarApp(){return this.phoneApps.find(t=>t.packageName==="com.luna.music.car"||t.carEdition&&t.label.includes("汽水"))}buildSodaHeroCard(t,e){const s=t?this.findSodaCarApp():void 0,i=document.createElement("div");return i.className="cos-soda-hero",i.innerHTML=`
      <div class="soda-left">
        <div class="soda-icon jy-tinted-box" style="${J("#10b981")}">${m("soda",26)}</div>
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
    `,i.addEventListener("click",()=>{s?this.quickLaunchPhoneApp(s):this.openSodaGuideModal()}),i}openExternalMusicTab(t){window.open(t,"jycast_music_window")||(window.location.href=t)}buildMusicWebCard(t){const e=N.has(t.id);return this.buildNativeWebCard({icon:t.icon,color:t.color,tag:e?"后台播歌中":t.embeddable?"沉浸嵌入":t.tag,tagLive:e,title:t.title,subtitle:e?"点击秒回播放器（后台音频不中断）":t.subtitle,onClick:()=>{t.embeddable?this.openEmbeddedWebShell(t.id,t.title,t.url):this.openExternalMusicTab(t.url)}})}openSodaGuideModal(){document.getElementById("portalSodaModal")?.remove();const t=document.createElement("div");t.id="portalSodaModal",t.className="cos-modal-backdrop",t.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title jy-inline-label">${m("soda",20)}<span>汽水音乐车机端使用方案</span></div>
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
    `,document.body.appendChild(t);const e=()=>j(t);t.querySelector("#sodaCloseBtn")?.addEventListener("click",e),t.querySelector("#sodaOkBtn")?.addEventListener("click",e),t.querySelector("#sodaGoNeteaseBtn")?.addEventListener("click",()=>{e(),this.openEmbeddedWebShell("netease_web","网易云音乐网页版","https://music.163.com/")}),t.querySelector("#sodaGoOfficialBtn")?.addEventListener("click",()=>{e(),this.openExternalMusicTab("https://music.douyin.com/qishui")}),t.addEventListener("click",s=>{s.target===t&&e()})}buildPhoneAppTile(t){const e=this.pinnedPkgs.has(t.packageName),s=document.createElement("div");s.className="portal-app-tile",s.setAttribute("role","button"),s.tabIndex=0;const i=document.createElement("button");i.className=`portal-app-pin${e?" pinned":""}`,i.title=e?"取消置顶":"置顶到座舱首页",i.innerHTML=m(e?"starFilled":"star",14),i.addEventListener("click",d=>{d.stopPropagation(),this.pinnedPkgs.has(t.packageName)?this.pinnedPkgs.delete(t.packageName):this.pinnedPkgs.add(t.packageName),De(this.pinnedPkgs),this.renderStageBodyOnly()});const n=document.createElement("span");n.className="portal-app-badge",n.style.background=t.color||"#6B21D9";const o=Array.from(t.label)[0]||"A",r=document.createElement("img");r.className="portal-app-icon",r.alt="",r.loading="lazy",r.src=H(`/api/apps/icon?pkg=${encodeURIComponent(t.packageName)}`),r.addEventListener("error",()=>{r.remove(),n.textContent=o}),n.appendChild(r);const l=document.createElement("span");l.className="portal-app-label",l.textContent=t.label;const c=document.createElement("span");return c.className="portal-app-tag car-ed",c.textContent=t.categoryLabel||"车机/HD",s.append(i,n,l,c),s.addEventListener("click",()=>void this.quickLaunchPhoneApp(t)),s}buildNativeWebCard(t){const e=document.createElement("div");return e.className="cos-web-card",e.innerHTML=`
      <div class="card-head">
        <div class="card-icon-squircle sm jy-tinted-box" style="${J(t.color)}">${m(t.icon,23)}</div>
        <span class="card-tag ${t.tagLive?"live":""}">${E(t.tag)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="web-card-title">${E(t.title)}</div>
          <div class="web-card-sub">${E(t.subtitle)}</div>
        </div>
        <span class="mini-arrow">${Oi}</span>
      </div>
    `,e.addEventListener("click",t.onClick),e}buildWidgetWebCard(t,e){const s=t.type==="custom",i=s?e?.customSiteConfigured?"已挂载站点":"本地 HTML":"Web 应用";return this.buildNativeWebCard({icon:s?"code":"globe",color:t.color||"#6b21d9",tag:i,tagLive:s&&!!e?.customSiteConfigured,title:t.title,subtitle:t.subtitle||t.url||"在手机 JY Cast 中可自定义",onClick:()=>{if(s){if(!e?.customSiteConfigured){this.showToast("请在手机 JY Cast「页面」中导入本地 HTML / ZIP 站点");return}const n=this.opts.getConfig().customSiteEntry||"index.html";this.openEmbeddedWebShell(`custom_${t.id}`,t.title,H(`/custom/${encodeURI(n)}`))}else t.url&&this.openExternalMusicTab(t.url)}})}destroyKeepAliveWebApp(t){const e=N.get(t);e&&(e.pillDimTimer!==null&&window.clearTimeout(e.pillDimTimer),e.offFs(),e.overlay.remove(),N.delete(t))}openEmbeddedWebShell(t,e,s){for(const[h,u]of N.entries())h!==t&&(u.overlay.style.display="none");const i=N.get(t);if(i&&i.url===s&&document.body.contains(i.overlay)){i.overlay.style.display="block",i.overlay.classList.remove("cos-modal-closing"),i.overlay.querySelector(".web-app-pill")?.classList.remove("dim");return}i&&this.destroyKeepAliveWebApp(t);const n=document.createElement("div");n.className="cos-web-shell-overlay frameless",n.dataset.shellKey=t,n.innerHTML=`
      <div class="web-shell-fallback-hint">
        <strong>${E(e)} · 沉浸播放中</strong>
        <span>如页面空白或受站点策略限制，请点左上角 ↗ 独立全屏打开</span>
      </div>
      <iframe class="web-shell-frame" src="${E(s)}" allow="autoplay; fullscreen; encrypted-media"></iframe>
      <div class="web-app-pill" id="webAppPill_${E(t)}">
        <button class="web-pill-btn primary" data-shell-act="minimize" title="返回座舱（保持后台播歌）">${m("portal",15)}<span>座舱</span></button>
        <button class="web-pill-btn" data-shell-act="fs" title="全屏显示">${m("fullscreen",15)}</button>
        <a class="web-pill-btn" href="${E(s)}" target="jycast_music_window" title="独立标签页打开">${m("arrowUpRight",15)}</a>
        <button class="web-pill-btn danger" data-shell-act="close" title="关闭应用并停止播放">✕</button>
      </div>
    `,document.body.appendChild(n);const o=n.querySelector(".web-app-pill"),r=n.querySelector('[data-shell-act="fs"]'),l=()=>{r&&(r.innerHTML=X()?m("exitFullscreen",15):m("fullscreen",15))},c=ut(l);l();const d={key:t,title:e,url:s,overlay:n,offFs:c,pillDimTimer:null},p=()=>{d.pillDimTimer!==null&&window.clearTimeout(d.pillDimTimer),o.classList.remove("dim"),d.pillDimTimer=window.setTimeout(()=>{o.classList.add("dim")},3600)};o.addEventListener("pointerdown",p),o.addEventListener("pointerenter",p),p(),N.set(t,d),r?.addEventListener("click",()=>{pt(document.documentElement).then(l)}),n.querySelector('[data-shell-act="minimize"]')?.addEventListener("click",()=>{n.style.display="none",this.render(),this.showToast(`${e} 已切入后台播放，点顶栏胶囊随时秒回`)}),n.querySelector('[data-shell-act="close"]')?.addEventListener("click",()=>{this.destroyKeepAliveWebApp(t),this.render()})}async quickLaunchPhoneApp(t){const e=this.isProReady(),s=this.showLaunchingOverlay(`正在打开 ${t.label}...`,e?"后台自动开启横屏虚拟副屏并直达应用":"正在拉起手机端的原生横屏车机版应用");try{const i=await B("/api/apps/launch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageName:t.packageName,activityName:t.activityName,mode:"fullscreen"})}),n=await i.json().catch(()=>({}));if(s(),i.ok&&n.ok)if(n.casting)this.opts.navigate("/cast");else if(n.needMirrorStart){const o=n.balReady===!1?"（如手机未弹出，请在手机 JY Cast 开启「悬浮窗/后台拉起」权限）":"";this.showToast(`已在手机拉起 ${t.label}：在手机点一次「主屏镜像」即可在车机大屏观看与操控${o}`)}else this.opts.navigate("/cast");else this.showToast(n.error||`启动 ${t.label} 失败`)}catch{s(),this.showToast(`启动 ${t.label} 失败，请检查局域网连接`)}}async triggerNativeNavigation(t){const e=this.isProReady(),s=this.showLaunchingOverlay(`正在规划前往「${t}」...`,e?"自动拉起手机高德 / 百度原生横屏导航":"正在拉起手机高德 / 百度导航算路");try{const i=await B("/api/apps/navigate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({destination:t,provider:this.navShortcuts.provider})}),n=await i.json().catch(()=>({}));s(),i.ok&&n.ok?n.casting?this.opts.navigate("/cast"):n.needMirrorStart?this.showToast(`已在手机开启 ${n.provider||"地图"} 导航：在手机点一次「主屏镜像」即可投到大屏`):this.opts.navigate("/cast"):this.showToast(n.error||"拉起原生导航失败")}catch{s(),this.showToast("拉起原生导航失败，请检查连接")}}showLaunchingOverlay(t,e){document.getElementById("portalLaunchingOverlay")?.remove();const s=document.createElement("div");return s.id="portalLaunchingOverlay",s.className="cos-modal-backdrop",s.innerHTML=`
      <div class="cos-modal-card cos-launching-card">
        <div class="launching-spinner"></div>
        <div class="cos-modal-title">${E(t)}</div>
        <div class="cos-modal-sub">${E(e)}</div>
      </div>
    `,document.body.appendChild(s),()=>s.remove()}openNavSettingsModal(){document.getElementById("portalNavModal")?.remove();const t=document.createElement("div");t.id="portalNavModal",t.className="cos-modal-backdrop",t.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title jy-inline-label">${m("compass",20)}<span>设置常用导航地址</span></div>
            <div class="cos-modal-sub">保存在本车机浏览器本地，点击「回家 / 去公司」直达高德或百度原生导航</div>
          </div>
          <button class="cast-pop-close" id="navModalCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="nav-modal-form">
          <label class="nav-field">
            <span class="jy-inline-label">${m("home",16)}<span>家的地址</span></span>
            <input class="nav-search-input" id="navHomeInput" type="text" value="${E(this.navShortcuts.home)}" placeholder="例如：XX小区东门" />
          </label>
          <label class="nav-field">
            <span class="jy-inline-label">${m("building",16)}<span>公司地址</span></span>
            <input class="nav-search-input" id="navWorkInput" type="text" value="${E(this.navShortcuts.work)}" placeholder="例如：XX科技园 A 座" />
          </label>
          <div class="nav-field">
            <span class="jy-inline-label">${m("compass",16)}<span>优先导航引擎</span></span>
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
    `,document.body.appendChild(t);let e=this.navShortcuts.provider;t.querySelectorAll("[data-nav-prov]").forEach(i=>{i.addEventListener("click",()=>{e=i.dataset.navProv||"auto",t.querySelectorAll("[data-nav-prov]").forEach(n=>n.classList.toggle("active",n.dataset.navProv===e))})});const s=()=>j(t);t.querySelector("#navModalCloseBtn")?.addEventListener("click",s),t.querySelector("#navCancelBtn")?.addEventListener("click",s),t.addEventListener("click",i=>{i.target===t&&s()}),t.querySelector("#navSaveBtn")?.addEventListener("click",()=>{const i=t.querySelector("#navHomeInput").value.trim(),n=t.querySelector("#navWorkInput").value.trim();this.navShortcuts={home:i,work:n,provider:e},as(this.navShortcuts),s(),this.render(),this.showToast("常用导航地址已保存")})}openWallpaperModal(t){document.getElementById("portalWallpaperModal")?.remove();const e=document.createElement("div");e.id="portalWallpaperModal",e.className="cos-modal-backdrop";const s=()=>{const i=this.opts.getConfig(),n=this.opts.getInfo()||t,o=zt();o.length>0||n?.wallpaperConfigured||i.wallpaper;const r=Xt(),l=Jt(),c=i.activeWallpaperId||o[0]?.id||"",d=ct()==="light",p=Ye.map(f=>`
          <button class="wp-preset-card ${i.wallpaper===f.id?"active":""}" data-wp-id="${f.id}">
            <span class="wp-thumb" style="background:${d?f.lightPreviewCss:f.previewCss};">
              <span class="wp-ltpo-tag">${E(f.ltpoBadge)}</span>
            </span>
            <span class="wp-preset-name">${E(f.name)}</span>
            <span class="wp-preset-desc">${E(f.desc)}</span>
          </button>
        `).join(""),h=C.getOptions(),u=i.interactiveOverlay,y=`<button class="wp-preset-card wp-ia-card ${u==="none"?"active":""}" data-ov-id="none">
            <span class="wp-thumb" style="background:linear-gradient(135deg,rgba(30,41,59,0.72),rgba(15,23,42,0.88));">
              <span class="wp-ltpo-tag">纯净底图</span>
            </span>
            <span class="wp-preset-name">关闭叠加</span>
            <span class="wp-preset-desc">仅显示所选照片/视频或光场底图</span>
          </button>`+We.map(f=>`
          <button class="wp-preset-card wp-ia-card ${u===f.id?"active":""}" data-ov-id="${f.id}">
            <span class="wp-thumb" style="background:${d?f.lightPreviewCss:f.previewCss};">
              <span class="wp-ltpo-tag wp-ia-badge">${E(f.badge)}</span>
            </span>
            <span class="wp-preset-name">${E(f.name)}</span>
            <span class="wp-preset-desc">${E(f.desc)}</span>
          </button>
        `).join("");let v="";if(u==="weather")v=`
          <div class="wp-ia-subbar">
            <span class="wp-ctrl-label">${m("sparkle",15)}<span>叠加天气特效（细雨擦雾直接覆在底图上，手指一划透出壁纸）</span></span>
            <div class="wp-dim-pills">
              ${Ge.map(f=>`<button class="wp-pill-btn ${h.weatherMode===f.id?"active":""}" data-ia-weather="${f.id}">${E(f.label)}</button>`).join("")}
              ${h.weatherMode==="rain"?'<button class="wp-pill-btn" id="iaResetFogBtn">重新起雾</button>':""}
            </div>
          </div>
        `;else if(u==="music")v=`
          <div class="wp-ia-subbar wp-ia-subbar-col">
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">${m("music",15)}<span>RGB 音乐律动样式（直接叠加在壁纸与息屏相框之上）</span></span>
              <div class="wp-dim-pills">
                ${Q.map(f=>`<button class="wp-pill-btn ${h.musicStyle===f.id?"active":""}" data-ia-music-style="${f.id}" title="${E(f.desc)}">${E(f.label)}</button>`).join("")}
              </div>
            </div>
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">${m("sparkle",15)}<span>氛围灯配色与亮度</span></span>
              <div class="wp-dim-pills">
                ${Z.map(f=>`<button class="wp-pill-btn ${h.musicPalette===f.id?"active":""}" data-ia-music-pal="${f.id}">${E(f.label)}</button>`).join("")}
                <button class="wp-pill-btn ${h.musicIntensity<=.65?"active":""}" data-ia-music-int="0.58">柔和</button>
                <button class="wp-pill-btn ${h.musicIntensity>.65&&h.musicIntensity<.92?"active":""}" data-ia-music-int="0.85">标准</button>
                <button class="wp-pill-btn ${h.musicIntensity>=.92?"active":""}" data-ia-music-int="1.0">炫彩</button>
              </div>
            </div>
          </div>
        `;else if(u==="car"){const f=n?.customCarModelConfigured?`已导入自定义模型：${n.customCarModelName||"car_model.glb"}`:"支持手机导入自定义极越 .glb 模型";v=`
          <div class="wp-ia-subbar wp-ia-subbar-col">
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">${m("sparkle",15)}<span>极越 PBR 3D 车型（${E(f)}）</span></span>
              <div class="wp-dim-pills">
                ${tt.map(b=>`<button class="wp-pill-btn ${h.carModel===b.id?"active":""}" data-ia-car-model="${b.id}">${E(b.label)}</button>`).join("")}
                <button class="wp-pill-btn ${h.carBackdrop==="transparent"?"active":""}" data-ia-car-bg="transparent">透明叠壁纸</button>
                <button class="wp-pill-btn ${h.carBackdrop==="studio"?"active":""}" data-ia-car-bg="studio">暗黑影棚底</button>
              </div>
            </div>
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">原厂风车漆与互动</span>
              <div class="wp-dim-pills">
                ${et.map(b=>`<button class="wp-pill-btn ${h.carColor===b.id?"active":""}" data-ia-car-color="${b.id}">${E(b.label)}</button>`).join("")}
                <button class="wp-pill-btn ${h.carLights?"active":""}" id="iaCarLightToggle">车灯：${h.carLights?"开":"关"}</button>
                <button class="wp-pill-btn ${h.carAiPulse?"active":""}" id="iaCarAiToggle">AI灯语：${h.carAiPulse?"开":"关"}</button>
                <button class="wp-pill-btn ${h.carSpoilerUp?"active":""}" id="iaCarSpoilerToggle">尾翼：${h.carSpoilerUp?"升":"降"}</button>
                <button class="wp-pill-btn ${h.carWindTunnel?"active":""}" id="iaCarWindToggle">风洞：${h.carWindTunnel?"开":"关"}</button>
              </div>
            </div>
          </div>
        `}else if(u==="html"){const f=n?.interactiveHtmlConfigured?`已加载手机自定义包：${n.interactiveHtmlName||"index.html"}`:"当前运行内置 HTML 透明叠加示范 · 可在手机 JY Cast「页面」导入本地 .html / .zip 壁纸包";v=`
          <div class="wp-ia-subbar">
            <span class="wp-ctrl-label">${m("code",15)}<span>${E(f)}</span></span>
          </div>
        `}const g=o.length>0?`
          <div class="wp-album-sec">
            <div class="wp-album-head">
              <span class="wp-ctrl-label">${m("camera",15)}<span>我的相册与视频壁纸（${o.length} 个 · 支持静态图 / MP4 视频 / GIF 动态）</span></span>
            </div>
            <div class="wp-album-grid">
              ${o.map((f,b)=>{const nt=i.wallpaper==="custom"&&(c===f.id||!c&&b===0),_=Ct(f),ot=Je(f),U=it(f.id,i.wallpaperVersion||f.addedAt,_),W=_?'<span class="wp-album-media-tag">视频</span>':ot?'<span class="wp-album-media-tag">GIF</span>':"";return`
                    <button class="wp-album-tile ${nt?"active":""}" data-album-id="${E(f.id)}">
                      <span class="wp-album-img" style="background-image:url('${E(U)}');"></span>
                      ${W}
                      <span class="wp-album-idx">#${b+1}</span>
                    </button>
                  `}).join("")}
            </div>
          </div>
        `:`
          <div class="wp-album-empty">
            <span class="wp-empty-ico">${m("camera",26)}</span>
            <div class="wp-album-empty-copy">
              <strong>支持手机相册多选导入照片、MP4 视频与 GIF 动态壁纸（最多 30 个）</strong>
              <span>在手机 JY Cast「页面」点击「添加照片 / 视频壁纸（多选）」，导入后实时同步到车机桌面与息屏相框。</span>
            </div>
          </div>
        `,w=this.photoFrame.getPrefs(),k=ct(),M=Ve.map(f=>`<button class="wp-pill-btn ${k===f.id?"active":""}" data-wp-theme="${f.id}" title="${E(f.shortDesc)}">${E(f.label)}</button>`).join(""),T=dt.map(f=>`<button class="wp-pill-btn ${w.layout===f.id?"active":""}" data-pf-layout="${f.id}">${E(f.label)}</button>`).join(""),S=ht.map(f=>`<button class="wp-pill-btn ${w.intervalSec===f.sec?"active":""}" data-pf-int="${f.sec}">${E(f.label)}</button>`).join(""),P=Ai.map(f=>`<button class="wp-pill-btn ${w.idleAutoEnterMin===f.min?"active":""}" data-pf-idle="${f.min}">${E(f.label)}</button>`).join("");e.innerHTML=`
        <div class="cos-modal-card wp-modal-card">
          <div class="cos-modal-head">
            <div>
              <div class="cos-modal-title jy-inline-label">${m("wallpaper",22)}<span>座舱主题 · 自定义壁纸与息屏相框中心</span></div>
              <div class="cos-modal-sub">支持「雾影琉璃 / 冰透凝霜 / 曜夜光场 / 纯黑 LTPO」四套主题 · 息屏相框保持独立经典毛玻璃风格不变</div>
            </div>
            <button class="cast-pop-close" id="wpCloseBtn" aria-label="关闭">✕</button>
          </div>

          <div class="wp-theme-bar">
            <span class="wp-ctrl-label">${m("sparkle",15)}<span>座舱外观主题</span></span>
            <div class="wp-dim-pills">${M}</div>
          </div>

          <div class="wp-section-head">
            <span class="wp-ctrl-label">${m("sparkle",15)}<span>可叠加交互特效层（独立叠在照片 / 视频 / 光场壁纸之上，互不覆盖）</span></span>
          </div>
          <div class="wp-preset-grid wp-preset-grid-6">
            ${y}
          </div>
          ${v}

          <div class="wp-section-head">
            <span class="wp-ctrl-label">${m("wallpaper",15)}<span>底层光场壁纸（可与上方任意特效叠加组合）</span></span>
          </div>
          <div class="wp-preset-grid wp-preset-grid-6">
            ${p}
          </div>

          ${g}

          <div class="wp-controls-bar">
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">桌面背景压暗蒙层</span>
              <div class="wp-dim-pills">
                <button class="wp-pill-btn ${i.wallpaperDim<=35?"active":""}" data-wp-dim="30">清透 30%</button>
                <button class="wp-pill-btn ${i.wallpaperDim>35&&i.wallpaperDim<58?"active":""}" data-wp-dim="45">适中 45%</button>
                <button class="wp-pill-btn ${i.wallpaperDim>=58?"active":""}" data-wp-dim="65">深邃 65%</button>
              </div>
            </div>

            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">LTPO OLED 防烧屏与动态壁纸</span>
              <div class="wp-dim-pills">
                <button class="wp-pill-btn ${i.wallpaperBurnInGuard?"active":""}" id="wpGuardToggleBtn">
                  ${m("shield",16)}<span>防烧屏：${i.wallpaperBurnInGuard?"开":"关"}</span>
                </button>
                <button class="wp-pill-btn ${l?"active":""}" id="wpLiveMotionBtn">
                  ${m("sparkle",16)}<span>预设流光动态：${l?"开":"关"}</span>
                </button>
                <button class="wp-pill-btn ${r?"active":""}" id="wpAutoRotateBtn">
                  ${m("refresh",16)}<span>5 分钟轮播：${r?"开":"关"}</span>
                </button>
              </div>
            </div>
          </div>

          <div class="wp-controls-bar wp-pf-settings-bar">
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">息屏相框默认版式</span>
              <div class="wp-dim-pills">${T}</div>
            </div>
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">相框切图间隔</span>
              <div class="wp-dim-pills">${S}</div>
            </div>
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">待机无操作自动进入息屏相框</span>
              <div class="wp-dim-pills">${P}</div>
            </div>
          </div>

          <div class="cos-modal-actions wp-modal-foot">
            <button class="cos-primary-btn wp-clock-launch-primary" id="wpClockLaunchBtn">${m(V(i.interactiveOverlay)?"sparkle":"clock",18)}<span>${V(i.interactiveOverlay)?"立即进入全屏互动相框":"立即进入息屏相框"}</span></button>
            <button class="btn" id="wpOkBtn" style="height:48px;padding:0 24px;font-size:15px;">完成</button>
          </div>
        </div>
      `;const x=()=>j(e);e.querySelector("#wpCloseBtn")?.addEventListener("click",x),e.querySelector("#wpOkBtn")?.addEventListener("click",x),e.querySelectorAll("[data-wp-theme]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.wpTheme;b&&(this.opts.onSelectTheme?this.opts.onSelectTheme(b):Y(b,!0),s())})}),e.querySelectorAll("[data-ov-id]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.ovId;b&&(this.opts.onUpdateWallpaper?.({interactiveOverlay:b}),s())})}),e.querySelectorAll("[data-wp-id]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.wpId;b&&(this.opts.onUpdateWallpaper?.({wallpaper:b}),s())})}),e.querySelectorAll("[data-ia-weather]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.iaWeather;b&&(C.updateOptions({weatherMode:b}),s())})}),e.querySelector("#iaResetFogBtn")?.addEventListener("click",()=>{C.resetWeatherFog(),this.showToast("玻璃水雾已重新凝结，划屏可再次擦雾")}),e.querySelectorAll("[data-ia-music-style]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.iaMusicStyle;b&&(C.updateOptions({musicStyle:b}),s())})}),e.querySelectorAll("[data-ia-music-pal]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.iaMusicPal;b&&(C.updateOptions({musicPalette:b}),s())})}),e.querySelectorAll("[data-ia-music-int]").forEach(f=>{f.addEventListener("click",()=>{const b=Number(f.dataset.iaMusicInt||.85);C.updateOptions({musicIntensity:b}),s()})}),e.querySelectorAll("[data-ia-car-model]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.iaCarModel;b&&(b==="custom_glb"&&!this.opts.getInfo()?.customCarModelConfigured&&this.showToast("请在手机 JY Cast「页面」导入自定义极越 .glb 车模文件"),C.updateOptions({carModel:b}),s())})}),e.querySelectorAll("[data-ia-car-bg]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.iaCarBg==="studio"?"studio":"transparent";C.updateOptions({carBackdrop:b}),s()})}),e.querySelectorAll("[data-ia-car-color]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.iaCarColor;b&&(C.updateOptions({carColor:b}),s())})}),e.querySelector("#iaCarLightToggle")?.addEventListener("click",()=>{const f=C.getOptions();C.updateOptions({carLights:!f.carLights}),s()}),e.querySelector("#iaCarAiToggle")?.addEventListener("click",()=>{const f=C.getOptions();C.updateOptions({carAiPulse:!f.carAiPulse}),s()}),e.querySelector("#iaCarSpoilerToggle")?.addEventListener("click",()=>{const f=C.getOptions();C.updateOptions({carSpoilerUp:!f.carSpoilerUp}),s()}),e.querySelector("#iaCarWindToggle")?.addEventListener("click",()=>{const f=C.getOptions();C.updateOptions({carWindTunnel:!f.carWindTunnel}),s()}),e.querySelectorAll("[data-album-id]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.albumId;b&&(this.opts.onUpdateWallpaper?.({wallpaper:"custom",activeWallpaperId:b}),s())})}),e.querySelectorAll("[data-wp-dim]").forEach(f=>{f.addEventListener("click",()=>{const b=Number(f.dataset.wpDim||45);this.opts.onUpdateWallpaper?.({wallpaperDim:b}),s()})}),e.querySelector("#wpGuardToggleBtn")?.addEventListener("click",()=>{const f=!this.opts.getConfig().wallpaperBurnInGuard;this.opts.onUpdateWallpaper?.({wallpaperBurnInGuard:f}),this.showToast(f?"已开启 LTPO 防烧屏保护（每分钟微移 + 峰值降亮）":"已关闭壁纸防烧屏保护"),s()}),e.querySelector("#wpLiveMotionBtn")?.addEventListener("click",()=>{const f=!Jt();Mi(f),this.showToast(f?"已开启内置壁纸柔和动态流光（GPU 合成）":"已切换为静谧 LTPO 1Hz 省电态"),s()}),e.querySelector("#wpAutoRotateBtn")?.addEventListener("click",()=>{const f=!Xt();Ci(f),this.showToast(f?o.length>=2?"已开启每 5 分钟相册图集防烧屏轮播":"已开启每 5 分钟防烧屏壁纸自动轮播":"已关闭壁纸自动轮播"),s()}),e.querySelectorAll("[data-pf-layout]").forEach(f=>{f.addEventListener("click",()=>{const b=f.dataset.pfLayout;b&&(this.photoFrame.updatePrefs({layout:b}),s())})}),e.querySelectorAll("[data-pf-int]").forEach(f=>{f.addEventListener("click",()=>{const b=Number(f.dataset.pfInt||30);this.photoFrame.updatePrefs({intervalSec:b}),s()})}),e.querySelectorAll("[data-pf-idle]").forEach(f=>{f.addEventListener("click",()=>{const b=Number(f.dataset.pfIdle||0);this.photoFrame.updatePrefs({idleAutoEnterMin:b}),this.resetIdlePhotoFrameTimer(),this.showToast(b>0?`已开启：桌面无操作 ${b} 分钟后自动进入息屏相框`:"已关闭自动进入息屏相框"),s()})}),e.querySelector("#wpClockLaunchBtn")?.addEventListener("click",()=>{x(),this.openWallpaperClockScreen()})};s(),e.addEventListener("click",i=>{i.target===e&&j(e)}),document.body.appendChild(e),B("/api/wallpapers").then(i=>i.ok?i.json():null).then(i=>{i&&document.body.contains(e)&&(Et(i),s())}).catch(()=>{})}closeWallpaperClockScreen(t=!1){this.photoFrame.close(t)}openWallpaperClockScreen(){this.photoFrame.open()}openAboutModal(t){document.getElementById("carcastAboutModal")?.remove();const e=document.createElement("div");e.id="carcastAboutModal",e.className="cos-modal-backdrop";const s=t?.pinRequired?"已开启 6 位局域网访问安全码":"局域网直连（可在手机端开启安全码）";e.innerHTML=`
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${E(t?.version||Fe)}</div>
            <div class="cos-modal-sub">车机互联座舱 · 纯局域网直连，不上传云端</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${E(s)}</p>
          <p><strong>使用提示：</strong>日常影音、音乐与快捷导航可直接在座舱主屏使用；投屏页的悬浮条支持自由拖动并自动吸附屏幕四边。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及开源许可。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `,document.body.appendChild(e);const i=()=>j(e);e.querySelector("#aboutCloseBtn")?.addEventListener("click",i),e.querySelector("#aboutOkBtn")?.addEventListener("click",i),e.addEventListener("click",n=>{n.target===e&&i()})}showToast(t){const e=document.getElementById("portalToast");e&&(e.textContent=t,e.style.display="block",e.style.animation="none",e.offsetWidth,e.style.animation="",this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>{e.style.display="none"},2400))}patchStatus(){const t=this.isAndroidAppsReady(),e=this.isProReady();if(this.renderedAndroidReady!==t||this.renderedProReady!==e||!document.getElementById("dockStatusDot")){this.render();return}this.ensureProDataIfReady();const s=this.opts.getInfo(),i=this.opts.isWsConnected(),n=!!s?.casting,o=i?n?"dot live":"dot on":"dot",r=document.getElementById("dockStatusDot"),l=document.getElementById("dockStatusTxt"),c=document.getElementById("dockCastBtn");r&&(r.className=o),l&&(l.textContent=n?"LIVE":i?"在线":"离线"),c&&c.classList.toggle("live-ring",n);const d=document.getElementById("fluidCloudPill"),p=document.getElementById("fluidStatusDot"),h=document.getElementById("fluidHostTxt"),u=document.getElementById("fluidCtaTxt");d&&d.classList.toggle("live",n),p&&(p.className=o),h&&(h.textContent=s?`${s.deviceName} · ${n?s.sourceName||"投屏运行中":e?"原生导航与直达就绪":"座舱互联已就绪"}`:i?"设备已连接":"正在连接手机..."),u&&(u.textContent=n?"切入投屏 →":"实时投屏 →");const y=document.getElementById("portalCastMiniCard"),v=document.getElementById("portalCastMiniTitle"),g=document.getElementById("portalCastMiniSub"),w=document.getElementById("portalEnterCastBtn");y&&y.classList.toggle("live",n),v&&(v.textContent=n?`LIVE · ${s?.sourceName||"投屏运行中"}`:"实时投屏（增强功能）"),g&&(g.textContent=n?"点击立即切入 60fps 投屏画面":"按需观看手机屏幕并触摸反控"),w&&(w.textContent=n?"观看 →":"进入 →"),e&&typeof s?.virtualDpi=="number"&&s.virtualDpi>0&&document.querySelectorAll("[data-portal-dpi]").forEach(k=>k.classList.toggle("active",Number(k.dataset.portalDpi)===s.virtualDpi))}updateLiveBadgesOnly(){this.patchStatus()}updateClock(){const t=$t();if(t===this.lastClockStr)return;this.lastClockStr=t;const e=document.getElementById("dockClock");e&&e.textContent!==t&&(e.textContent=t);const s=document.getElementById("heroFluxClock");s&&s.textContent!==t&&(s.textContent=t)}destroy(){this.clockTimer!==null&&window.clearInterval(this.clockTimer),this.nowPlayingTimer!==null&&window.clearInterval(this.nowPlayingTimer),this.vinylProgressTickTimer!==null&&window.clearInterval(this.vinylProgressTickTimer),this.toastTimer!==null&&window.clearTimeout(this.toastTimer),this.idleFrameTimer!==null&&window.clearTimeout(this.idleFrameTimer),window.removeEventListener("pointerdown",this.onUserActivityBound),window.removeEventListener("keydown",this.onUserActivityBound),this.closeWallpaperClockScreen(!1),this.unsubFs?.(),document.getElementById("portalLaunchingOverlay")?.remove(),document.getElementById("portalNavModal")?.remove(),document.getElementById("portalWallpaperModal")?.remove()}}function $t(){const a=new Date;return`${String(a.getHours()).padStart(2,"0")}:${String(a.getMinutes()).padStart(2,"0")}`}function Ni(){const a=new Date,t=["周日","周一","周二","周三","周四","周五","周六"];return`${a.getMonth()+1}月${a.getDate()}日 · ${t[a.getDay()]}`}function Hi(){const a=new Date,t=["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];return`${a.getMonth()+1}月${a.getDate()}日 · ${t[a.getDay()]}`}function Dt(a,t){const e=Array.from(a);return e.length>t?e.slice(0,t).join("")+"…":a}function E(a){return a.replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]||t)}class qi{constructor(){this.ws=null,this.jsonListeners=new Set,this.binaryListeners=new Set,this.stateListeners=new Set,this.reconnectTimer=null,this.closedByUser=!1,this.connected=!1}connect(){this.closedByUser=!1,this.openSocket()}disconnect(){if(this.closedByUser=!0,this.reconnectTimer!==null&&(window.clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.ws){try{this.ws.close()}catch{}this.ws=null}this.setConnected(!1)}isConnected(){return this.connected}sendJson(t){return!this.ws||this.ws.readyState!==WebSocket.OPEN?!1:(this.ws.send(JSON.stringify(t)),!0)}onJson(t){return this.jsonListeners.add(t),()=>this.jsonListeners.delete(t)}onBinary(t){return this.binaryListeners.add(t),()=>this.binaryListeners.delete(t)}onState(t){return this.stateListeners.add(t),t(this.connected),()=>this.stateListeners.delete(t)}setConnected(t){this.connected!==t&&(this.connected=t,this.stateListeners.forEach(e=>e(t)))}openSocket(){if(this.closedByUser)return;const t=window.location.protocol==="https:"?"wss:":"ws:",e=H(`${t}//${window.location.host}/ws`);try{const s=new WebSocket(e);s.binaryType="arraybuffer",this.ws=s,s.onopen=()=>{this.setConnected(!0)},s.onmessage=i=>{if(typeof i.data=="string")try{const n=JSON.parse(i.data);this.jsonListeners.forEach(o=>o(n))}catch{}else i.data instanceof ArrayBuffer&&this.binaryListeners.forEach(n=>n(i.data))},s.onclose=()=>{this.ws=null,this.setConnected(!1),this.scheduleReconnect()},s.onerror=()=>{try{s.close()}catch{}}}catch{this.scheduleReconnect()}}scheduleReconnect(){this.closedByUser||this.reconnectTimer!==null||(this.reconnectTimer=window.setTimeout(()=>{this.reconnectTimer=null,this.openSocket()},1500))}}window.__JYCAST_BOOT_OK__=!0;const wt=document.getElementById("app"),at=new qi,Pe="carcast_driving_safety_ack_v1";let A=structuredClone(Ht),R=null,I=null,L=ne(window.location.pathname),ae=oe(window.location.search);function ne(a){return a.startsWith("/cast")?"/cast":a.startsWith("/media")?"/media":"/portal"}function oe(a){try{const t=new URLSearchParams(a).get("filter");if(t==="video"||t==="audio")return t}catch{}return"all"}function St(a){const[t,e=""]=a.split("?"),s=ne(t);ae=s==="/media"?oe(e?`?${e}`:""):"all";const i=e?`${s}?${e}`:s;window.location.pathname+window.location.search!==i&&window.history.pushState({},"",i),L=s,Qt()}function Vi(a){A={...A,theme:a},Y(a,!0),q(A,L==="/cast"),L==="/portal"&&I?.render?.(),B("/api/config",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(A)}).catch(()=>{})}function ts(a){A=qt({...A,...a}),q(A,L==="/cast"),L==="/portal"&&I?.render?.(),B("/api/config",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(A)}).catch(()=>{})}function Qt(){if(I?.destroy(),I=null,L==="/cast"?I=new qs({container:wt,ws:at,getInfo:()=>R,navigate:St}):L==="/media"?I=new Ws({container:wt,navigate:St,initialFilter:ae}):I=new _i({container:wt,ws:at,getConfig:()=>A,getInfo:()=>R,isWsConnected:()=>at.isConnected(),onSelectTheme:Vi,onUpdateWallpaper:ts,navigate:St}),q(A,L==="/cast"),Qs(L==="/cast"),L!=="/cast"){const a=wt.firstElementChild;a&&(a.classList.remove("cos-view-enter"),a.offsetWidth,a.classList.add("cos-view-enter"),a.addEventListener("animationend",()=>a.classList.remove("cos-view-enter"),{once:!0}))}}function Ui(a=0){return new Promise(t=>{let e="";const s=document.createElement("div");s.className="cos-modal-backdrop",s.innerHTML=`
      <div class="cos-modal-card cos-pin-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title jy-inline-label">${m("lock",20)}<span>局域网安全验证</span></div>
            <div class="cos-modal-sub">对方手机已开启 6 位访问安全码保护，请输入手机上显示的安全码</div>
          </div>
        </div>
        <div class="pin-dots" id="pinDots">
          ${Array.from({length:6}).map(()=>'<span class="pin-dot"></span>').join("")}
        </div>
        <div class="pin-error" id="pinErr">${a>0?`尝试次数过多，请 ${a} 秒后再试`:""}</div>
        <div class="pin-keypad" id="pinKeypad">
          ${["1","2","3","4","5","6","7","8","9","清空","0","⌫"].map(l=>`<button class="pin-key" data-k="${l}">${l}</button>`).join("")}
        </div>
      </div>
    `,document.body.appendChild(s);const i=s.querySelector("#pinDots"),n=s.querySelector("#pinErr"),o=()=>{i.querySelectorAll(".pin-dot").forEach((c,d)=>{c.classList.toggle("filled",d<e.length)})},r=async()=>{n.textContent="验证中...";try{const l=await fetch("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:e})}),c=await l.json().catch(()=>({}));if(l.ok&&c.ok){Oe(e),j(s,()=>t());return}e="",o(),l.status===429&&c.lockedSeconds?n.textContent=`尝试次数过多，请 ${c.lockedSeconds} 秒后再试`:typeof c.remainingAttempts=="number"?n.textContent=`安全码错误，还可重试 ${c.remainingAttempts} 次`:n.textContent=c.error||"安全码校验失败"}catch{n.textContent="连接手机失败，请检查热点或 Wi-Fi"}};s.querySelector("#pinKeypad")?.addEventListener("click",l=>{const c=l.target.closest("button[data-k]");if(!c)return;const d=c.dataset.k||"";d==="清空"?(e="",n.textContent=""):d==="⌫"?e=e.slice(0,-1):e.length<6&&(e+=d,n.textContent=""),o(),e.length===6&&r()})})}function Wi(){try{if(localStorage.getItem(Pe)==="1")return}catch{return}const a=document.createElement("div");a.className="cos-modal-backdrop",a.innerHTML=`
    <div class="cos-modal-card">
      <div class="cos-modal-title jy-inline-label">${m("shield",20)}<span>行车安全与隐私须知</span></div>
      <div class="cos-modal-body">
        <p><strong>安全驾驶红线：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。请在<strong>安全驻车（P 挡）</strong>状态下，或由副驾驶/后排乘客操作。</p>
        <p><strong>隐私保护声明：</strong>JY Cast v${Fe} 采用 100% 本地局域网点对点直连，零云端服务器、零个人数据上传。</p>
      </div>
      <div class="cos-modal-actions">
        <button class="cos-primary-btn" id="safetyAckBtn" style="height:46px;padding:0 26px;font-size:15px;">我已了解并遵守安全规范</button>
      </div>
    </div>
  `,document.body.appendChild(a),a.querySelector("#safetyAckBtn")?.addEventListener("click",()=>{try{localStorage.setItem(Pe,"1")}catch{}j(a)})}async function Gi(){ns();const a=ei();a&&Y(a,!1),ai();try{const t=await B("/api/auth/status");if(t.ok){const e=await t.json();e.pinRequired&&!e.authenticated&&await Ui(e.lockedSeconds||0)}}catch{}try{const[t,e,s]=await Promise.all([B("/api/info"),B("/api/config"),B("/api/wallpapers").catch(()=>null)]);if(t.ok&&(R=await t.json(),ke({htmlConfigured:!!R.interactiveHtmlConfigured,htmlVersion:R.interactiveHtmlVersion||0,customCarModelConfigured:!!R.customCarModelConfigured,customCarModelVersion:R.customCarModelVersion||0})),s&&s.ok){const i=await s.json();Et(i)}e.ok&&(A=qt(await e.json()),Y(A.theme,!0),q(A,L==="/cast"))}catch{Y(a??A.theme,!1),q(A,L==="/cast")}xi(t=>{ts(t)}),at.onJson(t=>{if(t.type==="status"&&t.info)R=t.info,ke({htmlConfigured:!!R.interactiveHtmlConfigured,htmlVersion:R.interactiveHtmlVersion||0,customCarModelConfigured:!!R.customCarModelConfigured,customCarModelVersion:R.customCarModelVersion||0}),L==="/portal"&&(I?.patchStatus?I.patchStatus():I?.render?.());else if(t.type==="config_updated"&&t.config)Array.isArray(t.album)?Et(t.album):B("/api/wallpapers").then(e=>e.ok?e.json():null).then(e=>{e&&(Et(e),I?.onAlbumUpdated?.())}).catch(()=>{}),A=qt(t.config),Y(A.theme,!0),q(A,L==="/cast"),I?.onAlbumUpdated?.(),L==="/portal"&&I?.render?.();else if(t.type==="photo_frame_cmd"&&typeof t.action=="string"){const e=t.action;e==="enter"&&L!=="/portal"&&St("/portal"),L==="/portal"&&I?.handlePhotoFrameCommand?.(e)}}),at.onState(()=>{L==="/portal"&&(I?.patchStatus?I.patchStatus():I?.render?.())}),window.addEventListener("popstate",()=>{L=ne(window.location.pathname),ae=oe(window.location.search),Qt()}),at.connect(),Qt(),Wi()}Gi();export{H as a};
