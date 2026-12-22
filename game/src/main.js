// Sunspill Kart Club — game state, phases and the main loop.
// Title -> countdown lights -> 3 laps against seven AI rivals -> standings.
import { DIFFICULTIES, ITEMS, TOTAL_LAPS, clamp, fmtTime, ordinal } from './config.js';
import { makeRng, seedFromUrl, shotFromUrl } from './random.js';
import { buildTrack } from './track.js';
import { createKarts, resetKartToGrid, updateRace, updatePositions, aiControl } from './karts.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { draw, TITLE_BUTTONS, FINISH_BUTTONS } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const seed = seedFromUrl();
const shot = shotFromUrl();

const state = {
  seed,
  rng: makeRng(seed * 2654435761),
  track: buildTrack(seed),
  karts: [],
  standings: [],
  hazards: [],
  projectiles: [],
  particles: [],
  confetti: [],
  events: [],
  phase: 'title',
  difficultyIndex: 1,
  difficulty: DIFFICULTIES[1],
  raceTime: 0,
  countdown: 0,
  countStage: 0,
  falseStart: false,
  falseStartTimer: 0,
  time: 0,
  cam: { x: 900, y: 1250, zoom: 0.72 },
  toast: null,
  muted: false,
  shotMode: false,
  finishCelebrated: false,
};
state.karts = createKarts(state.track, state.rng);
updatePositions(state);

const input = new Input(canvas);
const sound = new SoundBank();
input.onFirstGesture = () => sound.unlock();

function toast(text, color = '#ffd23f', size = 44, secs = 2.2) {
  state.toast = { text, color, size, until: state.time + secs };
}

function resetRace() {
  state.rng = makeRng(seed * 2654435761 + (state.raceCount = (state.raceCount || 0) + 1) * 97);
  for (const kart of state.karts) resetKartToGrid(state.track, kart);
  for (const pad of state.track.pads) { pad.active = true; pad.timer = 0; }
  state.hazards = [];
  state.projectiles = [];
  state.particles = [];
  state.confetti = [];
  state.events = [];
  state.raceTime = 0;
  state.falseStart = false;
  state.falseStartTimer = 0;
  state.finishCelebrated = false;
  updatePositions(state);
  snapCameraToPlayer(0.92);
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.countStage = 0;
  sound.unlock();
}

function snapCameraToPlayer(zoom = 0.95) {
  const p = state.karts[0];
  state.cam = { x: p.x + Math.cos(p.angle) * 70, y: p.y + Math.sin(p.angle) * 70, zoom };
}

function spawnConfetti() {
  const colors = ['#e63b2e', '#ffd23f', '#2e7de6', '#2fae5f', '#ff8fb2', '#ffffff'];
  for (let i = 0; i < 180; i++) {
    state.confetti.push({
      x: Math.random() * 1280, y: -30 - Math.random() * 420,
      vx: (Math.random() - 0.5) * 50, vy: 70 + Math.random() * 110,
      w: 6 + Math.random() * 7, h: 4 + Math.random() * 6,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 7,
      color: colors[(Math.random() * colors.length) | 0],
    });
  }
}

function handleEvents() {
  for (const ev of state.events) {
    const player = state.karts[0];
    switch (ev.type) {
      case 'pickup':
        sound.pickup();
        toast(`${ITEMS[player.item].icon} ${ITEMS[player.item].name}!`, ITEMS[player.item].color, 36, 1.5);
        break;
      case 'boost': sound.boost(); break;
      case 'shield': sound.shieldPop(); toast('🫧 Bubble Shield up!', '#aee6ff', 34, 1.4); break;
      case 'shieldPop':
        sound.shieldPop();
        if (ev.kart.isPlayer) toast('🫧 Shield saved you!', '#aee6ff', 36, 1.6);
        break;
      case 'drop': toast('🍯 Honey Slick dropped!', '#f5a623', 34, 1.4); break;
      case 'comet': toast('☄️ Comet Spark away!', '#ffd23f', 36, 1.4); break;
      case 'spin':
        sound.spin();
        if (ev.kart.isPlayer) toast(ev.cause === 'honey' ? '🍯 Stuck in honey!' : '☄️ Comet got you!', '#ff8f8f', 38, 1.6);
        else if (ev.cause === 'comet') toast(`☄️ ${ev.kart.driver.name} spins out!`, '#ffd23f', 34, 1.5);
        break;
      case 'bump': sound.bump(); break;
      case 'lap': {
        sound.lap();
        const lap = player.lap;
        if (lap >= TOTAL_LAPS) toast('🏁 FINAL LAP!', '#ffd23f', 50, 2.4);
        else toast(`LAP ${lap}/${TOTAL_LAPS} · ${fmtTime(ev.lapTime)}`, '#ffffff', 40, 2.0);
        break;
      }
      case 'finish':
        if (!state.finishCelebrated) {
          state.finishCelebrated = true;
          state.phase = 'finished';
          sound.fanfare();
          spawnConfetti();
        }
        break;
      default: break;
    }
  }
  state.events = [];
}

function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

