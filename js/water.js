import * as THREE from 'three';
import { noise3, paint } from './shape.js?v=27';

// 扫描地形低洼处聚类成若干池塘，铺半透明水面。
// 水面不再是单色圆盘：中心深、岸边浅，边缘再压一圈浪花，看上去像有深浅的水。
// 仍是静态洼地积水 + 视觉波动，玩家可蹚水走过。
export function buildWater(heightAt) {
  const group = new THREE.Group();

  const STEP = 4;          // 洼地采样步长
  const RANGE = 55;        // 扫描范围（与玩家活动边界一致）
  const THRESH = -1.05;    // 低于此高度视为低洼可积水
  const MAX_POOLS = 4;     // 最多生成几个池塘
  const FILL = 0.4;        // 水面距洼地最低点的抬升量

  const key = (x, z) => `${x},${z}`;

  // 1. 采样所有低洼格点
  const map = new Map();
  for (let x = -RANGE; x <= RANGE; x += STEP) {
    for (let z = -RANGE; z <= RANGE; z += STEP) {
      const h = heightAt(x, z);
      if (h < THRESH) map.set(key(x, z), { x, z, h });
    }
  }

  // 2. 8 邻域聚类，合并连片洼地
  const visited = new Set();
  const pools = [];
  const DIRS = [[-STEP, 0], [STEP, 0], [0, -STEP], [0, STEP], [-STEP, -STEP], [STEP, -STEP], [-STEP, STEP], [STEP, STEP]];

  for (const start of map.values()) {
    const sk = key(start.x, start.z);
    if (visited.has(sk)) continue;

    const cluster = [];
    const stack = [start];
    visited.add(sk);
    while (stack.length) {
      const c = stack.pop();
      cluster.push(c);
      for (const [dx, dz] of DIRS) {
        const n = map.get(key(c.x + dx, c.z + dz));
        if (n && !visited.has(key(n.x, n.z))) {
          visited.add(key(n.x, n.z));
          stack.push(n);
        }
      }
    }
    if (cluster.length >= 4) pools.push(cluster);
  }

  // 3. 取面积最大的几个，计算中心 / 包围盒 / 水面高度
  pools.sort((a, b) => b.length - a.length);

  const DEEP = new THREE.Color(0x24506a);
  const MID = new THREE.Color(0x3d7d9e);
  const SHALLOW = new THREE.Color(0x79bad0);

  // 水面几何：带径向细分，顶点色才能做出由深到浅的过渡
  function surfaceGeometry() {
    const geo = new THREE.RingGeometry(0.02, 1, 48, 5);
    geo.rotateX(-Math.PI / 2);
    paint(geo, (c, x, y, z) => {
      const r = Math.min(1, Math.hypot(x, z));
      if (r < 0.55) {
        c.copy(DEEP).lerp(MID, r / 0.55);
      } else {
        c.copy(MID).lerp(SHALLOW, (r - 0.55) / 0.45);
      }
      // 一点低频斑驳，避免整片水面像塑料
      c.offsetHSL(0, 0, (noise3(x * 3.5, 0, z * 3.5, 31) - 0.5) * 0.05);
    });
    return geo;
  }

  const waterMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    roughness: 0.16,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xd8ecf2,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  const surfaces = [];

  for (const cluster of pools.slice(0, MAX_POOLS)) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minH = Infinity;
    for (const c of cluster) {
      minX = Math.min(minX, c.x);
      maxX = Math.max(maxX, c.x);
      minZ = Math.min(minZ, c.z);
      maxZ = Math.max(maxZ, c.z);
      minH = Math.min(minH, c.h);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const rx = Math.max(2, (maxX - minX) / 2 + STEP * 0.5);
    const rz = Math.max(2, (maxZ - minZ) / 2 + STEP * 0.5);
    const waterY = minH + FILL;

    const mesh = new THREE.Mesh(surfaceGeometry(), waterMat);
    mesh.position.set(cx, waterY, cz);
    mesh.scale.set(rx, 1, rz);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    group.add(mesh);

    // 岸边浪花：贴着水缘的一圈薄白，随时间轻微吐纳
    const foam = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.03, 48, 1).rotateX(-Math.PI / 2), foamMat);
    foam.position.set(cx, waterY + 0.012, cz);
    foam.scale.set(rx, 1, rz);
    foam.renderOrder = 2;
    group.add(foam);

    surfaces.push({
      mesh, foam, cx, cz, rx, rz, baseY: waterY,
      phase: Math.random() * Math.PI * 2,
      foamPhase: Math.random() * Math.PI * 2,
    });
  }

  // 判断某点是否处于某片水面内（椭圆范围且地面低于水面）
  function isInWater(x, z) {
    for (const s of surfaces) {
      const dx = (x - s.cx) / s.rx;
      const dz = (z - s.cz) / s.rz;
      if (dx * dx + dz * dz <= 1 && heightAt(x, z) < s.baseY - 0.05) return true;
    }
    return false;
  }

  // 轻微起伏 + 明暗脉动，模拟水面波纹反光
  function update(time) {
    for (const s of surfaces) {
      const bob = Math.sin(time * 1.3 + s.phase) * 0.015;
      s.mesh.position.y = s.baseY + bob;
      s.foam.position.y = s.baseY + bob + 0.012;
      // 浪花呼吸：向外淡淡扩散一点再收回
      const k = 1 + Math.sin(time * 0.9 + s.foamPhase) * 0.015;
      s.foam.scale.set(s.rx * k, 1, s.rz * k);
    }
    foamMat.opacity = 0.2 + Math.sin(time * 1.6) * 0.04;
    waterMat.opacity = 0.76 + Math.sin(time * 1.1) * 0.03;
  }

  return { group, update, isInWater };
}
