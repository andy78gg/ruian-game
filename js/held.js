import * as THREE from 'three';
import { noise3, paint } from './shape.js?v=27';

// 木料与钢材走顶点色：木纹、刃口扇磨渐变烘进几何体，不依赖贴图；
// 绳、皮肤、布、食物这类单色件仍用纯色材质，省顶点也省心。
const MAT = {
  wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }),
  woodDark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 }),
  rope: new THREE.MeshStandardMaterial({ color: 0x6d5734, roughness: 0.98, metalness: 0 }),
  metal: new THREE.MeshStandardMaterial({
    color: 0xb9c2cd, roughness: 0.38, metalness: 0.18,
    emissive: new THREE.Color(0x1b212a), emissiveIntensity: 0.65,
  }),
  metalBright: new THREE.MeshStandardMaterial({
    color: 0xe2e8f0, roughness: 0.27, metalness: 0.22,
    emissive: new THREE.Color(0x222932), emissiveIntensity: 0.5,
  }),
  steel: new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.34, metalness: 0.2,
    emissive: new THREE.Color(0x1b212a), emissiveIntensity: 0.6,
  }),
  stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }),
  food: new THREE.MeshStandardMaterial({ color: 0xe0a92f, roughness: 0.75, metalness: 0 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4c8a3a, roughness: 1, metalness: 0 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xbb8055, roughness: 0.74, metalness: 0 }),
  sleeve: new THREE.MeshStandardMaterial({ color: 0x4d5967, roughness: 0.95, metalness: 0 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.95, metalness: 0 }),
};

const HEX_WOOD = 0x8a5a33;
const HEX_WOOD_DARK = 0x5d3a20;

function mesh(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  return m;
}

// 关键帧插值：每段用后一个关键点的 ease 决定缓动（in=先慢后快，out=先快后慢）
function kf(t, keys) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1, ease] = keys[i + 1];
    if (t <= t1 || i === keys.length - 2) {
      const u = THREE.MathUtils.clamp((t - t0) / Math.max(1e-6, t1 - t0), 0, 1);
      const e = ease === 'in' ? u * u * u : ease === 'out' ? 1 - (1 - u) * (1 - u) : u;
      return v0 + (v1 - v0) * e;
    }
  }
  return keys[keys.length - 1][1];
}

// 木纹 / 石面斑驳：沿 axis 方向低频、截面高频，做出一束束顺纹的深浅；
// ao>0 时把靠近握把的下端压暗，像被手摩过、也像嵌在缝里的阴影。
function grain(m, hex, seed = 0, { axis = 'y', amount = 0.12, ao = 0.12, freq = 4.6 } = {}) {
  const geo = m.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const base = new THREE.Color(hex);
  paint(geo, (c, x, y, z) => {
    let along;
    let cross;
    if (axis === 'x') { along = x * 1.2; cross = y * freq + z * freq; }
    else if (axis === 'z') { along = z * 1.2; cross = x * freq + y * freq; }
    else { along = y * 1.2; cross = x * freq + z * freq; }
    const n = (noise3(along, cross, 0.7, seed) - 0.5)
            + (noise3(along * 0.33, cross * 2.4, 2.1, seed + 23) - 0.5) * 0.55;
    c.copy(base).offsetHSL(0, 0, n * amount * 2);
    if (ao > 0) {
      const t = THREE.MathUtils.clamp((y - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y), 0, 1);
      c.multiplyScalar(1 - ao * (1 - t) * 0.8);
    }
  });
  return m;
}

// 刃口：离柄轴越远越亮（打磨过的锋线），靠近柄一侧留暗，钢件才有厚度
function steelEdge(m, hex, seed = 0, { bright = 0.13 } = {}) {
  const geo = m.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const rx = Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x)) || 1;
  const base = new THREE.Color(hex);
  paint(geo, (c, x, y, z) => {
    const n = noise3(x * 7, y * 7, z * 7, seed) - 0.5;
    const k = THREE.MathUtils.clamp(Math.abs(x) / rx, 0, 1) ** 1.35;
    c.copy(base).offsetHSL(0, 0, n * 0.045 + k * bright);
  });
  return m;
}

// 兜底：忘了单独上色的件按材质补一层，避免顶点色材质读到空属性变黑块
function ensurePainted(group) {
  group.traverse((o) => {
    if (!o.isMesh || o.geometry.getAttribute('color')) return;
    if (o.material === MAT.wood) grain(o, HEX_WOOD, 7, { amount: 0.12 });
    else if (o.material === MAT.woodDark) grain(o, HEX_WOOD_DARK, 8, { amount: 0.1 });
    else if (o.material === MAT.steel) steelEdge(o, 0xc3ccd6, 9);
    else if (o.material === MAT.stone) grain(o, 0x8b8b86, 10, { amount: 0.14, freq: 9, ao: 0.1 });
  });
  return group;
}

// 旋转成形：剖面 [半径, 高度] 绕 y 轴旋成；首尾半径都接近 0 时得到实心回转体
function lathe(points, segments = 10) {
  const pts = points.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0002), y));
  return new THREE.LatheGeometry(pts, segments);
}

// 沿 y 轴的木柄：两端略放、中段微收。原点定在握持处（柄尾往下 8cm）
function handleGeometry(len, rButt = 0.026, rTop = 0.023) {
  const pts = [[0.0002, 0], [rButt * 1.06, 0.005]];
  const n = 6;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const r = THREE.MathUtils.lerp(rButt, rTop, t) * (1 - 0.14 * Math.sin(t * Math.PI));
    pts.push([r, t * len]);
  }
  pts.push([rTop * 1.06, len - 0.005], [0.0002, len]);
  const geo = lathe(pts, 10);
  geo.translate(0, -0.08, 0);
  return geo;
}

// 挤压成形：把 2D 轮廓挤出成有厚度的板件，带小倒角，边缘不是纸片
function extrudeShape(shape, depth, curveSegments = 12) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.3,
    bevelSize: depth * 0.22,
    bevelSegments: 2,
    curveSegments,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

// 让挤压件从中心向两端逐渐变薄：镐/斧的刃口才有真厚度而不是一张薄板
function taperDepth(geo, halfWidth, amount = 0.6) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.min(1, Math.abs(pos.getX(i)) / halfWidth);
    pos.setZ(i, pos.getZ(i) * (1 - amount * r * r));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// 缠绳：一圈圈套在柄上，替代原来光秃秃的圆柱
