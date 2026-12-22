/* JY Cast Pure-ES5 Automotive Compatibility Player (No WebRTC / No ES6 required) */
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }

  function getPin() {
    var m = /[?&]pin=([^&]+)/.exec(window.location.search || '');
    if (m && m[1]) {
      var fromUrl = decodeURIComponent(m[1]);
      try { sessionStorage.setItem('carcast_session_pin_v1', fromUrl); } catch (_) {}
      return fromUrl;
    }
    try { return sessionStorage.getItem('carcast_session_pin_v1') || ''; } catch (_) { return ''; }
  }

  var pin = getPin();
  function withPin(url) {
    if (!pin) return url;
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'pin=' + encodeURIComponent(pin);
  }

  el('portalBtn').href = withPin('/portal');
  el('menuPortalLink').href = withPin('/portal');
  el('stdLink').href = withPin('/cast');
  el('menuStdLink').href = withPin('/cast');

  var stageWrap = el('stageWrap'), stage = el('stage'), panel = el('panel');
  var images = [el('frame0'), el('frame1')];
  var statusDot = el('statusDot'), statusText = el('statusText');
  var headline = el('headline'), hint = el('hint'), metrics = el('metrics');
  var menuBtn = el('menuBtn'), menuBox = el('menuBox'), menuShield = el('menuShield');
  var soundBtn = el('soundBtn'), fitBtn = el('fitBtn'), fsBtn = el('fsBtn');

  var front = -1, serial = 0, loading = false, casting = false, coverMode = false;
  var frameTimer = null, fpsCount = 0, fpsLastTs = Date.now(), shownAt = 0;
  var finger = null, lastMoveAt = 0, menuOpen = false;

  // Pure-ES5 IMA-ADPCM decoder tables
  var INDEX_TABLE = [-1,-1,-1,-1,2,4,6,8,-1,-1,-1,-1,2,4,6,8];
  var STEP_TABLE = [
    7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,
    130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,
    1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,
    5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,
    27086,29794,32767
  ];

  var AudioCtx = window.AudioContext || window.webkitAudioContext;
  var audioCtx = null, audioEnabled = false, audioNextAt = 0, audioTimer = null;

  function setMenu(open) {
    menuOpen = open;
    menuBox.style.display = open ? 'block' : 'none';
    menuShield.style.display = open ? 'block' : 'none';
  }
  menuBtn.onclick = function () { setMenu(!menuOpen); };
  menuShield.onclick = function (e) { e.preventDefault(); e.stopPropagation(); setMenu(false); };

  fitBtn.onclick = function () {
    coverMode = !coverMode;
    stage.className = coverMode ? 'cover' : '';
    fitBtn.textContent = coverMode ? '画面比例：铺满画面' : '画面比例：完整显示';
  };

  fsBtn.onclick = function () {
    var doc = document, root = doc.documentElement;
    var active = doc.fullscreenElement || doc.webkitFullscreenElement;
    if (active) {
      var exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) exit.call(doc);
    } else {
      var req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) req.call(root);
    }
    setMenu(false);
  };

  function postJson(path, body, cb) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', withPin(path), true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (pin) xhr.setRequestHeader('X-CarCast-Pin', pin);
      xhr.onreadystatechange = function () {
        if (xhr.readyState === 4 && cb) cb(xhr.status, xhr.responseText);
      };
      xhr.send(JSON.stringify(body));
    } catch (_) {}
  }

  el('navBackBtn').onclick = function () {
    postJson('/api/compat/touch', { t: 'key', code: 'BACK' });
  };

  function pullFrame() {
    if (!casting || loading || document.hidden) return;
    loading = true;
    var next = front === 0 ? 1 : 0;
    var img = images[next];
    var mySerial = ++serial;
    var startedAt = Date.now();
    var done = false;

    function finish(ok) {
      if (done || mySerial !== serial) return;
      done = true;
      loading = false;
      clearTimeout(frameTimer);
      img.onload = img.onerror = null;
      if (ok) {
        img.style.display = 'block';
        if (front >= 0) images[front].style.display = 'none';
        front = next;
        shownAt = Date.now();
        stage.style.display = 'block';
        panel.style.display = 'none';
        statusDot.className = 'dot ok';
        statusText.textContent = '兼容画面已连接';
        fpsCount++;
        if (shownAt - fpsLastTs >= 1500) {
          var fps = Math.round((fpsCount * 1000) / (shownAt - fpsLastTs));
          metrics.textContent = (img.naturalWidth || 0) + '×' + (img.naturalHeight || 0) + ' · ' + fps + ' FPS（兼容模式）';
          fpsCount = 0;
          fpsLastTs = shownAt;
        }
      } else {
        img.removeAttribute('src');
      }
      var wait = ok ? Math.max(12, 66 - (Date.now() - startedAt)) : 320;
      frameTimer = setTimeout(pullFrame, wait);
    }

    img.onload = function () { finish(true); };
    img.onerror = function () { finish(false); };
    frameTimer = setTimeout(function () { finish(false); }, 3500);
    img.src = withPin('/api/compat/frame?n=' + startedAt + '-' + mySerial);
  }

  function pollInfo() {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', withPin('/api/info'), true);
      if (pin) xhr.setRequestHeader('X-CarCast-Pin', pin);
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) return;
        if (xhr.status !== 200) {
          statusDot.className = 'dot';
          statusText.textContent = '等待手机恢复';
          return;
        }
        try {
          var info = JSON.parse(xhr.responseText);
          casting = !!info.casting;
          if (casting) {
            if (!loading && (!shownAt || Date.now() - shownAt > 1500)) {
              pullFrame();
            }
          } else {
            clearTimeout(frameTimer);
            loading = false;
            shownAt = 0;
            stage.style.display = 'none';
            panel.style.display = 'flex';
            statusDot.className = 'dot';
            statusText.textContent = '等待开始投屏';
            headline.textContent = '等待手机开始投屏';
            hint.textContent = '兼容模式已就绪，请在手机 JY Cast 启动主屏镜像或独立副屏。';
          }
        } catch (_) {}
      };
      xhr.send();
    } catch (_) {}
  }

  // Optional compat WebAudio player (decodes JYA1 ADPCM chunks)
  function decodeJya1(buf) {
    if (!buf || buf.byteLength < 12) return null;
    var u8 = new Uint8Array(buf);
    if (u8[0] !== 74 || u8[1] !== 89 || u8[2] !== 65 || u8[3] !== 49) return null;
    var dv = new DataView(buf);
    var pL = dv.getInt16(4, true), iL = u8[6] > 88 ? 88 : u8[6];
    var pR = dv.getInt16(8, true), iR = u8[10] > 88 ? 88 : u8[10];
    var n = buf.byteLength - 12 + 1;
    var L = new Float32Array(n), R = new Float32Array(n);
    L[0] = pL / 32768; R[0] = pR / 32768;
    for (var k = 0; k < n - 1; k++) {
      var b = u8[12 + k];
      var nL = b & 15, sL = STEP_TABLE[iL], dL = sL >> 3;
      if (nL & 4) dL += sL; if (nL & 2) dL += sL >> 1; if (nL & 1) dL += sL >> 2;
      pL = (nL & 8) ? pL - dL : pL + dL;
      if (pL > 32767) pL = 32767; else if (pL < -32768) pL = -32768;
      iL += INDEX_TABLE[nL]; if (iL < 0) iL = 0; else if (iL > 88) iL = 88;

      var nR = (b >> 4) & 15, sR = STEP_TABLE[iR], dR = sR >> 3;
      if (nR & 4) dR += sR; if (nR & 2) dR += sR >> 1; if (nR & 1) dR += sR >> 2;
      pR = (nR & 8) ? pR - dR : pR + dR;
      if (pR > 32767) pR = 32767; else if (pR < -32768) pR = -32768;
      iR += INDEX_TABLE[nR]; if (iR < 0) iR = 0; else if (iR > 88) iR = 88;

      L[k + 1] = pL / 32768; R[k + 1] = pR / 32768;
    }
    return { L: L, R: R, n: n };
  }

  function pullAudio() {
    if (!audioEnabled || !audioCtx || document.hidden) return;
    var xhr = new XMLHttpRequest();
    xhr.open('GET', withPin('/api/compat/audio?t=' + Date.now()), true);
    xhr.responseType = 'arraybuffer';
    if (pin) xhr.setRequestHeader('X-CarCast-Pin', pin);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4 || !audioEnabled) return;
      if (xhr.status === 200 && xhr.response && xhr.response.byteLength >= 12) {
        var dec = decodeJya1(xhr.response);
        if (dec && audioCtx) {
          if (audioCtx.state !== 'running' && audioCtx.resume) {
            try { audioCtx.resume(); } catch (_) {}
          }
          if (audioCtx.state === 'running') {
            var ab = audioCtx.createBuffer(2, dec.n, 48000);
            ab.getChannelData(0).set(dec.L);
            ab.getChannelData(1).set(dec.R);
            var now = audioCtx.currentTime;
            if (audioNextAt < now || audioNextAt - now > 0.28) audioNextAt = now + 0.05;
            var src = audioCtx.createBufferSource();
            src.buffer = ab;
            src.connect(audioCtx.destination);
            src.start(audioNextAt);
            audioNextAt += ab.duration;
          }
        }
      }
      audioTimer = setTimeout(pullAudio, xhr.status === 200 ? 22 : 110);
    };
    xhr.send();
  }

  soundBtn.onclick = function () {
    if (!AudioCtx) {
      soundBtn.textContent = '此浏览器不支持音频';
      return;
    }
    if (audioEnabled) {
      audioEnabled = false;
      clearTimeout(audioTimer);
      postJson('/api/audio/route', { route: 'phone' });
      soundBtn.className = 'btn';
      soundBtn.textContent = '开启车机声音';
      return;
    }
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.resume) audioCtx.resume();
      audioEnabled = true;
      audioNextAt = 0;
      soundBtn.className = 'btn ok';
      soundBtn.textContent = '车机声音：已开启';
      postJson('/api/audio/route', { route: 'car' }, function () {
        if (audioEnabled) pullAudio();
      });
    } catch (_) {}
  };

  function mapPoint(clientX, clientY) {
    if (front < 0) return null;
    var img = images[front];
    var r = stageWrap.getBoundingClientRect();
    var nw = img.naturalWidth || r.width, nh = img.naturalHeight || r.height;
    var scale = coverMode ? Math.max(r.width / nw, r.height / nh) : Math.min(r.width / nw, r.height / nh);
    var w = nw * scale, h = nh * scale;
    var left = r.left + (r.width - w) / 2, top = r.top + (r.height - h) / 2;
    var x = (clientX - left) / w, y = (clientY - top) / h;
    if (x < 0) x = 0; else if (x > 1) x = 1;
    if (y < 0) y = 0; else if (y > 1) y = 1;
    return { x: x, y: y };
  }

  function sendTouch(action, pt) {
    if (!pt || !casting || menuOpen) return;
    postJson('/api/compat/touch', { t: 'touch', action: action, x: pt.x, y: pt.y, id: 0 });
  }

  stageWrap.addEventListener('touchstart', function (e) {
    if (menuOpen || !casting || e.touches.length !== 1) return;
    e.preventDefault();
    finger = e.touches[0].identifier;
    sendTouch('down', mapPoint(e.touches[0].clientX, e.touches[0].clientY));
  });
  stageWrap.addEventListener('touchmove', function (e) {
    if (finger === null) return;
    var now = Date.now();
    if (now - lastMoveAt < 35) return;
    lastMoveAt = now;
    e.preventDefault();
    sendTouch('move', mapPoint(e.touches[0].clientX, e.touches[0].clientY));
  });
  stageWrap.addEventListener('touchend', function (e) {
    if (finger === null) return;
    finger = null;
    var t = e.changedTouches[0];
    if (t) sendTouch('up', mapPoint(t.clientX, t.clientY));
  });

  stageWrap.addEventListener('mousedown', function (e) {
    if (menuOpen || !casting || e.button !== 0) return;
    finger = 'mouse';
    sendTouch('down', mapPoint(e.clientX, e.clientY));
  });
  window.addEventListener('mousemove', function (e) {
    if (finger !== 'mouse') return;
    var now = Date.now();
    if (now - lastMoveAt < 35) return;
    lastMoveAt = now;
    sendTouch('move', mapPoint(e.clientX, e.clientY));
  });
  window.addEventListener('mouseup', function (e) {
    if (finger !== 'mouse') return;
    finger = null;
    sendTouch('up', mapPoint(e.clientX, e.clientY));
  });

  el('retryBtn').onclick = function () { pollInfo(); pullFrame(); };
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { pollInfo(); pullFrame(); }
  });

  setInterval(pollInfo, 1200);
  pollInfo();
}());
