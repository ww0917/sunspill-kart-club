// Karts: arcade physics, AI drivers, items, collisions and race progress.
import { DRIVERS, ITEM_IDS, KART_R, TOTAL_LAPS, TRACK_HALF, angDiff, clamp } from './config.js';
import { gridSlot } from './track.js';

// Grid order (slot -> driver index): the player starts 3rd, in the thick of it.
const GRID_ORDER = [7, 3, 0, 1, 4, 2, 5, 6];

export function createKarts(track, rng) {
  const karts = DRIVERS.map((driver, i) => {
    const slot = GRID_ORDER.indexOf(i);
    const g = gridSlot(track, slot);
    return {
      i, driver, isPlayer: i === 0,
      x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0, speed: 0,
      idx: g.idx, s: g.s, lateral: g.lateral, total: g.s, prevS: g.s,
      lap: 1, position: slot + 1, finished: false, finishTime: null,
      item: null, itemTimer: 2 + rng() * 5,
      boostTimer: 0, spinTimer: 0, spinAngle: 0, shield: false,
      driftCharge: 0, drifting: false, offroad: false,
      lane: (rng() - 0.5) * 56, laneTimer: rng() * 4,
      lapStart: 0, bestLap: null, lastLap: null, wrongWay: false,
      wheelSpin: 0, squash: 0, steerVis: 0,
      startDelay: i === 0 ? 0 : 0.12 + rng() * 0.5,
    };
  });
  return karts;
}

export function resetKartToGrid(track, kart) {
  const slot = GRID_ORDER.indexOf(kart.i);
  const g = gridSlot(track, slot);
  Object.assign(kart, {
    x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0, speed: 0,
    idx: g.idx, s: g.s, lateral: g.lateral, total: g.s, prevS: g.s,
    lap: 1, position: slot + 1, finished: false, finishTime: null,
    item: null, boostTimer: 0, spinTimer: 0, spinAngle: 0, shield: false,
    driftCharge: 0, drifting: false, lapStart: 0, bestLap: null, lastLap: null,
  });
}

function grantItem(state, kart) {
  // Racers further back draw stronger items — keeps the pack honest.
  const r = state.rng();
  let id;
  if (kart.position <= 2) id = r < 0.45 ? 'honey' : r < 0.8 ? 'bubble' : 'berry';
  else if (kart.position <= 5) id = ITEM_IDS[(state.rng() * ITEM_IDS.length) | 0];
  else id = r < 0.45 ? 'berry' : r < 0.8 ? 'comet' : 'bubble';
  kart.item = id;
  if (kart.isPlayer) state.events.push({ type: 'pickup', kart });
}

export function useItem(state, kart) {
  if (!kart.item || kart.spinTimer > 0 || kart.finished) return;
  const id = kart.item;
  kart.item = null;
  if (id === 'berry') {
    kart.boostTimer = Math.max(kart.boostTimer, 1.7);
    if (kart.isPlayer) state.events.push({ type: 'boost', kart });
  } else if (id === 'bubble') {
    kart.shield = true;
    if (kart.isPlayer) state.events.push({ type: 'shield', kart });
  } else if (id === 'honey') {
    state.hazards.push({
      x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34,
      owner: kart.i, age: 0, life: 22,
    });
    if (kart.isPlayer) state.events.push({ type: 'drop', kart });
  } else if (id === 'comet') {
    // Target the kart directly ahead on race progress, else nearest rival.
    let target = null, bestGap = Infinity;
    for (const other of state.karts) {
      if (other === kart || other.finished) continue;
      const gap = other.total - kart.total;
      if (gap > 0 && gap < bestGap) { bestGap = gap; target = other; }
    }
    if (!target) {
      let bd = Infinity;
      for (const other of state.karts) {
        if (other === kart) continue;
        const d = Math.hypot(other.x - kart.x, other.y - kart.y);
        if (d < bd) { bd = d; target = other; }
      }
    }
    state.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 26, y: kart.y + Math.sin(kart.angle) * 26,
      angle: kart.angle, speed: 520, target, owner: kart.i, life: 6, trail: [],
    });
    if (kart.isPlayer) state.events.push({ type: 'comet', kart });
  }
}