function wrapRing(r, y, mat = MAT.rope, tube = 0.0042) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 5, 12), mat);
  m.position.y = y;
  m.rotation.x = Math.PI / 2;
  return m;
}

// 镐头：两端下勾的尖喙，中段抬高成脊，靠镐眼处最厚、往两头削薄；
// 尖到尖 30.4cm，柄从正中的钢箍穿过去，看起来是“钢件骑在柄上”。
function pickHeadGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.152, -0.074);
  s.quadraticCurveTo(0.114, -0.040, 0.078, -0.012);
  s.quadraticCurveTo(0.044, 0.008, 0.028, 0.022);
  s.lineTo(0.0, 0.030);
  s.lineTo(-0.028, 0.022);
  s.quadraticCurveTo(-0.044, 0.008, -0.078, -0.012);
  s.quadraticCurveTo(-0.114, -0.040, -0.152, -0.074);
  s.quadraticCurveTo(-0.104, -0.080, -0.056, -0.054);
  s.quadraticCurveTo(-0.020, -0.044, 0.0, -0.042);
  s.quadraticCurveTo(0.020, -0.044, 0.056, -0.054);
  s.quadraticCurveTo(0.104, -0.080, 0.152, -0.074);
  s.closePath();
  return extrudeShape(s, 0.048, 14);
}

// 斧头：斧背 + 渐宽斧身 + 弧形刃口
function axeHeadGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.062, 0.058);
  s.lineTo(0.012, 0.082);
  s.quadraticCurveTo(0.105, 0.104, 0.152, 0.062);
  s.quadraticCurveTo(0.176, 0.028, 0.172, -0.004);
  s.quadraticCurveTo(0.166, -0.052, 0.132, -0.062);
  s.quadraticCurveTo(0.07, -0.078, 0.006, -0.062);
  s.lineTo(-0.062, -0.052);
  s.closePath();
  return extrudeShape(s, 0.03, 14);
}

// 矛头：压扁的双锥石刃 + 倒刺，绑在杆头
function spearHeadGeometry() {
  const geo = new THREE.OctahedronGeometry(0.05, 0);
  geo.scale(1.05, 2.7, 0.34);
  geo.translate(0, 0.13, 0);
  return geo;
}

// 剑身：细长菱形截面、带剑尖；厚度向刃线收薄
function swordBladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.027, 0);
  s.lineTo(0.027, 0);
  s.lineTo(0.027, 0.545);
  s.quadraticCurveTo(0.017, 0.60, 0.0, 0.635);
  s.quadraticCurveTo(-0.017, 0.60, -0.027, 0.545);
  s.closePath();
  const geo = extrudeShape(s, 0.014, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.abs(pos.getX(i)) / 0.027);
    pos.setZ(i, pos.getZ(i) * (1 - 0.55 * k * k));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// 钢矛头：比石矛更长的柳叶刃
function steelSpearHeadGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.036, 0);
  s.quadraticCurveTo(-0.050, 0.07, -0.030, 0.17);
  s.quadraticCurveTo(-0.014, 0.25, 0, 0.31);
  s.quadraticCurveTo(0.014, 0.25, 0.030, 0.17);
  s.quadraticCurveTo(0.050, 0.07, 0.036, 0);
  s.closePath();
  const geo = extrudeShape(s, 0.016, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.abs(pos.getX(i)) / 0.050);
    pos.setZ(i, pos.getZ(i) * (1 - 0.7 * k * k));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// 匕首刃：刀背平直、刃口弧起，长 23.5cm，尖部收成一点
function knifeBladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.015, 0);
  s.lineTo(0.014, 0);
  s.quadraticCurveTo(0.023, 0.09, 0.016, 0.165);
  s.quadraticCurveTo(0.010, 0.212, 0.0, 0.235);
  s.quadraticCurveTo(-0.012, 0.185, -0.015, 0.09);
  s.closePath();
  const geo = extrudeShape(s, 0.0085, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.abs(pos.getX(i)) / 0.023);
    pos.setZ(i, pos.getZ(i) * (1 - 0.75 * k * k));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// 砍刀刃：刀背平、刀腹向外鼓，全长 56.5cm，刃口往尖端收
function macheteBladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.032, 0);
  s.lineTo(0.028, 0);
  s.quadraticCurveTo(0.048, 0.22, 0.040, 0.44);
  s.quadraticCurveTo(0.030, 0.52, 0.006, 0.565);
  s.quadraticCurveTo(-0.018, 0.50, -0.030, 0.30);
  s.lineTo(-0.032, 0.10);
  s.closePath();
  const geo = extrudeShape(s, 0.012, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.min(1, Math.abs(pos.getX(i)) / 0.048);
    pos.setZ(i, pos.getZ(i) * (1 - 0.6 * k * k));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// 用基础几何 + 旋转/挤压成形拼装手持模型
function buildModel(type) {
  const g = new THREE.Group();

  switch (type) {
    case 'pickaxe': {
      const len = 0.56;
      const handle = grain(mesh(handleGeometry(len, 0.028, 0.018), MAT.wood, 0, 0, 0), HEX_WOOD, 11, { amount: 0.15, ao: 0.18 });
      const butt = mesh(new THREE.SphereGeometry(0.030, 10, 8), MAT.woodDark, 0, -0.077, 0);
      butt.scale.y = 0.72;
      grain(butt, HEX_WOOD_DARK, 12, { amount: 0.12, ao: 0 });

      // 镐头中心压在柄顶下方 4.8cm：柄从镐眼穿过去，顶端露一截木再加木楔
      const headPivot = new THREE.Group();
      headPivot.position.set(0, len - 0.048, 0);
      headPivot.rotation.set(-0.16, 1.42, 0);
      const headGeo = taperDepth(pickHeadGeometry(), 0.152, 0.72);
      headPivot.add(steelEdge(new THREE.Mesh(headGeo, MAT.steel), 0x9fa8b4, 14, { bright: 0.18 }));
      // 镐眼：钢箍把柄夹在中间，不是浮在柄旁边
      headPivot.add(mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.056, 12), MAT.metal, 0, 0, 0));

      const collar = mesh(
        lathe([[0.018, 0], [0.026, 0.008], [0.026, 0.032], [0.018, 0.042]], 10),
        MAT.metal,
        0, len - 0.158, 0
      );
      const wedge = grain(mesh(new THREE.BoxGeometry(0.026, 0.020, 0.026), MAT.woodDark, 0, len + 0.001, 0), HEX_WOOD_DARK, 15, { axis: 'y', amount: 0.1, ao: 0 });
      g.add(handle, headPivot, collar, wedge);
      for (const y of [-0.06, -0.0584, 0.0, 0.055, len - 0.115]) {
        if (y > -0.075) g.add(wrapRing(0.0285, y));
      }
      break;
    }
    case 'steelPick': {
      // 钢镐：同结构但柄更深色、镐头略长、钢箍做成两道
      const len = 0.58;
      const handle = grain(mesh(handleGeometry(len, 0.028, 0.019), MAT.woodDark, 0, 0, 0), 0x63401f, 81, { amount: 0.12, ao: 0.2 });
      const headPivot = new THREE.Group();
      headPivot.position.set(0, len - 0.050, 0);
      headPivot.rotation.set(-0.16, 1.42, 0);
      const geo = taperDepth(pickHeadGeometry(), 0.152, 0.78);
      geo.scale(1.06, 1.0, 1.0);
      headPivot.add(steelEdge(new THREE.Mesh(geo, MAT.steel), 0xd8e0ea, 82, { bright: 0.2 }));
      headPivot.add(mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.050, 12), MAT.metalBright, 0, 0, 0));
      const collar = mesh(lathe([[0.019, 0], [0.027, 0.008], [0.027, 0.026], [0.019, 0.034]], 10), MAT.metalBright, 0, len - 0.152, 0);
      const wedge = mesh(new THREE.BoxGeometry(0.028, 0.018, 0.028), MAT.metal, 0, len + 0.002, 0);
      g.add(handle, headPivot, collar, wedge);
      for (const y of [-0.06, 0.02]) g.add(wrapRing(0.0285, y, MAT.rope));
      break;
    }
    case 'axe': {
      const len = 0.7;
      const handle = grain(mesh(handleGeometry(len, 0.025, 0.022), MAT.wood, 0, 0, 0), HEX_WOOD, 21, { amount: 0.14, ao: 0.16 });
      const headPivot = new THREE.Group();
      headPivot.position.set(0, len - 0.075, 0);
      headPivot.rotation.set(0, 1.3, 0);
      headPivot.add(steelEdge(new THREE.Mesh(taperDepth(axeHeadGeometry(), 0.18, 0.5), MAT.steel), 0xc3ccd6, 22));
      const wedge = grain(mesh(new THREE.BoxGeometry(0.05, 0.02, 0.032), MAT.woodDark, 0, len - 0.058, 0), HEX_WOOD_DARK, 23, { axis: 'x', amount: 0.1, ao: 0 });
      for (const z of [-0.02, 0.02]) {
        g.add(mesh(new THREE.SphereGeometry(0.0075, 6, 5), MAT.metalBright, -0.022, len - 0.08, z));
      }
      g.add(handle, headPivot, wedge);
      for (const y of [-0.045, 0.02]) g.add(wrapRing(0.0265, y));
      break;
    }
    case 'stoneAxe': {
      // 石斧：木柄 + 绑在柄上的梯形石刃，靠两道绳环捆紧
      const len = 0.64;
      const handle = grain(mesh(handleGeometry(len, 0.025, 0.021), MAT.wood, 0, 0, 0), HEX_WOOD, 91, { amount: 0.14, ao: 0.16 });
      const headPivot = new THREE.Group();
      headPivot.position.set(0, len - 0.088, 0);
      headPivot.rotation.set(0.04, 1.3, 0);
      const stone = grain(
        new THREE.Mesh(taperDepth(axeHeadGeometry(), 0.18, 0.62), MAT.stone),
        0x8e908c, 92, { amount: 0.16, freq: 10, ao: 0.1 }
      );
      stone.scale.set(0.9, 1.06, 1.15);
      headPivot.add(stone);
      for (const x of [-0.045, 0.012]) {
        const lash = mesh(new THREE.TorusGeometry(0.040, 0.0065, 5, 10), MAT.rope, x, 0, 0, 0, Math.PI / 2, 0);
        headPivot.add(lash);
      }
      g.add(handle, headPivot);
      for (const y of [-0.062, 0.0, 0.06]) g.add(wrapRing(0.0265, y));
      break;
    }
    case 'steelAxe': {
      const len = 0.7;
      const handle = grain(mesh(handleGeometry(len, 0.025, 0.022), MAT.woodDark, 0, 0, 0), 0x6a4326, 31, { amount: 0.12, ao: 0.18 });
      const headPivot = new THREE.Group();
      headPivot.position.set(0, len - 0.075, 0);
      headPivot.rotation.set(0, 1.3, 0);
      headPivot.add(steelEdge(new THREE.Mesh(taperDepth(axeHeadGeometry(), 0.18, 0.5), MAT.steel), 0xd6dee8, 32, { bright: 0.16 }));
      const wedge = mesh(new THREE.BoxGeometry(0.05, 0.02, 0.032), MAT.metal, 0, len - 0.058, 0);
      const guard = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 10), MAT.metalBright, 0, len - 0.152, 0);
      for (const z of [-0.02, 0.02]) {
        g.add(mesh(new THREE.SphereGeometry(0.0075, 6, 5), MAT.metalBright, -0.022, len - 0.08, z));
      }
      g.add(handle, headPivot, wedge, guard);
      for (const y of [-0.045, 0.02]) g.add(wrapRing(0.0265, y));
      break;
    }
    case 'club': {
      // 木棒：整根木料削成，握把细、棒头鼓，尾巴留一个疙瘩；棒头叠几道砍削痕
      const bodyGeo = lathe([
        [0.0002, -0.105], [0.0195, -0.098], [0.0225, -0.045], [0.0222, 0.015],
        [0.0275, 0.115], [0.0365, 0.215], [0.0435, 0.295], [0.0395, 0.355],
        [0.0285, 0.405], [0.0130, 0.44], [0.0002, 0.452],
      ], 12);
      const body = grain(new THREE.Mesh(bodyGeo, MAT.wood), HEX_WOOD, 141, { amount: 0.17, ao: 0.2 });
      const knot = grain(mesh(new THREE.SphereGeometry(0.026, 8, 6), MAT.woodDark, 0.018, 0.03, -0.022), HEX_WOOD_DARK, 142, { amount: 0.12, ao: 0 });
      knot.scale.set(1, 1.5, 1);
      // 砍削痕：三道贴着棒头的深色薄片
      for (const [y, ang, h] of [[0.19, 0.7, 0.05], [0.27, 2.4, 0.06], [0.33, 4.6, 0.04]]) {
        const cut = grain(
          mesh(new THREE.BoxGeometry(0.006, h, 0.030), MAT.woodDark, Math.cos(ang) * 0.040, y, Math.sin(ang) * 0.040, 0, -ang, 0),
          0x4f321b, 143 + y * 10, { amount: 0.1, ao: 0 }
        );
        g.add(cut);
      }
      g.add(body, knot);
      for (const y of [-0.072, -0.030, 0.012]) g.add(wrapRing(0.0245, y));
      break;
    }
    case 'knife': {
      // 匕首：短直刃 + 铁护手 + 皮柄与球首
      const blade = steelEdge(new THREE.Mesh(knifeBladeGeometry(), MAT.steel), 0xe3eaf2, 151, { bright: 0.16 });
      const guard = grain(mesh(new THREE.BoxGeometry(0.078, 0.016, 0.026), MAT.metal, 0, -0.004, 0), 0xb0b8c0, 152, { axis: 'x', amount: 0.1, ao: 0 });
      const grip = mesh(new THREE.CylinderGeometry(0.0155, 0.0135, 0.088, 8), MAT.leather, 0, -0.058, 0);
      const pommel = mesh(new THREE.SphereGeometry(0.019, 10, 8), MAT.metal, 0, -0.104, 0);
      pommel.scale.y = 0.78;
      for (const y of [-0.032, -0.054, -0.076]) g.add(wrapRing(0.0150, y, MAT.rope, 0.0030));
      g.add(blade, guard, grip, pommel);
      break;
    }
    case 'machete': {
      // 砍刀：56.5cm 长刃 + 木柄，刀背压厚、刃口薄，柄上两道铆钉
      const blade = steelEdge(new THREE.Mesh(taperDepth(macheteBladeGeometry(), 0.048, 0.72), MAT.steel), 0xd3dbe4, 161, { bright: 0.17 });
      const gripGeo = new THREE.CylinderGeometry(0.021, 0.018, 0.17, 8);
      const grip = grain(mesh(gripGeo, MAT.woodDark, 0, -0.088, 0), 0x5a3a21, 162, { amount: 0.12, ao: 0.2 });
      const bolster = mesh(new THREE.CylinderGeometry(0.024, 0.023, 0.018, 10), MAT.metal, 0, -0.007, 0);
      const butt = mesh(new THREE.SphereGeometry(0.022, 10, 8), MAT.metal, 0, -0.176, 0);
      butt.scale.y = 0.7;
      for (const y of [-0.060, -0.115]) {
        g.add(mesh(new THREE.SphereGeometry(0.0065, 6, 5), MAT.metalBright, -0.020, y, 0));
      }
      g.add(blade, grip, bolster, butt);
      for (const y of [-0.045, -0.090, -0.135]) g.add(wrapRing(0.0205, y, MAT.rope, 0.0034));
      break;
    }
    case 'sledge': {
      // 大锤：长柄 + 横置方头，两头略收成倒角，靠柄处一道铁箍
      const len = 0.78;
      const handle = grain(mesh(handleGeometry(len, 0.030, 0.025), MAT.wood, 0, 0, 0), HEX_WOOD, 171, { amount: 0.14, ao: 0.18 });
      const headPivot = new THREE.Group();
      headPivot.position.set(0, len - 0.062, 0);
      const block = grain(
        mesh(new THREE.BoxGeometry(0.215, 0.084, 0.082), MAT.metal, 0, 0, 0),
        0xaab3bd, 172, { axis: 'x', amount: 0.12, ao: 0.08 }
      );
      headPivot.add(block);
      for (const s of [-1, 1]) {
        const face = mesh(new THREE.CylinderGeometry(0.040, 0.036, 0.020, 10), MAT.metalBright, s * 0.107, 0, 0, 0, 0, Math.PI / 2);
        headPivot.add(face);
      }
      const band = mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.020, 10), MAT.metal, 0, -0.052, 0);
      const wedge = grain(mesh(new THREE.BoxGeometry(0.028, 0.018, 0.030), MAT.woodDark, 0, 0.048, 0), HEX_WOOD_DARK, 173, { amount: 0.1, ao: 0 });
      headPivot.add(band, wedge);
      g.add(handle, headPivot);
      for (const y of [-0.058, 0.02, 0.10]) g.add(wrapRing(0.0305, y));
      break;
    }
    case 'sword': {
      // 铁剑：菱形剑身 + 十字护手 + 短柄与剑首
      const blade = steelEdge(new THREE.Mesh(swordBladeGeometry(), MAT.steel), 0xdfe7f0, 101, { bright: 0.14 });
      blade.position.y = 0.0;
      const guard = grain(mesh(new THREE.BoxGeometry(0.155, 0.022, 0.032), MAT.metal, 0, -0.006, 0), 0xb0b8c0, 102, { axis: 'x', amount: 0.1, ao: 0 });
      const grip = mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.115, 8), MAT.leather, 0, -0.072, 0);
      const pommel = mesh(new THREE.SphereGeometry(0.024, 10, 8), MAT.metal, 0, -0.136, 0);
      pommel.scale.y = 0.75;
      for (const y of [-0.036, -0.058, -0.080]) g.add(wrapRing(0.0165, y, MAT.rope, 0.0032));
      g.add(blade, guard, grip, pommel);
      break;
    }
    case 'steelSpear': {
      // 钢矛：细杆 + 柳叶钢头 + 铁箍
      const len = 1.02;
      const shaft = grain(mesh(handleGeometry(len, 0.018, 0.014), MAT.woodDark, 0, 0, 0), 0x6a4326, 111, { amount: 0.12, ao: 0.12 });
      const head = steelEdge(new THREE.Mesh(steelSpearHeadGeometry(), MAT.steel), 0xdfe7f0, 112, { bright: 0.2 });
      head.position.y = len - 0.245;
      const ferrule = mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.045, 8), MAT.metalBright, 0, len - 0.262, 0);
      const ferrule2 = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 8), MAT.metal, 0, len - 0.34, 0);
      const butt = mesh(new THREE.ConeGeometry(0.016, 0.05, 6), MAT.metal, 0, -0.10, 0, Math.PI, 0, 0);
      g.add(shaft, head, ferrule, ferrule2, butt);
      break;
    }
    case 'sickle': {
      // 镰刀：短木柄 + 弯月石刃
      const len = 0.32;
      const handle = grain(mesh(handleGeometry(len, 0.024, 0.018), MAT.wood, 0, 0, 0), HEX_WOOD, 121, { amount: 0.14, ao: 0.16 });
      const blade = new THREE.TorusGeometry(0.125, 0.014, 6, 16, 2.2);
      const bladeMesh = grain(new THREE.Mesh(blade, MAT.stone), 0x93958f, 122, { amount: 0.14, freq: 8, ao: 0 });
      bladeMesh.position.set(0.012, len + 0.02, 0);
      bladeMesh.rotation.set(0, 0, 2.15);
      bladeMesh.scale.set(1, 1, 0.75);
      const tip = mesh(new THREE.ConeGeometry(0.013, 0.05, 5), MAT.stone, -0.10, len + 0.11, 0, 0, 0, -0.7);
      const collar = mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.026, 8), MAT.rope, 0, len - 0.012, 0);
      g.add(handle, bladeMesh, tip, collar);
      break;
    }
    case 'hammer': {
      // 锤子：木柄 + 横置铁锤头，一头平头一面小冠
      const len = 0.52;
      const handle = grain(mesh(handleGeometry(len, 0.026, 0.021), MAT.wood, 0, 0, 0), HEX_WOOD, 131, { amount: 0.14, ao: 0.16 });
      const block = grain(
        mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.155, 10), MAT.metal, 0, len - 0.046, 0, 0, 0, Math.PI / 2),
        0xa8b0ba, 132, { axis: 'x', amount: 0.12, ao: 0.1 }
      );
      const claw = mesh(new THREE.BoxGeometry(0.02, 0.042, 0.052), MAT.metalBright, -0.008, len - 0.030, 0);
      const collar = mesh(new THREE.CylinderGeometry(0.030, 0.028, 0.02, 10), MAT.metal, 0, len - 0.105, 0);
      const wedge = grain(mesh(new THREE.BoxGeometry(0.024, 0.018, 0.024), MAT.woodDark, 0, len - 0.014, 0), HEX_WOOD_DARK, 133, { amount: 0.1, ao: 0 });
      g.add(handle, block, claw, collar, wedge);
      for (const y of [-0.05, 0.03]) g.add(wrapRing(0.0265, y));
      break;
    }
    case 'spear': {
      const len = 1.0;
      const shaft = grain(mesh(handleGeometry(len, 0.019, 0.015), MAT.wood, 0, 0, 0), HEX_WOOD, 41, { amount: 0.15, ao: 0.1 });
      const head = grain(mesh(spearHeadGeometry(), MAT.stone, 0, len - 0.2, 0), 0x8b8b86, 42, { amount: 0.18, freq: 11, ao: 0.05 });
      const barbL = mesh(new THREE.ConeGeometry(0.016, 0.07, 5), MAT.stone, -0.035, len - 0.16, 0, 0, 0, 0.9);
      const barbR = mesh(new THREE.ConeGeometry(0.016, 0.07, 5), MAT.stone, 0.035, len - 0.16, 0, 0, 0, -0.9);
      const butt = grain(mesh(new THREE.ConeGeometry(0.017, 0.05, 6), MAT.woodDark, 0, -0.1, 0, Math.PI, 0, 0), HEX_WOOD_DARK, 43, { amount: 0.1, ao: 0 });
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const chip = mesh(
          new THREE.TetrahedronGeometry(0.013),
          MAT.stone,
          Math.cos(ang) * 0.022,
          len - 0.24 + (i % 2) * 0.03,
          Math.sin(ang) * 0.022,
          ang, ang, ang
        );
        g.add(chip);
      }
      g.add(shaft, head, barbL, barbR, butt);
      for (const y of [len - 0.212, len - 0.245]) g.add(wrapRing(0.0205, y));
      break;
    }
    case 'shield': {
      // 实心木盘：剖面从背面中心铺到边沿再收到正面中心，旋转后是一块有厚度的圆盾，
      // 不再是一圈中空的圆筒（之前看着“透明”就是这个原因）。
      const pts = [
        [0.0002, -0.028],
        [0.090, -0.032],
        [0.170, -0.028],
        [0.212, -0.020],
        [0.238, -0.006],
        [0.238, 0.006],
        [0.212, 0.018],
        [0.170, 0.026],
        [0.090, 0.030],
        [0.0002, 0.034],
      ];
      const boardGeo = lathe(pts, 26);
      // 木条拼板：沿正面高度分成几条，边沿压暗做出卷边
      paint(boardGeo, (c, x, y, z) => {
        const r = Math.hypot(x, z);
        const band = 0.5 + 0.5 * Math.sin(z * 32 + 0.6);
        const base = new THREE.Color(0x8a5a33);
        c.copy(base).offsetHSL(0, 0, (band - 0.5) * 0.11 + (noise3(x * 5, y * 5, z * 5, 51) - 0.5) * 0.045);
        if (r > 0.17) c.multiplyScalar(1 - (r - 0.17) * 0.85);
      });
      const board = new THREE.Mesh(boardGeo, MAT.wood);
      board.rotation.x = Math.PI / 2;

      const rim = mesh(new THREE.TorusGeometry(0.236, 0.015, 8, 34), MAT.metal, 0, 0, 0);
      const boss = mesh(new THREE.SphereGeometry(0.075, 16, 12), MAT.metal, 0, 0, 0.026);
      boss.scale.z = 0.42;
      const bossRing = mesh(new THREE.TorusGeometry(0.078, 0.009, 6, 24), MAT.metalBright, 0, 0, 0.024);
      g.add(board, rim, boss, bossRing);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const rivet = mesh(
          new THREE.SphereGeometry(0.016, 8, 6),
          MAT.metal,
          Math.cos(ang) * 0.202,
          Math.sin(ang) * 0.202,
          0.020
        );
        rivet.scale.z = 0.6;
        g.add(rivet);
      }
      break;
    }
    case 'food': {
      const cob = mesh(lathe([[0.03, -0.11], [0.052, -0.06], [0.056, 0.03], [0.046, 0.09], [0.026, 0.12]], 9), MAT.food, 0, 0, 0);
      const huskL = mesh(new THREE.ConeGeometry(0.045, 0.15, 5), MAT.leaf, -0.035, -0.06, 0, 0, 0, 0.55);
      const huskR = mesh(new THREE.ConeGeometry(0.045, 0.15, 5), MAT.leaf, 0.035, -0.06, 0, 0, 0, -0.55);
      const stem = mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.05, 5), MAT.woodDark, 0, 0.145, 0);
      g.add(cob, huskL, huskR, stem);
      break;
    }
    case 'berry': {
      const fruitMat = new THREE.MeshStandardMaterial({ color: 0xbe2f36, roughness: 0.55, metalness: 0 });
      const fruit = mesh(new THREE.SphereGeometry(0.055, 12, 10), fruitMat, 0, 0, 0);
      const fruit2 = mesh(new THREE.SphereGeometry(0.04, 10, 8), fruitMat, 0.045, -0.02, 0.02);
      const stem = mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.05, 5), MAT.woodDark, 0, 0.06, 0);
      const leaf = mesh(new THREE.ConeGeometry(0.032, 0.07, 5), MAT.leaf, 0.02, 0.085, 0, 0, 0, -0.5);
      g.add(fruit, fruit2, stem, leaf);
      break;
    }
    case 'lantern': {
      // 灯笼：铁框 + 毛玻璃面 + 内里火苗，顶上提梁正好握在手里
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xffd58a, emissive: 0xffab52, emissiveIntensity: 1.5,
        roughness: 0.55, metalness: 0, transparent: true, opacity: 0.55,
      });
      const glass = mesh(new THREE.BoxGeometry(0.094, 0.132, 0.094), glassMat, 0, -0.020, 0);
      const flame = mesh(new THREE.ConeGeometry(0.020, 0.062, 7), new THREE.MeshBasicMaterial({ color: 0xfff0bb }), 0, -0.028, 0);
      const basePlate = mesh(new THREE.BoxGeometry(0.112, 0.016, 0.112), MAT.metal, 0, -0.094, 0);
      const footer = grain(mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.014, 8), MAT.woodDark, 0, -0.108, 0), HEX_WOOD_DARK, 181, { amount: 0.1, ao: 0 });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          g.add(mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.150, 6), MAT.metal, sx * 0.050, -0.020, sz * 0.050));
        }
      }
      const topPlate = mesh(new THREE.BoxGeometry(0.112, 0.014, 0.112), MAT.metal, 0, 0.055, 0);
      const roof = mesh(new THREE.CylinderGeometry(0.012, 0.070, 0.030, 8), MAT.metal, 0, 0.077, 0);
      const bail = mesh(new THREE.TorusGeometry(0.042, 0.0048, 6, 16, Math.PI), MAT.metal, 0, 0.092, 0);
      g.add(glass, flame, basePlate, footer, topPlate, roof, bail);
      break;
    }
    case 'torch': {
      const stick = grain(mesh(handleGeometry(0.34, 0.019, 0.016), MAT.wood, 0, 0, 0), HEX_WOOD, 61, { amount: 0.14, ao: 0.2 });
      const wrap = mesh(new THREE.CylinderGeometry(0.026, 0.021, 0.06, 8), MAT.rope, 0, 0.27, 0);
      const charred = grain(mesh(new THREE.ConeGeometry(0.021, 0.05, 7), MAT.woodDark, 0, 0.302, 0), 0x2e2015, 62, { amount: 0.2, ao: 0 });
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
      const flame = mesh(new THREE.ConeGeometry(0.028, 0.08, 7), flameMat, 0, 0.335, 0);
      const core = mesh(new THREE.SphereGeometry(0.017, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), 0, 0.3, 0);
      g.add(stick, wrap, charred, flame, core);
      break;
    }
    default: {
      g.add(grain(mesh(handleGeometry(0.42, 0.02, 0.017), MAT.wood, 0, 0, 0), HEX_WOOD, 71, { amount: 0.13, ao: 0.15 }));
    }
  }

  return ensurePainted(g);
}

