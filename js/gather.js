import * as THREE from 'three';

const REACH = 2.2; // 采集距离（贴近目标才可交互）
const REACH2 = REACH * REACH; // 距离平方，避免开方
const YIELD = { wood: 2, stone: 2 };
// 工具能力表：能采什么 + 一次打掉多少耐久（树 3 血 / 石头 4 血）
const TOOLS = {
  axe: { wood: 1 },
  stoneAxe: { wood: 2 },
  machete: { wood: 2 },
  steelAxe: { wood: 3 },
  pickaxe: { stone: 1 },
  steelPick: { stone: 2 },
  sledge: { stone: 2 },   // 大锤也能砸矿，力气和石镐差不多
  sickle: { berry: 2 },   // 数值即一次割下的浆果数量
};

// 采集判定：从相机中心射线命中树/石头/浆果灌木，校验工具，累计伤害，破坏后掉落资源。
export function createGather({ camera, trees, rocks, berries, inventory, hotbar, onTip, particles, onSound }) {
  const ray = new THREE.Raycaster();
  const box = new THREE.Box3();
  const center = new THREE.Vector2(0, 0);

  function damage(target, resource, amount) {
    target.hp -= amount;
    if (target.hp <= 0) {
      target.alive = false;
      target.group.removeFromParent();
      inventory.add(resource, YIELD[resource]);
      onTip(resource === 'wood' ? `获得木材 +${YIELD.wood}` : `获得石头 +${YIELD.stone}`);
    } else {
      onTip(`${resource === 'wood' ? '树木' : '岩石'}还剩 ${target.hp} 点耐久`);
    }
  }

  function toolOf(item) {
    return item ? TOOLS[item.id] : null;
  }

  function tryHit() {
    const item = hotbar.getItem(hotbar.state.selected);
    const tool = toolOf(item);
    ray.setFromCamera(center, camera);
    ray.far = REACH;

    // 收集所有射线相交的目标，按交点到相机的距离排序，取最近的一个；
    // 避免先遍历到的树/灌木宽包围盒把更近的石头挡住。
    const hits = [];
    const pt = new THREE.Vector3();

    function consider(resource, obj) {
      if (!obj.alive) return;
      box.setFromObject(obj.group);
      if (ray.ray.intersectBox(box, pt)) {
        const d2 = pt.distanceToSquared(ray.ray.origin);
        // 几何求交不读取 ray.far，必须显式校验是否在近身距离内
        if (d2 <= REACH2) hits.push({ d: d2, resource, obj });
      }
    }

    for (const tree of trees) consider('wood', tree);
    for (const rock of rocks) consider('stone', rock);
    for (const bush of berries.bushes) consider('berry', bush);

    if (hits.length === 0) return;
    hits.sort((a, b) => a.d - b.d);
    const { resource, obj } = hits[0];

    if (resource === 'wood') {
      if (!tool || !tool.wood) {
        onTip('砍树需要斧头（斧 / 石斧 / 砍刀 / 钢斧）');
        return;
      }
      const p = obj.group.position.clone();
      p.y += 1.0;
      const power = tool.wood;
      particles.burst(p, { color: 0x9c6b3f, count: 6 + power * 3, size: 0.04, speed: 1.4, gravity: 7, life: 0.5 });
      const broke = obj.hp <= power;
      damage(obj, 'wood', power);
      if (onSound) onSound(broke ? 'pickup' : 'chop');
      return;
    }

    if (resource === 'stone') {
      if (!tool || !tool.stone) {
        onTip('挖矿需要镐（镐 / 钢镐 / 大锤）');
        return;
      }
      const p = obj.group.position.clone();
      p.y += 0.4;
      const power = tool.stone;
      particles.burst(p, { color: 0x9a9a9a, count: 6 + power * 3, size: 0.05, speed: 1.8, gravity: 9, life: 0.55 });
      const broke = obj.hp <= power;
      damage(obj, 'stone', power);
      if (onSound) onSound(broke ? 'pickup' : 'chop');
      return;
    }

    // 浆果灌木：镰刀一次割 2 颗，徒手/其他工具 1 颗
    if (obj.berries <= 0) {
      onTip('浆果还没长出来');
      return;
    }
    const amount = Math.min(obj.berries, (tool && tool.berry) ? tool.berry : 1);
    for (let i = 0; i < amount; i++) berries.pick(obj);
    const p = obj.group.position.clone();
    p.y += 0.5;
    particles.burst(p, { color: 0x4c8a3a, count: 4, size: 0.035, speed: 1.2, gravity: 6, life: 0.45 });
    particles.burst(p, { color: 0xc23b3e, count: 3 * amount, size: 0.04, speed: 1.4, gravity: 7, life: 0.5 });
    const food = hotbar.findSlot((i) => i.model === 'food' || i.model === 'berry');
    if (food) {
      food.count += amount;
      hotbar.refresh();
    }
    if (onSound) onSound('pickup');
    onTip(`采到浆果 +${amount}${tool && tool.berry ? '（镰刀一次两把）' : ''}`);
  }

  return { tryHit };
}
