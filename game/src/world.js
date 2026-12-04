// world.js — one job: build the Lantern Reach system from a seed.
// Planets and stations follow config.js by design; asteroids, starfield
// specks and hidden relic spots are rolled from the seed.

import { CONFIG, PLANETS, STATION, DERELICT, RELICS, STAR } from './config.js';
import { mulberry32, range } from './rng.js';

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const bodies = [];

  bodies.push({
    id: 'star', name: STAR.name, en: STAR.en, kind: 'star',
    orbit: 0, radius: STAR.radius, angle: 0, orbitSpeed: 0,
    palette: ['#ffd76a', '#ff9a2a', '#fff3c4'],
    x: 0, y: 0, vx: 0, vy: 0, surveyed: false,
  });

  for (const p of PLANETS) {
    bodies.push({
      id: p.id, name: p.name, en: p.en, kind: p.kind,
      orbit: p.orbit, radius: p.radius, angle: p.angle, orbitSpeed: p.orbitSpeed,
      palette: p.palette, blurb: p.blurb, yield: p.yield,
      x: 0, y: 0, vx: 0, vy: 0, surveyed: false,
      // surface freckles, rolled once so the planet reads as a place
      spots: Array.from({ length: 9 }, () => ({
        a: rng() * Math.PI * 2,
        r: range(rng, 0.15, 0.8),
        s: range(rng, 0.08, 0.22),
        tone: rng(),
      })),
    });
  }

  bodies.push({
    id: STATION.id, name: STATION.name, en: STATION.en, kind: 'station',
    orbit: STATION.orbit, radius: STATION.radius, angle: STATION.angle,
    orbitSpeed: STATION.orbitSpeed, palette: ['#e8ecf2', '#7d8aa0', '#ffd76a'],
    blurb: STATION.blurb, x: 0, y: 0, vx: 0, vy: 0, surveyed: false, spots: [],
  });

  bodies.push({
    id: DERELICT.id, name: DERELICT.name, en: DERELICT.en, kind: 'derelict',
    orbit: DERELICT.orbit, radius: DERELICT.radius, angle: DERELICT.angle,
    orbitSpeed: DERELICT.orbitSpeed, palette: ['#6b7280', '#3a3f47', '#c9a86a'],
    blurb: DERELICT.blurb, yield: DERELICT.yield,
    x: 0, y: 0, vx: 0, vy: 0, surveyed: false, spots: [],
  });

  // Asteroid belt: rocks on slightly wobbly circular paths.
  const asteroids = [];
  for (let i = 0; i < CONFIG.asteroidBelt.count; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, CONFIG.asteroidBelt.inner, CONFIG.asteroidBelt.outer);
    asteroids.push({
      a, r,
      radius: range(rng, 7, 20),
      speed: range(rng, 0.004, 0.009) * (rng() > 0.5 ? 1 : -1),
      spin: range(rng, -0.6, 0.6),
      rot: rng() * Math.PI * 2,
      jag: range(rng, 0.75, 1.25),
      x: 0, y: 0,
    });
  }

  // Three relics, hidden until a scan passes near them.
  const relicSpots = [
    { angle: 2.9, orbit: 1080 },
    { angle: 5.9, orbit: 1250 },
    { angle: 1.7, orbit: 2620 },
  ];
  const relics = RELICS.map((def, i) => ({
    ...def,
    angle: relicSpots[i].angle,
    orbit: relicSpots[i].orbit,
    x: Math.cos(relicSpots[i].angle) * relicSpots[i].orbit,
    y: Math.sin(relicSpots[i].angle) * relicSpots[i].orbit,
    revealed: false,
    collected: false,
    pulse: rng() * Math.PI * 2,
  }));

  // Starfield: three parallax layers of fixed specks.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 150, 70][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: range(rng, -3200, 3200),
        y: range(rng, -3200, 3200),
        r: range(rng, 0.6, 1.6 + layer * 0.5),
        layer,
        tw: rng() * Math.PI * 2,
      });
    }
  }

  const world = { bodies, asteroids, relics, stars, time: 0 };
  placeBodies(world, 0);
  return world;
}

// Put every orbiting body where its angle says it should be at time t.
export function placeBodies(world, t) {
  for (const b of world.bodies) {
    if (b.orbit === 0) { b.x = 0; b.y = 0; continue; }
    const a = b.angle + b.orbitSpeed * t;
    b.x = Math.cos(a) * b.orbit;
    b.y = Math.sin(a) * b.orbit;
  }
  for (const rock of world.asteroids) {
    const a = rock.a + rock.speed * t;
    rock.x = Math.cos(a) * rock.r;
    rock.y = Math.sin(a) * rock.r;
    rock.rot += rock.spin * 0.016;
  }
  world.time = t;
}

export function bodyById(world, id) {
  return world.bodies.find((b) => b.id === id);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