// 每件工具一套动作：镐斧一家自上而下劈，剑横扫、镰刀扫割、锤子钝击，
// 矛直刺，盾前顶，食物抬到嘴边。dur 是整段时长。
const ACTIONS = {
  pickaxe: { kind: 'chop', dur: 0.55 },
  steelPick: { kind: 'chop', dur: 0.52 },
  axe: { kind: 'chop', dur: 0.6 },
  stoneAxe: { kind: 'chop', dur: 0.62 },
  steelAxe: { kind: 'chop', dur: 0.58 },
  machete: { kind: 'chop', dur: 0.5 },
  hammer: { kind: 'smash', dur: 0.66 },
  sledge: { kind: 'smash', dur: 0.85 },
  club: { kind: 'smash', dur: 0.5 },
  spear: { kind: 'thrust', dur: 0.45 },
  steelSpear: { kind: 'thrust', dur: 0.44 },
  knife: { kind: 'thrust', dur: 0.34 },
  sword: { kind: 'slash', dur: 0.5 },
  sickle: { kind: 'sweep', dur: 0.5 },
  shield: { kind: 'bash', dur: 0.42 },
  food: { kind: 'eat', dur: 1.0 },
  berry: { kind: 'eat', dur: 0.8 },
  torch: { kind: 'none', dur: 0.4 },
  lantern: { kind: 'none', dur: 0.4 },
  default: { kind: 'chop', dur: 0.5 },
};

