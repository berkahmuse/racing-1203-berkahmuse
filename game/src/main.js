// Desert Canyon Rally — race loop, input, checkpoints, laps and HUD.
// Keyboard: W/A/S/D or arrows, Space handbrake, R restart. Mouse hold steers
// toward the pointer. Three laps, six checkpoints a lap, boost pads on the dirt.
import { BOOST_PADS, CHECKPOINT_COUNT, TOTAL_LAPS, buildScenery, checkpointFraction, trackPointAt } from './track.js';
import { collideWithHazards, makePlayer, makeRivals, racePosition, updatePlayer, updateRival } from './cars.js';
import { drawMinimap, drawWorld } from './render.js';
import { chime, engineSound, ensureAudio } from './audio.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const minimapCtx = document.getElementById('minimap').getContext('2d');
const el = (id) => document.getElementById(id);
const scenery = buildScenery();
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  phase: 'menu', time: 0, raceTime: 0, lapStart: 0, bestLap: null,
  countdown: 0, messageUntil: 0, player: makePlayer(), rivals: makeRivals(),
  camX: 0, camY: 0, zoom: 0.9,
};
const keys = new Set();
const mouse = { down: false, x: 0, y: 0 };

function formatTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function resetRace() {
  state.player = makePlayer();
  state.rivals = makeRivals();
  state.raceTime = 0; state.lapStart = 0; state.bestLap = null;
  state.camX = state.player.x; state.camY = state.player.y;
}

function startRace() {
  ensureAudio();
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.2;
  el('startBtn').textContent = 'RESTART RACE';
}

function readInput() {
  const input = {
    throttle: keys.has('KeyW') || keys.has('ArrowUp'),
    brake: keys.has('KeyS') || keys.has('ArrowDown'),
    steer: (keys.has('KeyA') || keys.has('ArrowLeft') ? -1 : 0) + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0),
    handbrake: keys.has('Space'),
  };
  if (mouse.down && state.phase === 'racing') {
    input.throttle = true;
    const worldX = state.camX + (mouse.x - canvas.width / 2) / state.zoom;
    const worldY = state.camY + (mouse.y - canvas.height / 2) / state.zoom;
    const wanted = Math.atan2(worldY - state.player.y, worldX - state.player.x);
    const diff = Math.atan2(Math.sin(wanted - state.player.angle), Math.cos(wanted - state.player.angle));
    input.steer = Math.max(-1, Math.min(1, diff * 2.2));
  }
  return input;
}

function checkCheckpoint() {
  const player = state.player;
  const target = trackPointAt(checkpointFraction(player.checkpoint), 0);
  if (Math.hypot(player.x - target.x, player.y - target.y) > 105) return;
  if (player.checkpoint === 0) {
    const lapTime = state.raceTime - state.lapStart;
    if (state.bestLap == null || lapTime < state.bestLap) state.bestLap = lapTime;
    state.lapStart = state.raceTime;
    if (player.lap >= TOTAL_LAPS) { finishRace(); return; }
    player.lap += 1;
    flashMessage(`LAP ${player.lap}`, `Last lap ${formatTime(lapTime)} — best ${formatTime(state.bestLap)}`);
    chime(true);
  } else {
    flashMessage(`CHECKPOINT ${player.checkpoint} / ${CHECKPOINT_COUNT}`, 'Gold gate cleared');
    chime(false);
  }
  player.checkpoint = (player.checkpoint + 1) % CHECKPOINT_COUNT;
}

function finishRace() {
  state.phase = 'finished';
  state.player.finished = true;
  const pos = racePosition(state.player, state.rivals);
  flashMessage(pos === 1 ? 'YOU WIN THE RALLY!' : `FINISHED P${pos}`, `Total ${formatTime(state.raceTime)} · Best lap ${formatTime(state.bestLap)} · Press R to race again`, 9999);
  chime(true);
}

function flashMessage(text, sub, seconds = 1.6) {
  el('message').textContent = text;
  el('subMessage').textContent = sub;
  state.messageUntil = state.time + seconds;
}

function checkBoostPads() {
  const player = state.player;
  for (const pad of BOOST_PADS) {
    if (Math.hypot(player.x - pad.x, player.y - pad.y) < 52 && player.boost <= 0) {
      player.boost = 1.15;
      flashMessage('BOOST!', 'Hold the line through the dust', 0.9);
      chime(true);
    }
  }
}

function spawnDust(dt) {
  const p = state.player;
  if (Math.abs(p.speed) > 90 && (p.offRoad || p.drifting)) {
    for (let i = 0; i < 3; i++) {
      p.dust.push({
        x: p.x - Math.cos(p.angle) * 34 + (Math.random() - 0.5) * 22,
        y: p.y - Math.sin(p.angle) * 34 + (Math.random() - 0.5) * 22,
        r: 9 + Math.random() * 16, life: 0.9,
      });
    }
  }
  for (const d of p.dust) { d.life -= dt * 1.4; d.r += dt * 26; }
  p.dust = p.dust.filter((d) => d.life > 0).slice(-90);
  if (p.drifting) {
    p.skid.push({ x1: p.x, y1: p.y, x2: p.x - p.vx * dt, y2: p.y - p.vy * dt });
    if (p.skid.length > 220) p.skid.shift();
  }
}

