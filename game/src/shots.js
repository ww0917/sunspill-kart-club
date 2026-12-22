// Deterministic screenshot staging (?shot=grid|race|item|finish&seed=7).
// Each scene is a real race state — same physics, HUD and rendering — posed
// at a lively moment so the screenshots show the game as it actually plays.
import { TOTAL_LAPS } from './config.js';
import { updatePositions } from './karts.js';

function place(state, kart, s, lateral, speed, total) {
  const p = state.track.pointAt(s, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.idx = p.idx; kart.s = ((s % state.track.length) + state.track.length) % state.track.length;
  kart.prevS = kart.s; kart.lateral = lateral;
  kart.total = total;
  kart.lap = Math.min(TOTAL_LAPS, Math.max(1, Math.floor(total / state.track.length) + 1));
  kart.offroad = false;
}

function seedParticles(state, kart, color, count, spread = 46) {
  for (let i = 0; i < count; i++) {
    const back = 18 + state.rng() * spread;
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * back + (state.rng() - 0.5) * 18,
      y: kart.y - Math.sin(kart.angle) * back + (state.rng() - 0.5) * 18,
      vx: 0, vy: 0, life: 0.3, maxLife: 0.34,
      r: 5 + state.rng() * 7, color, kind: 'flame',
    });
  }
}

export function stageShot(state, shot) {
  const L = state.track.length;
  const [player, ...rivals] = state.karts;
  state.shotMode = true;

  if (shot === 'grid') {
    state.phase = 'countdown';
    state.countdown = 1.35; // all three red lights lit
    state.raceTime = 0;
    const focus = state.track.pointAt(-95, 0);
    state.cam = { x: focus.x + 60, y: focus.y - 30, zoom: 1.02 };
    player.item = null;
    return;
  }

  if (shot === 'race') {
    // Lap 2, the pack bunched through the bend by the second item-pad row.
    state.phase = 'race';
    state.raceTime = 47.6;
    const s0 = L * 0.305;
    const order = [3, 0, 7, 1, 4, 2, 6, 5]; // driver indices, front to back
    order.forEach((driverIdx, i) => {
      const kart = state.karts[driverIdx];
      const back = i * 52 + (i % 2) * 14;
      place(state, kart, s0 - back, [-30, 26, -8, 38, -40, 12, -22, 30][i], 305 - i * 6, L + s0 - back);
      kart.lapStart = 24.2;
      kart.bestLap = 23.4 + i * 0.5;
    });
    player.item = 'berry';
    player.boostTimer = 0.9;
    seedParticles(state, player, '#ff9a3d', 16);
    state.karts[7].shield = true;
    state.hazards.push({ x: player.x - Math.cos(player.angle) * 95, y: player.y - Math.sin(player.angle) * 95, owner: 2, age: 2, life: 20 });
    state.toast = { text: 'LAP 2 — GO GO GO!', until: state.time + 99, color: '#ffd23f', size: 40 };
    updatePositions(state);
    state.cam = { x: player.x + Math.cos(player.angle) * 90, y: player.y + Math.sin(player.angle) * 90, zoom: 0.98 };
    return;
  }

  if (shot === 'item') {
    // Player has just fired a Comet Spark at the leader by the pad row,
    // bubble shield up, Turbo Berry in reserve.
    state.phase = 'race';
    state.raceTime = 71.3;
    const s0 = L * 0.525;
    const order = [1, 0, 4, 7, 3, 2, 5, 6];
    order.forEach((driverIdx, i) => {
      const kart = state.karts[driverIdx];
      const back = i * 58;
      place(state, kart, s0 - back, [18, -24, 34, -38, 6, -14, 40, -30][i], 315 - i * 7, L * 2 + s0 - back);
      kart.lapStart = 48.9;
      kart.bestLap = 22.8 + i * 0.4;
    });
    player.item = 'berry';
    player.shield = true;
    player.boostTimer = 0.6;
    seedParticles(state, player, '#ff9a3d', 12);
    const leader = state.karts[1];
    state.projectiles.push({
      x: player.x + (leader.x - player.x) * 0.55,
      y: player.y + (leader.y - player.y) * 0.55,
      angle: Math.atan2(leader.y - player.y, leader.x - player.x),
      speed: 520, target: leader, owner: 0, life: 3,
      trail: Array.from({ length: 10 }, (_, i) => ({
        x: player.x + (leader.x - player.x) * (0.55 - i * 0.035),
        y: player.y + (leader.y - player.y) * (0.55 - i * 0.035),
        life: 0.3 - i * 0.025,
      })),
    });
    state.hazards.push({ x: player.x - Math.cos(player.angle) * 80, y: player.y - Math.sin(player.angle) * 80, owner: 0, age: 2, life: 20 });
    state.toast = { text: 'COMET SPARK!', until: state.time + 99, color: '#ffd23f', size: 42 };
    updatePositions(state);
    state.cam = { x: player.x + Math.cos(player.angle) * 80, y: player.y + Math.sin(player.angle) * 80, zoom: 0.98 };
    return;
  }

  if (shot === 'finish') {
    // Player crosses the chequered line first on lap 3, confetti falling,
    // final standings on the right.
    state.phase = 'finished';
    state.raceTime = 69.8;
    const order = [0, 3, 1, 7, 4, 2, 6, 5];
    order.forEach((driverIdx, i) => {
      const kart = state.karts[driverIdx];
      const s = 64 - i * 54;
      place(state, kart, s, [-18, 30, -38, 12, -6, 40, -28, 22][i], 320 - i * 10, TOTAL_LAPS * L + s);
      kart.lap = TOTAL_LAPS;
      kart.bestLap = 21.9 + i * 0.5;
      kart.lastLap = 22.6 + i * 0.4;
      kart.lapStart = 69.8 - kart.lastLap;
      if (i < 3) { kart.finished = true; kart.finishTime = 69.8 + i * 1.7; }
    });
    player.finished = true;
    player.finishTime = 69.8;
    player.boostTimer = 0.8;
    seedParticles(state, player, '#ff9a3d', 16);
    updatePositions(state);
    const focus = state.track.pointAt(10, 0);
    // Shift the world left so the winner and the line sit clear of the panel.
    state.cam = { x: focus.x + 250, y: focus.y - 70, zoom: 0.92 };
    state.confetti = [];
    const colors = ['#e63b2e', '#ffd23f', '#2e7de6', '#2fae5f', '#ff8fb2', '#ffffff'];
    for (let i = 0; i < 170; i++) {
      state.confetti.push({
        x: state.rng() * 1280, y: state.rng() * 800,
        vx: (state.rng() - 0.5) * 40, vy: 55 + state.rng() * 95,
        w: 6 + state.rng() * 7, h: 4 + state.rng() * 6,
        rot: state.rng() * Math.PI, vr: (state.rng() - 0.5) * 6,
        color: colors[(state.rng() * colors.length) | 0],
      });
    }
  }
}
