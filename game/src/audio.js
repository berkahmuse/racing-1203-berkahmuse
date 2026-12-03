// Tiny WebAudio engine hum + checkpoint chime, generated in code (no audio files).
let ctx = null, osc = null, gain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    osc = ctx.createOscillator(); gain = ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.value = 55; gain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, racing) {
  if (!ctx || !osc) return;
  osc.frequency.value = 52 + Math.abs(speedRatio) * 165;
  gain.gain.value = racing ? 0.035 + Math.abs(speedRatio) * 0.05 : 0;
}

export function chime(high = false) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.value = high ? 1180 : 880;
  g.gain.setValueAtTime(0.12, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + 0.3);
}
