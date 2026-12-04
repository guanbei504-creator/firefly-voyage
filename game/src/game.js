// game.js — one job: the rules. Survey, scan, relics, the mission clock,
// winning and losing, and the autopilot that stages the screenshots.

import { CONFIG, STATION } from './config.js';
import { buildWorld, bodyById, placeBodies, distance } from './world.js';
import { makeShip, stepShip, shipSpeed } from './physics.js';
import { makeCamera } from './render.js';
import {
  audioThrust, audioScan, audioSurveyTick, audioSurveyDone,
  audioPickup, audioAlarm, audioWin,
} from './audio.js';

export function makeGame(seed) {
  const world = buildWorld(seed);
  const home = bodyById(world, STATION.id);
  const game = {
    seed,
    world,
    ship: makeShip(home),
    camera: makeCamera(),
    state: 'title', // title | playing | paused | won | lost
    elapsed: 0,
    daySeconds: CONFIG.daySeconds,
    missionDays: CONFIG.missionDays,
    planetsToWin: CONFIG.planetsToWin,
    scan: { active: false, radius: 0 },
    survey: { active: false, target: null, progress: 0, needed: CONFIG.surveySeconds },
    scanCooldown: 0,
    dockedHome: false,
    logEntries: [],
    shot: null,
    shotReady: false,
    muted: false,
    time: 0,
  };
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  return game;
}

export function startGame(game) {
  if (game.state === 'title' || game.state === 'won' || game.state === 'lost') {
    game.state = 'playing';
  }
}

