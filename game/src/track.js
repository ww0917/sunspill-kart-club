// The Sunspill circuit: a closed Catmull-Rom loop sampled into a centerline
// with arc lengths, tangents and normals. Everything else (grid, item pads,
// minimap, progress) is measured against this line.
import { TRACK_HALF, clamp } from './config.js';
import { makeRng } from './random.js';

// Control points, driven counter-clockwise starting on the home straight.
const CONTROL = [
  [620, 1380], [1120, 1380], [1620, 1320], [1980, 1060], [1940, 700],
  [1620, 540], [1780, 270], [1380, 175], [1010, 385], [660, 215],
  [310, 305], [225, 660], [540, 860], [360, 1120],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(seed) {
  const per = 64; // samples per control segment
  const pts = [];
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      pts.push({ x, y });
    }
  }
  const n = pts.length;
  let length = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.s = length;
    length += a.seg;
  }
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n], next = pts[(i + 1) % n];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / m; pts[i].ty = dy / m;       // tangent (direction of travel)
    pts[i].nx = -pts[i].ty; pts[i].ny = pts[i].tx; // left normal
    pts[i].angle = Math.atan2(pts[i].ty, pts[i].tx);
  }
  // Curvature: how sharply the heading changes just ahead (AI braking).
  // Separate pass — it reads tangents of samples further along the loop.
  for (let i = 0; i < n; i++) {
    const ahead = pts[(i + 26) % n];
    let d = Math.abs(ahead.angle - pts[i].angle);
    if (d > Math.PI) d = Math.PI * 2 - d;
    pts[i].curve = d;
  }

  const track = {
    pts, n, length,
    bounds: { minX: 0, minY: 0, maxX: 2200, maxY: 1560 },
    pads: [], trees: [], flowers: [], bales: [], tyres: [], arrows: [],
  };

  // Point at arc-distance s (wraps), shifted sideways by `lateral`.
  track.pointAt = (s, lateral = 0) => {
    let d = ((s % length) + length) % length;
    // binary search the sample whose arc range contains d
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (pts[mid].s <= d) lo = mid; else hi = mid - 1;
    }
    const a = pts[lo], b = pts[(lo + 1) % n];
    const t = a.seg > 0 ? clamp((d - a.s) / a.seg, 0, 1) : 0;
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    return {
      x: x + a.nx * lateral, y: y + a.ny * lateral,
      angle: a.angle, tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, idx: lo, curve: a.curve,
    };
  };

  // Nearest centerline sample near a hint index. Returns signed lateral offset
  // (positive = left of travel) and the arc distance s of that sample.
  track.nearest = (x, y, hint = 0) => {
    let best = hint, bestD = Infinity;
    for (let k = -70; k <= 70; k++) {
      const i = ((hint + k) % n + n) % n;
      const dx = x - pts[i].x, dy = y - pts[i].y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    const p = pts[best];
    const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
    const along = (x - p.x) * p.tx + (y - p.y) * p.ty;
    return { idx: best, s: p.s + along, lateral, dist: Math.sqrt(bestD), curve: p.curve };
  };
  track.nearestGlobal = (x, y) => {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < n; i += 4) {
      const dx = x - pts[i].x, dy = y - pts[i].y, d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return track.nearest(x, y, best);
  };

  // Item pads: rows of three glowing pads at set fractions of the lap.
  const padRows = [0.10, 0.30, 0.52, 0.72, 0.90];
  for (const f of padRows) {
    for (const lat of [-42, 0, 42]) {
      const p = track.pointAt(f * length, lat);
      track.pads.push({ x: p.x, y: p.y, s: f * length, lateral: lat, active: true, timer: 0, phase: (f * 10 + lat) % 6.28 });
    }
  }
  // Direction arrows painted on the asphalt before bends.
  for (const f of [0.06, 0.20, 0.36, 0.47, 0.63, 0.79, 0.95]) {
    const p = track.pointAt(f * length, 0);
    track.arrows.push({ x: p.x, y: p.y, angle: p.angle });
  }

  // Scenery, seeded so a given ?seed= always grows the same club grounds.
  const rng = makeRng(seed * 7919 + 13);
  const clearOf = (x, y, d) => {
    for (let i = 0; i < n; i += 6) {
      const dx = x - pts[i].x, dy = y - pts[i].y;
      if (dx * dx + dy * dy < d * d) return false;
    }
    return true;
  };
  for (let tries = 0; tries < 900 && track.trees.length < 150; tries++) {
    const x = -80 + rng() * 2360, y = -60 + rng() * 1680;
    if (!clearOf(x, y, TRACK_HALF + 55)) continue;
    track.trees.push({ x, y, r: 22 + rng() * 30, hue: rng(), pine: rng() < 0.35 });
  }
  const petal = ['#ff8fb2', '#ffd23f', '#ffffff', '#c39bff', '#ff7a59'];
  for (let tries = 0; tries < 1400 && track.flowers.length < 420; tries++) {
    const x = rng() * 2200, y = rng() * 1560;
    if (!clearOf(x, y, TRACK_HALF + 14)) continue;
    track.flowers.push({ x, y, c: petal[(rng() * petal.length) | 0], r: 2.5 + rng() * 2.5 });
  }
  // Hay bales and tyre stacks guarding the outside of bends.
  for (let i = 0; i < n; i += 46) {
    const p = pts[i];
    if (p.curve < 0.35) continue;
    const side = (i / 46) % 2 === 0 ? 1 : -1;
    const x = p.x + p.nx * side * (TRACK_HALF + 34);
    const y = p.y + p.ny * side * (TRACK_HALF + 34);
    if ((i / 46) % 3 === 0) track.tyres.push({ x, y });
    else track.bales.push({ x, y, a: p.angle });
  }
  return track;
}

// Starting grid: two columns behind the line, pole on the left.
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2 === 0 ? -34 : 34;
  const s = -74 - row * 58;
  const p = track.pointAt(s, col);
  return { x: p.x, y: p.y, angle: p.angle, s, lateral: col, idx: p.idx };
}
