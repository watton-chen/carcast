import * as THREE from '../../car-web/node_modules/three/build/three.module.js';

/**
 * 原创程序化「ROBO X」风格 AI 纯电碳纤维超跑几何构建器
 * 严格按公开整车比例 4.65m (长) × 2.00m (宽) × 1.195m (高) / 2.70m (轴距) 塑形，
 * 具备：独立外抛前后轮拱舱、收腰文丘里侧风道、战斗机水滴穹顶座舱、HALO 中脊、
 * 车顶背鳍进气道、碳纤维前铲/侧裙/多鳍后扩散器、分体式赛车尾翼、Y 辐锻造轮毂与极越紫卡钳。
 */

export const ROBO_X_PAINTS = {
  carbon: { label: '锻造暗碳', hex: 0x1a1f2b, metalness: 0.72, roughness: 0.24, clearcoat: 1.0, caliperHex: 0x7c3aed },
  purple: { label: '星河紫曜', hex: 0x5b2be0, metalness: 0.86, roughness: 0.18, clearcoat: 1.0, caliperHex: 0x38bdf8 },
  silver: { label: '液态钛银', hex: 0xcbd5e1, metalness: 0.92, roughness: 0.16, clearcoat: 1.0, caliperHex: 0x7c3aed },
  crimson: { label: '赛道绯红', hex: 0xc81e3a, metalness: 0.84, roughness: 0.19, clearcoat: 1.0, caliperHex: 0xfacc15 }
};

/**
 * 封闭对称超跑单体壳主车身放样（精准收腰 + 低趴宽体下压车鼻 + 隆起后翼子板）
 */
