// Rendering: layered desert, dirt ribbon track, canyon mesas, dust and cars.
// Everything is drawn with canvas paths — no images, no network.
import { BOOST_PADS, CENTRELINE, TRACK_WIDTH, checkpointFraction, trackPointAt } from './track.js';

function traceCentreline(ctx) {
  ctx.beginPath();
  CENTRELINE.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
}

export function drawWorld(ctx, view, scenery, state) {
  const { camX, camY, zoom, w, h } = view;
  ctx.fillStyle = '#e8b96f';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  drawSandPatches(ctx, camX, camY, w / zoom, h / zoom);
  for (const mesa of scenery.mesas) drawMesa(ctx, mesa);
  drawTrack(ctx);
  drawBoostPads(ctx, state.time);
  drawFinishLine(ctx);
  drawCheckpointGate(ctx, state);
  for (const tuft of scenery.tufts) drawTuft(ctx, tuft);
  for (const rock of scenery.rocks) drawRock(ctx, rock);
  for (const cactus of scenery.cacti) drawCactus(ctx, cactus);
  for (const hazard of scenery.hazards) {
    if (hazard.kind === 'rock') drawRock(ctx, hazard); else drawCactus(ctx, hazard);
    ctx.strokeStyle = 'rgba(255,240,200,.55)';
    ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(hazard.x, hazard.y, 38, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  drawSkidsAndDust(ctx, state.player);
  for (const rival of state.rivals) drawCar(ctx, rival, false);
  drawCar(ctx, state.player, true);
  drawNextCheckpointArrow(ctx, state);
  ctx.restore();
  drawVignette(ctx, w, h);
}

function drawSandPatches(ctx, camX, camY, vw, vh) {
  // Deterministic speckle grid so the ground reads as moving under the car.
  const step = 150;
  const x0 = Math.floor((camX - vw / 2) / step) * step;
  const y0 = Math.floor((camY - vh / 2) / step) * step;
  for (let x = x0; x < camX + vw / 2 + step; x += step) {
    for (let y = y0; y < camY + vh / 2 + step; y += step) {
      const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      ctx.fillStyle = hash > 0.5 ? 'rgba(255,222,160,.35)' : 'rgba(190,120,55,.22)';
      ctx.beginPath();
      ctx.ellipse(x + hash * 80, y + hash * 55, 46 + hash * 60, 18 + hash * 24, hash * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMesa(ctx, mesa) {
  const tone = mesa.tone > 0.5 ? '#b45a32' : '#c46a3a';
  ctx.fillStyle = 'rgba(120,55,25,.35)';
  ctx.beginPath(); ctx.ellipse(mesa.x + 26, mesa.y + mesa.h * 0.55, mesa.w * 0.55, mesa.h * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.moveTo(mesa.x - mesa.w / 2, mesa.y + mesa.h / 2);
  ctx.lineTo(mesa.x - mesa.w * 0.34, mesa.y - mesa.h / 2);
  ctx.lineTo(mesa.x + mesa.w * 0.34, mesa.y - mesa.h / 2);
  ctx.lineTo(mesa.x + mesa.w / 2, mesa.y + mesa.h / 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,205,150,.5)';
  ctx.fillRect(mesa.x - mesa.w * 0.34, mesa.y - mesa.h / 2, mesa.w * 0.68, 13);
  ctx.fillStyle = 'rgba(90,35,15,.35)';
  ctx.fillRect(mesa.x - mesa.w * 0.42, mesa.y - mesa.h * 0.08, mesa.w * 0.84, 10);
}

function drawTrack(ctx) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  traceCentreline(ctx);
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = TRACK_WIDTH + 34; ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = '#c98d52'; ctx.lineWidth = TRACK_WIDTH; ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = 'rgba(255,226,175,.5)'; ctx.lineWidth = TRACK_WIDTH - 52; ctx.stroke();
  // Twin tyre lines worn into the dirt.
  for (const lateral of [-34, 34]) {
    ctx.beginPath();
    for (let i = 0; i <= CENTRELINE.length; i += 4) {
      const p = trackPointAt((i % CENTRELINE.length) / CENTRELINE.length, lateral);
      i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(110,66,32,.4)'; ctx.lineWidth = 9; ctx.stroke();
  }
  // Edge stones alternating cream and rust so corners read at speed.
  for (let i = 0; i < CENTRELINE.length; i += 7) {
    for (const side of [-1, 1]) {
      const p = trackPointAt(i / CENTRELINE.length, side * (TRACK_WIDTH / 2 + 9));
      ctx.fillStyle = (i / 7) % 2 ? '#f4e3c2' : '#a34a28';
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawBoostPads(ctx, time) {
  for (const pad of BOOST_PADS) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(255,150,30,${0.55 * pulse})`;
    ctx.fillRect(-34, -30, 68, 60);
    ctx.fillStyle = '#ffe45e';
    for (const off of [-18, 2]) {
      ctx.beginPath();
      ctx.moveTo(off, -24); ctx.lineTo(off + 20, 0); ctx.lineTo(off, 24);
      ctx.lineTo(off + 9, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawFinishLine(ctx) {
  const p = trackPointAt(0, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const cell = 15, rows = Math.floor(TRACK_WIDTH / cell);
  for (let r = 0; r < rows; r++) for (let c = 0; c < 3; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#201812' : '#fff8ec';
    ctx.fillRect(-22 + c * cell, -TRACK_WIDTH / 2 + r * cell, cell, cell);
  }
  ctx.restore();
  // Start gantry posts + banner.
  for (const side of [-1, 1]) {
    const post = trackPointAt(0, side * (TRACK_WIDTH / 2 + 26));
    ctx.fillStyle = '#6e3b1c'; ctx.fillRect(post.x - 7, post.y - 7, 14, 14);
  }
}

function drawCheckpointGate(ctx, state) {
  if (state.phase !== 'racing') return;
  const p = trackPointAt(checkpointFraction(state.player.checkpoint), 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  ctx.fillStyle = 'rgba(255,210,62,.30)';
  ctx.fillRect(-10, -TRACK_WIDTH / 2, 20, TRACK_WIDTH);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(-3, -TRACK_WIDTH / 2, 6, TRACK_WIDTH);
  ctx.restore();
}

function drawNextCheckpointArrow(ctx, state) {
  if (state.phase !== 'racing') return;
  const target = trackPointAt(checkpointFraction(state.player.checkpoint), 0);
  const angle = Math.atan2(target.y - state.player.y, target.x - state.player.x);
  const ax = state.player.x + Math.cos(angle) * 86;
  const ay = state.player.y + Math.sin(angle) * 86;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(angle);
  ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = 'rgba(90,45,0,.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawCactus(ctx, c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.lean); ctx.scale(c.scale, c.scale);
  ctx.fillStyle = 'rgba(90,45,15,.35)';
  ctx.beginPath(); ctx.ellipse(10, 16, 24, 9, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2f7d46'; ctx.strokeStyle = '#1e5c31'; ctx.lineWidth = 3;
  const arm = (x, y, w, h) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke(); };
  arm(-10, -42, 20, 72); arm(-30, -24, 13, 34); arm(-30, -24, 24, 13);
  arm(17, -34, 13, 40); arm(6, -34, 24, 13);
  ctx.fillStyle = '#ff7d9c'; ctx.beginPath(); ctx.arc(0, -46, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRock(ctx, rock) {
  ctx.save(); ctx.translate(rock.x, rock.y);
  ctx.fillStyle = 'rgba(90,45,15,.35)';
  ctx.beginPath(); ctx.ellipse(8, rock.r * 0.55, rock.r * 1.05, rock.r * 0.42, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9a6a4a'; ctx.strokeStyle = '#6e452a'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const rr = rock.r * (0.78 + 0.3 * Math.abs(Math.sin(rock.seed + i * 2.3)));
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.82;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,225,180,.45)';
  ctx.beginPath(); ctx.ellipse(-rock.r * 0.3, -rock.r * 0.35, rock.r * 0.4, rock.r * 0.2, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTuft(ctx, tuft) {
  ctx.strokeStyle = 'rgba(150,110,45,.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + i * 7 * tuft.scale, tuft.y - (16 - Math.abs(i) * 3) * tuft.scale); ctx.stroke();
  }
}

function drawSkidsAndDust(ctx, player) {
  ctx.strokeStyle = 'rgba(70,40,18,.45)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const s of player.skid) { ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke(); }
  for (const d of player.dust) {
    ctx.fillStyle = `rgba(238,205,150,${Math.max(0, d.life) * 0.5})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawCar(ctx, car, isPlayer) {
  ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(80,40,12,.4)';
  ctx.beginPath(); ctx.ellipse(4, 7, 36, 20, 0, 0, Math.PI * 2); ctx.fill();
  // Wheels (front pair turns with steering for the player).
  ctx.fillStyle = '#241a12';
  const wheel = (x, y, steer = 0) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer);
    ctx.beginPath(); ctx.roundRect(-11, -6, 22, 12, 5); ctx.fill(); ctx.restore();
  };
  const steer = isPlayer ? (car.steerVisual || 0) * 0.45 : 0;
  wheel(22, -21, steer); wheel(22, 21, steer); wheel(-23, -21); wheel(-23, 21);
  // Buggy body with nose, roof, stripe and roll cage.
  ctx.fillStyle = car.style.body; ctx.strokeStyle = 'rgba(50,20,5,.75)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(38, 0); ctx.lineTo(24, -17); ctx.lineTo(-26, -19); ctx.lineTo(-36, -10);
  ctx.lineTo(-36, 10); ctx.lineTo(-26, 19); ctx.lineTo(24, 17); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = car.style.stripe; ctx.fillRect(-34, -5, 68, 10);
  ctx.fillStyle = car.style.roof;
  ctx.beginPath(); ctx.roundRect(-14, -13, 30, 26, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b3a44';
  ctx.beginPath(); ctx.roundRect(2, -11, 12, 22, 5); ctx.fill();
  ctx.fillStyle = '#fff6cf';
  ctx.beginPath(); ctx.arc(34, -10, 4.5, 0, Math.PI * 2); ctx.arc(34, 10, 4.5, 0, Math.PI * 2); ctx.fill();
  if (isPlayer && car.boost > 0) {
    ctx.fillStyle = 'rgba(255,160,40,.85)';
    ctx.beginPath(); ctx.moveTo(-37, -9); ctx.lineTo(-68 - Math.random() * 22, 0); ctx.lineTo(-37, 9);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (!isPlayer) {
    ctx.fillStyle = 'rgba(255,248,236,.95)';
    ctx.font = '900 15px Verdana'; ctx.textAlign = 'center';
    ctx.fillText(car.style.name, car.x, car.y - 38);
  }
}

function drawVignette(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(70,30,0,.30)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

export function drawMinimap(ctx, state) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(232,185,111,.9)'; ctx.fillRect(0, 0, w, h);
  const xs = CENTRELINE.map((p) => p[0]), ys = CENTRELINE.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const sx = (w - 18) / (maxX - minX), sy = (h - 18) / (maxY - minY);
  const px = (x) => 9 + (x - minX) * sx, py = (y) => 9 + (y - minY) * sy;
  ctx.beginPath();
  CENTRELINE.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p[0]), py(p[1])) : ctx.lineTo(px(p[0]), py(p[1]))));
  ctx.closePath();
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2; ctx.stroke();
  const cp = trackPointAt(checkpointFraction(state.player.checkpoint), 0);
  ctx.fillStyle = '#ffd23e'; ctx.beginPath(); ctx.arc(px(cp.x), py(cp.y), 5, 0, Math.PI * 2); ctx.fill();
  for (const r of state.rivals) {
    ctx.fillStyle = r.style.body; ctx.beginPath(); ctx.arc(px(r.x), py(r.y), 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e8442e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px(state.player.x), py(state.player.y), 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}
