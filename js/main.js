import * as THREE from 'three';
import { buildTerrain } from './terrain.js?v=27';
// v30：树干下延入土 + 板根
import { buildTrees, buildGrass } from './trees.js?v=30';
import { buildRocks } from './rocks.js?v=27';
import { buildBerries } from './berries.js?v=27';
import { buildScatter } from './scatter.js?v=27';
import { buildMountains } from './mountains.js?v=27';
import { buildWater } from './water.js?v=29';
import { buildFlowers } from './flowers.js?v=27';
import { createDayNight } from './daynight.js?v=27';
import { createSurvival } from './survival.js?v=27';
// v38：快捷栏同步引用新的物品表与图标
import { createHotbar } from './hotbar.js?v=38';
// v38：木棒/匕首/砍刀/大锤/灯笼，工具模型与动作各自独立，火把与灯笼都有照明
import { createHeld } from './held.js?v=38';
// v38：配方再扩 5 条（木棒/匕首随身，砍刀/大锤/灯笼工作台）
import { createInventory } from './inventory.js?v=38';
// v38：砍刀能砍树、大锤能碎石
import { createGather } from './gather.js?v=38';
import { createBuilding } from './building.js?v=28';
// v38：新武器伤害接入敌人伤害表
import { createEnemies } from './enemies.js?v=38';
import { createParticles } from './particles.js?v=27';
import { createAudio } from './audio.js?v=27';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------- 场景 / 相机 ----------
const EYE_HEIGHT = 1.68;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9fc8e8, 26, 155);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 600);

// 渲染像素比：最高 2 倍、最低 0.85 倍，运行中自动调节
const PR_CAP = 2;
const PR_FLOOR = 0.85;
let PR = Math.min(Math.max(devicePixelRatio, 1.25), PR_CAP);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(PR);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
scene.add(camera);

// ---------- 后处理 ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.4, 0.85);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
composer.setPixelRatio(PR);

function applyPixelRatio(p) {
  PR = THREE.MathUtils.clamp(p, PR_FLOOR, PR_CAP);
  renderer.setPixelRatio(PR);
  composer.setPixelRatio(PR);
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
}

// ---------- 光照 ----------
const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x5a6b45, 0.85);
scene.add(hemi);
const ambient = new THREE.AmbientLight(0x3a4250, 0.25);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
sun.position.set(30, 45, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.camera.far = 120;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 4;
scene.add(sun);
sun.target.position.set(0, 0, 0);
scene.add(sun.target);
const sunDirWorld = new THREE.Vector3();

// ---------- 地形 / 植被 ----------
const { mesh: terrain, heightAt } = buildTerrain();
scene.add(terrain);
const trees = buildTrees(heightAt, 90);
const rocks = buildRocks(heightAt, 40);
const berries = buildBerries(heightAt, 24);
scene.add(trees.group);
scene.add(rocks.group);
scene.add(berries.group);
const grass = buildGrass(heightAt, 900);
scene.add(grass.group);
const scatter = buildScatter(heightAt);
scene.add(scatter);
scene.add(buildMountains(heightAt));
const water = buildWater(heightAt);
scene.add(water.group);
const flowers = buildFlowers(heightAt);
scene.add(flowers);

for (const grp of [grass.group, flowers, scatter, water.group, berries.group]) {
  grp.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
}

// ---------- 昼夜循环 / 生存数值 ----------
const dayNight = createDayNight({ scene, sun, hemi });
const survival = createSurvival();
let hurtTimer = 0;
survival.setOnHurt(() => { hurtTimer = 0.35; audio.play('hurt'); });

// ---------- 快捷栏 / 手持物 ----------
const hotbar = createHotbar();
const held = createHeld(camera);
hotbar.onChange = (item) => held.setItem(item);
held.setItem(hotbar.getItem(0));

// ---------- 背包 / 采集 ----------
const particles = createParticles(scene);
const audio = createAudio();
const inventory = createInventory({ hotbar });
const gather = createGather({
  camera,
  trees: trees.trees,
  rocks: rocks.rocks,
  berries,
  inventory,
  hotbar,
  onTip: showTip,
  particles,
  onSound: (n) => audio.play(n),
});
const building = createBuilding({ scene, heightAt, inventory, onTip: showTip });

// ---------- HUD ----------
const el = {
  phase: document.getElementById('phase'),
  health: document.getElementById('health-bar'),
  food: document.getElementById('food-bar'),
  stamina: document.getElementById('stamina-bar'),
  hurt: document.getElementById('hurt-overlay'),
};

let tipTimer = null;
function showTip(text) {
  const tip = document.getElementById('gather-tip');
  tip.textContent = text;
  tip.classList.add('show');
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => tip.classList.remove('show'), 1200);
}