function buildHypercarMonocoque() {
  // x: +车头 (+2.32) -> -车尾 (-2.33), 轴距 2.70m (前轴 +1.35, 后轴 -1.35)
  const stations = [
    { x: 2.30, halfW: 0.56, botY: 0.12, midY: 0.25, topY: 0.30, topW: 0.44, waistPinch: 0.0 },
    { x: 2.12, halfW: 0.86, botY: 0.10, midY: 0.34, topY: 0.44, topW: 0.70, waistPinch: 0.0 },
    { x: 1.76, halfW: 0.99, botY: 0.10, midY: 0.44, topY: 0.64, topW: 0.82, waistPinch: 0.02 },
    { x: 1.35, halfW: 1.00, botY: 0.10, midY: 0.48, topY: 0.73, topW: 0.83, waistPinch: 0.04 },
    { x: 0.88, halfW: 0.94, botY: 0.09, midY: 0.46, topY: 0.72, topW: 0.76, waistPinch: 0.10 },
    { x: 0.32, halfW: 0.86, botY: 0.09, midY: 0.44, topY: 0.73, topW: 0.72, waistPinch: 0.14 },
    { x: -0.28, halfW: 0.91, botY: 0.09, midY: 0.47, topY: 0.78, topW: 0.76, waistPinch: 0.11 },
    { x: -0.88, halfW: 1.00, botY: 0.10, midY: 0.52, topY: 0.86, topW: 0.84, waistPinch: 0.03 },
    { x: -1.35, halfW: 1.01, botY: 0.11, midY: 0.55, topY: 0.88, topW: 0.84, waistPinch: 0.0 },
    { x: -1.82, halfW: 0.96, botY: 0.14, midY: 0.56, topY: 0.84, topW: 0.78, waistPinch: 0.0 },
    { x: -2.18, halfW: 0.84, botY: 0.20, midY: 0.58, topY: 0.76, topW: 0.68, waistPinch: 0.0 },
    { x: -2.31, halfW: 0.66, botY: 0.24, midY: 0.56, topY: 0.70, topW: 0.54, waistPinch: 0.0 }
  ];

  const sampleU = 64;
  const ringV = 36;
  const cX = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.x, 0)));
  const cHW = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.halfW, 0)));
  const cBot = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.botY, 0)));
  const cMid = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.midY, 0)));
  const cTop = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.topY, 0)));
  const cTW = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.topW, 0)));
  const cPinch = new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.waistPinch, 0)));

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= sampleU; i++) {
    const u = i / sampleU;
    const x = cX.getPoint(u).y;
    const halfW = cHW.getPoint(u).y;
    const botY = cBot.getPoint(u).y;
    const midY = cMid.getPoint(u).y;
    const topY = cTop.getPoint(u).y;
    const topW = cTW.getPoint(u).y;
    const pinch = cPinch.getPoint(u).y;

    // 车头双隆起翼子板 + 中央微下凹前机盖气道
    const frontHoodDip = x > 0.75 && x < 2.18 ? Math.sin(((x - 0.75) / 1.43) * Math.PI) * 0.095 : 0;
    // 尾部中脊微隆起 + 两侧散热风道凹槽
    const rearDeckTrough = x < -0.55 && x > -2.0 ? Math.sin(((-x - 0.55) / 1.45) * Math.PI) * 0.055 : 0;

    for (let j = 0; j <= ringV; j++) {
      const v = j / ringV;
      const theta = v * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const sgn = Math.sign(sinT);
      const absS = Math.abs(sinT);

      let z = 0;
      let y = midY;

      if (cosT >= 0) {
        // 上半车体：强劲外扩肩线 + 流畅机盖/翼子板雕塑感
        const shoulder = Math.pow(absS, 0.72);
        const w = THREE.MathUtils.lerp(topW, halfW, Math.pow(absS, 1.35));
        z = sgn * w * shoulder;

        const archBump = Math.sin(absS * Math.PI) * 0.045;
        const centerValley = (1 - Math.min(1, absS * 1.9)) * frontHoodDip;
        const rearGroove = Math.sin(Math.min(1, absS * 1.6) * Math.PI) * rearDeckTrough;
        y = THREE.MathUtils.lerp(midY, topY, Math.pow(cosT, 0.76)) + archBump - centerValley - rearGroove;
      } else {
        // 下半车体：文丘里深切侧风道收腰
        const t = -cosT;
        const underCut = 1 - pinch * Math.sin(t * Math.PI) * 1.15;
        const w = halfW * underCut * (1 - 0.14 * Math.pow(t, 1.6));
        z = sgn * w * Math.pow(absS, 0.88);
        y = THREE.MathUtils.lerp(midY, botY, Math.pow(t, 0.85));
      }

      positions.push(x, y, z);
      uvs.push(u * 4, v * 2);
    }
  }

  const stride = ringV + 1;
  for (let i = 0; i < sampleU; i++) {
    for (let j = 0; j < ringV; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // 前后封口（严格朝外 CCW 绕序，彻底消除车头与车尾中空穿透）
  const frontCenterIdx = positions.length / 3;
  const f0 = stations[0];
  positions.push(f0.x + 0.04, (f0.botY + f0.topY) * 0.46, 0);
  uvs.push(0, 0.5);
  for (let j = 0; j < ringV; j++) {
    indices.push(frontCenterIdx, j, j + 1);
  }

  const rearCenterIdx = positions.length / 3;
  const r0 = stations[stations.length - 1];
  positions.push(r0.x - 0.03, (r0.botY + r0.topY) * 0.52, 0);
  uvs.push(1, 0.5);
  const lastRow = sampleU * stride;
  for (let j = 0; j < ringV; j++) {
    indices.push(rearCenterIdx, lastRow + j + 1, lastRow + j);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 贴合超跑鼻锥轮廓的流线型碳纤维前铲（告别方板，采用弧形空气动力学 ExtrudeGeometry）
 */
function buildCurvedFrontSplitter() {
  const shape = new THREE.Shape();
  shape.moveTo(1.62, -0.92);
  shape.quadraticCurveTo(2.12, -0.92, 2.34, -0.46);
  shape.quadraticCurveTo(2.42, 0.0, 2.34, 0.46);
  shape.quadraticCurveTo(2.12, 0.92, 1.62, 0.92);
  shape.lineTo(1.56, 0.72);
  shape.lineTo(1.56, -0.72);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.01,
    bevelSegments: 2
  });
  // ExtrudeGeometry 位于 XY 平面，旋转至水平 XZ 平面（X=车长, Z=车宽, Y=厚度）
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * 翼型切面赛车尾翼叶片（真实上平下拱机翼截面）
 */
function buildAirfoilBlade(spanZ) {
  const foil = new THREE.Shape();
  foil.moveTo(0.16, 0.006);
  foil.quadraticCurveTo(0.02, 0.026, -0.17, 0.012);
  foil.quadraticCurveTo(-0.02, -0.014, 0.16, 0.006);
  const geo = new THREE.ExtrudeGeometry(foil, {
    depth: spanZ,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2
  });
  geo.translate(0, 0, -spanZ * 0.5);
  return geo;
}

/**
 * 真实空心低扁平比赛道轮胎（LatheGeometry 胎面+胎肩+胎侧，中央完全镂空以展示锻造 Y 辐与紫色卡钳）
 */
function buildHollowRacingTire(outerR, width) {
  const innerR = outerR * 0.72;
  const hw = width * 0.5;
  const shoulderR = outerR - 0.022;
  const pts = [
    new THREE.Vector2(innerR, -hw * 0.92),
    new THREE.Vector2(shoulderR, -hw),
    new THREE.Vector2(outerR, -hw * 0.82),
    new THREE.Vector2(outerR, hw * 0.82),
    new THREE.Vector2(shoulderR, hw),
    new THREE.Vector2(innerR, hw * 0.92)
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * 战斗机水滴穹顶全景黑化玻璃座舱（总车高精准落在 1.195m）
 */
function buildFighterCanopy() {
  const specs = [
    { x: 1.06, baseY: 0.67, topY: 0.70, baseW: 0.62, topW: 0.52 },
    { x: 0.66, baseY: 0.69, topY: 1.00, baseW: 0.70, topW: 0.50 },
    { x: 0.14, baseY: 0.71, topY: 1.185, baseW: 0.72, topW: 0.46 },
    { x: -0.44, baseY: 0.75, topY: 1.165, baseW: 0.69, topW: 0.42 },
    { x: -1.04, baseY: 0.80, topY: 1.03, baseW: 0.61, topW: 0.34 },
    { x: -1.62, baseY: 0.82, topY: 0.89, baseW: 0.48, topW: 0.24 },
    { x: -1.94, baseY: 0.79, topY: 0.82, baseW: 0.32, topW: 0.16 }
  ];

  const sampleU = 42;
  const arcV = 24;
  const cX = new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.x, 0)));
  const cBaseY = new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.baseY, 0)));
  const cTopY = new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.topY, 0)));
  const cBaseW = new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.baseW, 0)));
  const cTopW = new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.topW, 0)));

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= sampleU; i++) {
    const u = i / sampleU;
    const x = cX.getPoint(u).y;
    const baseY = cBaseY.getPoint(u).y;
    const topY = cTopY.getPoint(u).y;
    const baseW = cBaseW.getPoint(u).y;
    const topW = cTopW.getPoint(u).y;

    for (let j = 0; j <= arcV; j++) {
      const v = j / arcV;
      const angle = (v - 0.5) * Math.PI;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const w = THREE.MathUtils.lerp(baseW, topW, Math.pow(cosA, 0.85));
      const z = sinA * w;
      const y = THREE.MathUtils.lerp(baseY, topY, Math.pow(cosA, 0.72));
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = arcV + 1;
  for (let i = 0; i < sampleU; i++) {
    for (let j = 0; j < arcV; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 突出雕刻感的前后翼子板拱包（超跑标志性的外扩轮眉肌肉线条）
 */
function buildFenderPod(length, height, width) {
  const geo = new THREE.SphereGeometry(1, 28, 18);
  geo.scale(length * 0.5, height * 0.5, width * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // 底部削平，上方形成锐利肌肉折线
    if (y < -height * 0.22) {
      y = -height * 0.22;
    }
    const taper = 1 - Math.abs(x / (length * 0.5)) * 0.22;
    z *= taper;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 构建完整的 ROBO X 超跑 Three.js Group 及动态材质引用
 */
export function createRoboXHypercar(paintKey = 'carbon') {
  const paint = ROBO_X_PAINTS[paintKey] || ROBO_X_PAINTS.carbon;
  const car = new THREE.Group();
  car.name = 'JIYUE_ROBO_X_CONCEPT';

  // 1. 材质库（高精 PBR 金属清漆 / 锻造碳纤 / 镜面玻璃 / 阳极卡钳 / LED 灯组）
  const bodyMat = new THREE.MeshPhysicalMaterial({
    name: 'BodyPaint_Clearcoat',
    color: paint.hex,
    metalness: paint.metalness,
    roughness: paint.roughness,
    clearcoat: paint.clearcoat,
    clearcoatRoughness: 0.04
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    name: 'ForgedCarbon_Aero',
    color: 0x0e121a,
    metalness: 0.42,
    roughness: 0.34,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    name: 'CanopyGlass_Smoked',
    color: 0x050914,
    metalness: 0.22,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    side: THREE.DoubleSide
  });

  const drlMat = new THREE.MeshStandardMaterial({
    name: 'LED_FrontBlade',
    color: 0xf8fafc,
    emissive: 0xd8f3ff,
    emissiveIntensity: 3.0,
    roughness: 0.1
  });

  const aiPulseMat = new THREE.MeshStandardMaterial({
    name: 'LED_AI_SIMO_Pulse',
    color: 0x38bdf8,
    emissive: 0x7c3aed,
    emissiveIntensity: 2.6,
    roughness: 0.12
  });

  const tailMat = new THREE.MeshStandardMaterial({
    name: 'LED_RearCrimsonBlade',
    color: 0xff224e,
    emissive: 0xff1744,
    emissiveIntensity: 3.2,
    roughness: 0.1
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    name: 'BrakeCaliper_JiyuePurple',
    color: paint.caliperHex,
    metalness: 0.48,
    roughness: 0.26
  });

  const tireMat = new THREE.MeshStandardMaterial({
    name: 'RacingTire_Rubber',
    color: 0x0d1016,
    roughness: 0.84,
    metalness: 0.05
  });

  const rimMat = new THREE.MeshStandardMaterial({
    name: 'ForgedWheel_Alloy',
    color: 0xdbe4f0,
    metalness: 0.94,
    roughness: 0.15
  });

  const darkRimMat = new THREE.MeshStandardMaterial({
    name: 'ForgedWheel_Gunmetal',
    color: 0x1e2536,
    metalness: 0.86,
    roughness: 0.22
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    name: 'CarbonCeramic_Rotor',
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.32
  });

  // 2. 主单体壳车体
  const bodyMesh = new THREE.Mesh(buildHypercarMonocoque(), bodyMat);
  bodyMesh.name = 'MonocoqueBody';
  car.add(bodyMesh);

  // 3. 四只独立肌肉翼子板拱包（塑造 LMP1 / 超跑标志性双前拱 + 宽肩后拱）
  const frontFenderGeo = buildFenderPod(1.38, 0.42, 0.44);
  const rearFenderGeo = buildFenderPod(1.62, 0.50, 0.50);
  for (const side of [-1, 1]) {
    const fPod = new THREE.Mesh(frontFenderGeo, bodyMat);
    fPod.name = side > 0 ? 'FrontFender_L' : 'FrontFender_R';
    fPod.position.set(1.38, 0.54, side * 0.77);
    fPod.rotation.z = -0.08;
    car.add(fPod);

    const rPod = new THREE.Mesh(rearFenderGeo, bodyMat);
    rPod.name = side > 0 ? 'RearFender_L' : 'RearFender_R';
    rPod.position.set(-1.32, 0.65, side * 0.78);
    rPod.rotation.z = 0.06;
    car.add(rPod);
  }

  // 4. 战斗机水滴玻璃穹顶座舱
  const canopyMesh = new THREE.Mesh(buildFighterCanopy(), glassMat);
  canopyMesh.name = 'FighterCanopyGlass';
  car.add(canopyMesh);

  // 5. 标志性赛道 HALO 碳纤维中脊 + 车顶背鳍进气道（Dorsal Scoop）
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.92, 0.74, 0),
    new THREE.Vector3(0.54, 1.03, 0),
    new THREE.Vector3(0.10, 1.19, 0),
    new THREE.Vector3(-0.48, 1.18, 0),
    new THREE.Vector3(-1.12, 1.04, 0),
    new THREE.Vector3(-1.82, 0.87, 0)
  ]);
  const haloSpine = new THREE.Mesh(new THREE.TubeGeometry(haloCurve, 32, 0.028, 10, false), carbonMat);
  haloSpine.name = 'HALO_CenterSpine';
  car.add(haloSpine);

  // 车顶中置赛车进气口与背鳍
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.085, 0.22), carbonMat);
  scoop.name = 'RoofAeroScoop';
  scoop.position.set(-0.34, 1.16, 0);
  scoop.rotation.z = 0.14;
  car.add(scoop);

  const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.12, 0.026), carbonMat);
  dorsalFin.name = 'DorsalSharkFin';
  dorsalFin.position.set(-1.18, 0.98, 0);
  dorsalFin.rotation.z = 0.22;
  car.add(dorsalFin);

  // 6. 碳纤维空气动力学套件（弧形前铲 + 紧贴收腰侧裙 + 嵌入式多鳍后扩散器）
  const splitter = new THREE.Mesh(buildCurvedFrontSplitter(), carbonMat);
  splitter.name = 'CarbonFrontSplitter';
  splitter.position.set(0, 0.115, 0);
  car.add(splitter);

  // 车尾嵌入式暗黑碳纤维格栅封板（杜绝车尾透空）
  const rearValence = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 1.56), carbonMat);
  rearValence.name = 'RearCarbonValence';
  rearValence.position.set(-2.16, 0.46, 0);
  car.add(rearValence);

  for (const side of [-1, 1]) {
    // 紧贴车身前翼子板边缘的流线小风刀
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.095, 0.022), carbonMat);
    endplate.position.set(1.94, 0.15, side * 0.93);
    endplate.rotation.y = side * 0.14;
    car.add(endplate);

    // 紧贴底盘收腰的极薄碳纤维文丘里侧裙
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.032, 0.14), carbonMat);
    skirt.position.set(0.0, 0.095, side * 0.87);
    car.add(skirt);

    // 侧裙后部小翼片
    const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.022), carbonMat);
    sideBlade.position.set(-0.78, 0.15, side * 0.93);
    sideBlade.rotation.y = side * -0.1;
    car.add(sideBlade);

    // 流线型碳纤电子外后视镜 + 智驾小蓝灯
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.024, 0.16), carbonMat);
    mirrorArm.position.set(0.64, 0.77, side * 0.86);
    car.add(mirrorArm);

    const mirrorPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.10, 6, 12), carbonMat);
    mirrorPod.rotation.x = Math.PI / 2;
    mirrorPod.position.set(0.62, 0.79, side * 0.96);
    car.add(mirrorPod);

    const mirrorLed = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.015, 0.09), aiPulseMat);
    mirrorLed.position.set(0.66, 0.79, side * 0.97);
    car.add(mirrorLed);
  }

  // 后底盘贴合式碳纤维多鳍文丘里扩散器（收进后杠之内，绝不突兀凸出）
  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 1.48), carbonMat);
  diffuserBase.name = 'RearDiffuser';
  diffuserBase.position.set(-2.08, 0.16, 0);
  diffuserBase.rotation.z = 0.2;
  car.add(diffuserBase);

  for (const zFin of [-0.58, -0.34, -0.11, 0.11, 0.34, 0.58]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.02), carbonMat);
    fin.position.set(-2.14, 0.19, zFin);
    fin.rotation.z = 0.16;
    car.add(fin);
  }

  // 7. 分体式翼型切面赛车尾翼（左右双天鹅颈主动尾翼）
  const rearWingGroup = new THREE.Group();
  rearWingGroup.name = 'SplitActiveRearWing';
  const airfoilGeo = buildAirfoilBlade(0.68);
  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(airfoilGeo, carbonMat);
    blade.position.set(-2.06, 0.95, side * 0.54);
    blade.rotation.z = -0.1;
    blade.rotation.x = side * 0.06;
    rearWingGroup.add(blade);

    // 掠角端板
    const wingEnd = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.018), carbonMat);
    wingEnd.position.set(-2.06, 0.93, side * 0.89);
    wingEnd.rotation.z = -0.12;
    rearWingGroup.add(wingEnd);

    // 天鹅颈支架
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.024), carbonMat);
    pylon.position.set(-2.0, 0.86, side * 0.42);
    pylon.rotation.z = 0.26;
    rearWingGroup.add(pylon);
  }
  car.add(rearWingGroup);

  // 8. 犀利前脸回旋镖 LED 日行灯 + 智驾像素灯带
  for (const side of [-1, 1]) {
    const drlCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.22, 0.35, side * 0.42),
      new THREE.Vector3(2.14, 0.42, side * 0.70),
      new THREE.Vector3(1.94, 0.50, side * 0.86),
      new THREE.Vector3(1.74, 0.54, side * 0.90)
    ]);
    car.add(new THREE.Mesh(new THREE.TubeGeometry(drlCurve, 22, 0.018, 8, false), drlMat));

    const lowerBlade = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.24, 0.27, side * 0.48),
      new THREE.Vector3(2.15, 0.31, side * 0.76),
      new THREE.Vector3(1.98, 0.38, side * 0.89)
    ]);
    car.add(new THREE.Mesh(new THREE.TubeGeometry(lowerBlade, 16, 0.014, 8, false), aiPulseMat));
  }

  // 前鼻中央 AI 交互光条
  const nosePulse = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 0.64), aiPulseMat);
  nosePulse.position.set(2.28, 0.31, 0);
  car.add(nosePulse);

  // 9. 极越标志性贯穿赤红光刃尾灯 + 两侧 L 型导流灯带
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.14, 0.70, -0.86),
    new THREE.Vector3(-2.26, 0.72, -0.58),
    new THREE.Vector3(-2.31, 0.73, 0),
    new THREE.Vector3(-2.26, 0.72, 0.58),
    new THREE.Vector3(-2.14, 0.70, 0.86)
  ]);
  car.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 36, 0.020, 8, false), tailMat));

  // 中央 F1 领航刹车爆闪灯
  const f1RainLight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.045), tailMat);
  f1RainLight.position.set(-2.32, 0.32, 0);
  car.add(f1RainLight);

  // 10. 四只超轻锻造 Y 辐赛车轮毂 + 碳陶刹车盘 + 极越紫对向大卡钳
  const wheels = [];
  const wheelConfigs = [
    { x: 1.35, z: 0.90, r: 0.355, w: 0.28 },
    { x: 1.35, z: -0.90, r: 0.355, w: 0.28 },
    { x: -1.35, z: 0.91, r: 0.375, w: 0.32 },
    { x: -1.35, z: -0.91, r: 0.375, w: 0.32 }
  ];

  wheelConfigs.forEach((wc, idx) => {
    const holder = new THREE.Group();
    holder.name = `WheelAssembly_${idx}`;
    holder.position.set(wc.x, wc.r, wc.z);

    const spinGroup = new THREE.Group();
    const outSign = Math.sign(wc.z);

    // 真实镂空赛道热熔胎（中央完全通透，完整呈现锻造 Y 辐、通风刹车盘与紫色卡钳）
    const tire = new THREE.Mesh(buildHollowRacingTire(wc.r, wc.w), tireMat);
    spinGroup.add(tire);

    // 镂空内轮桶（两端开口，避免遮挡辐条与卡钳）
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(wc.r * 0.73, wc.r * 0.73, wc.w * 0.84, 36, 1, true), darkRimMat);
    barrel.rotation.x = Math.PI / 2;
    spinGroup.add(barrel);

    // 内侧刹车防尘底板（仅封闭轮毂最内侧，留出深凹立体纵深）
    const innerBack = new THREE.Mesh(new THREE.CircleGeometry(wc.r * 0.72, 32), darkRimMat);
    innerBack.position.z = -outSign * (wc.w * 0.38);
    if (outSign < 0) innerBack.rotation.y = Math.PI;
    spinGroup.add(innerBack);

    // 外圈精车高亮轮唇
    const lip = new THREE.Mesh(new THREE.TorusGeometry(wc.r * 0.73, 0.02, 12, 40), rimMat);
    lip.position.z = outSign * (wc.w * 0.44);
    spinGroup.add(lip);

    // 5 组双叉 Y 型超跑锻造辐条（共 10 辐精车银灰，清晰外露）
    for (let k = 0; k < 5; k++) {
      const baseAngle = (k / 5) * Math.PI * 2;
      for (const fork of [-0.18, 0.18]) {
        const a = baseAngle + fork;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(wc.r * 0.66, 0.022, 0.02), rimMat);
        spoke.position.set(
          Math.cos(a) * wc.r * 0.36,
          Math.sin(a) * wc.r * 0.36,
          outSign * (wc.w * 0.38)
        );
        spoke.rotation.z = a;
        spinGroup.add(spoke);
      }
    }

    // 中央赛车锁止螺母（Center-Lock Nut，紫色阳极氧化点缀）
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, wc.w * 0.68, 16), darkRimMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = outSign * (wc.w * 0.10);
    spinGroup.add(hub);

    const centerNut = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 6), caliperMat);
    centerNut.rotation.x = Math.PI / 2;
    centerNut.position.z = outSign * (wc.w * 0.44);
    spinGroup.add(centerNut);

    // 碳陶打孔通风刹车盘（位于辐条内侧，金属光泽清晰透出）
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(wc.r * 0.56, wc.r * 0.56, 0.026, 32), rotorMat);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.z = outSign * (wc.w * 0.14);
    spinGroup.add(rotor);

    holder.add(spinGroup);
    wheels.push(spinGroup);

    // 静止六活塞极越紫运动大卡钳（鲜明透出在辐条后方）
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.25, 0.075), caliperMat);
    caliper.position.set(wc.x > 0 ? -0.155 : 0.155, 0.035, outSign * (wc.w * 0.22));
    holder.add(caliper);

    car.add(holder);
  });

  return {
    car,
    refs: {
      bodyMat,
      carbonMat,
      glassMat,
      drlMat,
      aiPulseMat,
      tailMat,
      caliperMat,
      rearWingGroup,
      wheels
    }
  };
}
