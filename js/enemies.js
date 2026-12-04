import * as THREE from 'three';
import { noise3, jitterRadial, paint } from './shape.js?v=27';

// 旧纯色作为参考色，现在整体走顶点色：背脊偏亮、腹部偏暗、表面带斑驳
const BODY_COLOR = 0x3c4238;
const HEAD_COLOR = 0x4a5145;
// 受击闪红改为给材质乘一层色，顶点色不会被冲掉
const TINT_NORMAL = 0xffffff;
const TINT_HIT = 0xff5a4a;

const CHASE_RANGE = 16;      // 进入追击的距离
const ATTACK_RANGE = 1.4;    // 近身攻击距离
const ATTACK_DAMAGE = 10;    // 每次攻击掉血
const ATTACK_COOLDOWN = 1.0; // 攻击间隔（秒）
const ENEMY_HP = 5;
const CHASE_SPEED = 2.8;
const WANDER_SPEED = 0.7;
const REACH = 2.2;
const REACH2 = REACH * REACH;
const KNOCKBACK = 0.6;       // 受击后退距离
const FLASH_TIME = 0.15;     // 受击闪红时长
const WAVE_TARGET = 3;       // 夜晚同时存活上限
const WAVE_INTERVAL = 8;     // 补怪间隔（秒）
const STRUCTURE_RANGE = 1.3; // 敌人可拆墙/门的距离
const STRUCTURE_DAMAGE = 1;  // 每次拆构件的耐久伤害
// 武器伤害分级：敌人 5 血。木棒/镐/镰刀 1，匕首/砍刀/斧/石斧/锤子/石矛 2，钢系与铁剑 3，大锤 4
const DAMAGE_BY_TOOL = {
  club: 1, knife: 2, machete: 2, sledge: 4,
  axe: 2, stoneAxe: 2, hammer: 2,
  spear: 2, stoneSpear: 2,
  steelAxe: 3, steelSpear: 3, sword: 3,
  pickaxe: 1, steelPick: 2, sickle: 1,
};

// 兽皮上色：腹部压暗、背部提亮，再叠两层噪声做斑纹
function shadeHide(geo, seed) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const back = new THREE.Color(0x4b5442);
  const belly = new THREE.Color(0x252a22);
  return paint(geo, (c, x, y, z) => {
    const t = THREE.MathUtils.clamp((y - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y), 0, 1);
    c.copy(belly).lerp(back, 0.15 + t * 0.85);
    const n = noise3(x * 3.2, y * 3.2, z * 3.2, seed) - 0.5;
    c.offsetHSL(0, 0, n * 0.15);
    // 深色斑纹：低频一块块地压暗
    if (noise3(x * 9, y * 2.6, z * 9, seed + 7) > 0.6) c.offsetHSL(0, 0, -0.055);
  });
}

// 手臂：上臂 + 稍微前屈的小臂 + 手掌与爪子，整体挂在肩关节上
function buildArm(side, hideMat, boneMat) {
  const g = new THREE.Group();
  const upper = new THREE.CylinderGeometry(0.088, 0.075, 0.3, 6, 2);
  upper.translate(0, -0.15, 0);
  shadeHide(upper, 11 + side);
  g.add(new THREE.Mesh(upper, hideMat));

  const fore = new THREE.Group();
  fore.position.set(0, -0.3, 0);
  fore.rotation.x = -0.45;
  const foreGeo = new THREE.CylinderGeometry(0.07, 0.055, 0.3, 6, 2);
  foreGeo.translate(0, -0.15, 0);
  shadeHide(foreGeo, 21 + side);
  fore.add(new THREE.Mesh(foreGeo, hideMat));

  // 手掌也上色，否则顶点色材质读不到 color 属性会发黑
  const handGeo = new THREE.BoxGeometry(0.09, 0.11, 0.12);
  shadeHide(handGeo, 61 + side);
  const hand = new THREE.Mesh(handGeo, hideMat);
  hand.position.set(0, -0.34, 0.02);
  fore.add(hand);
  // 三根爪子，指尖往外一点
  for (let i = -1; i <= 1; i++) {
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.075, 5), boneMat);
    claw.position.set(i * 0.028, -0.4, 0.05);
    claw.rotation.x = 0.35;
    fore.add(claw);
  }
  g.add(fore);
  return g;
}

