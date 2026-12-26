/* JY Cast 车机端轻量离线自愈 Service Worker：切网断连时自动竞速探测最新手机 IP */
const CACHE_NAME = 'jycast-shell-v230';

const OFFLINE_RECOVERY_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>JY Cast · 正在自动寻找手机</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{width:100%;height:100%;background:#07080d;color:#f5f6fa;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;display:flex;align-items:center;justify-content:center}
  .card{width:min(540px,92vw);padding:34px 32px;border-radius:28px;background:rgba(20,22,32,.94);border:1px solid rgba(255,255,255,.12);text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.55)}
  h1{font-size:22px;font-weight:600;margin-bottom:10px}
  p{font-size:14.5px;color:rgba(235,238,248,.68);line-height:1.55;margin-bottom:22px}
  .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
  input{flex:1;min-width:220px;height:48px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#fff;padding:0 18px;font-size:15px;outline:none}
  button{height:48px;padding:0 22px;border-radius:999px;border:none;background:linear-gradient(135deg,#8e63fa,#6a3be8);color:#fff;font-size:15px;font-weight:600;cursor:pointer}
  button.sec{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14)}
  .status{margin-top:16px;font-size:13px;color:#38bdf8;min-height:20px}
</style>
</head>
<body>
<div class="card">
  <h1>网络已切换，正在自动寻找手机…</h1>
  <p>正在并发探测 jycast.local、热点固定网关与历史地址；若更换了随机车机热点，可直接输入手机屏幕显示的新 IP。</p>
  <div class="row">
    <input id="ipInput" placeholder="例如 10.79.1.25:8889" />
    <button id="goBtn">直连</button>
    <button class="sec" id="scanBtn">重新自动寻找</button>
  </div>
  <div class="status" id="st">正在探测可用连接…</div>
</div>
<script>
  const st = document.getElementById('st');
  const ipInput = document.getElementById('ipInput');
  const port = location.port || '8889';
  function getList(){
    let hist = [];
    try { hist = JSON.parse(localStorage.getItem('jycast_host_history_v1') || '[]'); } catch {}
    return [...new Set([...hist, 'http://jycast.local:' + port, 'http://172.20.10.1:' + port, 'http://192.168.43.1:' + port, 'http://192.168.137.1:' + port])];
  }
  async function probe(origin){
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 1100);
    try {
      const r = await fetch(origin + '/api/auth/status', { cache: 'no-store', signal: c.signal });
      if (r.ok) return origin;
    } catch {} finally { clearTimeout(t); }
    return null;
  }
  async function scan(){
    st.textContent = '正在并行探测历史地址与热点网关…';
    const list = getList();
    const hits = await Promise.all(list.map(probe));
    const ok = hits.find(Boolean);
    if (ok) {
      st.textContent = '已找到手机：' + ok + '，正在跳转…';
      location.replace(ok + '/portal');
    } else {
      st.textContent = '暂未自动发现，请确认手机 JY Cast 已开启，或在上方输入手机显示的 IP';
    }
  }
  document.getElementById('scanBtn').onclick = scan;
  document.getElementById('goBtn').onclick = () => {
    const raw = ipInput.value.trim();
    if (!raw) return;
    const url = /^https?:\\/\\//i.test(raw) ? raw : 'http://' + (raw.includes(':') ? raw : raw + ':' + port);
    location.href = url;
  };
  scan();
</script>
</body>
</html>`;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(() =>
      new Response(OFFLINE_RECOVERY_HTML, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }
      })
    )
  );
});
