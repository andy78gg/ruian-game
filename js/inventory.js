// 背包：4 排 × 9 格库存 + 9 格快捷栏，MC 式「光标持有堆」交互：
// 左键整堆拿起/放下，右键分半/只放一个，Shift+左键在两区之间快速转移，双击收同类，
// 数字键 1-9 把手上这堆放进快捷栏对应格；关闭面板时手上的物品自动归位。
// 木材/石头总数不再单独记账，而是每次由槽位反算，HUD 与格子永远一致。
import { ICONS } from './icons.js?v=38';
import { ITEM_META } from './items.js?v=38';

// 单格最大堆叠：资源、食物、材料都能堆；工具也能放进同一格，只是数量通常为 1
const MAX_STACK = 64;
const STASH_COLS = 9;
const STASH_ROWS = 4;
const STASH_TOTAL = STASH_COLS * STASH_ROWS;

export function createInventory({ hotbar } = {}) {
  const state = { wood: 0, stone: 0 };
  const elWood = document.getElementById('wood-count');
  const elStone = document.getElementById('stone-count');
  const panel = document.getElementById('inventory-panel');
  const itemGrid = document.getElementById('inv-items');
  const hotGrid = document.getElementById('inv-hotbar');
  const recipeList = document.getElementById('inv-recipes');
  const paneBag = document.getElementById('pane-bag');
  const paneCraft = document.getElementById('pane-craft');
  let open = false;

  // 背包库存：定长 36 格，每格为物品对象或 null
  const stash = new Array(STASH_TOTAL).fill(null);

  // 采集资源的本地元数据（不在物品定义表内）
  const RESOURCE_META = {
    wood: { id: 'wood', name: '木材', icon: '🪵', model: 'resource', stackable: true },
    stone: { id: 'stone', name: '石头', icon: '🪨', model: 'resource', stackable: true },
  };

  function metaOf(id) {
    return RESOURCE_META[id] || ITEM_META[id] || { id, name: id, icon: id, model: 'resource', stackable: true };
  }

  function makeItem(id, count) {
    const meta = metaOf(id);
    return {
      id: meta.id,
      name: meta.name,
      icon: meta.icon,
      model: meta.model,
      count,
      stackable: !!meta.stackable,
    };
  }

  // ---------- 配方 ----------
  const RECIPES = [
    // —— 随身合成 ——
    { out: 'club', station: 'hand', cost: { wood: 2 } },
    { out: 'knife', station: 'hand', cost: { wood: 1, stone: 1 } },
    { out: 'spear', station: 'hand', cost: { wood: 2 } },
    { out: 'stoneSpear', station: 'hand', cost: { wood: 1, stone: 3 } },
    { out: 'axe', station: 'hand', cost: { wood: 1, stone: 2 } },
    { out: 'stoneAxe', station: 'hand', cost: { wood: 2, stone: 1 } },
    { out: 'pickaxe', station: 'hand', cost: { wood: 1, stone: 2 } },
    { out: 'sickle', station: 'hand', cost: { wood: 1, stone: 2 } },
    { out: 'hammer', station: 'hand', cost: { wood: 2, stone: 3 } },
    { out: 'shield', station: 'hand', cost: { wood: 3, stone: 1 } },
    { out: 'torch', station: 'hand', cost: { wood: 2, stone: 1 } },
    { out: 'workbench', station: 'hand', cost: { wood: 4 } },
    // —— 工作台合成 ——
    { out: 'machete', station: 'workbench', cost: { wood: 2, stone: 3 } },
    { out: 'sledge', station: 'workbench', cost: { wood: 3, stone: 6 } },
    { out: 'lantern', station: 'workbench', cost: { wood: 3, stone: 2 } },
    { out: 'sword', station: 'workbench', cost: { wood: 2, stone: 4 } },
    { out: 'steelAxe', station: 'workbench', cost: { wood: 2, stone: 4 } },
    { out: 'steelPick', station: 'workbench', cost: { wood: 2, stone: 4 } },
    { out: 'steelSpear', station: 'workbench', cost: { wood: 2, stone: 5 } },
    { out: 'bed', station: 'workbench', cost: { wood: 3, stone: 2 } },
    { out: 'chest', station: 'workbench', cost: { wood: 5 } },
  ];

  // ---------- 槽位统一读写 ----------
  function areaSize(area) {
    return area === 'hotbar' ? (hotbar ? hotbar.size : 0) : STASH_TOTAL;
  }

  function readSlot(area, i) {
    return area === 'hotbar' ? hotbar.getItem(i) : stash[i];
  }

  function writeSlot(area, i, item) {
    if (area === 'hotbar') hotbar.setItem(i, item);
    else stash[i] = item;
  }

  const AREAS = ['stash', 'hotbar'];

  // 某种物品在背包 + 快捷栏里的总数量
  function countAll(id) {
    let n = 0;
    for (const a of AREAS) {
      const size = areaSize(a);
      for (let i = 0; i < size; i++) {
        const it = readSlot(a, i);
        if (it && it.id === id) n += it.count;
      }
    }
    return n;
  }

  // 往指定区里塞物品：先并入同类未满堆，再找空格；返回没塞下的数量
  function insertInto(area, item) {
    let left = item.count;
    const size = areaSize(area);
    if (item.stackable) {
      for (let i = 0; i < size && left > 0; i++) {
        const s = readSlot(area, i);
        if (!s || s.id !== item.id || s.count >= MAX_STACK) continue;
        const move = Math.min(MAX_STACK - s.count, left);
        s.count += move;
        left -= move;
      }
    }
    for (let i = 0; i < size && left > 0; i++) {
      if (readSlot(area, i)) continue;
      const n = Math.min(left, MAX_STACK);
      writeSlot(area, i, { ...item, count: n });
      left -= n;
    }
    return left;
  }

  // 从所有槽位扣除某种物品（先背包后快捷栏、从后往前，避免动到前面的常用格）
  function removeCount(id, need) {
    let left = need;
    for (const a of AREAS) {
      for (let i = areaSize(a) - 1; i >= 0 && left > 0; i--) {
        const s = readSlot(a, i);
        if (!s || s.id !== id) continue;
        const take = Math.min(s.count, left);
        s.count -= take;
        left -= take;
        if (s.count <= 0) writeSlot(a, i, null);
      }
    }
    return left;
  }

  // ---------- 界面骨架（顶部状态条、底部操作说明、光标堆、悬浮提示） ----------
  const barEl = document.createElement('div');
  barEl.className = 'inv-bar';
  barEl.innerHTML = `<span class="inv-stat" id="inv-stat"></span><button class="inv-btn" id="inv-sort" type="button">整理</button>`;
  paneBag.prepend(barEl);
  const statEl = barEl.querySelector('#inv-stat');
  const sortBtn = barEl.querySelector('#inv-sort');

  const noteEl = document.createElement('div');
  noteEl.className = 'inv-hintbar';
  noteEl.textContent = '左键拿起整堆 · 右键分半 / 只放一个 · Shift+左键 快速转移 · 双击 收同类 · 数字键 1-9 放快捷栏 · 关闭时手上的物品自动归位';
  paneBag.appendChild(noteEl);

  const cursorEl = document.createElement('div');
  cursorEl.className = 'cursor-stack';
  document.body.appendChild(cursorEl);

  const tipEl = document.createElement('div');
  tipEl.className = 'inv-tooltip';
  document.body.appendChild(tipEl);

  // ---------- 渲染 ----------
  function slotHtml(area, index, item, opts = {}) {
    const cls = ['mc-slot'];
    if (opts.small) cls.push('sm');
    if (opts.active) cls.push('active');
    if (!item) cls.push('empty');
    if (opts.picked) cls.push('picked');
    const art = item ? ICONS[item.id] || item.icon : '';
    const countHtml = item && item.count > 1 ? `<span class="mc-count">${item.count}</span>` : '';
    const data = `data-area="${area}" data-index="${index}"`;
    return `<div class="${cls.join(' ')}" ${data}><span class="mc-icon">${art}</span>${countHtml}</div>`;
  }

  function displaySlot(id, name, count, opts = {}) {
    const cls = ['mc-slot'];
    if (opts.small) cls.push('sm');
    if (opts.short) cls.push('short');
    const art = ICONS[id] || name;
    const countHtml = count != null ? `<span class="mc-count${opts.short ? ' mc-need' : ''}">${count}</span>` : '';
    return `<div class="${cls.join(' ')}" data-item="${id}"><span class="mc-icon">${art}</span>${countHtml}</div>`;
  }

  function renderItems() {
    let html = '';
    for (let i = 0; i < STASH_TOTAL; i++) html += slotHtml('stash', i, stash[i]);
    itemGrid.innerHTML = html;
  }

  function renderHotbar() {
    if (!hotbar) return;
    const sel = hotbar.state.selected;
    let html = '';
    for (let i = 0; i < hotbar.size; i++) {
      html += slotHtml('hotbar', i, hotbar.getItem(i), { active: i === sel });
    }
    hotGrid.innerHTML = html;
  }

  // 光标持有的那堆：图标 + 数量跟随指针
  function renderPick() {
    if (!pick) {
      cursorEl.style.display = 'none';
      cursorEl.innerHTML = '';
      return;
    }
    cursorEl.style.display = 'flex';
    cursorEl.innerHTML = `<span class="mc-icon">${ICONS[pick.item.id] || pick.item.icon}</span>`
      + (pick.item.count > 1 ? `<span class="mc-count">${pick.item.count}</span>` : '');
  }

  function updateStat() {
    const used = stash.filter(Boolean).length;
    statEl.textContent = `物品栏 ${used}/${STASH_TOTAL} 格 · 木材 ${state.wood} · 石头 ${state.stone}`;
  }

  function hasWorkbench() {
    return countAll('workbench') > 0;
  }

  // 一次最多能做几个（材料 + 工作台限制一起算）
  function canMake(recipe) {
    if (recipe.station === 'workbench' && !hasWorkbench()) return 0;
    let n = Infinity;
    for (const [k, v] of Object.entries(recipe.cost)) {
      n = Math.min(n, Math.floor(countAll(k) / v));
    }
    return Number.isFinite(n) ? n : 0;
  }

  function costSlots(cost) {
    return Object.entries(cost)
      .map(([k, v]) => displaySlot(k, metaOf(k).name, v, { small: true, short: countAll(k) < v }))
      .join('');
  }

  function recipeRow(r) {
    const meta = metaOf(r.out);
    const made = canMake(r);
    const locked = r.station === 'workbench' && !hasWorkbench();
    const label = locked ? '需工作台' : (r.station === 'workbench' ? '工作台合成' : '合成');
    return `
      <div class="mc-recipe${made > 0 ? '' : ' locked'}">
        <div class="mc-mats">${costSlots(r.cost)}</div>
        <div class="mc-arrow">→</div>
        ${displaySlot(r.out, meta.name, 1, { small: true, short: made < 1 })}
        <span class="mc-amount">${made > 0 ? `可做 ${made}` : '缺材料'}</span>
        <button class="mc-craft" data-out="${r.out}" ${made > 0 ? '' : 'disabled'}>${label}</button>
      </div>`;
  }

  function renderRecipes() {
    if (!recipeList) return;
    const unlocked = hasWorkbench();
    const hand = RECIPES.filter((r) => r.station !== 'workbench');
    const bench = RECIPES.filter((r) => r.station === 'workbench');
    recipeList.innerHTML = `
      <div class="mc-group">随身合成</div>
      ${hand.map(recipeRow).join('')}
      <div class="mc-group${unlocked ? '' : ' locked'}">工作台合成${unlocked ? '' : ' · 需先制作工作台'}</div>
      ${bench.map(recipeRow).join('')}
    `;
    recipeList.querySelectorAll('.mc-craft').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const r = RECIPES.find((x) => x.out === btn.dataset.out);
        if (!r) return;
        craft(r.out, e.shiftKey ? canMake(r) : 1);
      });
    });
  }

  // 资源总数由槽位反算，HUD 与格子永远一致
  function recount() {
    state.wood = countAll('wood');
    state.stone = countAll('stone');
    elWood.textContent = state.wood;
    elStone.textContent = state.stone;
  }

  // 提交一次改动：重算数量、重画面板与 HUD、同步手持物
  function commit() {
    recount();
    renderItems();
    renderHotbar();
    renderRecipes();
    renderPick();
    updateStat();
    if (hotbar) {
      hotbar.refresh();
      hotbar.select(hotbar.state.selected);   // 触发 onChange，让手持模型跟随格子内容
    }
  }

  // ---------- 光标持有堆 ----------
  let pick = null;            // { item, from: {area,index}|null }
  let lastClick = null;       // 双击检测

  function canMerge(dst) {
    return dst && pick && dst.id === pick.item.id && dst.count < MAX_STACK;
  }

  // 整堆放下：空格直接放、同类合并（受上限约束）、不同类交换
  function placeAll(area, i) {
    const dst = readSlot(area, i);
    if (!dst) {
      writeSlot(area, i, pick.item);
      pick = null;
      return;
    }
    if (canMerge(dst)) {
      const move = Math.min(MAX_STACK - dst.count, pick.item.count);
      dst.count += move;
      pick.item.count -= move;
      if (pick.item.count <= 0) pick = null;
      return;
    }
    if (pick.from && pick.from.area === area && pick.from.index === i) {
      writeSlot(area, i, pick.item);
      pick = null;
      return;
    }
    // 交换：把对面那堆放手上
    writeSlot(area, i, pick.item);
    pick = { item: dst, from: { area, index: i } };
  }

  // 只放一个：只能放进空格或同类堆
  function placeOne(area, i) {
    const dst = readSlot(area, i);
    if (!dst) {
      writeSlot(area, i, { ...pick.item, count: 1 });
    } else if (dst.id === pick.item.id && dst.count < MAX_STACK) {
      dst.count += 1;
    } else {
      return false;
    }
    pick.item.count -= 1;
    if (pick.item.count <= 0) pick = null;
    return true;
  }

  // Shift 快速转移：背包 ↔ 快捷栏
  function quickMove(area, i) {
    const it = readSlot(area, i);
    if (!it) return;
    const target = area === 'stash' ? 'hotbar' : 'stash';
    const left = insertInto(target, it);
    if (left <= 0) writeSlot(area, i, null);
    else it.count = left;
  }

  // 双击：把别处所有同类堆收到手上
  function collectSame(area, i) {
    const it = readSlot(area, i);
    if (!it) return;
    writeSlot(area, i, null);
    let total = it.count;
    for (const a of AREAS) {
      const size = areaSize(a);
      for (let k = 0; k < size; k++) {
        const s = readSlot(a, k);
        if (!s || s.id !== it.id) continue;
        total += s.count;
        writeSlot(a, k, null);
      }
    }
    pick = { item: { ...it, count: Math.min(total, MAX_STACK) }, from: null };
    let left = total - pick.item.count;
    if (left > 0) {
      left = insertInto('stash', { ...it, count: left });
      if (left > 0) insertInto('hotbar', { ...it, count: left });
    }
  }

  // 手上的东西放回去：优先原格，其次背包，最后快捷栏
  function returnPick() {
    if (!pick) return;
    const item = pick.item;
    if (pick.from) {
      const src = readSlot(pick.from.area, pick.from.index);
      if (!src) {
        writeSlot(pick.from.area, pick.from.index, item);
        pick = null;
        return;
      }
    }
    let left = insertInto('stash', item);
    if (left > 0) left = insertInto('hotbar', { ...item, count: left });
    pick = null;
  }

  // ---------- 指针交互 ----------
  panel.addEventListener('mousedown', (e) => {
    if (!open) return;
    const slotEl = e.target.closest('.mc-slot[data-area]');
    if (!slotEl) return;
    e.preventDefault();
    const area = slotEl.dataset.area;
    const index = Number(slotEl.dataset.index);
    const item = readSlot(area, index);

    if (e.button === 0) {
      if (pick) {
        placeAll(area, index);
        lastClick = null;
      } else if (e.shiftKey) {
        if (item) quickMove(area, index);
        lastClick = null;
      } else if (item) {
        const now = performance.now();
        if (lastClick && now - lastClick.t < 320 && lastClick.area === area && lastClick.index === index) {
          collectSame(area, index);
          lastClick = null;
        } else {
          pick = { item, from: { area, index } };
          writeSlot(area, index, null);
          lastClick = { area, index, t: now };
        }
      } else {
        lastClick = null;
      }
      commit();
    } else if (e.button === 2) {
      if (pick) {
        if (!placeOne(area, index)) showToast('这里放不下，换个空位或同类');
      } else if (item) {
        const half = Math.ceil(item.count / 2);
        const rest = item.count - half;
        pick = { item: { ...item, count: half }, from: { area, index } };
        if (rest > 0) item.count = rest;
        else writeSlot(area, index, null);
      }
      commit();
    }
  });

  panel.addEventListener('contextmenu', (e) => e.preventDefault());

  // 点面板外：把手上的东西放回背包
  document.addEventListener('mousedown', (e) => {
    if (!open || !pick) return;
    if (panel.contains(e.target)) return;
    returnPick();
    commit();
    hideTip();
  });

  // 跟随光标 + 悬停提示
  function showTip(slotEl, e) {
    const area = slotEl.dataset.area;
    const index = Number(slotEl.dataset.index);
    const item = readSlot(area, index);
    if (!item) {
      hideTip();
      return;
    }
    const where = area === 'hotbar' ? `快捷栏 ${index + 1}` : '物品栏';
    const hint = pick
      ? '左键放下 · 右键只放一个'
      : `左键拿起${item.count > 1 ? '整堆' : ''} · 右键分半 · Shift 快速转移`;
    tipEl.innerHTML = `<div class="tt-name">${item.name} × ${item.count}</div>`
      + `<div class="tt-sub">${where} · ${hint}</div>`;
    tipEl.style.display = 'block';
    const w = 210;
    const x = Math.min(e.clientX + 14, innerWidth - w - 10);
    const y = Math.max(10, e.clientY - 52);
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${y}px`;
  }

  function hideTip() {
    tipEl.style.display = 'none';
    panel.querySelectorAll('.mc-slot.over').forEach((s) => s.classList.remove('over'));
  }

  // 借用采集提示那一行做轻提示
  function showToast(text) {
    const t = document.getElementById('gather-tip');
    if (!t) return;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(showToast._id);
    showToast._id = setTimeout(() => t.classList.remove('show'), 1200);
  }

  document.addEventListener('mousemove', (e) => {
    if (!open) return;
    if (pick) {
      cursorEl.style.left = `${e.clientX}px`;
      cursorEl.style.top = `${e.clientY}px`;
    }
    const slotEl = e.target && e.target.closest ? e.target.closest('.mc-slot[data-area]') : null;
    if (slotEl) {
      panel.querySelectorAll('.mc-slot.over').forEach((s) => { if (s !== slotEl) s.classList.remove('over'); });
      slotEl.classList.add('over');
      showTip(slotEl, e);
    } else {
      hideTip();
    }
  });

  // 数字键 1-9：把手上的这堆放进快捷栏对应格
  addEventListener('keydown', (e) => {
    if (!open || !pick) return;
    if (/^Digit[1-9]$/.test(e.code)) {
      e.preventDefault();
      placeAll('hotbar', Number(e.code.slice(5)) - 1);
      commit();
    }
  });

  // ---------- 整理 ----------
  sortBtn.addEventListener('click', () => {
    if (pick) returnPick();
    // 先按 id 合并成尽量满的堆，再按「工具 → 食物 → 资源」排序
    const merged = [];
    for (const it of stash) {
      if (!it) continue;
      let left = it.count;
      for (const m of merged) {
        if (left <= 0) break;
        if (m.id !== it.id || m.count >= MAX_STACK) continue;
        const move = Math.min(MAX_STACK - m.count, left);
        m.count += move;
        left -= move;
      }
      while (left > 0) {
        const n = Math.min(left, MAX_STACK);
        merged.push({ ...it, count: n });
        left -= n;
      }
    }
    const rank = (it) => {
      if (it.id === 'wood' || it.id === 'stone') return 2;
      if (it.model === 'food' || it.model === 'berry') return 1;
      return 0;
    };
    merged.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name) || b.count - a.count);
    for (let i = 0; i < STASH_TOTAL; i++) stash[i] = merged[i] || null;
    commit();
  });

  // ---------- 合成 ----------
  function craft(outId, times = 1) {
    const recipe = RECIPES.find((r) => r.out === outId);
    if (!recipe) return;
    const max = canMake(recipe);
    if (max < 1) return;
    const n = Math.min(times, max);
    for (const [k, v] of Object.entries(recipe.cost)) removeCount(k, v * n);
    const meta = ITEM_META[outId];
    if (meta) {
      let left = insertInto('hotbar', { ...meta, count: n, stackable: !!meta.stackable });
      if (left > 0) left = insertInto('stash', { ...meta, count: left, stackable: !!meta.stackable });
      if (left > 0) showToast('背包满了，有物品没放下');
    }
    commit();
  }

  // ---------- 对外统一资源入口 ----------
  // 采集增加、建造扣费、拆除返还都走这里；负数为扣除
  function add(key, n) {
    if (!n) return;
    if (n > 0) {
      let left = insertInto('stash', makeItem(key, n));
      if (left > 0) left = insertInto('hotbar', makeItem(key, left));
      if (left > 0) showToast(`背包已满，${left} 个${metaOf(key).name}没放下`);
    } else {
      removeCount(key, -n);
    }
    commit();
  }

  // ---------- 标签页 ----------
  panel.querySelectorAll('.inv-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      panel.querySelectorAll('.inv-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const pane = tab.dataset.pane;
      paneBag.classList.toggle('active', pane === 'bag');
      paneCraft.classList.toggle('active', pane === 'craft');
      hideTip();
    });
  });

  function toggle() {
    open = !open;
    if (!open && pick) returnPick();
    panel.classList.toggle('show', open);
    hideTip();
    if (open) {
      commit();
      document.exitPointerLock();
    } else {
      cursorEl.style.display = 'none';
      commit();
    }
  }

  commit();

  return {
    state,
    add,
    toggle,
    get isOpen() { return open; },
  };
}
