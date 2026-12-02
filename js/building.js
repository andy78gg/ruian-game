import * as THREE from 'three';
import { noise3, jitterRadial, paint } from './shape.js?v=27';

// 可建造构件：cost 消耗资源，size [宽,高,厚]，hp 耐久；collide 是否挡路，trap 是否为伤敌陷阱，light 是否带光源
const PARTS = {
  wall:   { name: '墙板',     cost: { wood: 2 },          size: [2, 2.2, 0.15], hp: 6, collide: true },
  door:   { name: '木门',     cost: { wood: 3 },          size: [1, 2, 0.12],  hp: 4, collide: true },
  fence:  { name: '栅栏',     cost: { wood: 1 },          size: [2, 1.1, 0.1], hp: 4, collide: true },
  pillar: { name: '柱子',     cost: { wood: 1 },          size: [0.4, 2.6, 0.4], hp: 5, collide: true },
  floor:  { name: '地板',     cost: { wood: 2 },          size: [2, 0.15, 2],  hp: 4, collide: false },
  roof:   { name: '屋顶',     cost: { wood: 2 },          size: [2, 0.12, 2],  hp: 4, collide: false },
  spike:  { name: '尖刺陷阱', cost: { wood: 1, stone: 1 }, size: [1, 0.5, 1],  hp: 3, collide: false, trap: true },
  stairs: { name: '楼梯',     cost: { wood: 2 },          size: [1.6, 1.2, 2],  hp: 4, collide: false },
  window: { name: '窗户墙',   cost: { wood: 2 },          size: [2, 2.2, 0.15], hp: 6, collide: true },
  chest:  { name: '储物箱',   cost: { wood: 2 },          size: [1, 0.9, 0.8],  hp: 4, collide: true },
  campfire: { name: '火堆',   cost: { wood: 1, stone: 1 }, size: [1, 0.6, 1],  hp: 3, collide: false, light: true },
};

const PART_KEYS = Object.keys(PARTS);

// ---------- 材质 ----------
// 木构件全部走顶点色：木纹、每块板的色差、根部压暗都烘进几何体，不依赖任何贴图文件。
// 金属/玻璃/火苗单独给材质，它们的表面不能用同一套粗糙度。
const MAT_SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.03 });
const MAT_METAL = new THREE.MeshStandardMaterial({
  color: 0xb0bac4, roughness: 0.42, metalness: 0.2,
  // 没有环境贴图时金属度一高就发黑，补一点冷色自发光才读得出"铁"的亮
  emissive: new THREE.Color(0x1a2029), emissiveIntensity: 0.55,
});
const MAT_GLASS = new THREE.MeshStandardMaterial({
  color: 0x9fc4d8, transparent: true, opacity: 0.42, roughness: 0.12, metalness: 0.1,
  emissive: new THREE.Color(0x203038), emissiveIntensity: 0.4,
});
const MAT_FLAME = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7a2a, emissiveIntensity: 1.5, roughness: 0.6 });
const MAT_EMBER = new THREE.MeshBasicMaterial({ color: 0xff6a1e });

// 同一构件里的每块板从不同一档木色里取，拼起来才像木板，而不是一整块塑料
const WOOD = [0x9f6c3e, 0xa8794a, 0x8f5f36, 0xb08453, 0x96663a];
const WOOD_DARK = [0x6d4524, 0x7a4f2a, 0x63401f, 0x71492a];
const ROOF_TONE = [0x6b5138, 0x5d4630, 0x745a3f, 0x66503a];
const STONE = [0x8d8d86, 0x7f8078, 0x96968d];