export function logLine(game, text) {
  const day = Math.min(game.missionDays, Math.floor(game.elapsed / game.daySeconds) + 1);
  const frac = (game.elapsed % game.daySeconds) / game.daySeconds;
  const hour = 6 + Math.floor(frac * 18);
  const min = Math.floor((frac * 18 * 60) % 60);
  const entry = {
    day,
    clock: `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
    text,
  };
  game.logEntries.push(entry);
  return entry;
}

export function surveyedCount(game) {
  return game.world.bodies.filter(
    (b) => b.surveyed && b.kind !== 'star' && b.kind !== 'station',
  ).length;
}

export function relicsFound(game) {
  return game.world.relics.filter((r) => r.collected).length;
}

function nearestSurveyable(game) {
  const { ship, world } = game;
  let best = null;
  let bestD = Infinity;
  for (const b of world.bodies) {
    if (b.kind === 'star' || b.surveyed) continue;
    const d = distance(ship.x, ship.y, b.x, b.y) - b.radius;
    if (d < CONFIG.surveyRange + 40 && d < bestD) { best = b; bestD = d; }
  }
  return best;
}

export function update(game, input, audio, dt, hooks) {
  game.time += dt;
  if (game.state !== 'playing') {
    // the title screen still drifts: orbits turn, the ship idles
    placeBodies(game.world, game.time * 0.25);
    audioThrust(audio, false);
    return;
  }

  game.elapsed += dt;
  placeBodies(game.world, game.elapsed);
  game.scanCooldown = Math.max(0, game.scanCooldown - dt);

  // --- autopilot (screenshot staging) writes the same input the keys do
  if (game.shot) driveShot(game, input, dt);

  // --- physics, with collision events turned into log lines
  const events = stepShip(game.ship, game.world, input, dt);
  for (const e of events) {
    if (!e) continue;
    const entry = logLine(game, e.text);
    hooks.onLog(entry);
    if (game.ship.hull <= 30) audioAlarm(audio);
    game.camera.shake = 1;
  }
  audioThrust(audio, game.ship.thrusting && !game.muted);

  // --- scan: a pulse that answers back
  if ((input.scan || input.clicked) && !game.scan.active && game.scanCooldown <= 0) {
    if (game.ship.energy >= CONFIG.scanEnergyCost) {
      game.ship.energy -= CONFIG.scanEnergyCost;
      game.scan.active = true;
      game.scan.radius = 10;
      game.scanCooldown = 1.2;
      audioScan(audio);
      const entry = logLine(game, '放出扫描波，听回声。');
      hooks.onLog(entry);
    }
  }
  input.clicked = false;
  if (game.scan.active) {
    game.scan.radius += 900 * dt;
    for (const relic of game.world.relics) {
      if (!relic.revealed) {
        const d = distance(game.ship.x, game.ship.y, relic.x, relic.y);
        if (game.scan.radius >= d && d <= CONFIG.scanRevealRange) {
          relic.revealed = true;
          const entry = logLine(game, `扫描回波：发现遗物信号「${relic.name}」，${relic.hint}`);
          hooks.onLog(entry);
          audioPickup(audio);
        }
      }
    }
    if (game.scan.radius > CONFIG.scanRadius * 1.15) game.scan.active = false;
  }

  // --- survey: slow down, hold E, read the world
  const target = nearestSurveyable(game);
  const speed = shipSpeed(game.ship);
  if (target && input.survey && speed < CONFIG.surveyMaxSpeed && game.ship.fuel > 0) {
    if (game.survey.target !== target) {
      game.survey = { active: true, target, progress: 0, needed: target.kind === 'station' ? CONFIG.dockSeconds : CONFIG.surveySeconds };
    }
    game.survey.progress += dt;
    game.survey.active = true;
    if (Math.floor(game.survey.progress * 2) !== Math.floor((game.survey.progress - dt) * 2)) audioSurveyTick(audio);
    if (game.survey.progress >= game.survey.needed) completeSurvey(game, target, hooks, audio);
  } else {
    game.survey.active = false;
    game.survey.target = null;
    game.survey.progress = 0;
  }

  // --- relic pickup: fly onto a revealed signal
  for (const relic of game.world.relics) {
    if (relic.revealed && !relic.collected) {
      if (distance(game.ship.x, game.ship.y, relic.x, relic.y) < 70) {
        relic.collected = true;
        game.ship.data += 12;
        const entry = logLine(game, `回收遗物「${relic.name}」，数据 +12。`);
        hooks.onLog(entry);
        audioPickup(audio);
      }
    }
  }

  // --- losing: hull gone, or the 14 days run out
  if (game.ship.hull <= 0) {
    game.state = 'lost';
    hooks.onEnd(false);
    return;
  }
  if (game.elapsed >= game.missionDays * game.daySeconds) {
    game.state = 'lost';
    hooks.onEnd(false);
  }
}

function completeSurvey(game, target, hooks, audio) {
  audioSurveyDone(audio);
  game.survey.active = false;
  game.survey.target = null;
  game.survey.progress = 0;
  if (target.kind === 'station') {
    game.ship.fuel = CONFIG.ship.fuel;
    game.ship.hull = CONFIG.ship.hull;
    const done = surveyedCount(game) >= game.planetsToWin && relicsFound(game) >= CONFIG.relicCount;
    if (done) {
      game.dockedHome = true;
      game.state = 'won';
      audioWin(audio);
      const entry = logLine(game, '回到灯塔站，任务完成。星图、遗物、燃料账，全交上去了。');
      hooks.onLog(entry);
      hooks.onEnd(true);
      return;
    }
    const entry = logLine(game, '停靠灯塔站：燃料加满，船体修好。');
    hooks.onLog(entry);
    return;
  }
  const y = target.yield || { ore: 0, data: 0, fuel: 0 };
  target.surveyed = true;
  game.ship.ore += y.ore;
  game.ship.data += y.data;
  game.ship.fuel = Math.min(CONFIG.ship.fuel, game.ship.fuel + y.fuel);
  const gains = [];
  if (y.ore) gains.push(`矿石 +${y.ore}`);
  if (y.data) gains.push(`数据 +${y.data}`);
  if (y.fuel) gains.push(`燃料 +${y.fuel}`);
  const entry = logLine(game, `勘测${target.name}完成：${target.blurb}（${gains.join('、')}）`);
  hooks.onLog(entry);
}

// ---- screenshot autopilot: steers through the same input the keys use ----

function steerToward(game, input, tx, ty, cruise) {
  const ship = game.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.min(cruise, dist * 0.55);
  const dvx = (dx / (dist || 1)) * want - ship.vx;
  const dvy = (dy / (dist || 1)) * want - ship.vy;
  const m = Math.hypot(dvx, dvy);
  if (m > 25) {
    input.vector = { x: dvx / m, y: dvy / m };
  } else {
    input.vector = null;
  }
  return dist;
}

function driveShot(game, input, dt) {
  const shot = game.shot;
  const ship = game.ship;
  if (shot.kind === 'survey') {
    const target = bodyById(game.world, 'moss');
    // hover at a standoff point outside the planet, never inside it
    const dx = ship.x - target.x;
    const dy = ship.y - target.y;
    const dl = Math.hypot(dx, dy) || 1;
    const standoff = target.radius + 80;
    steerToward(game, input, target.x + (dx / dl) * standoff, target.y + (dy / dl) * standoff, 260);
    const gap = distance(ship.x, ship.y, target.x, target.y) - target.radius;
    if (gap < CONFIG.surveyRange + 30 && shipSpeed(ship) < 55) {
      input.vector = null;
      input.brake = true;
      input.survey = true;
      if (target.surveyed) game.shotReady = true;
    } else {
      input.brake = false;
      input.survey = false;
    }
  } else if (shot.kind === 'scan') {
    const relic = game.world.relics[1];
    const dist = steerToward(game, input, relic.x, relic.y, 300);
    if (dist < 420 && !game.scan.active && game.scanCooldown <= 0) {
      input.scan = true;
      input.vector = null;
      input.brake = true;
    } else {
      input.scan = false;
    }
    if (relic.revealed && game.scan.radius > 180) game.shotReady = true;
    void dt;
  } else if (shot.kind === 'finale') {
    const home = bodyById(game.world, 'lantern');
    const dist = steerToward(game, input, home.x, home.y, 240);
    if (dist < 320) game.shotReady = true;
  }
}

// Pre-seed a near-win state for the finale shot: four surveys done, all
// relics home, a full log, the ship burning for the station.
export function seedFinale(game, hooks) {
  for (const id of ['furnace', 'moss', 'frostsea', 'duststorm']) {
    bodyById(game.world, id).surveyed = true;
  }
  for (const relic of game.world.relics) {
    relic.revealed = true;
    relic.collected = true;
  }
  game.ship.ore = 66;
  game.ship.data = 74;
  game.ship.fuel = 61;
  game.ship.hull = 82;
  const lines = [
    '勘测炉心完成：熔岩海翻滚，矿石裸露在冷却的黑壳上。（矿石 +26、数据 +8）',
    '勘测苔原完成：整颗行星是一片会呼吸的苔藓海。（矿石 +10、数据 +22）',
    '勘测霜海完成：冰盖之下是液态水——水就是燃料。（矿石 +6、数据 +10、燃料 +55）',
    '扫描回波：发现遗物信号「先民信标」，信号藏在小行星带深处。',
    '回收遗物「静默核心」，数据 +12。',
  ];
  for (const text of lines) {
    const entry = logLine(game, text);
    hooks.onLog(entry);
  }
}