// 腿：大腿 + 小腿 + 脚掌，挂在髋关节上；走路只转髋，膝盖保持微屈
function buildLeg(side, hideMat) {
  const g = new THREE.Group();
  const thigh = new THREE.CylinderGeometry(0.11, 0.09, 0.36, 6, 2);
  thigh.translate(0, -0.18, 0);
  shadeHide(thigh, 31 + side);
  g.add(new THREE.Mesh(thigh, hideMat));

  const knee = new THREE.Group();
  knee.position.set(0, -0.36, 0);
  knee.rotation.x = 0.18;
  const shin = new THREE.CylinderGeometry(0.075, 0.06, 0.34, 6, 2);
  shin.translate(0, -0.17, 0);
  shadeHide(shin, 41 + side);
  knee.add(new THREE.Mesh(shin, hideMat));

  const footGeo = new THREE.BoxGeometry(0.13, 0.07, 0.24);
  shadeHide(footGeo, 71 + side);
  const foot = new THREE.Mesh(footGeo, hideMat);
  foot.position.set(0, -0.345, 0.045);
  knee.add(foot);
  g.add(knee);
  return g;
}

// 头部：压扁的颅骨 + 下颌 + 眉骨 + 双角 + 发红双眼
function buildHead(hideMat, boneMat, eyeMat) {
  const g = new THREE.Group();

  const skull = new THREE.IcosahedronGeometry(0.24, 1);
  jitterRadial(skull, 0.18, 51, { vertical: 0.03 });
  skull.scale(1.05, 0.92, 1.12);
  shadeHide(skull, 51);
  g.add(new THREE.Mesh(skull, hideMat));

  const jawGeo = new THREE.BoxGeometry(0.26, 0.1, 0.22);
  shadeHide(jawGeo, 53);
  const jaw = new THREE.Mesh(jawGeo, hideMat);
  jaw.position.set(0, -0.15, 0.07);
  jaw.rotation.x = 0.12;
  g.add(jaw);

  const browGeo = new THREE.BoxGeometry(0.31, 0.06, 0.1);
  shadeHide(browGeo, 55);
  const brow = new THREE.Mesh(browGeo, hideMat);
  brow.position.set(0, 0.07, 0.17);
  brow.rotation.x = 0.2;
  g.add(brow);

  // 双角：向后上方撇开，剪影上一眼能认出不是木头人
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 5), boneMat);
    horn.position.set(side * 0.14, 0.18, -0.02);
    horn.rotation.set(-0.45, 0, side * 0.55);
    g.add(horn);
    // 牙：下颌两侧露两枚
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 4), boneMat);
    tooth.position.set(side * 0.09, -0.11, 0.16);
    tooth.rotation.x = Math.PI;
    g.add(tooth);
  }

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeMat);
    eye.position.set(side * 0.1, 0.0, 0.19);
    g.add(eye);
  }
  return g;
}