// 按动作类型返回姿态偏移（相对待机/步伐基础姿态）
function actionOffsets(kind, t) {
  const o = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0 };

  if (kind === 'chop') {
    // 抬起来蓄力 → 加速下劈 → 触面反震 → 缓入归位
    const lift = kf(t, [[0, 0], [0.26, 1, 'out'], [0.62, 1], [1, 0, 'out']]);
    const chop = kf(t, [[0, 0], [0.26, 0], [0.52, 1, 'in'], [1, 0, 'out']]);
    o.rx = lift * 0.42 - chop * 1.02;
    o.rz = chop * 0.16 - lift * 0.05;
    o.ry = chop * 0.10;
    o.px = lift * 0.030 - chop * 0.055;
    o.py = lift * 0.035 - chop * 0.115;
    o.pz = -lift * 0.020 + chop * 0.110;
    if (t > 0.52) {
      const age = t - 0.52;
      const kick = Math.sin(age * 130) * Math.exp(-age * 55);
      o.rx += kick * 0.045;
      o.rz += kick * 0.020;
      o.py += kick * 0.020;
    }
  } else if (kind === 'smash') {
    // 锤子：抬得低、落得重，落点后几乎不弹（纯砸下去）
    const lift = kf(t, [[0, 0], [0.30, 1, 'out'], [0.66, 1], [1, 0, 'out']]);
    const drop = kf(t, [[0, 0], [0.30, 0], [0.56, 1, 'in'], [1, 0, 'out']]);
    o.rx = lift * 0.30 - drop * 0.88;
    o.rz = drop * 0.08 - lift * 0.04;
    o.px = lift * 0.02 - drop * 0.04;
    o.py = lift * 0.05 - drop * 0.14;
    o.pz = -lift * 0.01 + drop * 0.12;
  } else if (kind === 'thrust') {
    const pull = kf(t, [[0, 0], [0.30, 1, 'out'], [0.55, 0], [1, 0, 'out']]);
    const push = kf(t, [[0, 0], [0.30, 0], [0.52, 1, 'in'], [0.62, 1], [1, 0, 'out']]);
    o.pz = pull * 0.14 - push * 0.32;
    o.px = push * -0.055;
    o.py = pull * 0.030 - push * 0.035;
    o.rx = pull * 0.10 - push * 0.30;
    o.ry = pull * -0.05 + push * 0.07;
    o.rz = push * 0.04;
    if (t > 0.52) {
      const age = t - 0.52;
      const kick = Math.sin(age * 150) * Math.exp(-age * 60);
      o.pz += kick * 0.02;
      o.rx += kick * 0.02;
    }
  } else if (kind === 'slash') {
    // 剑：右上拉后引 → 向左下斜斩
    const wind = kf(t, [[0, 0], [0.28, 1, 'out'], [0.58, 0], [1, 0, 'out']]);
    const cut = kf(t, [[0, 0], [0.28, 0], [0.48, 1, 'in'], [1, 0, 'out']]);
    o.ry = wind * -0.60 + cut * 1.30;
    o.rz = wind * -0.38 + cut * 0.62;
    o.rx = cut * 0.16 - wind * 0.06;
    o.px = wind * 0.05 - cut * 0.15;
    o.py = cut * 0.02;
    o.pz = -cut * 0.08;
  } else if (kind === 'sweep') {
    // 镰刀：压得很低，从右往左大范围扫割
    const wind = kf(t, [[0, 0], [0.32, 1, 'out'], [0.6, 0], [1, 0, 'out']]);
    const cut = kf(t, [[0, 0], [0.32, 0], [0.5, 1, 'in'], [1, 0, 'out']]);
    o.ry = wind * -0.85 + cut * 1.55;
    o.rz = wind * -0.30 + cut * 0.30;
    o.rx = -0.18 + cut * 0.10;
    o.px = wind * 0.03 - cut * 0.18;
    o.py = -cut * 0.10;
    o.pz = -cut * 0.04;
  } else if (kind === 'bash') {
    const rear = kf(t, [[0, 0], [0.30, 1, 'out'], [1, 0, 'out']]);
    const hit = kf(t, [[0, 0], [0.30, 0], [0.52, 1, 'in'], [1, 0, 'out']]);
    o.pz = rear * 0.08 - hit * 0.20;
    o.px = -hit * 0.05;
    o.py = rear * 0.02 - hit * 0.03;
    o.rx = rear * 0.12 - hit * 0.26;
    o.rz = hit * 0.10;
  } else if (kind === 'eat') {
    const up = kf(t, [[0, 0], [0.22, 1, 'out'], [0.80, 1], [1, 0, 'in']]);
    o.rx = up * 0.58;
    o.rz = up * 0.12;
    o.px = -up * 0.16;
    o.py = up * 0.13;
    o.pz = -up * 0.10;
    if (t > 0.28) {
      const bite = kf(t, [[0.28, 0], [0.36, 1, 'in'], [0.48, 0]]);
      o.rx += bite * 0.16;
      o.py -= bite * 0.03;
      o.pz += bite * 0.03;
    }
    if (t > 0.42) {
      const chew = Math.sin((t - 0.42) * 34) * 0.016 * up * Math.min(1, (t - 0.42) * 6);
      o.rx += chew;
      o.py += chew * 1.2;
    }
  }

  return o;
}