function spinOut(state, kart, cause) {
  if (kart.shield) {
    kart.shield = false;
    state.events.push({ type: 'shieldPop', kart });
    return;
  }
  if (kart.spinTimer > 0) return;
  kart.spinTimer = 1.15;
  kart.boostTimer = 0;
  kart.driftCharge = 0;
  state.events.push({ type: 'spin', kart, cause });
}

export function aiControl(state, kart, dt) {
  const { track } = state;
  const diff = state.difficulty;
  // Reaction time off the line: nobody launches in perfect unison.
  if (state.raceTime < (kart.startDelay || 0)) return { throttle: 0, steer: 0, drift: false };
  kart.laneTimer -= dt;
  if (kart.laneTimer <= 0) {
    kart.laneTimer = 2.5 + state.rng() * 4;
    kart.lane = (state.rng() - 0.5) * 72 * kart.driver.aggression
      + Math.sin(kart.total * 0.004 + kart.i * 2.1) * 18;
  }
  // Nudge the racing line away from a kart just ahead.
  let lane = kart.lane;
  for (const other of state.karts) {
    if (other === kart) continue;
    const dx = other.x - kart.x, dy = other.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const side = -dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle);
    if (ahead > 0 && ahead < 85 && Math.abs(side) < 34) lane += side > 0 ? -42 : 42;
  }
  const look = 95 + Math.abs(kart.speed) * 0.42;
  const target = track.pointAt(kart.s + look, clamp(lane, -TRACK_HALF + 26, TRACK_HALF - 26));
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steer = clamp(angDiff(want, kart.angle) * 2.4, -1, 1);

  // Corner speed from curvature ahead, scaled by skill and difficulty.
  const curveAhead = Math.max(
    track.pts[(kart.idx + 18) % track.n].curve,
    track.pts[(kart.idx + 40) % track.n].curve,
  );
  let targetSpeed = 338 * diff.aiSpeed * (0.93 + kart.driver.skill * 0.09);
  targetSpeed *= clamp(1.12 - curveAhead * 0.85 * (2 - kart.driver.skill * diff.aiSkill), 0.52, 1.05);
  // Rubber-banding: the pack breathes around the player, never runs away.
  const gap = kart.total - state.karts[0].total;
  targetSpeed *= 1 - clamp(gap / 2600, -0.09, 0.09) * diff.rubber;
  if (kart.offroad) targetSpeed = Math.min(targetSpeed, 210);

  const throttle = kart.speed < targetSpeed ? 1 : (kart.speed > targetSpeed + 55 ? -0.7 : 0.15);
  // Occasional item use, sooner when aggressive or trailing.
  kart.itemTimer -= dt;
  if (kart.item && kart.itemTimer <= 0) {
    kart.itemTimer = 3 + state.rng() * 6;
    useItem(state, kart);
  }
  return { throttle, steer, drift: Math.abs(steer) > 0.82 && kart.speed > 240 && kart.driver.skill > 0.94 };
}