function tryEat() {
  const item = hotbar.getItem(hotbar.state.selected);
  if (!item || (item.model !== 'food' && item.model !== 'berry')) return;
  if (item.count <= 0) {
    showTip('没有食物了');
    return;
  }
  held.triggerAction(item.model);   // 抬到嘴边、咬、嚼，和实际消耗同帧开始
  item.count -= 1;
  survival.eat();
  hotbar.refresh();
  audio.play('eat');
  showTip('进食：饱食度 +25，生命 +10');
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

function updateHUD() {
  const p = dayNight.getPhase();
  el.phase.textContent = `${p.label} · ${p.next} ${formatTime(p.remaining)}`;
  el.health.style.width = `${survival.state.health}%`;
  el.food.style.width = `${survival.state.food}%`;
  el.stamina.style.width = `${survival.state.stamina}%`;
  el.stamina.style.opacity = survival.state.stamina < 15 ? (0.55 + Math.sin(elapsed * 14) * 0.35).toFixed(2) : '1';

  const hint = document.getElementById('build-hint');
  if (building.buildMode) {
    hint.textContent = `建造：${building.partName} · Q 或滚轮切换 · 左键放置 · 右键拆除`;
    hint.classList.add('show');
  } else {
    hint.classList.remove('show');
  }
}

// ---------- 玩家 ----------
const GRAVITY = 20;
const JUMP_SPEED = 7.5;
const player = { x: 0, z: 0, y: heightAt(0, 0), yaw: 0, pitch: 0, vy: 0, onGround: true };
const vel = { x: 0, z: 0 };
camera.position.set(0, player.y + EYE_HEIGHT, 0);

// ---------- 敌人 AI ----------
const enemies = createEnemies({
  scene,
  heightAt,
  player,
  survival,
  dayNight,
  onTip: showTip,
  trees,
  rocks,
  building,
  inventory,
  particles,
  onSound: (n) => audio.play(n),
});

// ---------- 死亡 / 重生 ----------
let dead = false;
let deathTimer = 0;
const deathScreen = document.getElementById('death-screen');

// ---------- 碰撞 ----------
const PLAYER_RADIUS = 0.35;

function resolveCollisions() {
  for (const t of trees.trees) {
    if (!t.alive) continue;
    const dx = player.x - t.x;
    const dz = player.z - t.z;
    const d = Math.hypot(dx, dz);
    const min = PLAYER_RADIUS + t.radius;
    if (d < min && d > 1e-4) {
      player.x = t.x + (dx / d) * min;
      player.z = t.z + (dz / d) * min;
    }
  }

  for (const r of rocks.rocks) {
    if (!r.alive) continue;
    const dx = player.x - r.x;
    const dz = player.z - r.z;
    const d = Math.hypot(dx, dz);
    const min = PLAYER_RADIUS + r.radius;
    if (d < min && d > 1e-4) {
      player.x = r.x + (dx / d) * min;
      player.z = r.z + (dz / d) * min;
    }
  }

  for (const c of building.getColliders()) {
    const [w, , th] = c.size;
    const rotated = Math.abs(Math.sin(c.rot)) > 0.5;
    const hw = (rotated ? th : w) / 2;
    const hd = (rotated ? w : th) / 2;
    const dx = player.x - c.x;
    const dz = player.z - c.z;
    const cx = THREE.MathUtils.clamp(dx, -hw, hw);
    const cz = THREE.MathUtils.clamp(dz, -hd, hd);
    const px = dx - cx;
    const pz = dz - cz;
    const d = Math.hypot(px, pz);
    if (d >= PLAYER_RADIUS) continue;

    if (d > 1e-4) {
      player.x = c.x + cx + (px / d) * PLAYER_RADIUS;
      player.z = c.z + cz + (pz / d) * PLAYER_RADIUS;
    } else {
      const pushLeft = dx + hw;
      const pushRight = hw - dx;
      const pushDown = dz + hd;
      const pushUp = hd - dz;
      const m = Math.min(pushLeft, pushRight, pushDown, pushUp);
      if (m === pushLeft) player.x = c.x - hw - PLAYER_RADIUS;
      else if (m === pushRight) player.x = c.x + hw + PLAYER_RADIUS;
      else if (m === pushDown) player.z = c.z - hd - PLAYER_RADIUS;
      else player.z = c.z + hd + PLAYER_RADIUS;
    }
  }
}

const keys = {};

function respawn() {
  player.x = 0;
  player.z = 0;
  player.y = heightAt(0, 0);
  player.vy = 0;
  player.onGround = true;
  vel.x = 0;
  vel.z = 0;
  player.yaw = 0;
  player.pitch = 0;
  survival.respawn();
  enemies.reset();
  deathScreen.classList.remove('show');
  dead = false;
}
addEventListener('keydown', (e) => {
  audio.ensure();
  if (e.code === 'KeyE') {
    inventory.toggle();
    return;
  }
  if (inventory.isOpen) return;
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    if (n >= 1 && n <= hotbar.size) hotbar.select(n - 1);
  }
  if (e.code === 'KeyB') building.toggle();
  if (e.code === 'KeyQ') building.cycle(-1);
  if (e.code === 'KeyF') tryEat();
});
addEventListener('keyup', (e) => (keys[e.code] = false));