// 不同手持物的基础前倾角：工具柄朝前伸（相机 -z），柄尾收向手；盾平持正对镜头。
const TILT = {
  pickaxe: -0.74,
  steelPick: -0.74,
  axe: -0.68,
  stoneAxe: -0.68,
  steelAxe: -0.68,
  machete: -0.66,
  hammer: -0.82,
  sledge: -0.78,
  club: -0.86,
  spear: -1.32,
  steelSpear: -1.32,
  knife: -0.98,
  sword: -1.04,
  sickle: -0.96,
  shield: 0,
  food: -0.7,
  berry: -0.7,
  default: -1.1,
};

const ROLL = {
  pickaxe: 0.04,
  steelPick: 0.04,
  axe: 0.04,
  stoneAxe: 0.04,
  steelAxe: 0.04,
  machete: 0.03,
  hammer: 0.03,
  sledge: 0.02,
  club: 0.02,
  spear: 0,
  steelSpear: 0,
  knife: 0,
  sword: 0,
  sickle: 0.02,
  shield: 0,
  food: 0,
  berry: 0,
  default: 0,
};

// 偏航内拐：绕握持点把工具前端向准星收；镐/斧多拐，矛保持自然前伸。
const YAW = {
  pickaxe: 0.34,
  steelPick: 0.34,
  axe: 0.3,
  stoneAxe: 0.3,
  steelAxe: 0.3,
  machete: 0.3,
  hammer: 0.28,
  sledge: 0.26,
  club: 0.24,
  spear: 0.12,
  steelSpear: 0.12,
  knife: 0.18,
  sword: 0.22,
  sickle: 0.1,
  shield: 0,
  food: 0.12,
  berry: 0.12,
  default: 0.16,
};

