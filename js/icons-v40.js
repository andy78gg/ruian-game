// 物品图标 v40：内联 SVG，32×32 网格，统一左上光源 + 深色轮廓 + 亮/中/暗三色阶。
// 长柄工具全部斜置（约 45°），短刃类小角度倾斜，和手持模型朝向一致。
// 色板：木 亮#b9814f 中#8a5a33 暗#5e3c20 线#3a2413 ｜ 石 亮#b0b0b0 中#8d8d8d 暗#666 线#3d3d3d
// 钢 亮#f2f6f9 中#c6cfd7 暗#8b959e 线#39414a ｜ 植物 #5cae4a/#3f8a34 ｜ 玉米 #ffd766/#e8b339 ｜ 浆果 #e0575a/#b8302f
const wrap = (inner) =>
  `<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" fill="none" aria-hidden="true">${inner}</svg>`;

const handle = (x1, y1, x2, y2, dark = '#3a2413', mid = '#8a5a33', lite = '#b9814f') => `
  <path d="M${x1} ${y1} L${x2} ${y2}" stroke="${dark}" stroke-width="5.2" stroke-linecap="round"/>
  <path d="M${x1} ${y1} L${x2} ${y2}" stroke="${mid}" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M${x1} ${y1} L${x2} ${y2}" stroke="${lite}" stroke-width="1" stroke-linecap="round" opacity=".8" transform="translate(-.6 .5)"/>`;

