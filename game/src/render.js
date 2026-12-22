// All drawing: the club grounds, the circuit, karts, HUD and screens.
// Pure canvas 2D, no images — every pixel is painted from code.
import { VIEW_W, VIEW_H, TRACK_HALF, TOTAL_LAPS, ITEMS, DIFFICULTIES, clamp, fmtTime, ordinal } from './config.js';

export const TITLE_BUTTONS = {
  difficulties: DIFFICULTIES.map((d, i) => ({ id: d.id, x: 340 + i * 210, y: 468, w: 190, h: 74 })),
  start: { x: 490, y: 578, w: 300, h: 64 },
};
export const FINISH_BUTTONS = {
  restart: { x: 800, y: 648, w: 280, h: 56 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function outlined(ctx, str, x, y, size, color, align = 'center') {
  ctx.font = `900 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(20,40,24,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, fill = 'rgba(16,34,22,0.78)') {
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
}

function trackPath(ctx, track) {
  ctx.beginPath();
  const pts = track.pts;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 2; i < track.n; i += 2) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function drawGround(ctx, state, view) {
  const { track } = state;
  ctx.fillStyle = '#69b455';
  ctx.fillRect(view.x - 40, view.y - 40, view.w + 80, view.h + 80);
  // Mowing stripes in world space.
  const stripe = 150;
  const x0 = Math.floor(view.x / stripe) * stripe;
  for (let x = x0; x < view.x + view.w; x += stripe) {
    if (((x / stripe) | 0) % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fillRect(x, view.y - 40, stripe, view.h + 80);
  }
  // A sandy picnic patch inside the big bend and a pond by the hairpin.
  ctx.fillStyle = '#ecd28f';
  ctx.beginPath(); ctx.ellipse(1120, 860, 330, 210, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7ec8e3';
  ctx.beginPath(); ctx.ellipse(1510, 905, 190, 120, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(1460, 875, 90, 34, -0.3, 0, Math.PI * 2); ctx.fill();

  // Slow cloud shadows drifting over the grounds.
  ctx.fillStyle = 'rgba(30,70,40,0.10)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 613 + state.time * 14) % 2600) - 200;
    const cy = (i * 389) % 1600;
    ctx.beginPath(); ctx.ellipse(cx, cy, 190, 74, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 110, cy + 26, 130, 56, 0.25, 0, Math.PI * 2); ctx.fill();
  }

  for (const f of track.flowers) {
    if (f.x < view.x - 10 || f.x > view.x + view.w + 10 || f.y < view.y - 10 || f.y > view.y + view.h + 10) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrack(ctx, state) {
  const { track } = state;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Gravel run-off, then red/white kerbs, then asphalt.
  trackPath(ctx, track);
  ctx.lineWidth = TRACK_HALF * 2 + 44;
  ctx.strokeStyle = '#d9c08a';
  ctx.stroke();
  trackPath(ctx, track);
  ctx.lineWidth = TRACK_HALF * 2 + 20;
  ctx.strokeStyle = '#f4f1e8';
  ctx.stroke();
  trackPath(ctx, track);
  ctx.lineWidth = TRACK_HALF * 2 + 20;
  ctx.setLineDash([34, 34]);
  ctx.strokeStyle = '#d93b30';
  ctx.stroke();
  ctx.setLineDash([]);
  trackPath(ctx, track);
  ctx.lineWidth = TRACK_HALF * 2;
  const grad = ctx.createLinearGradient(0, 0, 2200, 1560);
  grad.addColorStop(0, '#4b4f57');
  grad.addColorStop(0.5, '#585d66');
  grad.addColorStop(1, '#454a52');
  ctx.strokeStyle = grad;
  ctx.stroke();
  // Worn racing line sheen.
  trackPath(ctx, track);
  ctx.lineWidth = TRACK_HALF * 1.15;
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.stroke();
  // Centre dashes.
  trackPath(ctx, track);
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 34]);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.stroke();
  ctx.setLineDash([]);

  // Direction arrows.
  for (const a of track.arrows) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = 'rgba(255,210,63,0.8)';
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(-8, -17); ctx.lineTo(-2, 0); ctx.lineTo(-8, 17);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Starting grid boxes.
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2);
    const p = track.pointAt(-74 - row * 58, slot % 2 === 0 ? -34 : 34);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.strokeRect(-30, -24, 60, 48);
    ctx.restore();
  }

  // Chequered start/finish line.
  const start = track.pointAt(0, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const sq = 15.6, cols = 2, rows = 10;
  for (let c = 0; c < cols; c++) {
    for (let rI = 0; rI < rows; rI++) {
      ctx.fillStyle = (c + rI) % 2 === 0 ? '#14181d' : '#ffffff';
      ctx.fillRect(-sq + c * sq, -TRACK_HALF + rI * (TRACK_HALF * 2 / rows), sq, TRACK_HALF * 2 / rows);
    }
  }
  ctx.restore();
}

function drawScenery(ctx, state, view) {
  const { track } = state;
  const inView = (x, y, m = 90) => x > view.x - m && x < view.x + view.w + m && y > view.y - m && y < view.y + view.h + m;

  // Grandstand south of the home straight, full of dotty supporters.
  const gs = track.pointAt(210, TRACK_HALF + 128);
  ctx.save();
  ctx.translate(gs.x, gs.y);
  ctx.rotate(gs.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  rr(ctx, -212, -58, 440, 128, 12); ctx.fill();
  ctx.fillStyle = '#8a5a3b';
  rr(ctx, -220, -66, 440, 128, 12); ctx.fill();
  const crowd = ['#e63b2e', '#ffd23f', '#2e7de6', '#ffffff', '#ff8fb2', '#2fae5f'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
      ctx.beginPath();
      ctx.arc(-198 + i * 12, -34 + row * 20, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#c73e33';
  rr(ctx, -232, -92, 464, 34, 10); ctx.fill();
  text(ctx, '☀ SUNSPILL KART CLUB ☀', 0, -75, 21, '#fff7d6', 'center', 900);
  ctx.restore();

  // Start gantry with banner and lights.
  const gantry = track.pointAt(26, 0);
  ctx.save();
  ctx.translate(gantry.x, gantry.y);
  ctx.rotate(gantry.angle);
  ctx.fillStyle = '#37414d';
  ctx.fillRect(-7, -TRACK_HALF - 26, 14, 30);
  ctx.fillRect(-7, TRACK_HALF - 4, 14, 30);
  ctx.fillStyle = '#ffb03a';
  rr(ctx, -16, -TRACK_HALF - 8, 32, TRACK_HALF * 2 + 16, 8); ctx.fill();
  ctx.save();
  ctx.rotate(Math.PI / 2);
  text(ctx, 'START · FINISH', 0, 0, 24, '#5b3410', 'center', 900);
  ctx.restore();
  ctx.restore();

  for (const b of track.bales) {
    if (!inView(b.x, b.y)) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(b.x + 4, b.y + 6, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8c15a';
    ctx.beginPath(); ctx.arc(b.x, b.y, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c69a35'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(b.x, b.y, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.stroke();
  }
  for (const t of track.tyres) {
    if (!inView(t.x, t.y)) continue;
    const cols = ['#e63b2e', '#ffffff', '#2e7de6'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.arc(t.x + (i - 1) * 17, t.y + (i % 2) * 8, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2f36';
      ctx.beginPath(); ctx.arc(t.x + (i - 1) * 17, t.y + (i % 2) * 8, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const tree of track.trees) {
    if (!inView(tree.x, tree.y, 110)) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.17)';
    ctx.beginPath(); ctx.ellipse(tree.x + tree.r * 0.35, tree.y + tree.r * 0.4, tree.r, tree.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    if (tree.pine) {
      ctx.fillStyle = '#7a4a2b';
      ctx.fillRect(tree.x - 4, tree.y + tree.r * 0.3, 8, tree.r * 0.55);
      for (let i = 0; i < 3; i++) {
        const w = tree.r * (1.05 - i * 0.26), y = tree.y + tree.r * 0.45 - i * tree.r * 0.52;
        ctx.fillStyle = ['#256b3a', '#2e7d46', '#379552'][i];
        ctx.beginPath();
        ctx.moveTo(tree.x - w, y); ctx.lineTo(tree.x + w, y); ctx.lineTo(tree.x, y - tree.r * 0.95);
        ctx.closePath(); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#7a4a2b';
      ctx.beginPath(); ctx.arc(tree.x, tree.y, tree.r * 0.2, 0, Math.PI * 2); ctx.fill();
      const greens = ['#3d9142', '#4da653', '#5cb85f', '#357a3a'];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256 + tree.hue * 3;
        ctx.fillStyle = greens[(i + ((tree.hue * 10) | 0)) % greens.length];
        ctx.beginPath();
        ctx.arc(tree.x + Math.cos(a) * tree.r * 0.42, tree.y + Math.sin(a) * tree.r * 0.42, tree.r * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,190,0.35)';
      ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.3, tree.r * 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPadsAndHazards(ctx, state) {
  const t = state.time;
  for (const pad of state.track.pads) {
    if (!pad.active) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(pad.x, pad.y, 17, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    const bob = Math.sin(t * 3.2 + pad.phase) * 3;
    const glow = ctx.createRadialGradient(pad.x, pad.y + bob, 2, pad.x, pad.y + bob, 42);
    glow.addColorStop(0, 'rgba(255,235,150,0.85)');
    glow.addColorStop(1, 'rgba(255,235,150,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(pad.x, pad.y + bob, 42, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(pad.x, pad.y + bob);
    ctx.rotate(Math.sin(t * 2 + pad.phase) * 0.22);
    const boxGrad = ctx.createLinearGradient(-18, -18, 18, 18);
    boxGrad.addColorStop(0, '#ff5d8f');
    boxGrad.addColorStop(0.5, '#ffb03a');
    boxGrad.addColorStop(1, '#59c2ff');
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    rr(ctx, -17, -13, 36, 36, 9); ctx.fill();
    ctx.fillStyle = boxGrad;
    rr(ctx, -18, -18, 36, 36, 9); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    text(ctx, '?', 0, 1, 27, '#ffffff', 'center', 900);
    ctx.restore();
  }
  for (const hz of state.hazards) {
    ctx.fillStyle = 'rgba(245,166,35,0.9)';
    ctx.beginPath(); ctx.ellipse(hz.x, hz.y, 25, 19, hz.age, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,120,0.95)';
    ctx.beginPath(); ctx.ellipse(hz.x - 6, hz.y - 5, 11, 7, 0.4, 0, Math.PI * 2); ctx.fill();
    text(ctx, '🍯', hz.x, hz.y + 1, 17, '#fff', 'center');
  }
  for (const pr of state.projectiles) {
    for (const tr of pr.trail) {
      ctx.fillStyle = `rgba(255,170,60,${clamp(tr.life, 0, 0.32)})`;
      ctx.beginPath(); ctx.arc(tr.x, tr.y, 9, 0, Math.PI * 2); ctx.fill();
    }
    const g = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, 26);
    g.addColorStop(0, 'rgba(255,246,200,1)');
    g.addColorStop(0.45, 'rgba(255,176,58,0.95)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 26, 0, Math.PI * 2); ctx.fill();
    text(ctx, '☄️', pr.x, pr.y, 22, '#fff', 'center');
  }
}

function drawKart(ctx, state, kart) {
  const d = kart.driver;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.beginPath(); ctx.ellipse(4, 7, 27, 17, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle + kart.spinAngle);
  const squash = 1 - kart.squash * 0.08;
  ctx.scale(1 / squash, squash);
  // Wheels — the front pair visibly steers with the driver.
  for (const [wx, wy, front] of [[14, -17, 1], [14, 17, 1], [-15, -18, 0], [-15, 18, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate((kart.steerVis || 0) * 0.45);
    ctx.fillStyle = '#1d2126';
    rr(ctx, -8, -5, 16, 10, 4); ctx.fill();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Rear spoiler
  ctx.fillStyle = d.accent;
  rr(ctx, -27, -19, 9, 38, 3); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-20, -3, 6, 6);
  // Body: side pods, main shell, nose cone
  ctx.fillStyle = d.body;
  rr(ctx, -19, -19, 34, 12, 6); ctx.fill();
  rr(ctx, -19, 7, 34, 12, 6); ctx.fill();
  rr(ctx, -21, -14, 40, 28, 10); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -11); ctx.lineTo(31, -4); ctx.lineTo(31, 4); ctx.lineTo(16, 11);
  ctx.closePath(); ctx.fill();
  // Racing stripe and number roundel
  ctx.fillStyle = d.accent;
  rr(ctx, -19, -4, 42, 8, 4); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(17, 0, 8.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(kart.i + 1), 17, 0.5, 12, '#26303a', 'center', 900);
  // Seat and driver
  ctx.fillStyle = '#2b2f36';
  rr(ctx, -14, -10, 18, 20, 7); ctx.fill();
  ctx.fillStyle = d.body;
  ctx.beginPath(); ctx.arc(-4, 0, 9, 0, Math.PI * 2); ctx.fill(); // shoulders/suit
  ctx.fillStyle = d.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 8.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = d.accent;
  ctx.beginPath(); ctx.arc(-3, 0, 8.2, -0.55, 0.55); ctx.lineTo(-3, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(30,45,60,0.9)';
  rr(ctx, 0.5, -5.5, 5.5, 11, 2.5); ctx.fill(); // visor
  // Steering wheel
  ctx.strokeStyle = '#1d2126'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(8, 0, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  if (kart.shield) {
    const pulse = 1 + Math.sin(state.time * 6) * 0.06;
    ctx.fillStyle = 'rgba(110,205,255,0.24)';
    ctx.strokeStyle = 'rgba(170,230,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 34 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(kart.x - 13, kart.y - 15, 7, 0, Math.PI * 2); ctx.fill();
  }
  if (kart.isPlayer && state.phase !== 'title') {
    const bob = Math.sin(state.time * 5) * 4;
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = 'rgba(90,55,0,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 40 + bob);
    ctx.lineTo(kart.x - 10, kart.y - 56 + bob);
    ctx.lineTo(kart.x + 10, kart.y - 56 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (!kart.isPlayer) {
    const w = d.name.length * 7.6 + 14;
    ctx.fillStyle = 'rgba(14,36,22,0.55)';
    rr(ctx, kart.x - w / 2, kart.y - 43, w, 17, 8); ctx.fill();
    text(ctx, d.name, kart.x, kart.y - 34, 13, 'rgba(255,255,255,0.95)', 'center', 800);
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a * 0.75;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.kind === 'smoke' ? (1.6 - a * 0.6) : a), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, state, x, y, w, h) {
  const { track } = state;
  panel(ctx, x, y, w, h, 'rgba(16,34,22,0.72)');
  const sx = (w - 24) / (track.bounds.maxX - track.bounds.minX);
  const sy = (h - 24) / (track.bounds.maxY - track.bounds.minY);
  const s = Math.min(sx, sy);
  const ox = x + (w - (track.bounds.maxX - track.bounds.minX) * s) / 2;
  const oy = y + (h - (track.bounds.maxY - track.bounds.minY) * s) / 2;
  const mx = (wx) => ox + (wx - track.bounds.minX) * s;
  const my = (wy) => oy + (wy - track.bounds.minY) * s;
  ctx.beginPath();
  track.pts.forEach((p, i) => { if (i % 4) return; const X = mx(p.x), Y = my(p.y); i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); });
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  ctx.lineWidth = 5; ctx.strokeStyle = '#3c434d'; ctx.stroke();
  // finish tick
  const f = track.pts[0];
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(mx(f.x) - 2, my(f.y) - 6, 4, 12);
  for (const kart of state.karts) {
    if (kart.isPlayer) continue;
    ctx.fillStyle = kart.driver.body;
    ctx.beginPath(); ctx.arc(mx(kart.x), my(kart.y), 4.5, 0, Math.PI * 2); ctx.fill();
  }
  const p = state.karts[0];
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.driver.body;
  ctx.beginPath(); ctx.arc(mx(p.x), my(p.y), 5, 0, Math.PI * 2); ctx.fill();
}

function drawHud(ctx, state) {
  const player = state.karts[0];
  // Lap + position, top-left
  panel(ctx, 18, 16, 196, 96);
  text(ctx, `LAP ${player.lap}/${TOTAL_LAPS}`, 34, 44, 34, '#ffffff', 'left', 900);
  text(ctx, ordinal(player.position), 34, 84, 27, '#ffd23f', 'left', 900);
  text(ctx, 'of 8', 96, 86, 16, 'rgba(255,255,255,0.75)', 'left', 700);
  // Standings tower
  panel(ctx, 18, 124, 196, 196, 'rgba(16,34,22,0.62)');
  state.standings.forEach((kart, i) => {
    const y = 144 + i * 22;
    if (kart.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.22)'; rr(ctx, 24, y - 10, 184, 20, 6); ctx.fill(); }
    text(ctx, String(i + 1), 36, y, 15, '#fff', 'center', 900);
    ctx.fillStyle = kart.driver.body;
    rr(ctx, 48, y - 7, 20, 14, 4); ctx.fill();
    text(ctx, kart.driver.name, 76, y, 15, kart.isPlayer ? '#ffd23f' : '#ffffff', 'left', 800);
    const gap = kart.finished ? fmtTime(kart.finishTime)
      : i === 0 ? '—' : '+' + Math.max(0, (state.standings[0].total - kart.total) / 300).toFixed(1) + 's';
    text(ctx, gap, 204, y, 13, 'rgba(255,255,255,0.8)', 'right', 700);
  });
  // Timer, top-centre
  panel(ctx, VIEW_W / 2 - 150, 16, 300, 74);
  text(ctx, fmtTime(state.raceTime), VIEW_W / 2, 42, 34, '#ffffff', 'center', 900);
  text(ctx, `Lap ${fmtTime(state.raceTime - player.lapStart)}   ·   Best ${fmtTime(player.bestLap)}`,
    VIEW_W / 2, 70, 15, 'rgba(255,255,255,0.85)', 'center', 700);
  // Minimap, top-right
  drawMinimap(ctx, state, VIEW_W - 252, 16, 234, 168);

  // Item slot, bottom-left
  panel(ctx, 18, VIEW_H - 128, 232, 110);
  text(ctx, 'ITEM', 36, VIEW_H - 104, 14, 'rgba(255,255,255,0.75)', 'left', 900);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color;
    rr(ctx, 36, VIEW_H - 92, 58, 58, 12); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    text(ctx, item.icon, 65, VIEW_H - 62, 34, '#fff', 'center');
    text(ctx, item.name, 106, VIEW_H - 76, 18, '#ffffff', 'left', 900);
    text(ctx, 'SPACE / click to use', 106, VIEW_H - 50, 13.5, '#ffd23f', 'left', 800);
  } else if (player.shield) {
    text(ctx, '🫧', 65, VIEW_H - 62, 36, '#fff', 'center');
    text(ctx, 'Shield up!', 106, VIEW_H - 70, 18, '#aee6ff', 'left', 900);
    text(ctx, 'Grab a ? pad for more', 106, VIEW_H - 46, 13.5, 'rgba(255,255,255,0.8)', 'left', 700);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    rr(ctx, 36, VIEW_H - 92, 58, 58, 12); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, 'Drive over a ? pad', 106, VIEW_H - 70, 16, 'rgba(255,255,255,0.9)', 'left', 800);
    text(ctx, 'to pick up an item', 106, VIEW_H - 46, 13.5, 'rgba(255,255,255,0.7)', 'left', 700);
  }

  // Speedometer, bottom-right
  const cx = VIEW_W - 118, cy = VIEW_H - 104, rad = 78;
  panel(ctx, cx - 96, cy - 88, 192, 168, 'rgba(16,34,22,0.62)');
  const ratio = clamp(Math.abs(player.speed) / 480, 0, 1);
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(cx, cy, rad - 16, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  ctx.strokeStyle = player.boostTimer > 0 ? '#ff9a3d' : '#ffd23f';
  ctx.beginPath(); ctx.arc(cx, cy, rad - 16, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * ratio)); ctx.stroke();
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  text(ctx, String(kmh), cx, cy - 4, 42, '#ffffff', 'center', 900);
  text(ctx, 'km/h', cx, cy + 28, 15, 'rgba(255,255,255,0.8)', 'center', 700);
  if (player.driftCharge > 0.08) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, cx - 58, cy + 48, 116, 10, 5); ctx.fill();
    ctx.fillStyle = player.driftCharge > 0.95 ? '#ffb03a' : player.driftCharge > 0.45 ? '#59c2ff' : '#ffffff';
    rr(ctx, cx - 58, cy + 48, 116 * clamp(player.driftCharge / 1.2, 0, 1), 10, 5); ctx.fill();
    text(ctx, 'DRIFT', cx, cy + 70, 11, 'rgba(255,255,255,0.75)', 'center', 900);
  }

  text(ctx, 'WASD / arrows drive · SHIFT drift · SPACE item · hold mouse to steer+go · P pause · M mute',
    VIEW_W / 2, VIEW_H - 18, 14.5, 'rgba(255,255,255,0.88)', 'center', 700);

  if (player.wrongWay && state.phase === 'race') {
    outlined(ctx, '⚠ WRONG WAY!', VIEW_W / 2, 150, 40, '#ff5d5d');
  }
  if (state.toast && state.time < state.toast.until) {
    const a = clamp((state.toast.until - state.time) / 0.4, 0, 1);
    ctx.globalAlpha = a;
    outlined(ctx, state.toast.text, VIEW_W / 2, 196, state.toast.size || 44, state.toast.color || '#ffd23f');
    ctx.globalAlpha = 1;
  }
}

function drawCountdown(ctx, state) {
  const t = state.countdown; // 3.6 -> 0
  const lights = t > 2.7 ? 1 : t > 1.8 ? 2 : t > 0.9 ? 3 : 0;
  panel(ctx, VIEW_W / 2 - 150, 108, 300, 118, 'rgba(16,34,22,0.82)');
  for (let i = 0; i < 3; i++) {
    const on = lights > i;
    ctx.fillStyle = on ? '#e63b2e' : 'rgba(255,255,255,0.18)';
    if (on) { ctx.shadowColor = '#e63b2e'; ctx.shadowBlur = 24; }
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 72 + i * 72, 152, 27, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  text(ctx, lights === 0 ? 'GO!' : 'GET READY…', VIEW_W / 2, 202, 27, lights === 0 ? '#7dff8a' : '#ffffff', 'center', 900);
  if (state.falseStart) text(ctx, 'False start! Slow getaway…', VIEW_W / 2, 248, 19, '#ffb03a', 'center', 800);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,30,16,0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 250, 64, 780, 668, 'rgba(14,36,22,0.88)');
  text(ctx, '☀', VIEW_W / 2, 128, 44, '#ffd23f', 'center');
  outlined(ctx, 'SUNSPILL', VIEW_W / 2, 182, 74, '#ffd23f');
  outlined(ctx, 'KART CLUB', VIEW_W / 2, 248, 74, '#ffffff');
  text(ctx, 'Eight karts · three laps · one very sunny trophy', VIEW_W / 2, 300, 20, '#cdeecf', 'center', 700);

  // How to play, two columns
  const rows = [
    ['🏁 Drive', 'WASD / arrows, or hold mouse & steer'],
    ['🌀 Drift', 'Hold SHIFT in bends, release for mini-turbo'],
    ['🎁 Items', 'Hit a ? pad, then SPACE / click to use'],
    ['🍓 Items+', 'Turbo Berry · Bubble Shield · Honey · Comet'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 338 + i * 29;
    text(ctx, k, 330, y, 17, '#ffd23f', 'left', 900);
    text(ctx, v, 452, y, 17, '#ffffff', 'left', 700);
  });

  text(ctx, 'CHOOSE YOUR RACE  (keys 1 · 2 · 3)', VIEW_W / 2, 452, 15, 'rgba(255,255,255,0.8)', 'center', 900);
  TITLE_BUTTONS.difficulties.forEach((btn, i) => {
    const d = DIFFICULTIES[i];
    const selected = state.difficultyIndex === i;
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 14);
    ctx.fillStyle = selected ? '#ffb03a' : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.lineWidth = selected ? 4 : 2;
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.stroke();
    text(ctx, `${i + 1} · ${d.name}`, btn.x + btn.w / 2, btn.y + 26, 21, selected ? '#5b3410' : '#ffffff', 'center', 900);
    text(ctx, d.blurb, btn.x + btn.w / 2, btn.y + 52, 12.5, selected ? '#7a4a16' : 'rgba(255,255,255,0.75)', 'center', 700);
  });

  const b = TITLE_BUTTONS.start;
  const pulse = 1 + Math.sin(state.time * 4) * 0.02;
  ctx.save();
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.scale(pulse, pulse);
  rr(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 16);
  ctx.fillStyle = '#e63b2e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  text(ctx, '🏁  START RACE', 0, 1, 27, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, 'or press ENTER', VIEW_W / 2, 668, 15, 'rgba(255,255,255,0.75)', 'center', 700);
  text(ctx, 'P pause · M mute · R restart', VIEW_W / 2, 696, 14, 'rgba(255,255,255,0.6)', 'center', 700);
}

function drawFinished(ctx, state) {
  const player = state.karts[0];
  panel(ctx, 716, 64, 508, 672, 'rgba(14,36,22,0.9)');
  const place = player.position;
  text(ctx, place === 1 ? '🏆' : place <= 3 ? '🎉' : '🏁', 970, 122, 52, '#ffd23f', 'center');
  outlined(ctx, place === 1 ? 'YOU WIN!' : `YOU FINISH ${ordinal(place).toUpperCase()}`, 970, 178, 44, place === 1 ? '#ffd23f' : '#ffffff');
  text(ctx, `Race time ${fmtTime(player.finishTime)} · Best lap ${fmtTime(player.bestLap)}`,
    970, 216, 18, '#cdeecf', 'center', 700);
  state.standings.forEach((kart, i) => {
    const y = 262 + i * 46;
    if (kart.isPlayer) { ctx.fillStyle = 'rgba(255,210,63,0.2)'; rr(ctx, 744, y - 19, 452, 38, 10); ctx.fill(); }
    text(ctx, ordinal(i + 1), 786, y, 19, i === 0 ? '#ffd23f' : '#ffffff', 'center', 900);
    ctx.fillStyle = kart.driver.body;
    rr(ctx, 820, y - 11, 34, 22, 6); ctx.fill();
    ctx.fillStyle = kart.driver.accent;
    ctx.fillRect(820, y - 3, 34, 6);
    text(ctx, kart.driver.name, 868, y, 20, kart.isPlayer ? '#ffd23f' : '#ffffff', 'left', 900);
    const right = kart.finished ? fmtTime(kart.finishTime)
      : kart.total >= state.track.length * 3 ? fmtTime(kart.finishTime)
      : '+' + Math.max(0, (state.standings[0].total - kart.total) / 300).toFixed(1) + 's';
    text(ctx, right, 1172, y, 17, 'rgba(255,255,255,0.85)', 'right', 700);
  });
  const b = FINISH_BUTTONS.restart;
  rr(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fillStyle = '#e63b2e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  text(ctx, '↻  RACE AGAIN (R)', b.x + b.w / 2, b.y + b.h / 2 + 1, 22, '#ffffff', 'center', 900);
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

export function draw(ctx, state) {
  const cam = state.cam;
  const view = {
    x: cam.x - VIEW_W / 2 / cam.zoom, y: cam.y - VIEW_H / 2 / cam.zoom,
    w: VIEW_W / cam.zoom, h: VIEW_H / cam.zoom,
  };
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, state, view);
  drawTrack(ctx, state);
  drawScenery(ctx, state, view);
  drawPadsAndHazards(ctx, state);
  drawParticles(ctx, state);
  // Karts sorted so lower ones overlap naturally.
  for (const kart of [...state.karts].sort((a, b) => a.y - b.y)) drawKart(ctx, state, kart);
  ctx.restore();

  if (state.phase === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawHud(ctx, state);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(8,24,13,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, VIEW_W / 2 - 240, 250, 480, 290);
    outlined(ctx, 'PAUSED', VIEW_W / 2, 322, 52, '#ffffff');
    text(ctx, 'P / ESC — keep racing', VIEW_W / 2, 388, 20, '#cdeecf', 'center', 700);
    text(ctx, 'R — restart the race', VIEW_W / 2, 426, 20, '#cdeecf', 'center', 700);
    text(ctx, 'M — sound on/off', VIEW_W / 2, 464, 20, '#cdeecf', 'center', 700);
  }
  if (state.phase === 'finished') {
    drawFinished(ctx, state);
    drawConfetti(ctx, state);
  }
  if (state.muted) text(ctx, '🔇', VIEW_W - 34, VIEW_H - 34, 24, '#fff', 'center');
}
