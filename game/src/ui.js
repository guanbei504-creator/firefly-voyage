// ui.js — one job: the DOM around the canvas. Resource bar, mission clock,
// objective checklist, discovery log, and the title / pause / end screens.

export function buildUI(root) {
  root.innerHTML = `
    <div id="hud">
      <div class="hud-row">
        <span class="hud-title">萤火远航 <b>Firefly Voyage</b></span>
        <span id="clock" class="hud-clock">第 1 天 · 06:00</span>
      </div>
      <div class="hud-bars">
        <label>燃料 <span id="fuelNum">100</span><span class="bar"><i id="fuelBar"></i></span></label>
        <label>船体 <span id="hullNum">100</span><span class="bar"><i id="hullBar"></i></span></label>
        <label>能量 <span id="energyNum">100</span><span class="bar"><i id="energyBar"></i></span></label>
        <label>矿石 <span id="oreNum">0</span></label>
        <label>数据 <span id="dataNum">0</span></label>
        <label>遗物 <span id="relicNum">0 / 3</span></label>
      </div>
    </div>
    <div id="objectives">
      <h3>任务清单</h3>
      <ul id="objList"></ul>
    </div>
    <div id="logPanel">
      <h3>发现日志</h3>
      <ol id="logList"></ol>
    </div>
    <div id="hint">WASD / 方向键推进 · Shift 制动 · E 勘测 · Q / 空格扫描 · 滚轮缩放 · P 暂停 · M 静音</div>
    <div id="screen" class="overlay"></div>
  `;
  return {
    clock: root.querySelector('#clock'),
    fuelNum: root.querySelector('#fuelNum'),
    fuelBar: root.querySelector('#fuelBar'),
    hullNum: root.querySelector('#hullNum'),
    hullBar: root.querySelector('#hullBar'),
    energyNum: root.querySelector('#energyNum'),
    energyBar: root.querySelector('#energyBar'),
    oreNum: root.querySelector('#oreNum'),
    dataNum: root.querySelector('#dataNum'),
    relicNum: root.querySelector('#relicNum'),
    objList: root.querySelector('#objList'),
    logList: root.querySelector('#logList'),
    screen: root.querySelector('#screen'),
  };
}

function bar(el, value, good) {
  el.style.width = `${Math.max(0, Math.min(100, value))}%`;
  el.style.background = value < 25 ? '#ff5a5a' : good;
}

export function refreshHUD(ui, game) {
  const { ship } = game;
  ui.fuelNum.textContent = Math.round(ship.fuel);
  bar(ui.fuelBar, ship.fuel, '#ffb347');
  ui.hullNum.textContent = Math.round(ship.hull);
  bar(ui.hullBar, ship.hull, '#7dffb0');
  ui.energyNum.textContent = Math.round(ship.energy);
  bar(ui.energyBar, ship.energy, '#78dcff');
  ui.oreNum.textContent = ship.ore;
  ui.dataNum.textContent = ship.data;
  const relics = game.world.relics.filter((r) => r.collected).length;
  ui.relicNum.textContent = `${relics} / 3`;
  const day = Math.min(game.missionDays, Math.floor(game.elapsed / game.daySeconds) + 1);
  const dayFrac = (game.elapsed % game.daySeconds) / game.daySeconds;
  const hour = 6 + Math.floor(dayFrac * 18);
  const min = Math.floor((dayFrac * 18 * 60) % 60);
  ui.clock.textContent = `第 ${day} 天 · ${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')} / 共 ${game.missionDays} 天`;
}

export function refreshObjectives(ui, game) {
  const surveyed = game.world.bodies.filter((b) => b.surveyed && b.kind !== 'star' && b.kind !== 'station').length;
  const relics = game.world.relics.filter((r) => r.collected).length;
  const home = game.dockedHome;
  const items = [
    [`勘测行星与残骸 ${surveyed} / ${game.planetsToWin}`, surveyed >= game.planetsToWin],
    [`找回遗物 ${relics} / 3`, relics >= 3],
    ['返回灯塔站复命', home],
  ];
  ui.objList.innerHTML = items.map(([text, done]) =>
    `<li class="${done ? 'done' : ''}">${done ? '✓ ' : '○ '}${text}</li>`).join('');
}

export function pushLog(ui, entry) {
  const li = document.createElement('li');
  li.innerHTML = `<b>第 ${entry.day} 天 ${entry.clock}</b> ${entry.text}`;
  ui.logList.prepend(li);
  while (ui.logList.children.length > 6) ui.logList.lastChild.remove();
}

export function showScreen(ui, html) {
  ui.screen.innerHTML = html;
  ui.screen.style.display = html ? 'flex' : 'none';
}

export const TITLE_HTML = `
  <div class="card">
    <h1>萤火远航</h1>
    <p class="sub">Firefly Voyage · 灯塔星域勘测任务</p>
    <p>你是勘测船「萤火号」的领航员。14 天内，勘测 4 处天体、找回 3 件遗物、活着回到灯塔站。</p>
    <p>燃料只够走一条紧凑的路线——霜海的冰就是油，先去哪，回不回得来，都是算计。</p>
    <p class="keys">WASD / 方向键推进 · Shift 制动 · 靠近目标减速后按住 E 勘测 · Q / 空格扫描找遗物</p>
    <button id="startBtn">点火出发</button>
    <p class="foot">滚轮缩放星图 · P 暂停 · M 静音 · R 重开</p>
  </div>`;

export function endHTML(won, game) {
  if (won) {
    return `<div class="card">
      <h1>回家了</h1>
      <p class="sub">任务完成 · 灯塔站在望</p>
      <p>勘测 ${game.world.bodies.filter((b) => b.surveyed).length} 处天体，找回 3 件遗物，矿石 ${game.ship.ore}，数据 ${game.ship.data}。</p>
      <p>剩余燃料 ${Math.round(game.ship.fuel)}，船体 ${Math.round(game.ship.hull)}，第 ${Math.floor(game.elapsed / game.daySeconds) + 1} 天返航。</p>
      <button id="againBtn">再飞一次</button>
    </div>`;
  }
  return `<div class="card">
    <h1>信号中断</h1>
    <p class="sub">${game.ship.hull <= 0 ? '萤火号解体在星海里。' : '第 14 天过去了，灯塔站的灯再也照不到你。'}</p>
    <p>勘测 ${game.world.bodies.filter((b) => b.surveyed).length} 处天体，遗物 ${game.world.relics.filter((r) => r.collected).length} / 3，矿石 ${game.ship.ore}，数据 ${game.ship.data}。</p>
    <button id="againBtn">再飞一次</button>
  </div>`;
}