function update(dt) {
  state.time += dt;
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    el('message').textContent = state.countdown > 0.2 ? String(Math.min(3, n)) : 'GO!';
    el('subMessage').textContent = 'Three laps · six checkpoints a lap · boost pads are gold';
    if (state.countdown <= 0) { state.phase = 'racing'; state.messageUntil = state.time + 0.8; }
  } else if (state.phase === 'racing') {
    state.raceTime += dt;
    const input = readInput();
    const prevX = state.player.x, prevY = state.player.y;
    const near = updatePlayer(state.player, input, dt);
    const hit = collideWithHazards(state.player, scenery.hazards);
    if (hit) flashMessage(hit.kind === 'rock' ? 'ROCK!' : 'CACTUS!', 'That cost real speed', 1.0);
    state.player.progress = (state.player.lap - 1) + near.fraction;
    for (const rival of state.rivals) updateRival(rival, state.player.progress, state.raceTime, dt);
    checkCheckpoint();
    checkBoostPads();
    spawnDust(dt);
    void prevX; void prevY;
    if (state.time > state.messageUntil) { el('message').textContent = ''; el('subMessage').textContent = ''; }
  } else if (state.phase === 'menu') {
    // Slow orbit over the start line behind the title.
    const p = trackPointAt(0.99, 0);
    state.camX = p.x + Math.sin(state.time * 0.12) * 120;
    state.camY = p.y + Math.cos(state.time * 0.12) * 80;
  }
  if (state.phase !== 'menu') {
    const lookAhead = 0.32;
    const tx = state.player.x + state.player.vx * lookAhead;
    const ty = state.player.y + state.player.vy * lookAhead;
    state.camX += (tx - state.camX) * Math.min(1, dt * 4.5);
    state.camY += (ty - state.camY) * Math.min(1, dt * 4.5);
  }
  const targetZoom = state.phase === 'menu' ? 0.72 : 0.98 - Math.min(0.22, Math.abs(state.player.speed) / 2600);
  state.zoom += (targetZoom - state.zoom) * Math.min(1, dt * 2.5);
  engineSound(state.player.speed / 640, state.phase === 'racing');
}

function updateHud() {
  const p = state.player;
  el('lapLine').textContent = `LAP ${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`;
  el('posLine').textContent = `POSITION ${racePosition(p, state.rivals)} / 4`;
  el('timeLine').textContent = `TIME ${formatTime(state.raceTime)}`;
  el('bestLine').textContent = `BEST LAP ${formatTime(state.bestLap)}`;
  el('speedValue').textContent = String(Math.round(Math.abs(p.speed) * 0.36));
  el('boostFill').style.width = `${Math.min(100, (p.boost / 1.15) * 100)}%`;
  el('checkpointPanel').firstChild.textContent = `CHECKPOINT ${p.checkpoint === 0 ? CHECKPOINT_COUNT : p.checkpoint} / ${CHECKPOINT_COUNT}`;
  el('nextHint').textContent = p.checkpoint === 0 ? 'Finish line next!' : 'Follow the gold arrow';
}

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'KeyR') startRace();
  if (e.code === 'Enter' && state.phase !== 'racing') startRace();
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; ensureAudio(); });
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
addEventListener('pointerup', () => { mouse.down = false; });
el('startBtn').addEventListener('click', startRace);

// Deterministic staging for screenshots: ?shot=start|play|boost|finish places the
// field mid-action so a real render shows the complete game at a glance.
function stageShot(mode) {
  resetRace();
  state.phase = 'racing';
  const place = (fraction, lateral, speed, lap, checkpoint, raceTime, bestLap) => {
    const p = trackPointAt(fraction, lateral);
    Object.assign(state.player, {
      x: p.x, y: p.y, angle: p.angle, sampleIndex: p.index, speed,
      vx: Math.cos(p.angle) * speed, vy: Math.sin(p.angle) * speed,
      lap, checkpoint, progress: (lap - 1) + fraction,
    });
    state.raceTime = raceTime; state.bestLap = bestLap; state.lapStart = raceTime - 41.2;
    state.camX = p.x; state.camY = p.y; state.zoom = 0.86;
  };
  if (mode === 'start') {
    state.phase = 'countdown'; state.countdown = 2.4;
    place(0.985, 26, 0, 1, 1, 0, null);
    el('message').textContent = '3';
    el('subMessage').textContent = 'Desert Canyon Rally — three laps, six checkpoints a lap';
  } else if (mode === 'boost') {
    place(0.098, -20, 560, 2, 1, 96.4, 48.21);
    state.player.boost = 0.9;
    flashMessage('BOOST!', 'Gold pads launch you down the canyon', 9999);
  } else if (mode === 'finish') {
    place(0.962, 8, 430, 3, 0, 148.73, 47.86);
    flashMessage('FINAL LAP — FINISH AHEAD', 'Checkered line, best lap 0:47.86', 9999);
  } else {
    place(0.34, -14, 385, 1, 3, 37.58, null);
    state.player.drifting = true;
    flashMessage('', '', 0);
  }
  state.rivals.forEach((rival, i) => {
    rival.fraction = (state.player.progress + 0.012 - i * 0.009) % 1;
    rival.lap = state.player.lap;
    rival.progress = state.player.progress + 0.012 - i * 0.009;
    const p = trackPointAt(rival.fraction, -34 + i * 30);
    rival.x = p.x; rival.y = p.y; rival.angle = p.angle;
  });
  spawnDust(0.016);
}
if (shotMode) stageShot(shotMode);
else { resetRace(); }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shotMode) update(dt);
  else state.time += dt;
  drawWorld(ctx, { camX: state.camX, camY: state.camY, zoom: state.zoom, w: canvas.width, h: canvas.height }, scenery, state);
  drawMinimap(minimapCtx, state);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