const SCALE = {
  pickaxe: 0.88,
  steelPick: 0.88,
  axe: 0.9,
  stoneAxe: 0.9,
  steelAxe: 0.9,
  machete: 0.86,
  hammer: 0.86,
  sledge: 0.82,
  club: 0.86,
  spear: 0.94,
  steelSpear: 0.94,
  knife: 0.92,
  sword: 0.92,
  sickle: 0.9,
  shield: 0.8,
  food: 0.9,
  berry: 0.92,
  lantern: 0.94,
  torch: 0.95,
  default: 0.9,
};

// 第一人称手臂：掌背压在柄右侧，四根手指横着包住柄，拇指从下往上扣；
// 小臂与袖口斜着朝画面右下伸出，只露一小截，不像一块大盒子。
function buildArm() {
  const g = new THREE.Group();

  const palm = mesh(new THREE.SphereGeometry(0.045, 12, 10), MAT.skin, 0.033, -0.012, 0.030);
  palm.scale.set(1.05, 1.3, 0.82);
  palm.rotation.z = 0.14;
  g.add(palm);

  const fingerR = [0.0098, 0.0106, 0.0104, 0.0092];
  const fingerY = [0.046, 0.017, -0.013, -0.042];
  for (let i = 0; i < 4; i++) {
    const f = mesh(
      new THREE.CylinderGeometry(fingerR[i], fingerR[i] * 1.04, 0.066, 6),
      MAT.skin,
      0.004,
      fingerY[i],
      0.021,
      0, 0.12, Math.PI / 2
    );
    g.add(f);
  }

  const thumb = mesh(new THREE.CylinderGeometry(0.0118, 0.0102, 0.052, 6), MAT.skin, 0.021, -0.032, -0.006, 0.25, 0, 1.15);
  g.add(thumb);

  const fore = mesh(new THREE.CylinderGeometry(0.025, 0.033, 0.15, 10), MAT.skin, 0.056, -0.118, 0.036, 0.3, 0, 0.36);
  const wrist = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.014, 10), MAT.rope, 0.066, -0.16, 0.045, 0.3, 0, 0.36);
  const cuff = mesh(new THREE.CylinderGeometry(0.037, 0.042, 0.11, 10), MAT.sleeve, 0.078, -0.215, 0.058, 0.3, 0, 0.36);
  g.add(fore, wrist, cuff);
  return g;
}