export const ICONS = {
  /* 木材：两根原木叠放，端面带年轮 */
  wood: wrap(`
    <g stroke="#3a2413" stroke-width="1.3" stroke-linejoin="round">
      <rect x="2.6" y="17" width="20" height="9.6" rx="4.8" fill="#8a5a33"/>
      <ellipse cx="22.6" cy="21.8" rx="3.7" ry="4.8" fill="#c98d5a"/>
      <rect x="7.8" y="5.8" width="16.6" height="8.2" rx="4.1" fill="#a9713f"/>
      <ellipse cx="24.4" cy="9.9" rx="3.2" ry="4.1" fill="#dda56f"/>
    </g>
    <path d="M5.4 19.8 H14.8" stroke="#b9814f" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M10.6 8.4 H17.8" stroke="#c8905c" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="22.6" cy="21.8" rx="1.9" ry="2.7" stroke="#8a5a33" stroke-width="1.1"/>
    <ellipse cx="24.4" cy="9.9" rx="1.5" ry="2.2" stroke="#8a5a33" stroke-width="1"/>`),

  /* 石头：三面石块 + 碎石子 */
  stone: wrap(`
    <g stroke="#3d3d3d" stroke-width="1.3" stroke-linejoin="round">
      <path d="M5.4 21.6 L8.2 10.4 L16 6.4 L23.6 11.8 L22.8 22 L10.2 25.6 Z" fill="#8d8d8d"/>
      <path d="M8.2 10.4 L16 6.4 L23.6 11.8 L16 15.4 Z" fill="#b0b0b0"/>
      <path d="M8.2 10.4 L5.4 21.6 L10.2 25.6 L16 15.4 Z" fill="#a0a0a0"/>
      <path d="M16 15.4 L23.6 11.8 L22.8 22 L10.2 25.6 Z" fill="#747474"/>
      <path d="M25.2 25.2 L27.4 22.4 L29.4 24 L28.2 27 Z" fill="#9a9a9a"/>
    </g>`),

  /* 镐：斜柄 + 双尖弯梁镐头 + 铁镐眼 */
  pickaxe: wrap(`
    ${handle(10.4, 28.8, 21.2, 8.8)}
    <circle cx="10.4" cy="28.8" r="2" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M10.4 10.6 Q16.8 2.2 22.4 4.2 Q26.8 5.6 30.2 15.2 L27.4 16.4 Q24.6 8.6 21.8 8.0 Q16.6 7.2 13.2 11.4 Z"
      fill="#c6cfd7" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M13.4 9.4 Q18.4 3.6 22.8 5.2" stroke="#f2f6f9" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M28.6 13.6 L30 16.4 L26.8 15.6 Z" fill="#8b959e" stroke="#39414a" stroke-width="1" stroke-linejoin="round"/>
    <rect x="19.4" y="6.1" width="4.6" height="3.3" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>`),

  /* 斧：斜柄 + 单刃月牙斧头 */
  axe: wrap(`
    ${handle(11.2, 28.8, 21.6, 9.8)}
    <circle cx="11.2" cy="28.8" r="2" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M20.4 5.4 Q24.2 4.0 27.4 7.6 Q29.4 11.8 26.6 16.4 Q23.2 19.2 20.6 16.0 Q23.2 12.4 23.2 9.4 Q22.9 6.4 20.4 5.4 Z"
      fill="#c6cfd7" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M27 7.9 Q28.9 11.6 26.4 16" stroke="#f2f6f9" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M21.2 6.6 Q22.8 9.6 22.7 12.6" stroke="#8b959e" stroke-width="1.2" stroke-linecap="round"/>
    <rect x="19.1" y="8.7" width="4.4" height="3.1" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>`),

  /* 石斧：斧头换石质，加两圈麻绳 */
  stoneAxe: wrap(`
    ${handle(11.2, 28.8, 21.6, 9.8)}
    <circle cx="11.2" cy="28.8" r="2" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M20.4 5.4 Q24.2 4.0 27.4 7.6 Q29.4 11.8 26.6 16.4 Q23.2 19.2 20.6 16.0 Q23.2 12.4 23.2 9.4 Q22.9 6.4 20.4 5.4 Z"
      fill="#9c9c9c" stroke="#3d3d3d" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M21.4 6.8 Q24.6 5.6 26.8 8.2" stroke="#c4c4c4" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M25.8 9.8 L24.2 13.2" stroke="#6f6f6f" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M18.6 10.2 L21 15.4" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M20.2 9.2 L22.6 14.4" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>`),

  /* 木棒：粗长棒头 + 缠绳 + 短柄 + 球尾 */
  club: wrap(`
    ${handle(13.8, 29.4, 17.4, 17.4)}
    <circle cx="13.8" cy="29.4" r="2.1" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M18.6 3.2 Q24.4 2.4 25.8 8.6 Q27.2 15.2 23 18.4 Q18.6 21.4 16.4 15.8 Q14.2 9.4 18.6 3.2 Z"
      fill="#a9713f" stroke="#3a2413" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M19.8 4.6 Q23.6 3.2 24.8 6.8" stroke="#c8905c" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M24.6 9.4 Q25.6 13 23.6 16.2" stroke="#8a5a33" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M17.6 8.4 L20.2 11.4" stroke="#8a5a33" stroke-width="1" stroke-linecap="round"/>
    <path d="M17.2 12.8 L19.8 15.8" stroke="#8a5a33" stroke-width="1" stroke-linecap="round"/>
    <path d="M16.8 16.2 L21.6 19.2" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M17.9 18.1 L22.7 21.1" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>`),

  /* 匕首：短双刃 + 十字护手 + 缠绳柄 */
  knife: wrap(`
    <g transform="rotate(-20 16 16)">
      <path d="M16 10.6 V25.4" stroke="#3a2413" stroke-width="5" stroke-linecap="round"/>
      <path d="M16 10.6 V25.4" stroke="#8a5a33" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M16 12.4 V17.4" stroke="#b9814f" stroke-width="1" stroke-linecap="round" opacity=".8"/>
      <rect x="10.2" y="16.2" width="11.6" height="2.6" rx="1.3" fill="#8b959e" stroke="#39414a" stroke-width="1.2"/>
      <path d="M16 2.4 L18.8 8.2 L18.4 15.4 L16 17.4 L13.6 15.4 L13.2 8.2 Z"
        fill="#c6cfd7" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M16 3.6 L17.6 8.4 L17.4 15 L16 16.6 Z" fill="#f2f6f9"/>
      <path d="M16 4.8 V15.2" stroke="#8b959e" stroke-width=".9"/>
      <path d="M13.4 18.8 L18.6 18.8" stroke="#5e3c20" stroke-width=".9"/>
      <path d="M13.4 21.2 L18.6 21.2" stroke="#5e3c20" stroke-width=".9"/>
      <circle cx="16" cy="26.6" r="1.9" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    </g>`),

  /* 砍刀：宽刃单锋 + 短木柄 */
  machete: wrap(`
    ${handle(13.4, 19.6, 8.6, 28.2)}
    <path d="M13.2 19.4 Q22 6.8 26.6 3.6 Q29.6 3.2 28.8 6.2 Q24.4 13.8 15.6 21.6 Z"
      fill="#c6cfd7" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M27.4 6.4 Q23.4 13 16.6 20.2" stroke="#f2f6f9" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M14 19 Q21.6 7.8 25.4 4.6" stroke="#8b959e" stroke-width="1" stroke-linecap="round"/>
    <path d="M14.6 18.2 L11.6 22.8" stroke="#39414a" stroke-width="2.2" stroke-linecap="round"/>`),

  /* 大锤：斜柄 + 厚重双面方锤头 */
  sledge: wrap(`
    ${handle(10.6, 28.6, 21.6, 11.6)}
    <circle cx="10.6" cy="28.6" r="2.1" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M19.13 2.3 L29.75 9.46 L25.27 16.1 L14.65 8.94 Z"
      fill="#a8b0ba" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M20.2 3.4 L28.2 8.9 L27.2 9.7 L19.3 4.3 Z" fill="#d4dbe2"/>
    <path d="M27.9 9.1 L29.75 9.46 L25.27 16.1 L23.4 15.7 Q26 12.6 27.9 9.1 Z" fill="#7d8792"/>
    <path d="M15.5 8.5 L19.1 3.4 L20.1 4.1 L16.6 9.2 Z" fill="#8f99a2"/>
    <rect x="19.6" y="7.3" width="5.2" height="3.8" rx="1.1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>`),

  /* 矛：斜木柄 + 石质矛头 + 绑绳 */
  spear: wrap(`
    ${handle(9.4, 29.4, 21.8, 9.4)}
    <circle cx="9.4" cy="29.4" r="1.9" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <g transform="translate(23.3 7.0) rotate(30)">
      <path d="M0 -6.4 L1.7 -1.0 L1.1 4.8 L0 5.6 L-1.1 4.8 L-1.7 -1.0 Z"
        fill="#8d8d8d" stroke="#3d3d3d" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M0 -6.0 L.9 -1.0 L.5 4.2 L0 5.0 Z" fill="#b0b0b0"/>
    </g>
    <path d="M18.2 12.6 L21 13.6" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M19.2 10.6 L22 11.6" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>`),

  steelSpear: wrap(`
    ${handle(9.4, 29.4, 21.8, 9.4, '#3a2413', '#6b4426', '#8a5a33')}
    <circle cx="9.4" cy="29.4" r="1.9" fill="#4a2f1a" stroke="#3a2413" stroke-width="1.1"/>
    <g transform="translate(23.3 7.0) rotate(30)">
      <path d="M0 -7.0 L1.9 -1.0 L1.2 5.0 L0 5.8 L-1.2 5.0 L-1.9 -1.0 Z"
        fill="#c6cfd7" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M0 -6.6 L1.0 -1.0 L.6 4.4 L0 5.2 Z" fill="#f2f6f9"/>
      <path d="M-1.9 3.2 L1.9 3.2" stroke="#8b959e" stroke-width="1.2"/>
    </g>
    <path d="M18.0 12.8 L21.2 14" stroke="#8b959e" stroke-width="1.4" stroke-linecap="round"/>`),

  /* 玉米：黄棒 + 绿苞叶 + 粒 */
  corn: wrap(`
    <g stroke="#6d4a12" stroke-width="1.3" stroke-linejoin="round">
      <path d="M16 3.6 Q22 8.2 21 18 Q20.2 25.6 16 28.6 Q11.8 25.6 11 18 Q10 8.2 16 3.6 Z" fill="#e8b339"/>
      <path d="M12.4 16.2 Q5.2 19.8 6.4 29.8 Q12 27.6 13.8 21 Z" fill="#3f8a34" stroke="#1f4420"/>
      <path d="M19.6 16.2 Q26.8 19.8 25.6 29.8 Q20 27.6 18.2 21 Z" fill="#4f9c40" stroke="#1f4420"/>
    </g>
    <path d="M14.4 8.2 Q13.6 14.4 14 20.4" stroke="#ffd766" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>
    <g fill="#ffd766">
      <circle cx="13.4" cy="9.2" r="1.1"/><circle cx="16" cy="8.4" r="1.1"/><circle cx="18.4" cy="9.4" r="1"/>
      <circle cx="12.9" cy="12.6" r="1.15"/><circle cx="15.8" cy="12" r="1.15"/><circle cx="18.7" cy="12.8" r="1.05"/>
      <circle cx="12.8" cy="16.2" r="1.15"/><circle cx="15.9" cy="15.7" r="1.15"/><circle cx="18.9" cy="16.4" r="1.05"/>
      <circle cx="13.3" cy="19.8" r="1.1"/><circle cx="16.2" cy="19.3" r="1.1"/><circle cx="18.9" cy="20" r="1"/>
      <circle cx="14.4" cy="23.2" r="1"/><circle cx="17" cy="22.8" r="1"/>
    </g>`),

  /* 浆果：三颗带高光 */
  berry: wrap(`
    <path d="M16 3.6 Q21 4.8 19.8 9.6 Q15 9.2 16 3.6 Z" fill="#4f9c40" stroke="#1f4420" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M16 8.6 V10.6" stroke="#3f8a34" stroke-width="1.6" stroke-linecap="round"/>
    <g stroke="#6d1b1c" stroke-width="1.3">
      <circle cx="11" cy="15.6" r="4.4" fill="#c43a3d"/>
      <circle cx="21" cy="15.6" r="4.4" fill="#c43a3d"/>
      <circle cx="16" cy="22.4" r="4.8" fill="#d04548"/>
    </g>
    <path d="M9 18.4 Q11.4 20.2 14.4 18.8" stroke="#8e2629" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M19 18.4 Q21.4 20.2 24.4 18.8" stroke="#8e2629" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M14 25.2 Q16 26.6 18.4 25.4" stroke="#8e2629" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="9.6" cy="14" r="1.3" fill="#ff9a9c"/>
    <circle cx="19.6" cy="14" r="1.3" fill="#ff9a9c"/>
    <circle cx="14.4" cy="20.6" r="1.4" fill="#ff9a9c"/>`),

  /* 木盾：厚圆盘 + 木板缝 + 铁边 + 中心铁凸 + 铆钉 */
  shield: wrap(`
    <circle cx="16" cy="16" r="13.4" fill="#8b959e" stroke="#39414a" stroke-width="1.4"/>
    <circle cx="16" cy="16" r="10.8" fill="#8a5a33" stroke="#3a2413" stroke-width="1.3"/>
    <path d="M10.6 8.4 Q9 16 10.6 23.6" stroke="#6b4426" stroke-width="1.1"/>
    <path d="M21.4 8.4 Q23 16 21.4 23.6" stroke="#6b4426" stroke-width="1.1"/>
    <path d="M16 5.4 V26.6" stroke="#6b4426" stroke-width="1.1"/>
    <path d="M8.6 12 Q7.4 16 8.6 20" stroke="#b9814f" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>
    <rect x="14.4" y="6.6" width="3.2" height="18.8" rx="1.4" fill="#a8b0ba" stroke="#39414a" stroke-width="1.1"/>
    <rect x="6.6" y="14.4" width="18.8" height="3.2" rx="1.4" fill="#a8b0ba" stroke="#39414a" stroke-width="1.1"/>
    <circle cx="16" cy="16" r="4" fill="#c6cfd7" stroke="#39414a" stroke-width="1.3"/>
    <circle cx="16" cy="16" r="1.6" fill="#7d8792" stroke="#39414a" stroke-width=".9"/>
    <g fill="#5a6068">
      <circle cx="16" cy="5.8" r="1"/><circle cx="16" cy="26.2" r="1"/>
      <circle cx="5.8" cy="16" r="1"/><circle cx="26.2" cy="16" r="1"/>
      <circle cx="9" cy="9" r="1"/><circle cx="23" cy="9" r="1"/>
      <circle cx="9" cy="23" r="1"/><circle cx="23" cy="23" r="1"/>
    </g>`),

  stoneSpear: wrap(`
    ${handle(9.4, 29.4, 21.8, 9.4, '#3a2413', '#8a5a33', '#b9814f')}
    <circle cx="9.4" cy="29.4" r="1.9" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <g transform="translate(23.3 7.0) rotate(30)">
      <path d="M0 -6.6 L2.0 -1.2 L1.2 4.8 L0 5.8 L-1.2 4.8 L-2.0 -1.2 Z"
        fill="#8d8d8d" stroke="#3d3d3d" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M0 -6.2 L1.0 -1.2 L.6 4.2 L0 5.0 Z" fill="#b0b0b0"/>
    </g>
    <path d="M18.2 12.6 L21 13.6" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M19.2 10.6 L22 11.6" stroke="#d8b884" stroke-width="1.4" stroke-linecap="round"/>`),

  /* 镰刀：粗弯刃 + 横木握把 */
  sickle: wrap(`
    <path d="M9.2 6.4 Q23 5.0 25 16.4 Q26 21.8 21.2 24" stroke="#39414a" stroke-width="8.4" stroke-linecap="round"/>
    <path d="M9.2 6.4 Q23 5.0 25 16.4 Q26 21.8 21.2 24" stroke="#c6cfd7" stroke-width="5.6" stroke-linecap="round"/>
    <path d="M10.6 8.6 Q22.2 7.2 23.8 16.2" stroke="#f2f6f9" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>
    <rect x="16.2" y="22" width="10.8" height="3.6" rx="1.8" fill="#8a5a33" stroke="#3a2413" stroke-width="1.3"/>
    <path d="M18.4 23.8 H25" stroke="#b9814f" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="27.4" cy="23.8" r="2" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M21.2 21.6 L21.2 18.2" stroke="#39414a" stroke-width="3" stroke-linecap="round"/>`),

  /* 锤：斜柄 + 方锤头 */
  hammer: wrap(`
    ${handle(12, 29, 20.4, 13)}
    <circle cx="12" cy="29" r="2" fill="#5e3c20" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M17.81 4.98 L27.77 11.7 L24.19 17.02 L14.23 10.3 Z"
      fill="#a8b0ba" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M18.8 6.0 L26.4 10.9 L25.5 11.6 L17.9 6.7 Z" fill="#d4dbe2"/>
    <path d="M25.9 11.2 L27.77 11.7 L24.19 17.0 L22.4 16.5 Q24.5 13.8 25.9 11.2 Z" fill="#7d8792"/>
    <rect x="17.9" y="8.6" width="4.8" height="3.6" rx="1.1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>`),

  /* 灯笼：提梁 + 顶盖 + 暖光玻璃 + 底盖 */
  lantern: wrap(`
    <path d="M12.2 6.6 Q16 1.2 19.8 6.6" stroke="#8b959e" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="9.6" y="5.6" width="12.8" height="3.4" rx="1.2" fill="#a8b0ba" stroke="#39414a" stroke-width="1.3"/>
    <rect x="10.8" y="9" width="10.4" height="11.8" rx="1.8" fill="#ffd98a" stroke="#5e3c20" stroke-width="1.5"/>
    <rect x="10.8" y="9" width="10.4" height="11.8" rx="1.8" fill="none" stroke="#8a5a33" stroke-width="1.5"/>
    <circle cx="16" cy="14.8" r="3.4" fill="#fff6d0"/>
    <circle cx="16" cy="14.8" r="1.8" fill="#ffffff"/>
    <path d="M16 9.4 V20.4" stroke="#8a5a33" stroke-width="1.3"/>
    <path d="M13 10.6 V19.4" stroke="#fff3c4" stroke-width="1.2" opacity=".85"/>
    <rect x="9" y="20.8" width="14" height="3.4" rx="1.2" fill="#8a5a33" stroke="#3a2413" stroke-width="1.3"/>
    <path d="M11 23.2 H21" stroke="#b9814f" stroke-width="1" stroke-linecap="round"/>`),

  /* 火把：木杆 + 缠布 + 橙黄火焰 */
  torch: wrap(`
    ${handle(14.6, 30, 15.6, 13.4)}
    <rect x="13.4" y="11.4" width="4.4" height="3" rx="1" fill="#5e3c20" stroke="#3a2413" stroke-width="1.2"/>
    <path d="M15.8 2.6 Q21.4 7.8 16.2 12.8 Q10.6 7.8 15.8 2.6 Z" fill="#ff7a2a" stroke="#8a3a10" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M15.9 5.2 Q18.8 8.4 16 11.4 Q13.2 8.6 15.9 5.2 Z" fill="#ffd34d"/>
    <path d="M15.9 7.4 Q17.2 9 16 10.6 Q14.8 9.2 15.9 7.4 Z" fill="#fff4c8"/>
    <path d="M13 14.6 L18 14.6" stroke="#d8b884" stroke-width="1.3" stroke-linecap="round"/>`),

  /* 工作台：台面 + 四腿 + 台面上锯与木料 */
  workbench: wrap(`
    <g stroke="#3a2413" stroke-width="1.3" stroke-linejoin="round">
      <rect x="3.4" y="9.4" width="25.2" height="6" rx="1.2" fill="#8a5a33"/>
      <rect x="5.4" y="15.4" width="3.4" height="12" rx="1" fill="#6b4426"/>
      <rect x="23.2" y="15.4" width="3.4" height="12" rx="1" fill="#6b4426"/>
      <rect x="5.4" y="21.6" width="21.2" height="2.6" rx="1" fill="#5e3c20"/>
    </g>
    <rect x="3.4" y="9.4" width="25.2" height="2.6" rx="1.2" fill="#b9814f"/>
    <path d="M6.6 13.6 H11.4" stroke="#6b4426" stroke-width="1"/>
    <path d="M20.6 13.6 H25.4" stroke="#6b4426" stroke-width="1"/>
    <rect x="15.6" y="4.4" width="11.2" height="4.4" rx="1" fill="#9c6537" stroke="#3a2413" stroke-width="1.2"/>
    <path d="M16.6 5.6 H25.8" stroke="#c8905c" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M5.6 10.4 L14.6 6.0" stroke="#39414a" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M5.6 10.4 L14.6 6.0" stroke="#c6cfd7" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M14.4 6.8 L16.6 5.8 L17 7.2 L14.8 8.2 Z" fill="#8a5a33" stroke="#3a2413" stroke-width="1.1"/>`),

  /* 剑：斜置长剑 + 宽护手 + 缠绳柄 + 尾珠 */
  sword: wrap(`
    <g transform="rotate(-20 16 16)">
      <path d="M16 19.4 V27" stroke="#3a2413" stroke-width="5" stroke-linecap="round"/>
      <path d="M16 19.4 V27" stroke="#6b4426" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M16 1.4 L19.2 7.4 L18.8 17.4 L16 19.6 L13.2 17.4 L12.8 7.4 Z"
        fill="#c6cfd7" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M16 2.6 L18 7.8 L17.6 16.8 L16 18.6 Z" fill="#f2f6f9"/>
      <path d="M16 3.6 V17.6" stroke="#8b959e" stroke-width=".9"/>
      <rect x="8.6" y="19" width="14.8" height="2.8" rx="1.4" fill="#a8b0ba" stroke="#39414a" stroke-width="1.2"/>
      <path d="M14.4 22.4 L17.6 22.4" stroke="#d8b884" stroke-width="1.1"/>
      <path d="M14.4 24.8 L17.6 24.8" stroke="#d8b884" stroke-width="1.1"/>
      <circle cx="16" cy="28.2" r="2" fill="#a8b0ba" stroke="#39414a" stroke-width="1.2"/>
    </g>`),

  steelAxe: wrap(`
    ${handle(11.2, 28.8, 21.6, 9.8, '#3a2413', '#6b4426', '#8a5a33')}
    <circle cx="11.2" cy="28.8" r="2" fill="#4a2f1a" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M20.4 5.4 Q24.2 4.0 27.4 7.6 Q29.4 11.8 26.6 16.4 Q23.2 19.2 20.6 16.0 Q23.2 12.4 23.2 9.4 Q22.9 6.4 20.4 5.4 Z"
      fill="#d4dbe2" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M26.9 7.7 Q29.1 11.6 26.4 16.1" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M21.2 6.6 Q22.8 9.6 22.7 12.6" stroke="#a9b2ba" stroke-width="1.2" stroke-linecap="round"/>
    <rect x="19.1" y="8.7" width="4.4" height="3.1" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>`),

  steelPick: wrap(`
    ${handle(10.4, 28.8, 21.2, 8.8, '#3a2413', '#6b4426', '#8a5a33')}
    <circle cx="10.4" cy="28.8" r="2" fill="#4a2f1a" stroke="#3a2413" stroke-width="1.1"/>
    <path d="M10.4 10.6 Q16.8 2.2 22.4 4.2 Q26.8 5.6 30.2 15.2 L27.4 16.4 Q24.6 8.6 21.8 8.0 Q16.6 7.2 13.2 11.4 Z"
      fill="#d4dbe2" stroke="#39414a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M13.2 9.6 Q18.4 3.6 23 5.2" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M28.6 13.6 L30 16.4 L26.8 15.6 Z" fill="#a9b2ba" stroke="#39414a" stroke-width="1" stroke-linejoin="round"/>
    <rect x="19.4" y="6.1" width="4.6" height="3.3" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>`),

  /* 床：木床架 + 白床垫 + 红被子 + 枕头 */
  bed: wrap(`
    <g stroke="#3a2413" stroke-width="1.3" stroke-linejoin="round">
      <rect x="2.6" y="17.4" width="26.8" height="5" rx="1.2" fill="#8a5a33"/>
      <rect x="4" y="11.4" width="24" height="6.4" rx="1.4" fill="#e8dcc4"/>
      <path d="M12 11.4 H28 V17.8 H12 Z" fill="#c05a4e"/>
      <rect x="4" y="7" width="9" height="5.4" rx="1.8" fill="#f7f2e6"/>
      <rect x="4.6" y="22.4" width="2.2" height="5.6" rx="1" fill="#5e3c20"/>
      <rect x="25.2" y="22.4" width="2.2" height="5.6" rx="1" fill="#5e3c20"/>
    </g>
    <path d="M13 12.4 H26.4" stroke="#d9786c" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M12.2 11.4 V17.8" stroke="#7a2c24" stroke-width="1.3"/>
    <path d="M5.4 8.6 H11.4" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M5 19.8 H26.8" stroke="#b9814f" stroke-width="1.1" stroke-linecap="round"/>`),

  /* 箱子：木箱 + 拱盖 + 铁包角 + 锁扣 */
  chest: wrap(`
    <g stroke="#3a2413" stroke-width="1.3" stroke-linejoin="round">
      <rect x="3.6" y="10" width="24.8" height="16.4" rx="1.6" fill="#8a5a33"/>
      <path d="M3.6 13.4 Q3.6 9.4 7.6 9.4 H24.4 Q28.4 9.4 28.4 13.4 V13.4 H3.6 Z" fill="#6b4426"/>
    </g>
    <path d="M3.6 13.8 H28.4" stroke="#3a2413" stroke-width="1.4"/>
    <rect x="3.4" y="9.2" width="4" height="5.4" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>
    <rect x="24.6" y="9.2" width="4" height="5.4" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>
    <rect x="3.4" y="20.6" width="4" height="6.4" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>
    <rect x="24.6" y="20.6" width="4" height="6.4" rx="1" fill="#8b959e" stroke="#39414a" stroke-width="1.1"/>
    <path d="M7.6 16.4 H24.4" stroke="#b9814f" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
    <path d="M7.6 21.8 H24.4" stroke="#6b4426" stroke-width="1" stroke-linecap="round"/>
    <rect x="13.8" y="12" width="4.4" height="6" rx="1" fill="#c6cfd7" stroke="#39414a" stroke-width="1.2"/>
    <circle cx="16" cy="15.6" r="1" fill="#39414a"/>`),
};
