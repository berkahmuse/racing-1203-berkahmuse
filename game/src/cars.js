// Cars: the player's rally buggy physics and three rival drivers who follow the
// centreline with their own lateral line, pace and rubber-banding.
import { CENTRELINE, TRACK_WIDTH, nearestTrackSample, trackPointAt } from './track.js';

export const PLAYER_STYLE = { body: '#e8442e', roof: '#fff3d6', stripe: '#ffd23e', name: 'YOU' };
export const RIVAL_STYLES = [
  { body: '#2e7fd9', roof: '#dff2ff', stripe: '#ffffff', name: 'AZUL' },
  { body: '#37a852', roof: '#eaffea', stripe: '#ffe45e', name: 'VERDE' },
  { body: '#8b4fd8', roof: '#f3e8ff', stripe: '#ffb340', name: 'VIOLETA' },
];

export function makePlayer() {
  const start = trackPointAt(0.985, 26);
  return {
    x: start.x, y: start.y, angle: start.angle, vx: 0, vy: 0,
    speed: 0, steerVisual: 0, boost: 0, sampleIndex: start.index,
    lap: 1, checkpoint: 1, progress: 0, finished: false, style: PLAYER_STYLE,
    dust: [], skid: [],
  };
}

export function makeRivals() {
  return RIVAL_STYLES.map((style, i) => {
    const fraction = 0.995 - i * 0.006;
    const p = trackPointAt(fraction, -30 + i * 4);
    return {
      style, fraction, lateral: -30 + i * 22, basePace: 0.0305 - i * 0.0011,
      wobble: i * 2.1, x: p.x, y: p.y, angle: p.angle, speed: 0,
      lap: 1, progress: fraction - 1, finished: false,
    };
  });
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function updatePlayer(car, input, dt) {
  const forwardX = Math.cos(car.angle), forwardY = Math.sin(car.angle);
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const lateralSpeed = -car.vx * forwardY + car.vy * forwardX;

  const near = nearestTrackSample(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  const offRoad = near.distance > TRACK_WIDTH / 2;

  const maxSpeed = car.boost > 0 ? 640 : 470;
  if (input.throttle) forwardSpeed += (offRoad ? 190 : 330) * dt;
  if (input.brake) forwardSpeed -= (forwardSpeed > 8 ? 460 : 190) * dt;
  if (car.boost > 0) { forwardSpeed += 520 * dt; car.boost = Math.max(0, car.boost - dt); }

  const drag = offRoad ? 1.15 : 0.32;
  forwardSpeed -= forwardSpeed * drag * dt;
  forwardSpeed = Math.max(-130, Math.min(maxSpeed, forwardSpeed));

  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 150);
  const steerRate = 2.35 * speedFactor * (input.handbrake ? 1.55 : 1);
  car.angle += input.steer * steerRate * dt * Math.sign(forwardSpeed || 1);
  car.steerVisual += (input.steer - car.steerVisual) * Math.min(1, dt * 10);

  // Grip: kill most sideways velocity, less while handbraking (drift) or off-road.
  const grip = input.handbrake ? 2.2 : offRoad ? 3.4 : 7.5;
  const keptLateral = lateralSpeed * Math.exp(-grip * dt);
  const nfX = Math.cos(car.angle), nfY = Math.sin(car.angle);
  car.vx = nfX * forwardSpeed - nfY * keptLateral;
  car.vy = nfY * forwardSpeed + nfX * keptLateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = forwardSpeed;
  car.offRoad = offRoad;
  car.drifting = Math.abs(keptLateral) > 85 && Math.abs(forwardSpeed) > 120;
  return near;
}

export function collideWithHazards(car, hazards) {
  for (const h of hazards) {
    const r = h.kind === 'rock' ? h.r : 20;
    const dx = car.x - h.x, dy = car.y - h.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < r + 20) {
      car.x = h.x + (dx / d) * (r + 20);
      car.y = h.y + (dy / d) * (r + 20);
      car.vx *= 0.32; car.vy *= 0.32; car.boost = 0;
      return h;
    }
  }
  return null;
}

export function updateRival(rival, playerProgress, raceTime, dt) {
  if (rival.finished) return;
  // Gentle rubber-band keeps the field close without ever feeling scripted.
  const gap = playerProgress - rival.progress;
  const pace = rival.basePace * (1 + Math.max(-0.10, Math.min(0.13, gap * 0.35)));
  const ahead = trackPointAt(rival.fraction + 0.012, rival.lateral);
  const here = trackPointAt(rival.fraction, rival.lateral);
  const curve = Math.abs(wrapAngle(ahead.angle - here.angle));
  const cornerFactor = Math.max(0.55, 1 - curve * 2.4);
  rival.fraction += pace * cornerFactor * dt;
  rival.lateral += Math.sin(raceTime * 0.35 + rival.wobble) * 14 * dt;
  rival.lateral = Math.max(-46, Math.min(46, rival.lateral));
  if (rival.fraction >= 1) { rival.fraction -= 1; rival.lap += 1; }
  rival.progress = (rival.lap - 1) + rival.fraction;
  const p = trackPointAt(rival.fraction, rival.lateral);
  rival.x = p.x; rival.y = p.y; rival.angle = p.angle;
  rival.speed = pace * cornerFactor * CENTRELINE.length * 4.4;
}

export function racePosition(player, rivals) {
  return 1 + rivals.filter((r) => r.progress > player.progress).length;
}
