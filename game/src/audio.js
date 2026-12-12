// Tiny WebAudio synth: no audio files, every sound is an oscillator envelope.
let ctx = null;
let muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(); const gain = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.12, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const gain = c.createGain(); gain.gain.value = vol;
  const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 1400;
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t);
}
export const sfx = {
  card: () => { noise(0.09, 0.07); tone(520, 0.08, 'triangle', 0.05, 760); },
  hit: () => { noise(0.16, 0.18); tone(150, 0.18, 'sawtooth', 0.13, 60); },
  bigHit: () => { noise(0.28, 0.24); tone(110, 0.3, 'sawtooth', 0.18, 42); },
  block: () => { tone(320, 0.14, 'square', 0.07, 240); noise(0.08, 0.05); },
  hurt: () => { tone(220, 0.22, 'sawtooth', 0.13, 90); },
  poison: () => { tone(700, 0.24, 'sine', 0.09, 280); },
  buff: () => { tone(440, 0.14, 'triangle', 0.1); tone(660, 0.18, 'triangle', 0.1, null, 0.09); },
  gold: () => { tone(1180, 0.1, 'sine', 0.09); tone(1560, 0.16, 'sine', 0.09, null, 0.07); },
  heal: () => { tone(523, 0.2, 'sine', 0.09); tone(784, 0.3, 'sine', 0.09, null, 0.12); },
  death: () => { tone(300, 0.5, 'sawtooth', 0.12, 50); noise(0.4, 0.1); },
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.12, null, i * 0.14)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.42, 'triangle', 0.12, null, i * 0.18)); },
  click: () => tone(700, 0.05, 'triangle', 0.05),
};
