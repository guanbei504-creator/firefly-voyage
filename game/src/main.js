// main.js — one job: boot the game, run the fixed-step loop, and wire the
// canvas, the HUD and the screenshot staging together.

import { CONFIG } from './config.js';
import { hashSeed } from './rng.js';
import { makeGame, startGame, update, logLine, surveyedCount, relicsFound, seedFinale } from './game.js';
import { makeInput, attachInput } from './input.js';
import { makeAudio, toggleMute } from './audio.js';
import { drawWorld, updateCamera } from './render.js';
import { buildUI, refreshHUD, refreshObjectives, pushLog, showScreen, TITLE_HTML, endHTML } from './ui.js';

const params = new URLSearchParams(location.search);
const seedText = params.get('seed') || 'lantern-1';
const seed = hashSeed(seedText);
const shotKind = params.get('shot'); // cover | survey | scan | finale, or null

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const uiRoot = document.getElementById('ui');
const ui = buildUI(uiRoot);

const game = makeGame(seed);
const input = makeInput();
const audio = makeAudio();

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
}
window.addEventListener('resize', resize);
resize();

const hooks = {
  onLog: (entry) => pushLog(ui, entry),
  onEnd: (won) => {
    showScreen(ui, endHTML(won, game));
    bindEndButton();
  },
  toggleMute: () => {
    const muted = toggleMute(audio);
    logLine(game, muted ? '静音已开。' : '静音已关。');
  },
  restart: () => location.reload(),
  togglePause: () => {
    if (game.state === 'playing') {
      game.state = 'paused';
      showScreen(ui, '<div class="card"><h1>暂停</h1><p>按 P 或点一下继续。</p><button id="resumeBtn">继续飞</button></div>');
      document.getElementById('resumeBtn').addEventListener('click', () => {
        game.state = 'playing';
        showScreen(ui, '');
      });
    } else if (game.state === 'paused') {
      game.state = 'playing';
      showScreen(ui, '');
    }
  },
  confirm: () => {
    if (game.state === 'title') beginPlay();
  },
};

attachInput(input, canvas, hooks);

function bindEndButton() {
  const btn = document.getElementById('againBtn');
  if (btn) btn.addEventListener('click', () => location.reload());
}

function beginPlay() {
  showScreen(ui, '');
  startGame(game);
  if (!game.logEntries.length) {
    const entry = logLine(game, '萤火号离港。14 天，4 处天体，3 件遗物，一条回家的路。');
    pushLog(ui, entry);
  }
}

// ---- screenshot staging: same game, driven by its own autopilot ----
if (shotKind === 'cover') {
  showScreen(ui, TITLE_HTML);
  document.getElementById('startBtn').addEventListener('click', beginPlay);
  // the cover is the title over the live system; ready once painted
  window.setTimeout(() => { window.__shotReady = true; }, 2500);
  game.shot = { kind: 'cover' };
} else if (shotKind) {
  showScreen(ui, '');
  startGame(game);
  game.shot = { kind: shotKind };
  if (shotKind === 'finale') seedFinale(game, hooks);
} else {
  showScreen(ui, TITLE_HTML);
  document.getElementById('startBtn').addEventListener('click', beginPlay);
}

// ---- fixed-step loop: 60 Hz physics, render every frame ----
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  acc += elapsed;
  while (acc >= STEP) {
    update(game, input, audio, STEP, hooks);
    acc -= STEP;
  }
  updateCamera(game.camera, game.ship, input, canvas, elapsed);
  drawWorld(ctx, canvas, game);
  refreshHUD(ui, game);
  refreshObjectives(ui, game);
  if (game.shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// expose a little state for the screenshot driver and for debugging
window.__game = game;
window.__shotReady = false;