// 火把与灯笼都自带照明：距离、亮度、颜色各自不同，切走就关掉
const LIGHTS = {
  torch: { color: 0xffb15a, dist: 9, base: 1.7, flick: 0.35, freq: 11 },
  lantern: { color: 0xffc97a, dist: 13, base: 2.6, flick: 0.16, freq: 6 },
};

// 手持物：挂在相机右下，切换物品时替换模型，每件工具按自己的动作曲线出手。
export function createHeld(camera) {
  const holder = new THREE.Group();
  holder.position.set(0.40, -0.30, -0.55);
  camera.add(holder);

  const grip = new THREE.Group();
  holder.add(grip);

  const arm = buildArm();
  grip.add(arm);

  const handLight = new THREE.PointLight(0xffb15a, 0, 9, 2);
  handLight.position.set(0.16, -0.02, -0.30);
  camera.add(handLight);

  let current = null;
  let currentModel = null;
  let lightSpec = null;
  let actionT = -1;          // -1 表示没在动作，0..1 是进度
  let actionKind = 'chop';
  let actionDur = 0.55;
  let idleTime = 0;
  let walkPhase = 0;
  let moveBlend = 0;

  function setItem(item) {
    if (current) { grip.remove(current); current = null; }
    currentModel = item ? item.model : null;
    lightSpec = LIGHTS[currentModel] || null;
    if (lightSpec) {
      handLight.color.setHex(lightSpec.color);
      handLight.distance = lightSpec.dist;
      handLight.intensity = lightSpec.base;
    } else {
      handLight.intensity = 0;
    }
    if (!item) return;
    current = buildModel(item.model);
    // 盾、食物、灯笼拿得更靠上一些，否则大件的下半截会被画面切掉
    current.position.y = (item.model === 'shield' || item.model === 'food' || item.model === 'berry')
      ? 0.06
      : item.model === 'lantern' ? 0.10 : 0.01;
    current.rotation.y = ROLL[item.model] ?? ROLL.default;
    current.scale.setScalar(SCALE[item.model] ?? SCALE.default);
    grip.rotation.x = TILT[item.model] ?? TILT.default;
    grip.rotation.y = YAW[item.model] ?? YAW.default;
    grip.rotation.z = 0.06;
    grip.add(current);
  }

  // 按物品型号出手：镐/斧/砍刀劈，剑斩，镰刀扫，锤/大锤/木棒砸，矛/匕首刺，盾顶，食物吃
  function triggerAction(model) {
    const spec = ACTIONS[model] || ACTIONS[currentModel] || ACTIONS.default;
    if (spec.kind === 'none') return;
    actionKind = spec.kind;
    actionDur = spec.dur;
    actionT = 0;
  }

  function triggerSwing() {
    triggerAction(currentModel);
  }

  function update(dt, moving = false, running = false) {
    idleTime += dt;

    const blendTarget = moving ? 1 : 0;
    moveBlend += (blendTarget - moveBlend) * Math.min(1, dt * 8);

    walkPhase += dt * (running ? 11 : 7);

    // 待机呼吸与步伐：作为基础姿态，动作叠在它上面，走动时出手也不会僵住
    const breathY = Math.sin(idleTime * 1.6) * 0.008;
    const breathRz = Math.sin(idleTime * 0.8) * 0.012;
    const walkX = Math.sin(walkPhase) * 0.028;
    const walkY = Math.abs(Math.cos(walkPhase)) * 0.02;
    const walkRz = Math.sin(walkPhase) * 0.04;
    const walkRx = -Math.cos(walkPhase) * 0.03;

    let px = 0.40 + walkX * moveBlend;
    let py = -0.30 + breathY - walkY * moveBlend;
    let pz = -0.55;
    let rx = walkRx * moveBlend;
    let ry = 0;
    let rz = breathRz + walkRz * moveBlend;

    if (actionT >= 0) {
      actionT = Math.min(1, actionT + dt / actionDur);
      const o = actionOffsets(actionKind, actionT);
      px += o.px;
      py += o.py;
      pz += o.pz;
      rx += o.rx;
      ry += o.ry;
      rz += o.rz;
      if (actionT >= 1) actionT = -1;
    }

    holder.position.set(px, py, pz);
    holder.rotation.set(rx, ry, rz);

    // 火苗 / 灯芯跳动
    if (lightSpec && handLight.intensity > 0) {
      handLight.intensity = lightSpec.base
        + Math.sin(idleTime * lightSpec.freq) * lightSpec.flick
        + Math.sin(idleTime * lightSpec.freq * 2.1) * lightSpec.flick * 0.45;
    }
  }

  return { setItem, triggerSwing, triggerAction, update, _holder: holder };
}