// 木纹上色：顺纹方向低频、截面高频 → 深浅相间的纹条；
// ao>0 时按几何体自身高度把底部压暗，模拟接缝处的接触阴影。
function paintWood(geo, hex, seed = 0, { amount = 0.1, ao = 0, axis = 'y' } = {}) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const base = new THREE.Color(hex);
  return paint(geo, (c, x, y, z) => {
    let along;
    let cross;
    if (axis === 'x') { along = x * 1.1; cross = y * 4.6 + z * 4.6; }
    else if (axis === 'z') { along = z * 1.1; cross = x * 4.6 + y * 4.6; }
    else { along = y * 1.1; cross = x * 4.6 + z * 4.6; }
    const n = (noise3(along, cross, 0.5, seed) - 0.5)
            + (noise3(along * 0.3, cross * 2.6, 1.7, seed + 17) - 0.5) * 0.5;
    c.copy(base).offsetHSL(0, 0, n * amount * 2);
    if (ao > 0) {
      const t = THREE.MathUtils.clamp((y - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y), 0, 1);
      c.multiplyScalar(1 - ao * (1 - t) * 0.85);
    }
  });
}

// 石面：低频斑驳 + 顶部略亮，锥尖才不会糊成一团灰
function paintStone(geo, hex, seed = 0, { amount = 0.12, freq = 1 } = {}) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const base = new THREE.Color(hex);
  return paint(geo, (c, x, y, z) => {
    const n = noise3(x * freq, y * freq, z * freq, seed) - 0.5;
    c.copy(base).offsetHSL(0, 0, n * amount * 2);
    const t = THREE.MathUtils.clamp((y - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y), 0, 1);
    c.offsetHSL(0, 0, t * 0.045);
  });
}

// 一块木板：先在横截面方向细分，顶点色才画得出条纹
function wood(w, h, d, hex, seed, { sx = 4, sy = 1, sz = 1, axis = 'y', ao = 0, amount = 0.1 } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d, Math.max(1, sx), Math.max(1, sy), Math.max(1, sz));
  paintWood(geo, hex, seed, { axis, ao, amount });
  return geo;
}

