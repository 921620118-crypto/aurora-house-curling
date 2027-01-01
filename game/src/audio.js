// Small synthesized rink sounds: granite clicks, brush swishes, a soft chime.
// Everything is generated locally; the game loads no audio files.

let context = null;
let enabled = true;

export function setSoundEnabled(value) {
  enabled = value;
}

function ensureContext() {
  if (!enabled) return null;
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, seconds, gainValue, type) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

export function playRelease() {
  tone(180, 0.16, 0.05, 'triangle');
}

export function playHit(strength) {
  const ctx = ensureContext();
  if (!ctx) return;
  const clamped = Math.min(1, strength / 320);
  tone(620 + clamped * 500, 0.09, 0.04 + clamped * 0.11, 'square');
  tone(190, 0.13, 0.03 + clamped * 0.07, 'triangle');
}

export function playSweepTick() {
  const ctx = ensureContext();
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * 0.07);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2600;
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

export function playScore(points) {
  for (let i = 0; i < Math.min(4, Math.max(1, points)); i++) {
    setTimeout(() => tone(523 + i * 131, 0.28, 0.06, 'sine'), i * 110);
  }
}