// 敌人模型：驼背躯干 + 四肢 + 带角头颅，四肢挂在各自关节上供行走动画驱动
function buildMesh() {
  const hideMat = new THREE.MeshStandardMaterial({
    vertexColors: true, color: TINT_NORMAL, roughness: 0.92, metalness: 0, flatShading: true,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x9a927f, roughness: 0.82, metalness: 0, flatShading: true,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x220000, emissive: 0xff2010, emissiveIntensity: 2.0, roughness: 0.5,
  });

  const root = new THREE.Group();

  // 躯干：收腰、上背宽的驼背轮廓，整体前倾
  const torso = new THREE.Group();
  torso.position.y = 0.72;
  torso.rotation.x = 0.14;
  const torsoGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.001, 0), new THREE.Vector2(0.23, 0.02),
    new THREE.Vector2(0.26, 0.16), new THREE.Vector2(0.30, 0.32),
    new THREE.Vector2(0.33, 0.46), new THREE.Vector2(0.30, 0.56),
    new THREE.Vector2(0.001, 0.64),
  ], 9);
  shadeHide(torsoGeo, 3);
  torso.add(new THREE.Mesh(torsoGeo, hideMat));
  torso.castShadow = true;

  // 背脊上一排骨刺
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.11, 4), boneMat);
    spike.position.set(0, 0.2 + i * 0.11, -0.24 + i * 0.05);
    spike.rotation.x = -0.35;
    torso.add(spike);
  }

  root.add(torso);

  // 颈 + 头
  const neckGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.18, 6);
  shadeHide(neckGeo, 5);
  const neck = new THREE.Mesh(neckGeo, hideMat);
  neck.position.set(0, 0.7, 0.02);
  neck.rotation.x = -0.12;
  root.add(neck);

  const head = buildHead(hideMat, boneMat, eyeMat);
  head.position.set(0, 0.82, 0.04);
  head.rotation.x = 0.12;
  root.add(head);

  // 肩关节：手臂自然垂在身侧略外张
  const armL = buildArm(-1, hideMat, boneMat);
  armL.position.set(-0.33, 0.62, 0);
  armL.rotation.z = -0.12;
  const armR = buildArm(1, hideMat, boneMat);
  armR.position.set(0.33, 0.62, 0);
  armR.rotation.z = 0.12;
  root.add(armL, armR);

  // 髋关节：两腿分站，微微外八
  const legL = buildLeg(-1, hideMat);
  legL.position.set(-0.16, 0.74, 0);
  legL.rotation.z = -0.06;
  const legR = buildLeg(1, hideMat);
  legR.position.set(0.16, 0.74, 0);
  legR.rotation.z = 0.06;
  root.add(legL, legR);

  root.traverse((o) => {
    if (o.isMesh && o.material !== eyeMat) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { group: root, parts: { torso, head, armL, armR, legL, legR }, mats: { body: hideMat, head: hideMat } };
}

// 敌人 AI：黄昏/夜晚追击玩家并近身攻击，白天缓慢游荡；左键可击打，击败掉落资源。
export function createEnemies({
  scene,
  heightAt,
  player,
  survival,
  dayNight,
  onTip,
  trees,
  rocks,
  building,
  inventory,
  particles,
  onSound,
}) {
  const group = new THREE.Group();
  scene.add(group);
  const enemies = [];
  let spawnTimer = 0;

  const ray = new THREE.Raycaster();
  const box = new THREE.Box3();
  const center = new THREE.Vector2(0, 0);
  const hitPt = new THREE.Vector3();

  function spawnPosition() {
    for (let i = 0; i < 20; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 10;
      const x = THREE.MathUtils.clamp(player.x + Math.cos(ang) * dist, -52, 52);
      const z = THREE.MathUtils.clamp(player.z + Math.sin(ang) * dist, -52, 52);
      if (Math.hypot(x - player.x, z - player.z) > 14) return { x, z };
    }
    return { x: 20, z: 20 };
  }

  function spawnEnemy() {
    const { group: mesh, parts, mats } = buildMesh();
    const p = spawnPosition();
    mesh.position.set(p.x, heightAt(p.x, p.z), p.z);
    group.add(mesh);
    return {
      mesh,
      parts,
      mats,
      x: p.x,
      z: p.z,
      hp: ENEMY_HP,
      alive: true,
      radius: 0.45,
      attackCd: 0,
      flash: 0,
      trapCd: 0,
      dying: false,
      dieTimer: 0,
      wanderAngle: Math.random() * Math.PI * 2,
      wanderTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      moveAmt: 0,
      attackAnim: 0,
      lean: 0,
    };
  }

  for (let i = 0; i < 2; i++) enemies.push(spawnEnemy());

  // 补一只敌人：优先复用尸体槽位，否则新增（不超上限）
  function replenish() {
    const corpse = enemies.find((e) => !e.alive && !e.dying);
    if (corpse) {
      const p = spawnPosition();
      corpse.x = p.x;
      corpse.z = p.z;
      corpse.hp = ENEMY_HP;
      corpse.alive = true;
      corpse.dying = false;
      corpse.dieTimer = 0;
      corpse.attackCd = 0;
      corpse.flash = 0;
      corpse.mats.body.color.setHex(TINT_NORMAL);
      corpse.mats.head.color.setHex(TINT_NORMAL);
      corpse.mesh.rotation.set(0, 0, 0);
      if (!corpse.mesh.parent) group.add(corpse.mesh);
      corpse.mesh.position.set(corpse.x, heightAt(corpse.x, corpse.z), corpse.z);
    } else if (enemies.length < WAVE_TARGET) {
      enemies.push(spawnEnemy());
    }
  }

  // 走动动画：两腿交替、手臂反向摆、躯干与头轻微起伏；攻击时双臂抡起
  function animateBody(e, speedAmt, dt) {
    const p = e.parts;
    e.moveAmt += (Math.min(1, speedAmt) - e.moveAmt) * Math.min(1, dt * 8);
    e.walkPhase += dt * speedAmt * 6.4;
    e.attackAnim = Math.max(0, e.attackAnim - dt * 3.2);

    const amp = e.moveAmt;
    const s1 = Math.sin(e.walkPhase);
    const swing = Math.sin((1 - e.attackAnim) * Math.PI) * (e.attackAnim > 0 ? 1 : 0);

    p.legL.rotation.x = s1 * 0.62 * amp;
    p.legR.rotation.x = -s1 * 0.62 * amp;
    // 手臂：走路时反向摆，攻击时向前抡
    p.armL.rotation.x = -s1 * 0.4 * amp - swing * 1.5;
    p.armR.rotation.x = s1 * 0.4 * amp - swing * 1.5;
    p.armL.rotation.z = -0.12 - swing * 0.2;
    p.armR.rotation.z = 0.12 + swing * 0.2;

    // 躯干：步子上下起伏 + 追击时前倾
    p.torso.position.y = 0.72 + Math.abs(Math.cos(e.walkPhase)) * 0.022 * amp - swing * 0.04;
    p.torso.rotation.x = 0.14 + 0.2 * amp + swing * 0.25;
    p.head.rotation.x = 0.12 + Math.sin(e.walkPhase * 2) * 0.05 * amp - swing * 0.15;

    // 脚步落地时留一点身体侧倾
    e.mesh.rotation.z = s1 * 0.045 * amp;
  }

  // 避障：树 / 岩石圆形推挤，墙板 AABB 推挤
  function resolveObstacles(e) {
    for (const t of trees.trees) {
      if (!t.alive) continue;
      const dx = e.x - t.x;
      const dz = e.z - t.z;
      const d = Math.hypot(dx, dz);
      const min = e.radius + t.radius;
      if (d < min && d > 1e-4) {
        e.x = t.x + (dx / d) * min;
        e.z = t.z + (dz / d) * min;
      }
    }

    for (const r of rocks.rocks) {
      if (!r.alive) continue;
      const dx = e.x - r.x;
      const dz = e.z - r.z;
      const d = Math.hypot(dx, dz);
      const min = e.radius + r.radius;
      if (d < min && d > 1e-4) {
        e.x = r.x + (dx / d) * min;
        e.z = r.z + (dz / d) * min;
      }
    }

    for (const c of building.getColliders()) {
      const [w, , th] = c.size;
      const rotated = Math.abs(Math.sin(c.rot)) > 0.5;
      const hw = (rotated ? th : w) / 2;
      const hd = (rotated ? w : th) / 2;
      const dx = e.x - c.x;
      const dz = e.z - c.z;
      const cx = THREE.MathUtils.clamp(dx, -hw, hw);
      const cz = THREE.MathUtils.clamp(dz, -hd, hd);
      const px = dx - cx;
      const pz = dz - cz;
      const d = Math.hypot(px, pz);
      if (d >= e.radius) continue;

      if (d > 1e-4) {
        e.x = c.x + cx + (px / d) * e.radius;
        e.z = c.z + cz + (pz / d) * e.radius;
      } else {
        const pushLeft = dx + hw;
        const pushRight = hw - dx;
        const pushDown = dz + hd;
        const pushUp = hd - dz;
        const m = Math.min(pushLeft, pushRight, pushDown, pushUp);
        if (m === pushLeft) e.x = c.x - hw - e.radius;
        else if (m === pushRight) e.x = c.x + hw + e.radius;
        else if (m === pushDown) e.z = c.z - hd - e.radius;
        else e.z = c.z + hd + e.radius;
      }
    }
  }

  // 击败敌人：进入倒地动画，短暂延迟后移除模型并掉落资源
  function killEnemy(e) {
    e.alive = false;
    e.dying = true;
    e.dieTimer = 0;
    const p = e.mesh.position.clone();
    p.y += 0.9;
    particles.burst(p, { color: 0xb02a2a, count: 14, size: 0.05, speed: 2.0, gravity: 8, life: 0.6 });
    inventory.add('wood', 1);
    inventory.add('stone', 1);
    if (onSound) onSound('pickup');
    onTip('击败了敌人：木材 +1，石头 +1');
  }

  // 尖刺陷阱：踏入范围按周期掉血
  function checkTraps(e, dt) {
    e.trapCd = Math.max(0, e.trapCd - dt);
    for (const t of building.getTraps()) {
      const [w, , d] = t.size;
      if (Math.abs(e.x - t.x) <= w / 2 && Math.abs(e.z - t.z) <= d / 2) {
        if (e.trapCd <= 0) {
          e.trapCd = 0.5;
          e.hp -= 1;
          e.flash = FLASH_TIME;
          if (e.hp <= 0) killEnemy(e);
        }
        return;
      }
    }
  }

  function update(dt) {
    // 玩家已死亡：敌人停手
    if (survival.state.health <= 0) return;

    const phase = dayNight.getPhase().key;
    const hostile = phase === 'night' || phase === 'dusk';

    for (const e of enemies) {
      // 倒地动画：侧身倒下并轻微下沉，结束后移除模型等待复用
      if (e.dying) {
        e.dieTimer += dt;
        const t = Math.min(e.dieTimer / 0.6, 1);
        e.mesh.rotation.z = t * 1.3;
        e.mesh.position.y = heightAt(e.x, e.z) - t * 0.15;
        if (e.dieTimer >= 0.6) {
          group.remove(e.mesh);
          e.dying = false;
        }
        continue;
      }
      if (!e.alive) continue;

      // 受击闪红倒计时，结束后恢复原色
      if (e.flash > 0) {
        e.flash -= dt;
        const on = e.flash > 0;
        e.mats.body.color.setHex(on ? TINT_HIT : TINT_NORMAL);
        e.mats.head.color.setHex(on ? TINT_HIT : TINT_NORMAL);
      }

      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const dist = Math.hypot(dx, dz);
      let speedAmt = 0;

      if (hostile && dist < CHASE_RANGE) {
        // 追击玩家
        const dirX = dx / (dist || 1);
        const dirZ = dz / (dist || 1);
        e.mesh.rotation.y = Math.atan2(dirX, dirZ);

        e.attackCd -= dt;
        if (dist <= ATTACK_RANGE) {
          // 近身攻击玩家
          if (e.attackCd <= 0) {
            e.attackCd = ATTACK_COOLDOWN;
            e.attackAnim = 1;
            survival.damage(ATTACK_DAMAGE);
            onTip('被敌人攻击！');
          }
        } else {
          // 贴在墙/门上：停下拆构件，冷却到点砸一下
          const blocked = building.damageNearby(e.x, e.z, STRUCTURE_RANGE, 0);
          if (blocked) {
            if (e.attackCd <= 0) {
              e.attackCd = ATTACK_COOLDOWN;
              e.attackAnim = 1;
              building.damageNearby(e.x, e.z, STRUCTURE_RANGE, STRUCTURE_DAMAGE);
            }
          } else {
            e.x += dirX * CHASE_SPEED * dt;
            e.z += dirZ * CHASE_SPEED * dt;
            speedAmt = 1;
          }
        }
      } else {
        // 白天缓慢游荡
        e.wanderTimer -= dt;
        if (e.wanderTimer <= 0) {
          e.wanderTimer = 2 + Math.random() * 3;
          e.wanderAngle = Math.random() * Math.PI * 2;
        }
        e.x += Math.sin(e.wanderAngle) * WANDER_SPEED * dt;
        e.z += Math.cos(e.wanderAngle) * WANDER_SPEED * dt;
        e.mesh.rotation.y = e.wanderAngle;
        e.attackCd = Math.max(0, e.attackCd - dt);
        speedAmt = 0.25;
      }

      e.x = THREE.MathUtils.clamp(e.x, -52, 52);
      e.z = THREE.MathUtils.clamp(e.z, -52, 52);
      resolveObstacles(e);
      e.mesh.position.set(e.x, heightAt(e.x, e.z), e.z);
      animateBody(e, speedAmt, dt);
      checkTraps(e, dt);
    }

    // 波次补充：敌对阶段存活不足上限，按间隔补一只；白天不刷
    const aliveCount = enemies.filter((e) => e.alive).length;
    if (hostile && aliveCount < WAVE_TARGET) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = WAVE_INTERVAL;
        replenish();
      }
    } else {
      spawnTimer = 0;
    }
  }

  function tryHit(camera, item) {
    ray.setFromCamera(center, camera);
    ray.far = REACH;
    const dmg = DAMAGE_BY_TOOL[item?.id] ?? 1;
    for (const e of enemies) {
      if (!e.alive) continue;
      box.setFromObject(e.mesh);
      // 几何求交不读取 ray.far，取交点后显式校验近身距离
      if (!ray.ray.intersectBox(box, hitPt)) continue;
      if (hitPt.distanceToSquared(ray.ray.origin) > REACH2) continue;
      e.hp -= dmg;
      e.flash = FLASH_TIME;
      const p = e.mesh.position.clone();
      p.y += 0.9;
      particles.burst(p, { color: 0xb02a2a, count: 6, size: 0.04, speed: 1.6, gravity: 8, life: 0.45 });
      // 受击后退半步（沿敌人→玩家反方向）
      const kx = e.x - player.x;
      const kz = e.z - player.z;
      const kd = Math.hypot(kx, kz) || 1;
      e.x += (kx / kd) * KNOCKBACK;
      e.z += (kz / kd) * KNOCKBACK;
      if (e.hp <= 0) killEnemy(e);
      else {
        if (onSound) onSound('chop');
        onTip(`敌人受击（-${dmg}），剩余 ${e.hp}`);
      }
      return true;
    }
    return false;
  }

  // 重生时把敌人全部重置到远处、回满血量
  function reset() {
    spawnTimer = 0;
    for (const e of enemies) {
      const p = spawnPosition();
      e.x = p.x;
      e.z = p.z;
      e.hp = ENEMY_HP;
      e.alive = true;
      e.attackCd = 0;
      e.flash = 0;
      e.trapCd = 0;
      e.dying = false;
      e.dieTimer = 0;
      e.attackAnim = 0;
      e.moveAmt = 0;
      e.mats.body.color.setHex(TINT_NORMAL);
      e.mats.head.color.setHex(TINT_NORMAL);
      e.mesh.rotation.set(0, 0, 0);
      if (!e.mesh.parent) group.add(e.mesh);
      e.mesh.position.set(e.x, heightAt(e.x, e.z), e.z);
    }
  }

  return { update, tryHit, reset, enemies };
}