// 用基础几何拼装构件模型：ghost 传入时全部换成半透明预览材质
function buildPartMesh(partKey, ghost = null) {
  const g = new THREE.Group();
  const s = PARTS[partKey].size;

  const add = (geo, mat = MAT_SOLID) => {
    const m = new THREE.Mesh(geo, ghost || mat);
    if (!ghost) {
      // 透明/自发光件不投影，否则玻璃和火苗会在墙上留下黑块
      m.castShadow = mat !== MAT_GLASS && mat !== MAT_FLAME && mat !== MAT_EMBER;
      m.receiveShadow = true;
    }
    g.add(m);
    return m;
  };

  switch (partKey) {
    case 'wall': {
      const w = s[0], h = s[1], d = s[2];
      // 竖向分板，板间留细缝；每块板自己的色调与木纹
      const boards = 5;
      const bw = w / boards;
      for (let b = 0; b < boards; b++) {
        add(wood(bw - 0.026, h, d, WOOD[b % WOOD.length], 120 + b * 13, { sx: 5, sy: 3, ao: 0.3 }))
          .position.set(-w / 2 + bw * (b + 0.5), h / 2, 0);
      }
      // 两端立柱：旋成的圆木，根部略粗，比横平竖直的方柱更像手工搭的
      for (const side of [-1, 1]) {
        const post = new THREE.LatheGeometry([
          new THREE.Vector2(0.078, 0), new THREE.Vector2(0.07, h * 0.05),
          new THREE.Vector2(0.058, h * 0.5), new THREE.Vector2(0.062, h),
        ], 8);
        paintWood(post, WOOD_DARK[1], 400 + side, { ao: 0.2 });
        add(post).position.set(side * (w / 2 - 0.045), 0, 0);
      }
      // 上下横档压边
      add(wood(w, 0.11, d + 0.04, WOOD_DARK[0], 501, { sx: 10, axis: 'x' })).position.set(0, 0.055, 0);
      add(wood(w, 0.11, d + 0.04, WOOD_DARK[0], 502, { sx: 10, axis: 'x' })).position.set(0, h - 0.055, 0);
      break;
    }

    case 'door': {
      const w = s[0], h = s[1], d = s[2];
      const frame = 0.07;
      const inner = h - frame * 2;
      const boards = 3;
      const bw = (w - frame * 2) / boards;
      for (let b = 0; b < boards; b++) {
        add(wood(bw - 0.02, inner, d - 0.02, WOOD[(b + 2) % WOOD.length], 610 + b * 11, { sx: 4, sy: 3, ao: 0.25 }))
          .position.set(-w / 2 + frame + bw * (b + 0.5), frame + inner / 2, 0);
      }
      // 门框：上下横 + 两侧竖挺
      add(wood(w, frame, d + 0.03, WOOD_DARK[2], 620, { sx: 8, axis: 'x' })).position.set(0, frame / 2, 0);
      add(wood(w, frame, d + 0.03, WOOD_DARK[2], 621, { sx: 8, axis: 'x' })).position.set(0, h - frame / 2, 0);
      for (const side of [-1, 1]) {
        add(wood(frame, h, d + 0.03, WOOD_DARK[2], 622 + side, { sx: 2, sy: 4 }))
          .position.set(side * (w / 2 - frame / 2), h / 2, 0);
      }
      // 铁件：两条铰链横带 + 门轴立板
      for (const y of [h * 0.28, h * 0.72]) {
        add(new THREE.BoxGeometry(w * 0.42, 0.05, 0.025), MAT_METAL).position.set(-w / 2 + w * 0.23, y, d / 2 + 0.014);
      }
      add(new THREE.BoxGeometry(0.04, h * 0.94, 0.03), MAT_METAL).position.set(-w / 2 + 0.035, h / 2, d / 2 + 0.014);
      // 门环把手
      const knob = add(new THREE.TorusGeometry(0.045, 0.011, 6, 14), MAT_METAL);
      knob.position.set(w / 2 - 0.16, h * 0.5, d / 2 + 0.035);
      break;
    }

    case 'fence': {
      const w = s[0], h = s[1], d = s[2];
      // 立柱：带锥度与轻微歪斜，像钉进土里的木桩
      for (const side of [-1, 1]) {
        const post = new THREE.CylinderGeometry(0.042, 0.058, h + 0.06, 7, 2);
        paintWood(post, WOOD_DARK[1], 700 + side, { ao: 0.2 });
        const m = add(post);
        m.position.set(side * (w / 2 - 0.05), (h + 0.06) / 2 - 0.03, 0);
        m.rotation.z = side * 0.03;
      }
      // 两道横杆，木纹顺杆身跑
      add(wood(w, 0.11, d - 0.01, WOOD[0], 710, { sx: 12, axis: 'x', ao: 0.15 })).position.set(0, h * 0.38, 0);
      add(wood(w, 0.11, d - 0.01, WOOD[2], 711, { sx: 12, axis: 'x', ao: 0.15 })).position.set(0, h * 0.76, 0);
      break;
    }

    case 'pillar': {
      const h = s[1];
      const shaft = new THREE.CylinderGeometry(0.175, 0.195, h - 0.12, 9, 3);
      paintWood(shaft, WOOD[1], 800, { ao: 0.25 });
      add(shaft).position.set(0, h / 2, 0);
      // 柱础与柱头各垫一块方木，柱身不至于直接插进地里
      add(wood(0.38, 0.1, 0.38, WOOD_DARK[1], 810, { sx: 6, sy: 2, ao: 0.2 })).position.set(0, 0.05, 0);
      add(wood(0.36, 0.08, 0.36, WOOD_DARK[0], 811, { sx: 6, ao: 0.1 })).position.set(0, h - 0.04, 0);
      break;
    }

    case 'floor': {
      const w = s[0], h = s[1], d = s[2];
      const planks = 6;
      const pw = w / planks;
      for (let p = 0; p < planks; p++) {
        add(wood(pw - 0.016, h, d, WOOD[p % WOOD.length], 900 + p * 7, { sx: 4, sz: 6, axis: 'z', ao: 0.12 }))
          .position.set(-w / 2 + pw * (p + 0.5), h / 2, 0);
      }
      break;
    }

    case 'roof': {
      const w = s[0], h = s[1], d = s[2];
      const rows = 6;
      const rd = d / rows;
      for (let r = 0; r < rows; r++) {
        // 逐排压叠：相邻排一高一低错开，避免共面闪烁，远看有瓦楞层次
        const lift = r % 2 === 0 ? -0.004 : 0.004;
        add(wood(w, h, rd + 0.02, ROOF_TONE[r % ROOF_TONE.length], 1000 + r * 9, { sx: 8, sz: 3, axis: 'z', ao: 0.18 }))
          .position.set(0, h / 2 + lift, -d / 2 + rd * (r + 0.5));
      }
      // 屋脊压条
      add(wood(w, 0.06, 0.1, WOOD_DARK[0], 1030, { sx: 10, axis: 'x', ao: 0.1 })).position.set(0, h + 0.03, 0);
      break;
    }

    case 'spike': {
      const w = s[0], d = s[2];
      // 石板底座：顶点扰动过，边缘不是笔直的方角
      const base = new THREE.BoxGeometry(w, 0.1, d, 5, 1, 5);
      jitterRadial(base, 0.08, 1101, { vertical: 0.02 });
      paintStone(base, STONE[1], 1101, { amount: 0.14 });
      add(base).position.set(0, 0.05, 0);
      const off = w * 0.25;
      let n = 0;
      for (const ox of [-off, off]) {
        for (const oz of [-off, off]) {
          const cone = new THREE.ConeGeometry(0.115, 0.42, 6, 2);
          jitterRadial(cone, 0.16, 1110 + n, { vertical: 0.03 });
          paintStone(cone, STONE[n % STONE.length], 1120 + n, { amount: 0.1 });
          add(cone).position.set(ox, 0.3, oz);
          n++;
        }
      }
      break;
    }

    case 'stairs': {
      const w = s[0], h = s[1], d = s[2];
      const steps = 4;
      const stepD = d / steps;
      const stepH = h / steps;
      for (let i = 0; i < steps; i++) {
        const cH = stepH * (i + 1);
        add(wood(w, cH, stepD - 0.01, WOOD[i % WOOD.length], 1200 + i * 13, { sx: 7, sy: 2, ao: 0.2 }))
          .position.set(0, cH / 2, -d / 2 + stepD * (i + 0.5));
        // 踏面：略宽出的板，边缘看得出来
        add(wood(w + 0.03, 0.045, stepD + 0.02, WOOD_DARK[i % 3], 1210 + i, { sx: 8, axis: 'x' }))
          .position.set(0, cH - 0.022, -d / 2 + stepD * (i + 0.5));
      }
      break;
    }

    case 'window': {
      const w = s[0], h = s[1], d = s[2];
      const sillH = 0.85;
      const lintelH = 0.6;
      const winW = 1.3;
      const winH = h - sillH - lintelH;
      const sideW = (w - winW) / 2;

      // 窗下墙与窗上墙：都按竖板拆分
      const boards = 3;
      const bw = w / boards;
      for (let b = 0; b < boards; b++) {
        add(wood(bw - 0.02, sillH, d, WOOD[b % WOOD.length], 1300 + b * 11, { sx: 5, sy: 2, ao: 0.25 }))
          .position.set(-w / 2 + bw * (b + 0.5), sillH / 2, 0);
        add(wood(bw - 0.02, lintelH, d, WOOD[(b + 1) % WOOD.length], 1310 + b * 11, { sx: 5, sy: 2, ao: 0.2 }))
          .position.set(-w / 2 + bw * (b + 0.5), h - lintelH / 2, 0);
      }
      // 窗洞两侧短墙
      for (const side of [-1, 1]) {
        add(wood(sideW, winH, d, WOOD[side > 0 ? 2 : 4], 1330 + side, { sx: 6, sy: 3, ao: 0.2 }))
          .position.set(side * (winW / 2 + sideW / 2), sillH + winH / 2, 0);
      }
      // 窗框：外挑窗台 + 上槛 + 两侧框料
      add(wood(winW + 0.22, 0.07, d + 0.1, WOOD_DARK[1], 1340, { sx: 8, axis: 'x' })).position.set(0, sillH + 0.035, 0);
      add(wood(winW + 0.1, 0.06, d + 0.04, WOOD_DARK[1], 1341, { sx: 8, axis: 'x' })).position.set(0, h - lintelH - 0.03, 0);
      for (const side of [-1, 1]) {
        add(wood(0.06, winH, d + 0.04, WOOD_DARK[1], 1342 + side, { sx: 2, sy: 3 }))
          .position.set(side * (winW / 2), sillH + winH / 2, 0);
      }
      // 十字窗棂
      add(wood(0.05, winH, d + 0.02, WOOD_DARK[2], 1350, { sx: 2, sy: 4 })).position.set(0, sillH + winH / 2, 0);
      add(wood(winW, 0.05, d + 0.02, WOOD_DARK[2], 1351, { sx: 6, axis: 'x' })).position.set(0, sillH + winH / 2, 0);
      // 玻璃贴在内侧，略退后，从外面看是暗一点的透光面
      add(new THREE.BoxGeometry(winW - 0.02, winH - 0.02, 0.03), MAT_GLASS).position.set(0, sillH + winH / 2, -d * 0.15);
      break;
    }

    case 'chest': {
      const w = s[0], h = s[1], d = s[2];
      const bodyH = h * 0.72;
      const slats = 4;
      const bw = w / slats;
      for (let b = 0; b < slats; b++) {
        add(wood(bw - 0.018, bodyH, d - 0.01, WOOD[b % WOOD.length], 1400 + b * 9, { sx: 4, sy: 3, ao: 0.3 }))
          .position.set(-w / 2 + bw * (b + 0.5), bodyH / 2, 0);
      }
      // 箱盖：三块横板拼
      const lidH = h - bodyH;
      for (let b = 0; b < 3; b++) {
        add(wood(w - 0.02, lidH, (d - 0.02) / 3 + 0.03, WOOD[(b + 2) % WOOD.length], 1420 + b * 7, { sx: 5, sz: 2, axis: 'z', ao: 0.15 }))
          .position.set(0, bodyH + lidH / 2, -d / 2 + (d / 3) * (b + 0.5));
      }
      // 铁件：两道竖箍 + 锁扣 + 铰链片
      for (const x of [-w * 0.3, w * 0.3]) {
        add(new THREE.BoxGeometry(0.06, h + 0.01, d + 0.02), MAT_METAL).position.set(x, h / 2, 0);
        add(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), MAT_METAL).position.set(x, bodyH, d / 2 + 0.03);
      }
      add(new THREE.BoxGeometry(0.16, 0.12, 0.05), MAT_METAL).position.set(0, bodyH + 0.02, d / 2 + 0.02);
      break;
    }

    case 'campfire': {
      // 石圈：每块石头形状、旋转、色阶都不同
      const stones = 9;
      for (let i = 0; i < stones; i++) {
        const ang = (i / stones) * Math.PI * 2 + 0.2;
        const r = 0.36 + noise3(i, 0, 0, 1500) * 0.06;
        const rock = new THREE.IcosahedronGeometry(0.1 + noise3(i, 1, 0, 1501) * 0.04, 0);
        jitterRadial(rock, 0.3, 1510 + i, { vertical: 0.05 });
        paintStone(rock, STONE[i % STONE.length], 1520 + i, { amount: 0.14 });
        const m = add(rock);
        m.position.set(Math.cos(ang) * r, 0.075, Math.sin(ang) * r);
        m.rotation.set(noise3(i, 2, 0, 1502) * 2, ang, noise3(i, 3, 0, 1503) * 2);
        m.scale.set(1, 0.75, 1);
      }
      // 三根柴朝中间斜靠，炭化的一头压在火心
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2 + 0.4;
        const log = new THREE.CylinderGeometry(0.045, 0.055, 0.62, 6, 3);
        paintWood(log, 0x4a3320, 1530 + i, { amount: 0.14, ao: 0.22 });
        const m = add(log);
        m.position.set(Math.cos(ang) * 0.13, 0.21, Math.sin(ang) * 0.13);
        m.rotation.set(-Math.sin(ang) * 0.7, 0, Math.cos(ang) * 0.7);
      }
      // 炭床：压扁的橙红色球，Bloom 会把它带出一圈暗红辉光
      const ember = add(new THREE.SphereGeometry(0.17, 10, 6), MAT_EMBER);
      ember.scale.set(1, 0.35, 1);
      ember.position.y = 0.1;
      // 火苗：主焰 + 偏侧的副焰
      const flame1 = add(new THREE.ConeGeometry(0.17, 0.5, 7), MAT_FLAME);
      flame1.position.y = 0.42;
      const flame2 = add(new THREE.ConeGeometry(0.11, 0.34, 6), MAT_FLAME);
      flame2.position.set(0.07, 0.36, 0.04);
      g.userData.flames = [flame1, flame2];
      break;
    }

    default: {
      const box = new THREE.BoxGeometry(s[0], s[1], s[2]);
      paintWood(box, WOOD[0], 1600, { amount: 0.08 });
      add(box).position.set(0, s[1] / 2, 0);
      break;
    }
  }

  // 所有构件都在 0..height 的局部空间里搭；统一下移半高，
  // 让模型以原点为中心，放置时 y + height/2 才能正好坐在地面上
  const halfH = s[1] / 2;
  for (const c of g.children) c.position.y -= halfH;
  return g;
}

