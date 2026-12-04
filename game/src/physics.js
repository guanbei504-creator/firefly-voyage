// physics.js — one job: move the ship. Thrust, braking, gravity, drift,
// and what happens when the ship meets rock, planet or star.

import { CONFIG } from './config.js';
import { bodyById, distance } from './world.js';

export function makeShip(home) {
  return {
    x: home.x + 120,
    y: home.y - 90,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose points up the screen at rest
    thrusting: false,
    braking: false,
    flame: 0, // 0..1, eased toward thrusting for the render
    hull: CONFIG.ship.hull,
    fuel: CONFIG.ship.fuel,
    energy: CONFIG.ship.energy,
    ore: 0,
    data: 0,
    // last collision, for the damage flash and the log
    hitAt: -10,
    hitDamage: 0,
  };
}

// One fixed step. Returns events the game loop turns into log lines.
export function stepShip(ship, world, input, dt) {
  const events = [];
  const t = world.time;

  // --- thrust: 8-way from keys, or a virtual vector from the autopilot
  let tx = 0;
  let ty = 0;
  if (input.left) tx -= 1;
  if (input.right) tx += 1;
  if (input.up) ty -= 1;
  if (input.down) ty += 1;
  if (input.vector) { tx = input.vector.x; ty = input.vector.y; }
  const mag = Math.hypot(tx, ty);
  if (mag > 0.01 && ship.fuel > 0) {
    const nx = tx / (mag || 1);
    const ny = ty / (mag || 1);
    ship.vx += nx * CONFIG.ship.thrust * dt;
    ship.vy += ny * CONFIG.ship.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelDrainPerSec * dt);
    ship.thrusting = true;
    ship.angle = Math.atan2(ny, nx) + Math.PI / 2;
  } else {
    ship.thrusting = false;
  }

  // --- brake: kills velocity, costs a little fuel
  if (input.brake && ship.fuel > 0) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const kill = Math.min(sp, CONFIG.ship.brake * dt);
      ship.vx -= (ship.vx / sp) * kill;
      ship.vy -= (ship.vy / sp) * kill;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.brakeDrainPerSec * dt);
    }
    ship.braking = true;
  } else {
    ship.braking = false;
  }

  // --- gravity: the star pulls hard, planets tug gently
  const star = bodyById(world, 'star');
  applyGravity(ship, star.x, star.y, CONFIG.starGM, dt);
  for (const b of world.bodies) {
    if (b.kind === 'star' || b.kind === 'station' || b.kind === 'derelict') continue;
    applyGravity(ship, b.x, b.y, CONFIG.planetGM, dt);
  }

  // --- drift: space is not quite frictionless, but nearly
  const damp = Math.pow(0.995, dt * 60);
  ship.vx *= damp;
  ship.vy *= damp;

  // --- soft speed cap (keeps the map readable)
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.ship.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.ship.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.ship.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.flame += ((ship.thrusting ? 1 : 0) - ship.flame) * Math.min(1, dt * 10);
  ship.energy = Math.min(CONFIG.ship.energy, ship.energy + CONFIG.energyRegenPerSec * dt);

  // --- collisions: planets and the star hurt, rocks hurt more
  for (const b of world.bodies) {
    if (b.kind === 'star') {
      const d = distance(ship.x, ship.y, b.x, b.y);
      if (d < b.radius + CONFIG.ship.radius) {
        pushOut(ship, b, b.radius + CONFIG.ship.radius);
        events.push(damage(ship, 25, '撞进灯塔星的日冕，船体烧掉 25 点。', t));
      }
      continue;
    }
    if (b.kind === 'station' || b.kind === 'derelict') continue;
    const d = distance(ship.x, ship.y, b.x, b.y);
    if (d < b.radius + CONFIG.ship.radius) {
      pushOut(ship, b, b.radius + CONFIG.ship.radius);
      events.push(damage(ship, 12, `擦过${b.name}的山脊，船体掉了 12 点。`, t));
    }
  }
  for (const rock of world.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + CONFIG.ship.radius) {
      pushOut(ship, rock, rock.radius + CONFIG.ship.radius);
      events.push(damage(ship, 9, '撞上小行星，船体掉了 9 点。', t));
    }
  }

  return events;
}

function applyGravity(ship, cx, cy, gm, dt) {
  const dx = cx - ship.x;
  const dy = cy - ship.y;
  const d2 = dx * dx + dy * dy;
  const d = Math.sqrt(d2);
  if (d < 40) return;
  const a = gm / d2;
  ship.vx += (dx / d) * a * dt;
  ship.vy += (dy / d) * a * dt;
}

function pushOut(ship, body, minDist) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const d = Math.hypot(dx, dy) || 1;
  ship.x = body.x + (dx / d) * minDist;
  ship.y = body.y + (dy / d) * minDist;
  // bounce off, keeping most of the speed: a glancing blow, not a stop
  const nx = dx / d;
  const ny = dy / d;
  const vn = ship.vx * nx + ship.vy * ny;
  if (vn < 0) {
    ship.vx -= 1.6 * vn * nx;
    ship.vy -= 1.6 * vn * ny;
  }
}

function damage(ship, amount, text, t) {
  // a 1.2 s grace window so one scrape is one log line, not ten
  if (t - ship.hitAt < 1.2) return null;
  ship.hitAt = t;
  ship.hitDamage = amount;
  ship.hull = Math.max(0, ship.hull - amount);
  return { kind: 'damage', text, amount };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