function stepKart(state, kart, control, dt) {
  const { track } = state;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fSpeed = kart.vx * fx + kart.vy * fy;
  let lSpeed = -kart.vx * fy + kart.vy * fx;
  kart.speed = fSpeed;

  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.spinAngle += dt * 11;
    fSpeed *= Math.pow(0.12, dt);
    lSpeed *= Math.pow(0.12, dt);
    control = { throttle: 0, steer: 0, drift: false };
  } else {
    kart.spinAngle = 0;
  }

  const boosting = kart.boostTimer > 0;
  if (boosting) kart.boostTimer -= dt;
  const maxSpeed = boosting ? 478 : 338;
  const accel = boosting ? 430 : 265;

  if (control.throttle > 0) fSpeed += accel * control.throttle * dt;
  else if (control.throttle < 0) {
    // Brake first, then reverse.
    fSpeed += (fSpeed > 12 ? 460 : 190) * control.throttle * dt;
  }
  // Drag and rolling resistance; grass and sand bite hard.
  const drag = kart.offroad && !boosting ? 1.55 : 0.42;
  fSpeed -= fSpeed * drag * dt * (Math.abs(fSpeed) > maxSpeed ? 2.6 : 1);
  if (!boosting && fSpeed > maxSpeed) fSpeed = Math.max(maxSpeed, fSpeed - 320 * dt);
  fSpeed = clamp(fSpeed, -118, 520);

  // Steering authority grows with speed, then eases at the top end.
  const speedFactor = clamp(Math.abs(fSpeed) / 150, 0, 1) * (1 - clamp((Math.abs(fSpeed) - 300) / 700, 0, 0.3));
  const wasDrifting = kart.drifting;
  kart.drifting = !!control.drift && Math.abs(control.steer) > 0.25 && fSpeed > 165;
  kart.steerVis += (control.steer - kart.steerVis) * Math.min(1, dt * 10);
  const turnRate = (kart.drifting ? 3.35 : 2.45) * speedFactor;
  kart.angle += control.steer * turnRate * dt * (fSpeed < 0 ? -1 : 1);

  if (kart.drifting) {
    kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
    if (state.rng() < 0.75) {
      state.particles.push({
        x: kart.x - fx * 14 + (state.rng() - 0.5) * 16,
        y: kart.y - fy * 14 + (state.rng() - 0.5) * 16,
        vx: -fx * 40 + (state.rng() - 0.5) * 60, vy: -fy * 40 + (state.rng() - 0.5) * 60,
        life: 0.5, maxLife: 0.5, r: 4 + state.rng() * 5,
        color: kart.driftCharge > 0.9 ? '#ffb03a' : kart.driftCharge > 0.45 ? '#59c2ff' : '#ffffff',
        kind: 'smoke',
      });
    }
  } else if (wasDrifting && kart.driftCharge > 0.45) {
    // Release a charged drift for a mini-turbo.
    kart.boostTimer = Math.max(kart.boostTimer, kart.driftCharge > 0.95 ? 0.95 : 0.55);
    if (kart.isPlayer) state.events.push({ type: 'boost', kart, mini: true });
    kart.driftCharge = 0;
  } else if (!kart.drifting) {
    kart.driftCharge = Math.max(0, kart.driftCharge - dt * 2.2);
  }

  // Grip: kill sideways velocity, less so while drifting (that's the slide).
  const grip = kart.drifting ? 2.1 : 9.5;
  lSpeed *= Math.exp(-grip * dt);
  if (kart.drifting) lSpeed += control.steer * Math.abs(fSpeed) * 0.55 * dt;

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fSpeed - nfy * lSpeed;
  kart.vy = nfy * fSpeed + nfx * lSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fSpeed;
  kart.wheelSpin += fSpeed * dt * 0.06;
  kart.squash = Math.max(0, kart.squash - dt * 4);

  if (boosting && state.rng() < 0.9) {
    state.particles.push({
      x: kart.x - nfx * 20, y: kart.y - nfy * 20,
      vx: -nfx * 130 + (state.rng() - 0.5) * 50, vy: -nfy * 130 + (state.rng() - 0.5) * 50,
      life: 0.34, maxLife: 0.34, r: 6 + state.rng() * 7, color: '#ff9a3d', kind: 'flame',
    });
  }

  // Progress along the centerline, unwrapped across the start line.
  const near = track.nearest(kart.x, kart.y, kart.idx);
  kart.idx = near.idx; kart.lateral = near.lateral;
  let delta = near.s - kart.prevS;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  kart.prevS = near.s;
  kart.s = near.s;
  const prevTotal = kart.total;
  kart.total += delta;
  kart.offroad = Math.abs(near.lateral) > TRACK_HALF + 4;
  kart.wrongWay = fSpeed > 60 && delta < -0.4;

  // Soft outer boundary: hedges shove a wandering kart back toward the road.
  if (Math.abs(near.lateral) > TRACK_HALF + 95) {
    const p = track.pts[near.idx];
    const sign = Math.sign(near.lateral);
    kart.x = p.x + p.nx * sign * (TRACK_HALF + 95);
    kart.y = p.y + p.ny * sign * (TRACK_HALF + 95);
    kart.vx *= 0.55; kart.vy *= 0.55;
  }

  // Lap timing and finishing.
  const lapLine = Math.floor(prevTotal / track.length);
  const newLapLine = Math.floor(kart.total / track.length);
  if (newLapLine > lapLine && kart.total > 0) {
    const lapTime = state.raceTime - kart.lapStart;
    if (lapLine >= 0 && lapTime > 5) {
      kart.lastLap = lapTime;
      if (kart.bestLap == null || lapTime < kart.bestLap) kart.bestLap = lapTime;
    }
    kart.lapStart = state.raceTime;
    if (kart.isPlayer && !kart.finished) {
      state.events.push({ type: kart.total >= TOTAL_LAPS * track.length ? 'finish' : 'lap', kart, lapTime });
    }
  }
  kart.lap = clamp(Math.floor(kart.total / track.length) + 1, 1, TOTAL_LAPS);
  if (!kart.finished && kart.total >= TOTAL_LAPS * track.length) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    if (!kart.isPlayer) state.events.push({ type: 'aiFinish', kart });
  }
}