const REACH = 2.5;
const REACH2 = REACH * REACH;

// 建造系统：预览幽灵模型、网格对齐放置、右键拆除返还。
export function createBuilding({ scene, heightAt, inventory, onTip }) {
  const placed = [];
  let partIndex = 0;
  let buildMode = false;

  const preview = new THREE.Group();
  preview.visible = false;
  scene.add(preview);

  const ray = new THREE.Raycaster();
  const box = new THREE.Box3();
  const center = new THREE.Vector2(0, 0);
  const hitPt = new THREE.Vector3();

  function currentPart() {
    return PART_KEYS[partIndex];
  }

  function refreshPreview() {
    while (preview.children.length) preview.remove(preview.children[0]);
    const ghost = new THREE.MeshBasicMaterial({
      color: 0x66ff88,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    preview.add(buildPartMesh(currentPart(), ghost));
    preview.userData.ghost = ghost;
  }

  function canAfford(partKey) {
    return Object.entries(PARTS[partKey].cost).every(
      ([k, v]) => inventory.state[k] >= v
    );
  }

  function computeTransform(player) {
    const dir = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const px = player.x + dir.x * 2.0;
    const pz = player.z + dir.z * 2.0;
    const gx = Math.round(px);
    const gz = Math.round(pz);
    const gy = heightAt(gx, gz);
    const rot = Math.round(player.yaw / (Math.PI / 2)) * (Math.PI / 2);
    return { x: gx, y: gy, z: gz, rot };
  }

  function isValid(x, z, player) {
    if (Math.abs(x) > 55 || Math.abs(z) > 55) return false;
    if (Math.hypot(x - player.x, z - player.z) < 1.2) return false;
    return true;
  }

  function update(player) {
    if (!buildMode) return;
    const p = computeTransform(player);
    const size = PARTS[currentPart()].size;
    preview.position.set(p.x, p.y + size[1] / 2, p.z);
    preview.rotation.y = p.rot;

    const ok = isValid(p.x, p.z, player) && canAfford(currentPart());
    preview.userData.ghost.color.set(ok ? 0x66ff88 : 0xff5555);
  }

  function place(player) {
    const partKey = currentPart();
    const part = PARTS[partKey];

    if (!canAfford(partKey)) {
      onTip('资源不足');
      return;
    }
    const p = computeTransform(player);
    if (!isValid(p.x, p.z, player)) {
      onTip('此处无法放置');
      return;
    }

    for (const [k, v] of Object.entries(part.cost)) inventory.add(k, -v);

    const solid = buildPartMesh(partKey);
    solid.position.set(p.x, p.y + part.size[1] / 2, p.z);
    solid.rotation.y = p.rot;
    scene.add(solid);

    if (PARTS[partKey].light) {
      const light = new THREE.PointLight(0xff8a3a, 1.2, 9, 2);
      light.position.set(p.x, p.y + 0.9, p.z);
      scene.add(light);
      solid.userData.light = light;
    }

    placed.push({ mesh: solid, partKey, hp: PARTS[partKey].hp });
  }

  function removeAt(camera) {
    ray.setFromCamera(center, camera);
    ray.far = REACH;
    for (let i = placed.length - 1; i >= 0; i--) {
      const obj = placed[i];
      box.setFromObject(obj.mesh);
      // 几何求交不读取 ray.far，取交点后显式校验近身距离
      if (!ray.ray.intersectBox(box, hitPt)) continue;
      if (hitPt.distanceToSquared(ray.ray.origin) > REACH2) continue;
      detach(obj);
      // 拆除返还一半资源（向下取整）
      for (const [k, v] of Object.entries(PARTS[obj.partKey].cost)) {
        const refund = Math.floor(v / 2);
        if (refund > 0) inventory.add(k, refund);
      }
      placed.splice(i, 1);
      onTip('已拆除，返还部分资源');
      return;
    }
  }

  // 移除构件及其挂接的光源
  function detach(obj) {
    scene.remove(obj.mesh);
    if (obj.mesh.userData.light) scene.remove(obj.mesh.userData.light);
  }

  function toggle() {
    buildMode = !buildMode;
    preview.visible = buildMode;
    if (buildMode) refreshPreview();
  }

  function cycle(dir) {
    partIndex = (partIndex + dir + PART_KEYS.length) % PART_KEYS.length;
    refreshPreview();
  }

  // 供移动碰撞使用：可挡路构件的轴对齐盒体（地板/屋顶/楼梯/陷阱留空可通行）
  function getColliders() {
    return placed
      .filter((p) => PARTS[p.partKey].collide)
      .map((p) => ({
        x: p.mesh.position.x,
        z: p.mesh.position.z,
        rot: p.mesh.rotation.y,
        size: PARTS[p.partKey].size,
      }));
  }

  // 尖刺陷阱位置（供敌人踩踏判定）
  function getTraps() {
    return placed
      .filter((p) => PARTS[p.partKey].trap)
      .map((p) => ({
        x: p.mesh.position.x,
        z: p.mesh.position.z,
        size: PARTS[p.partKey].size,
      }));
  }

  // 敌人攻击：对身边 range 内的构件造成 dmg 耐久，归零则塌掉（不返还资源）。返回是否命中构件。
  function damageNearby(x, z, range, dmg) {
    for (let i = placed.length - 1; i >= 0; i--) {
      const p = placed[i];
      const dx = p.mesh.position.x - x;
      const dz = p.mesh.position.z - z;
      if (Math.hypot(dx, dz) > range) continue;
      p.hp -= dmg;
      if (p.hp <= 0) {
        detach(p);
        placed.splice(i, 1);
        onTip(`${PARTS[p.partKey].name}被敌人撞塌了！`);
      }
      return true;
    }
    return false;
  }

  // 火焰闪烁：光源强度与火苗缩放随时间抖动
  function updateFlames() {
    const now = performance.now() * 0.001;
    for (const p of placed) {
      if (!PARTS[p.partKey].light) continue;
      const flick = 1 + Math.sin(now * 7 + p.mesh.position.x * 3) * 0.15;
      if (p.mesh.userData.light) p.mesh.userData.light.intensity = 1.2 * flick;
      const flames = p.mesh.userData.flames || [];
      flames.forEach((f, i) => {
        const s = 1 + Math.sin(now * 9 + i * 2 + p.mesh.position.z * 3) * 0.12;
        f.scale.set(s, 1 + (s - 1) * 1.5, s);
      });
    }
  }

  return {
    toggle,
    cycle,
    place,
    removeAt,
    update,
    updateFlames,
    getColliders,
    getTraps,
    damageNearby,
    get buildMode() {
      return buildMode;
    },
    get partName() {
      return PARTS[currentPart()].name;
    },
  };
}
