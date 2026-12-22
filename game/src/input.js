// Keyboard + mouse. Held keys live in a set; one-shot presses queue up for
// the game loop so a tap between frames is never lost.
import { VIEW_W, VIEW_H } from './config.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false, clicked: false, seen: false };
    this.onFirstGesture = null;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
      this.gesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });

    const toView = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width * VIEW_W,
        y: (e.clientY - r.top) / r.height * VIEW_H,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toView(e);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.seen = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toView(e);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.seen = true;
      this.mouse.down = true; this.mouse.clicked = true;
      this.gesture();
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  gesture() {
    if (this.onFirstGesture) { const f = this.onFirstGesture; this.onFirstGesture = null; f(); }
  }
  down(...codes) { return codes.some((c) => this.keys.has(c)); }
  takePressed(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }
  takeClick() {
    if (this.mouse.clicked) { this.mouse.clicked = false; return true; }
    return false;
  }
  endFrame() { this.pressed.clear(); this.mouse.clicked = false; }

  // Driving controls for the player kart. Mouse: hold to accelerate and the
  // kart steers toward the pointer's side of the screen centre.
  drive() {
    let throttle = 0, steer = 0;
    if (this.down('KeyW', 'ArrowUp')) throttle += 1;
    if (this.down('KeyS', 'ArrowDown')) throttle -= 1;
    if (this.down('KeyA', 'ArrowLeft')) steer -= 1;
    if (this.down('KeyD', 'ArrowRight')) steer += 1;
    if (this.mouse.down) {
      throttle = Math.max(throttle, 1);
      const off = (this.mouse.x - VIEW_W / 2) / (VIEW_W / 2);
      if (Math.abs(off) > 0.06) steer = Math.max(-1, Math.min(1, off * 1.7));
    }
    return {
      throttle, steer,
      drift: this.down('ShiftLeft', 'ShiftRight'),
      item: this.takePressed('Space') || this.takePressed('KeyE'),
    };
  }
}