addEventListener('wheel', (e) => {
  if (building.buildMode) building.cycle(e.deltaY > 0 ? 1 : -1);
});

const canvas = renderer.domElement;
let locked = false;
canvas.addEventListener('click', () => { audio.ensure(); canvas.requestPointerLock(); });
canvas.addEventListener('mousedown', (e) => {
  if (!locked) return;
  const item = hotbar.getItem(hotbar.state.selected);
  const edible = item && (item.model === 'food' || item.model === 'berry');
  if (e.button === 0) {
    // 手里拿着食物时左键也是吃，免得非要记得右键
    if (edible && !building.buildMode) { tryEat(); return; }
    held.triggerAction(item ? item.model : null);
    audio.play('swing');
    if (building.buildMode) building.place(player);
    else if (!enemies.tryHit(camera, item)) gather.tryHit();
  } else if (e.button === 2) {
    if (building.buildMode) building.removeAt(camera);
    else tryEat();
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
});

addEventListener('mousemove', (e) => {
  if (!locked) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = THREE.MathUtils.clamp(player.pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
});

// ---------- 主循环 ----------
const clock = new THREE.Clock();
let elapsed = 0;
let splashTimer = 0;
let stepDist = 0;
let bobPhase = 0;
let bobAmp = 0;
let landDip = 0;
let breathTimer = 0;

// ---------- 自适应画质 ----------
let frameAcc = 0;
let frameCnt = 0;
let qualityCool = 0;
let shadowStepped = false;
function adaptQuality(rawDt) {
  frameAcc += rawDt;
  frameCnt++;
  qualityCool = Math.max(0, qualityCool - rawDt);
  if (frameCnt < 48) return;
  const avg = frameAcc / frameCnt;
  frameAcc = 0;
  frameCnt = 0;
  if (qualityCool > 0) return;

  if (avg > 0.028) {
    if (PR > PR_FLOOR + 0.01) {
      applyPixelRatio(PR - 0.25);
      qualityCool = 1.2;
    } else if (!shadowStepped) {
      shadowStepped = true;
      sun.shadow.mapSize.set(1024, 1024);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      qualityCool = 1.2;
    }
  } else if (avg < 0.0125 && PR < PR_CAP - 0.01) {
    applyPixelRatio(PR + 0.25);
    qualityCool = 2.0;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  elapsed += dt;
  let moving = false;
  let running = false;

  dayNight.update(dt);
  const phaseKey = dayNight.getPhase().key;
  audio.setNight(phaseKey === 'night' || phaseKey === 'dusk');

  sunDirWorld.copy(dayNight.getSunDir()).multiplyScalar(58);
  sun.position.set(player.x + sunDirWorld.x, Math.max(6, sunDirWorld.y), player.z + sunDirWorld.z);
  sun.target.position.set(player.x, 0, player.z);
  sun.target.updateMatrixWorld();

  hurtTimer = Math.max(0, hurtTimer - dt);
  el.hurt.style.opacity = hurtTimer > 0 ? (hurtTimer / 0.35) * 0.55 : 0;
  building.update(player);
  building.updateFlames();
  berries.update(dt);
  enemies.update(dt);
  particles.update(dt);
  grass.update(elapsed);
  water.update(elapsed);

  if (!dead) {
    const invOpen = inventory.isOpen;
    const inWater = water.isInWater(player.x, player.z);
    const canSprint = survival.state.stamina > 1;
    running = !invOpen && (keys['ShiftLeft'] || keys['ShiftRight']) && canSprint;
    const speed = (running ? 9 : 5) * (inWater ? 0.6 : 1);
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(-forward.z, 0, forward.x);
    const move = new THREE.Vector3();

    if (!invOpen) {
      if (keys['KeyW']) move.add(forward);
      if (keys['KeyS']) move.sub(forward);
      if (keys['KeyD']) move.add(right);
      if (keys['KeyA']) move.sub(right);
    }

    const hasInput = move.lengthSq() > 0;
    if (hasInput) move.normalize();

    const smoothing = 1 - Math.exp(-(hasInput ? 9 : 13) * dt);
    vel.x += (move.x * speed - vel.x) * smoothing;
    vel.z += (move.z * speed - vel.z) * smoothing;
    const velLen = Math.hypot(vel.x, vel.z);
    moving = velLen > 0.35;

    if (velLen > 0.01) {
      player.x += vel.x * dt;
      player.z += vel.z * dt;
      player.x = THREE.MathUtils.clamp(player.x, -55, 55);
      player.z = THREE.MathUtils.clamp(player.z, -55, 55);

      if (inWater) {
        splashTimer -= dt;
        if (splashTimer <= 0) {
          splashTimer = 0.28;
          const p = new THREE.Vector3(player.x, player.y + 0.1, player.z);
          particles.burst(p, { color: 0xbfe3ef, count: 5, size: 0.035, speed: 1.2, gravity: 6, life: 0.4 });
          audio.play('splash');
        }
      } else {
        splashTimer = 0;
      }

      if (player.onGround) {
        stepDist += velLen * dt;
        const stride = running ? 2.6 : 1.8;
        if (stepDist >= stride) {
          stepDist = 0;
          audio.play('footstep');
        }
      }
    } else {
      splashTimer = 0;
    }

    resolveCollisions();

    if (keys['Space'] && player.onGround) {
      player.vy = JUMP_SPEED;
      player.onGround = false;
      survival.spend(6);
    }
    player.vy -= GRAVITY * dt;
    player.y += player.vy * dt;

    const groundY = heightAt(player.x, player.z);
    if (player.y <= groundY) {
      if (!player.onGround && player.vy < -4) {
        landDip = Math.min(0.16, -player.vy * 0.014);
        audio.play('land');
      }
      player.y = groundY;
      player.vy = 0;
      player.onGround = true;
    }
  }

  survival.update(dt, { sprinting: running && moving });

  if (survival.state.health <= 0 && !dead) {
    dead = true;
    deathTimer = 0;
    deathScreen.classList.add('show');
    document.exitPointerLock();
  }
  if (dead) {
    deathTimer += dt;
    if (deathTimer >= 2.5) respawn();
  }

  held.update(dt, moving, running);

  breathTimer -= dt;
  if (survival.state.stamina < 30 && breathTimer <= 0) {
    breathTimer = 1.0 + survival.state.stamina * 0.012;
    audio.play('breath');
  }

  if (moving && !dead) bobPhase += dt * (running ? 11.5 : 7.6);
  const bobTarget = moving && !dead ? (running ? 0.058 : 0.034) : 0;
  bobAmp += (bobTarget - bobAmp) * Math.min(1, dt * 7);
  const bobY = Math.sin(bobPhase * 2) * bobAmp + Math.sin(elapsed * 1.5) * 0.006;
  const bobX = Math.cos(bobPhase) * bobAmp * 0.75;
  landDip *= Math.exp(-dt * 9);
  camera.position.set(
    player.x + Math.cos(player.yaw) * bobX,
    player.y + EYE_HEIGHT + bobY - landDip,
    player.z - Math.sin(player.yaw) * bobX
  );
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  camera.rotation.z = bobX * 0.5;

  const targetFov = running ? 77 : 72;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
  }

  updateHUD();
  composer.render();
  adaptQuality(rawDt);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(PR);
  renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(PR);
  composer.setSize(innerWidth, innerHeight);
});
