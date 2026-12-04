// render.js — one job: draw the world on the canvas. Camera, starfield,
// planets that read as places, the ship's silhouette, and every effect.

import { CONFIG } from './config.js';

export function makeCamera() {
  return { x: 0, y: 0, zoom: 0.85, shake: 0 };
}

export function updateCamera(camera, ship, input, canvas, dt) {
  const targetZoom = Math.min(
    CONFIG.cameraZoomMax,
    Math.max(CONFIG.cameraZoomMin, camera.zoom - input.zoom * 0.001),
  );
  input.zoom = 0;
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 6);
  // ease toward the ship, and shake briefly after a hit
  const k = Math.min(1, dt * 4);
  camera.x += (ship.x - camera.x) * k;
  camera.y += (ship.y - camera.y) * k;
  camera.shake = Math.max(0, camera.shake - dt * 14);
  void canvas;
}

function worldToScreen(camera, canvas, wx, wy) {
  const sx = (wx - camera.x) * camera.zoom + canvas.width / 2;
  const sy = (wy - camera.y) * camera.zoom + canvas.height / 2;
  return [sx, sy];
}

export function drawWorld(ctx, canvas, game) {
  const { world, ship, camera, scan, survey } = game;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // deep-space backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.55, '#0a1024');
  bg.addColorStop(1, '#120a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const shakeX = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 8 : 0;
  const shakeY = camera.shake > 0 ? (Math.random() - 0.5) * camera.shake * 8 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  drawStars(ctx, canvas, world, camera);

  // scan pulse, under the bodies so the ring reads through space
  if (scan.active) drawScan(ctx, canvas, game);

  for (const b of world.bodies) drawBody(ctx, canvas, camera, b, game.time);
  for (const rock of world.asteroids) drawRock(ctx, canvas, camera, rock);
  for (const relic of world.relics) drawRelic(ctx, canvas, camera, relic, game.time);
  if (survey.active) drawSurveyBeam(ctx, canvas, camera, game);

  drawShip(ctx, canvas, camera, ship, game.time);
  ctx.restore();
}

function drawStars(ctx, canvas, world, camera) {
  for (const s of world.stars) {
    const par = [0.25, 0.5, 0.8][s.layer];
    const sx = ((s.x - camera.x * par) * camera.zoom + canvas.width / 2 + 4000) % (canvas.width + 40) - 20;
    const sy = ((s.y - camera.y * par) * camera.zoom + canvas.height / 2 + 4000) % (canvas.height + 40) - 20;
    const tw = 0.55 + 0.45 * Math.sin(s.tw + performance.now() / 900);
    ctx.globalAlpha = tw * (0.5 + s.layer * 0.22);
    ctx.fillStyle = s.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScan(ctx, canvas, game) {
  const { camera, scan, ship } = game;
  const [sx, sy] = worldToScreen(camera, canvas, ship.x, ship.y);
  const r = scan.radius * camera.zoom;
  const fade = 1 - scan.radius / (CONFIG.scanRadius * 2);
  ctx.strokeStyle = `rgba(120, 220, 255, ${Math.max(0, fade) * 0.8})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(120, 220, 255, ${Math.max(0, fade) * 0.25})`;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBody(ctx, canvas, camera, b, time) {
  const [sx, sy] = worldToScreen(camera, canvas, b.x, b.y);
  const r = b.radius * camera.zoom;
  if (sx < -r - 80 || sx > canvas.width + r + 80 || sy < -r - 80 || sy > canvas.height + r + 80) return;

  if (b.kind === 'star') {
    // corona + granulation
    const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 2.6);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 140, 40, 0.18)');
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(sx - r * 0.2, sy - r * 0.2, r * 0.1, sx, sy, r);
    core.addColorStop(0, '#fff3c4');
    core.addColorStop(0.55, '#ffd76a');
    core.addColorStop(1, '#ff9a2a');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 140, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.82, time * 0.05, time * 0.05 + 4.2);
    ctx.stroke();
    label(ctx, sx, sy - r - 14, b.name, '#ffd76a');
    return;
  }

  // planet / station / derelict disc
  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  g.addColorStop(0, b.palette[2]);
  g.addColorStop(0.55, b.palette[0]);
  g.addColorStop(1, b.palette[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  // atmosphere rim, lit from the star (which sits at world 0,0)
  const lit = Math.atan2(0 - b.y, 0 - b.x);
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  ctx.arc(sx, sy, r - 1, lit - 1.1, lit + 1.1);
  ctx.stroke();

  if (b.kind === 'lava') {
    ctx.strokeStyle = 'rgba(255, 90, 20, 0.85)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 5; i++) {
      const a0 = i * 1.3 + time * 0.02;
      ctx.beginPath();
      ctx.arc(sx, sy, r * (0.35 + i * 0.12), a0, a0 + 1.1);
      ctx.stroke();
    }
  }
  if (b.kind === 'jungle' || b.kind === 'ice' || b.kind === 'desert' || b.kind === 'crater') {
    for (const s of b.spots) {
      const px = sx + Math.cos(s.a) * s.r * r;
      const py = sy + Math.sin(s.a) * s.r * r;
      ctx.fillStyle = s.tone > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.5, s.s * r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (b.kind === 'desert') {
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx, sy, r * (0.45 + i * 0.2), 0.4 + i * 0.7, 2.2 + i * 0.7);
      ctx.stroke();
    }
  }
  if (b.kind === 'station') {
    // ring + dock lights
    ctx.strokeStyle = '#e8ecf2';
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.35, r * 0.45, -0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + time * 0.3;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * r * 0.62, sy + Math.sin(a) * r * 0.62, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (b.kind === 'derelict') {
    ctx.strokeStyle = 'rgba(201, 168, 106, 0.9)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.7, sy);
    ctx.lineTo(sx + r * 0.7, sy - r * 0.25);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(sx + r * 0.2, sy - r * 0.1, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // surveyed mark
  if (b.surveyed) {
    ctx.fillStyle = '#7dffb0';
    ctx.font = `bold ${Math.max(11, r * 0.42)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✓', sx + r * 0.72, sy - r * 0.6);
  }
  label(ctx, sx, sy - r - 12, b.name, '#dfe8ff');
}

function label(ctx, x, y, text, color) {
  ctx.font = '600 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawRock(ctx, canvas, camera, rock) {
  const [sx, sy] = worldToScreen(camera, canvas, rock.x, rock.y);
  const r = rock.radius * camera.zoom;
  if (sx < -30 || sx > canvas.width + 30 || sy < -30 || sy > canvas.height + 30) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#8a7f74';
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rr = r * (i % 2 === 0 ? 1 : rock.jag);
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.2, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRelic(ctx, canvas, camera, relic, time) {
  if (!relic.revealed || relic.collected) return;
  const [sx, sy] = worldToScreen(camera, canvas, relic.x, relic.y);
  const pulse = 1 + 0.25 * Math.sin(time * 3 + relic.pulse);
  ctx.strokeStyle = 'rgba(125, 255, 176, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 16 * pulse * camera.zoom + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7dffb0';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 8 * camera.zoom);
  ctx.lineTo(sx + 6 * camera.zoom, sy + 6 * camera.zoom);
  ctx.lineTo(sx - 6 * camera.zoom, sy + 6 * camera.zoom);
  ctx.closePath();
  ctx.fill();
  label(ctx, sx, sy - 26, relic.name, '#7dffb0');
}

function drawSurveyBeam(ctx, canvas, camera, game) {
  const { ship, survey } = game;
  const [sx, sy] = worldToScreen(camera, canvas, ship.x, ship.y);
  const [tx, ty] = worldToScreen(camera, canvas, survey.target.x, survey.target.y);
  const p = survey.progress / survey.needed;
  ctx.strokeStyle = `rgba(125, 255, 176, ${0.35 + 0.45 * p})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  // progress ring around the ship
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, 26, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  ctx.stroke();
}

function drawShip(ctx, canvas, camera, ship, time) {
  const [sx, sy] = worldToScreen(camera, canvas, ship.x, ship.y);
  const s = camera.zoom;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);

  // engine flame: length follows the eased flame value, flickers
  if (ship.flame > 0.05) {
    const fl = (14 + Math.random() * 10) * ship.flame * s;
    const fg = ctx.createLinearGradient(0, 10 * s, 0, 10 * s + fl);
    fg.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    fg.addColorStop(0.5, 'rgba(255, 140, 40, 0.8)');
    fg.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-5 * s, 10 * s);
    ctx.lineTo(0, 10 * s + fl);
    ctx.lineTo(5 * s, 10 * s);
    ctx.closePath();
    ctx.fill();
  }

  // silhouette: a swept dart with a split tail, amber cockpit
  ctx.fillStyle = '#e8ecf2';
  ctx.beginPath();
  ctx.moveTo(0, -16 * s);
  ctx.lineTo(5 * s, -4 * s);
  ctx.lineTo(13 * s, 10 * s);
  ctx.lineTo(5 * s, 7 * s);
  ctx.lineTo(3 * s, 12 * s);
  ctx.lineTo(0, 8 * s);
  ctx.lineTo(-3 * s, 12 * s);
  ctx.lineTo(-5 * s, 7 * s);
  ctx.lineTo(-13 * s, 10 * s);
  ctx.lineTo(-5 * s, -4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a3140';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 3.2 * s, 5.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // running light blinks
  if (Math.sin(time * 4) > 0) {
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.arc(0, 10 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // low-hull warning ring
  if (ship.hull <= 30 && ship.hull > 0) {
    ctx.strokeStyle = `rgba(255, 90, 90, ${0.4 + 0.4 * Math.sin(time * 6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}