function collideKarts(state) {
  const { karts } = state;
  for (let a = 0; a < karts.length; a++) {
    for (let b = a + 1; b < karts.length; b++) {
      const A = karts[a], B = karts[b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d2 = dx * dx + dy * dy, min = KART_R * 2 - 4;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) / 2;
      const nx = dx / d, ny = dy / d;
      A.x -= nx * push; A.y -= ny * push;
      B.x += nx * push; B.y += ny * push;
      const rel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.62;
        A.vx -= nx * impulse; A.vy -= ny * impulse;
        B.vx += nx * impulse; B.vy += ny * impulse;
        A.squash = B.squash = 1;
        if ((A.isPlayer || B.isPlayer) && -rel > 70) state.events.push({ type: 'bump', kart: state.karts[0] });
      }
    }
  }
}

export function updatePositions(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  state.standings = sorted;
  return sorted;
}

// One simulation step for the whole field. playerControl comes from input.
export function updateRace(state, dt, playerControl) {
  state.raceTime += dt;
  for (const kart of state.karts) {
    const control = kart.isPlayer
      ? playerControl
      : (kart.finished ? aiControl(state, kart, dt) : aiControl(state, kart, dt));
    if (kart.isPlayer && playerControl.item) useItem(state, kart);
    stepKart(state, kart, control, dt);
  }
  collideKarts(state);
  updatePositions(state);

  // Item pads: grant on touch, then regrow after a few seconds.
  for (const pad of state.track.pads) {
    if (!pad.active) {
      pad.timer -= dt;
      if (pad.timer <= 0) pad.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - pad.x, dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 30 * 30) {
        pad.active = false; pad.timer = 6;
        grantItem(state, kart);
        break;
      }
    }
  }

  // Honey slicks.
  for (const hz of state.hazards) {
    hz.age += dt;
    if (hz.age < 0.8) continue; // grace for the dropper
    for (const kart of state.karts) {
      if (kart.i === hz.owner && hz.age < 3) continue;
      const dx = kart.x - hz.x, dy = kart.y - hz.y;
      if (dx * dx + dy * dy < 26 * 26 && kart.spinTimer <= 0) {
        hz.life = 0;
        spinOut(state, kart, 'honey');
        break;
      }
    }
  }
  state.hazards = state.hazards.filter((h) => (h.life -= dt) > 0);

  // Comet sparks home in on their target.
  for (const pr of state.projectiles) {
    pr.life -= dt;
    if (pr.target && !pr.target.finished) {
      const want = Math.atan2(pr.target.y - pr.y, pr.target.x - pr.x);
      pr.angle += clamp(angDiff(want, pr.angle), -3.4 * dt, 3.4 * dt);
    }
    pr.x += Math.cos(pr.angle) * pr.speed * dt;
    pr.y += Math.sin(pr.angle) * pr.speed * dt;
    pr.trail.push({ x: pr.x, y: pr.y, life: 0.32 });
    if (pr.trail.length > 16) pr.trail.shift();
    for (const t of pr.trail) t.life -= dt;
    for (const kart of state.karts) {
      if (kart.i === pr.owner) continue;
      const dx = kart.x - pr.x, dy = kart.y - pr.y;
      if (dx * dx + dy * dy < 27 * 27) {
        pr.life = 0;
        spinOut(state, kart, 'comet');
        break;
      }
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);

  for (const p of state.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
}
