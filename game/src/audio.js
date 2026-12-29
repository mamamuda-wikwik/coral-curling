// Synthesised WebAudio sounds: granite rumble, brush swishes, stone clacks,
// a soft marimba-ish chime for scoring. No audio files, no network.

let ctx = null;
let master = null;
let rumbleGain = null;
let sweepGain = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Looping filtered noise = stone rumbling over pebbled ice.
  rumbleGain = loopNoise(240, 'lowpass', 0);
  // Brighter looping noise = brush sweeping.
  sweepGain = loopNoise(2600, 'bandpass', 0);
  return ctx;
}

function loopNoise(freq, type, gain) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.03 * white) / 1.03; // brown-ish for the rumble
    data[i] = type === 'lowpass' ? last * 3.2 : white * 0.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
  return g;
}

export function setRumble(level) {
  if (rumbleGain) rumbleGain.gain.setTargetAtTime(Math.min(0.5, level), ctx.currentTime, 0.08);
}
export function setSweep(level) {
  if (sweepGain) sweepGain.gain.setTargetAtTime(Math.min(0.35, level), ctx.currentTime, 0.05);
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

// Granite clack: short noise burst plus a woody knock, louder on hard hits.
export function clack(strength = 0.5) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.07);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 1900; filter.Q.value = 1.4;
  const g = ctx.createGain(); g.gain.value = 0.25 + strength * 0.75;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t);
  tone(210, 0.12, 'triangle', 0.18 + strength * 0.25, 120);
}

export function releaseWhoosh() { tone(320, 0.35, 'sine', 0.12, 90); }
export function chargeTick(power) { tone(300 + power * 700, 0.05, 'square', 0.045); }
export function scoreChime(points) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(4, 1 + points); i++) tone(notes[i], 0.5, 'triangle', 0.22, null, i * 0.11);
}
export function winFanfare() {
  [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.7, 'triangle', 0.24, null, i * 0.14));
}
export function uiClick() { tone(660, 0.07, 'triangle', 0.14, 880); }
// A sad two-note fall when a stone hogs or sails through the house.
export function sadSlide() { tone(392, 0.28, 'sine', 0.16, 262); tone(262, 0.4, 'sine', 0.14, 196, 0.22); }
// Hammer pass: a little wooden knock-knock at the start of an end.
export function hammerKnock() { tone(180, 0.1, 'square', 0.12, 110); tone(180, 0.1, 'square', 0.12, 110, 0.16); }
