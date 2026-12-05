"use client";
// Sons suaves sintetizados com Web Audio (sem arquivos externos) + uma caixinha de música original em loop.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, vol = 0.12, type: OscillatorType = "triangle", dest?: AudioNode) {
  const c = audio(); if (!c || !master) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g); g.connect(dest ?? master);
  o.start(start); o.stop(start + dur + 0.05);
}

export type Sfx = "pop" | "select" | "success" | "whoosh" | "tick" | "reveal" | "error" | "heart";

let sfxEnabled = true;
export function setSfxEnabled(v: boolean) { sfxEnabled = v; }

export function play(s: Sfx) {
  if (!sfxEnabled) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.01;
  switch (s) {
    case "pop": tone(880, t, 0.09, 0.08, "sine"); tone(1320, t + 0.03, 0.08, 0.05, "sine"); break;
    case "select": tone(660, t, 0.12, 0.08); tone(990, t + 0.05, 0.14, 0.06); break;
    case "heart": tone(784, t, 0.12, 0.07, "sine"); tone(1047, t + 0.08, 0.2, 0.07, "sine"); break;
    case "tick": tone(1200, t, 0.05, 0.06, "square"); break;
    case "error": tone(330, t, 0.16, 0.07, "sine"); tone(262, t + 0.1, 0.22, 0.06, "sine"); break;
    case "whoosh": {
      const n = c.createBufferSource(); const buf = c.createBuffer(1, c.sampleRate * 0.35, c.sampleRate);
      const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(3000, t + 0.3);
      const g = c.createGain(); g.gain.value = 0.05; n.buffer = buf; n.connect(f); f.connect(g); g.connect(master!); n.start(t); break;
    }
    case "success": [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.08, 0.3, 0.07)); break;
    case "reveal": [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.09, 0.5, 0.06, "sine")); break;
  }
}

/* ── caixinha de música ── */
// Melodia original em pentatônica (C D E G A), 32 passos; 0 = pausa.
const MELODY = [
  659, 0, 784, 880, 784, 0, 659, 587, 523, 0, 587, 659, 587, 0, 0, 0,
  659, 0, 784, 880, 1047, 0, 880, 784, 659, 0, 587, 523, 587, 0, 0, 0,
];
const BASS = [131, 0, 0, 0, 196, 0, 0, 0, 220, 0, 0, 0, 196, 0, 0, 0, 175, 0, 0, 0, 196, 0, 0, 0, 131, 0, 0, 0, 196, 0, 0, 0];
let musicTimer: number | null = null;
let step = 0;
let nextTime = 0;
let musicBus: GainNode | null = null;

export function startMusic() {
  const c = audio(); if (!c || !master || musicTimer != null) return;
  musicBus = c.createGain(); musicBus.gain.value = 0.55;
  const delay = c.createDelay(); delay.delayTime.value = 0.33;
  const fb = c.createGain(); fb.gain.value = 0.28;
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600;
  musicBus.connect(lp); lp.connect(master); lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(master);
  nextTime = c.currentTime + 0.1; step = 0;
  const STEP = 0.24;
  musicTimer = window.setInterval(() => {
    while (nextTime < c.currentTime + 0.3) {
      const m = MELODY[step % MELODY.length]; const b = BASS[step % BASS.length];
      if (m) tone(m, nextTime, 0.9, 0.05, "triangle", musicBus!);
      if (m) tone(m * 2, nextTime, 0.35, 0.012, "sine", musicBus!);
      if (b) tone(b, nextTime, 1.4, 0.035, "sine", musicBus!);
      nextTime += STEP; step++;
    }
  }, 90);
}

export function stopMusic() {
  if (musicTimer != null) { clearInterval(musicTimer); musicTimer = null; }
  if (musicBus && ctx) { musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2); musicBus = null; }
}

export function vibrate(ms = 12) {
  try { if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms); } catch { /* iOS não suporta */ }
}
