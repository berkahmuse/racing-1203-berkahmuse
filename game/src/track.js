// Desert Canyon Rally track geometry: a closed dirt loop through a sun-baked canyon.
// The centreline is a Catmull-Rom spline through hand-placed control points; every
// gameplay query (off-road drag, checkpoints, rival lines, minimap) samples it.
export const TRACK_WIDTH = 150;
export const TOTAL_LAPS = 3;
export const CHECKPOINT_COUNT = 6;

const CONTROL_POINTS = [
  [0, -620], [430, -560], [720, -300], [660, 40], [900, 300], [760, 620],
  [360, 560], [180, 860], [-260, 900], [-620, 640], [-520, 260], [-860, 60],
  [-780, -340], [-420, -520],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildCentreline(samplesPerSpan = 28) {
  const pts = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n], p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n], p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < samplesPerSpan; s++) pts.push(catmullRom(p0, p1, p2, p3, s / samplesPerSpan));
  }
  return pts;
}

export const CENTRELINE = buildCentreline();

export function trackPointAt(fraction, lateral = 0) {
  const n = CENTRELINE.length;
  const f = ((fraction % 1) + 1) % 1;
  const idx = Math.floor(f * n) % n;
  const next = CENTRELINE[(idx + 1) % n], here = CENTRELINE[idx];
  const dx = next[0] - here[0], dy = next[1] - here[1];
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: here[0] + (-dy / len) * lateral,
    y: here[1] + (dx / len) * lateral,
    angle: Math.atan2(dy, dx),
    index: idx,
  };
}

export function nearestTrackSample(x, y, hintIndex = 0) {
  const n = CENTRELINE.length;
  let best = hintIndex % n, bestDist = Infinity;
  // Search a window around the hint first (cars move continuously), then fall
  // back to a full scan only if the window looks wrong (respawn / big jump).
  for (let k = -70; k <= 70; k++) {
    const i = ((hintIndex + k) % n + n) % n;
    const d = (CENTRELINE[i][0] - x) ** 2 + (CENTRELINE[i][1] - y) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  if (bestDist > 420 * 420) {
    for (let i = 0; i < n; i++) {
      const d = (CENTRELINE[i][0] - x) ** 2 + (CENTRELINE[i][1] - y) ** 2;
      if (d < bestDist) { bestDist = d; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestDist), fraction: best / n };
}

export function checkpointFraction(i) {
  // Checkpoint 0 is the start/finish line; 1..5 spread around the loop.
  return i / CHECKPOINT_COUNT;
}

export const BOOST_PADS = [
  { fraction: 0.10, lateral: -28 }, { fraction: 0.30, lateral: 30 },
  { fraction: 0.52, lateral: -24 }, { fraction: 0.71, lateral: 26 },
  { fraction: 0.90, lateral: 0 },
].map((p) => ({ ...p, ...trackPointAt(p.fraction, p.lateral) }));

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildScenery() {
  const rand = seededRandom(20261203);
  const cacti = [], rocks = [], mesas = [], tufts = [];
  for (let i = 0; i < 260; i++) {
    const x = -1250 + rand() * 2500, y = -1050 + rand() * 2350;
    const near = nearestTrackSample(x, y, Math.floor(rand() * CENTRELINE.length));
    const full = (() => { // exact clearance for scenery placement only
      let d = Infinity;
      for (const p of CENTRELINE) d = Math.min(d, (p[0] - x) ** 2 + (p[1] - y) ** 2);
      return Math.sqrt(d);
    })();
    if (full < TRACK_WIDTH / 2 + 46) continue;
    const roll = rand();
    if (roll < 0.42) cacti.push({ x, y, scale: 0.75 + rand() * 0.9, lean: (rand() - 0.5) * 0.16 });
    else if (roll < 0.72) rocks.push({ x, y, r: 17 + rand() * 30, seed: rand() * 10 });
    else tufts.push({ x, y, scale: 0.7 + rand() });
    void near;
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
    mesas.push({ x: Math.cos(a) * (1380 + rand() * 260), y: Math.sin(a) * (1180 + rand() * 240) + 120, w: 340 + rand() * 380, h: 120 + rand() * 130, tone: rand() });
  }
  // A few hero obstacles close to the racing line: hitting one costs real speed.
  const hazards = [0.18, 0.42, 0.63, 0.84].map((f, i) => {
    const p = trackPointAt(f, i % 2 ? 58 : -58);
    return i % 2 ? { kind: 'rock', x: p.x, y: p.y, r: 24, seed: i * 3.1 } : { kind: 'cactus', x: p.x, y: p.y, scale: 1.15, lean: 0.05 };
  });
  return { cacti, rocks, mesas, tufts, hazards };
}