function updateTitle() {
  // Slow pan across the grid behind the title panel.
  const focus = state.track.pointAt(-60 + Math.sin(state.time * 0.11) * 260, 0);
  state.cam.x += (focus.x - state.cam.x) * 0.02;
  state.cam.y += ((focus.y - 90) - state.cam.y) * 0.02;
  state.cam.zoom += (0.78 - state.cam.zoom) * 0.02;

  for (let i = 0; i < 3; i++) {
    if (input.takePressed('Digit' + (i + 1))) {
      state.difficultyIndex = i;
      state.difficulty = DIFFICULTIES[i];
      sound.blip(660 + i * 110, 0.09, 'triangle', 0.15);
    }
  }
  if (input.takePressed('Enter') || input.takePressed('Space')) { startCountdown(); return; }
  if (input.takeClick()) {
    const { x, y } = input.mouse;
    const idx = TITLE_BUTTONS.difficulties.findIndex((b) => inRect(x, y, b));
    if (idx >= 0) {
      state.difficultyIndex = idx;
      state.difficulty = DIFFICULTIES[idx];
      sound.blip(660 + idx * 110, 0.09, 'triangle', 0.15);
    } else if (inRect(x, y, TITLE_BUTTONS.start)) {
      startCountdown();
    }
  }
}

function updateCountdown(dt) {
  const before = state.countdown;
  state.countdown -= dt;
  const stage = state.countdown > 2.7 ? 0 : state.countdown > 1.8 ? 1 : state.countdown > 0.9 ? 2 : 3;
  if (stage > state.countStage && stage < 3) { state.countStage = stage; sound.count(false); }
  // Jumping the lights: holding throttle before GO earns a slow getaway.
  const control = input.drive();
  if (state.countdown > 0.15 && control.throttle > 0) state.falseStart = true;
  if (before > 0 && state.countdown <= 0) {
    state.phase = 'race';
    state.raceTime = 0;
    for (const kart of state.karts) kart.lapStart = 0;
    sound.count(true);
    if (state.falseStart) {
      state.falseStartTimer = 1.3;
      toast('False start — slow getaway!', '#ffb03a', 38, 2.0);
    } else {
      toast('GO! 🏁', '#7dff8a', 58, 1.4);
    }
  }
  followCamera(dt);
}

function followCamera(dt) {
  const p = state.karts[0];
  const look = clamp(p.speed * 0.34, -40, 150);
  const tx = p.x + Math.cos(p.angle) * look;
  const ty = p.y + Math.sin(p.angle) * look;
  const k = 1 - Math.exp(-4.2 * dt);
  state.cam.x += (tx - state.cam.x) * k;
  state.cam.y += (ty - state.cam.y) * k;
  const targetZoom = p.boostTimer > 0 ? 0.9 : 0.97;
  state.cam.zoom += (targetZoom - state.cam.zoom) * (1 - Math.exp(-2 * dt));
}

function update(dt) {
  state.time += dt;
  if (input.takePressed('KeyM')) {
    sound.unlock();
    state.muted = sound.toggleMute();
    toast(state.muted ? '🔇 Sound off' : '🔊 Sound on', '#ffffff', 30, 1.2);
  }

  if (state.phase === 'title') { updateTitle(); input.endFrame(); return; }

  if (input.takePressed('KeyR') && state.phase !== 'countdown') { startCountdown(); input.endFrame(); return; }

  if (state.phase === 'paused') {
    if (input.takePressed('KeyP') || input.takePressed('Escape') || input.takeClick()) state.phase = 'race';
    input.endFrame();
    return;
  }
  if (state.phase === 'race' && (input.takePressed('KeyP') || input.takePressed('Escape'))) {
    state.phase = 'paused';
    sound.setEngine(0, false);
    input.endFrame();
    return;
  }

  if (state.phase === 'countdown') {
    updateCountdown(dt);
    input.endFrame();
    return;
  }

  // race or finished: simulate in two substeps for stable collisions
  const player = state.karts[0];
  let control;
  if (state.phase === 'finished') {
    control = aiControl(state, player, dt); // victory lap on autopilot
    if (input.takeClick() && inRect(input.mouse.x, input.mouse.y, FINISH_BUTTONS.restart)) {
      startCountdown();
      input.endFrame();
      return;
    }
  } else {
    control = input.drive();
    if (input.takeClick()) control.item = true;
    if (state.falseStartTimer > 0) {
      state.falseStartTimer -= dt;
      control = { ...control, throttle: Math.min(control.throttle, 0.25) };
    }
  }
  const sub = 2;
  for (let i = 0; i < sub; i++) {
    updateRace(state, dt / sub, i === 0 ? control : { ...control, item: false });
  }
  handleEvents();
  followCamera(dt);
  sound.setEngine(player.speed / 480, state.phase === 'race');

  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > 830) { c.y = -20; c.x = Math.random() * 1280; }
  }
  input.endFrame();
}

if (shot) {
  stageShot(state, shot);
} else {
  const focus = state.track.pointAt(-80, 0);
  state.cam = { x: focus.x, y: focus.y - 80, zoom: 0.78 };
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 1 / 30);
  last = now;
  if (!state.shotMode) update(dt);
  else {
    // Screenshot mode: hold the posed scene, only ambient animation runs.
    state.time += dt;
    for (const c of state.confetti) { c.rot += c.vr * dt * 0.2; }
    input.endFrame();
  }
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local playtesting in the console.
window.sunspill = { state, startCountdown, ordinal };
