// audio.js — one job: every sound the game makes, synthesized live with
// WebAudio. No audio files, nothing fetched: oscillators and filtered noise.

export function makeAudio() {
  return {
    ctx: null, muted: false, thrustGain: null, thrustSrc: null, master: null,
  };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!ensure(audio) || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function audioThrust(audio, on) {
  if (!ensure(audio)) return;
  if (audio.ctx.state === 'suspended') audio.ctx.resume();
  if (on && !audio.thrustSrc) {
    const len = audio.ctx.sampleRate * 1;
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filt = audio.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 320;
    const g = audio.ctx.createGain();
    g.gain.value = 0.0;
    src.connect(filt);
    filt.connect(g);
    g.connect(audio.master);
    src.start();
    g.gain.linearRampToValueAtTime(audio.muted ? 0 : 0.12, audio.ctx.currentTime + 0.15);
    audio.thrustSrc = src;
    audio.thrustGain = g;
  } else if (!on && audio.thrustSrc) {
    const src = audio.thrustSrc;
    const g = audio.thrustGain;
    g.gain.linearRampToValueAtTime(0, audio.ctx.currentTime + 0.12);
    window.setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 200);
    audio.thrustSrc = null;
    audio.thrustGain = null;
  }
  if (audio.thrustGain) audio.thrustGain.gain.value = audio.muted ? 0 : 0.12;
}

export function audioScan(audio) {
  tone(audio, 880, 0.7, 'sine', 0.16, 220);
  tone(audio, 1320, 0.5, 'sine', 0.07, 440);
}

export function audioSurveyTick(audio) {
  tone(audio, 520, 0.09, 'square', 0.05);
}

export function audioSurveyDone(audio) {
  tone(audio, 523, 0.16, 'sine', 0.14);
  window.setTimeout(() => tone(audio, 784, 0.24, 'sine', 0.14), 120);
}

export function audioPickup(audio) {
  [660, 880, 1174].forEach((f, i) => {
    window.setTimeout(() => tone(audio, f, 0.18, 'triangle', 0.12), i * 90);
  });
}

export function audioAlarm(audio) {
  tone(audio, 220, 0.3, 'sawtooth', 0.08, 160);
}

export function audioWin(audio) {
  [523, 659, 784, 1046].forEach((f, i) => {
    window.setTimeout(() => tone(audio, f, 0.35, 'sine', 0.13), i * 160);
  });
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}
