// input.js — one job: turn keyboard, mouse and the autopilot into one
// plain input state the physics step reads.

export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    brake: false, survey: false, scan: false,
    vector: null, // autopilot writes a thrust vector here instead of keys
    zoom: 0, // accumulated wheel delta, consumed by the camera
    mouseX: 0, mouseY: 0,
    clicked: false, // a mouse click (fires a scan, like Space)
    anyKey: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'brake', ShiftRight: 'brake',
  KeyE: 'survey',
  KeyQ: 'scan', Space: 'scan',
};

export function attachInput(input, canvas, hooks) {
  const down = (e) => {
    if (e.code === 'Space') e.preventDefault();
    const field = KEYMAP[e.code];
    if (field) input[field] = true;
    if (e.code === 'KeyM') hooks.toggleMute();
    if (e.code === 'KeyR') hooks.restart();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.togglePause();
    if (e.code === 'Enter') hooks.confirm();
    input.anyKey = true;
  };
  const up = (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    for (const k of ['up', 'down', 'left', 'right', 'brake', 'survey', 'scan']) input[k] = false;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.zoom += e.deltaY;
  }, { passive: false });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('pointerdown', (e) => {
    input.clicked = true;
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
    hooks.confirm();
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}
