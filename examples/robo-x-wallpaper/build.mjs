import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as THREE from '../../car-web/node_modules/three/build/three.module.js';
import { GLTFExporter } from '../../car-web/node_modules/three/examples/jsm/exporters/GLTFExporter.js';
import { createRoboXHypercar } from './roboXGeometry.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// Minimal Node FileReader shim for Three.js GLTFExporter binary (.glb) export
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const b64 = Buffer.from(buf).toString('base64');
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
        this.onloadend?.();
      });
    }
  };
}

async function exportGlb() {
  const scene = new THREE.Scene();
  scene.name = 'JIYUE_ROBO_X_SCENE';
  const { car } = createRoboXHypercar('carbon');
  scene.add(car);

  const exporter = new GLTFExporter();
  const glbBuffer = await new Promise((resolve, reject) => {
    exporter.parse(
      scene,
      (res) => resolve(res),
      (err) => reject(err),
      { binary: true, onlyVisible: true }
    );
  });

  const outPath = path.join(__dirname, 'jiyue-robo-x-concept.glb');
  fs.writeFileSync(outPath, Buffer.from(glbBuffer));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Exported GLB: ${outPath} (${kb} KB)`);
}

async function buildStandaloneHtml() {
  const vitePkgReal = fs.realpathSync(path.resolve(__dirname, '../../car-web/node_modules/vite/package.json'));
  const viteReq = createRequire(vitePkgReal);
  const esbuild = viteReq('esbuild');

  const result = await esbuild.build({
    entryPoints: [path.join(__dirname, 'wallpaper-entry.mjs')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
    nodePaths: [path.resolve(__dirname, '../../car-web/node_modules')]
  });

  const jsCode = result.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>ROBO X · 3D AI 超跑交互壁纸</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;}
    html,body,#stage{width:100%;height:100%;overflow:hidden;background:transparent;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","SF Pro Display",sans-serif;}
    #stage{position:relative;touch-action:none;cursor:grab;}
    #stage:active{cursor:grabbing;}
    #stage canvas{width:100%!important;height:100%!important;display:block;}
    .badge{position:fixed;top:18px;left:22px;padding:7px 14px;border-radius:999px;font-size:12px;font-weight:600;letter-spacing:.04em;color:rgba(248,250,252,.86);background:rgba(10,14,26,.54);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.14);pointer-events:none;}
    .hud{position:fixed;bottom:18px;left:50%;transform:translate3d(-50%,0,0);display:flex;align-items:center;gap:6px;padding:7px 10px;border-radius:999px;background:rgba(10,14,26,.64);backdrop-filter:blur(18px) saturate(140%);-webkit-backdrop-filter:blur(18px) saturate(140%);border:1px solid rgba(255,255,255,.16);z-index:10;flex-wrap:nowrap;max-width:94vw;overflow-x:auto;}
    .hud button{appearance:none;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.07);color:#e2e8f0;font-size:12px;font-weight:600;padding:6px 12px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:transform .16s ease,opacity .16s ease;}
    .hud button:active{transform:scale(.95);}
    .hud button.active{background:linear-gradient(135deg,#8b46f7,#6b21d9);border-color:rgba(255,255,255,.32);color:#fff;}
    .sep{width:1px;height:18px;background:rgba(255,255,255,.16);flex-shrink:0;}
  </style>
</head>
<body>
  <div id="stage"></div>
  <div class="badge">ROBO X · AI HYPERCAR 3D</div>
  <div class="hud" id="hud">
    <button data-paint="carbon" class="active">锻造暗碳</button>
    <button data-paint="purple">星河紫曜</button>
    <button data-paint="silver">液态钛银</button>
    <button data-paint="crimson">赛道绯红</button>
    <span class="sep"></span>
    <button id="btnLights" class="active">车灯：开</button>
    <button id="btnWind">风洞：关</button>
    <button id="btnBg">暗黑影棚</button>
  </div>
  <script>${jsCode}</script>
</body>
</html>`;

  const outPath = path.join(__dirname, 'robo-x-live-wallpaper.html');
  fs.writeFileSync(outPath, html, 'utf8');
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Built Standalone HTML Wallpaper: ${outPath} (${kb} KB)`);
}

await exportGlb();
await buildStandaloneHtml();
