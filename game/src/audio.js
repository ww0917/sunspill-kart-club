// Procedural WebAudio: engine hum tied to speed, plus little event chimes.
// Everything is synthesised — no audio files, no network.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Two detuned saws through a low-pass = a cheerful putt-putt engine.
    const osc1 = this.ctx.createOscillator(); osc1.type = 'sawtooth';
    const osc2 = this.ctx.createOscillator(); osc2.type = 'square';
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
    const gain = this.ctx.createGain(); gain.gain.value = 0;
    osc1.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(this.master);
    osc1.start(); osc2.start();
    this.engine = { osc1, osc2, filter, gain };
  }
  setEngine(speedRatio, racing) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const f = 62 + Math.abs(speedRatio) * 165;
    this.engine.osc1.frequency.setTargetAtTime(f, t, 0.06);
    this.engine.osc2.frequency.setTargetAtTime(f * 0.5 + 3, t, 0.06);
    this.engine.filter.frequency.setTargetAtTime(420 + Math.abs(speedRatio) * 900, t, 0.08);
    this.engine.gain.gain.setTargetAtTime(this.muted || !racing ? 0 : 0.045 + Math.abs(speedRatio) * 0.05, t, 0.09);
  }
  blip(freq, dur = 0.12, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  pickup() { this.blip(880, 0.1, 'sine', 0.2); this.blip(1318, 0.16, 'sine', 0.2, null, 0.07); }
  boost() { this.blip(320, 0.45, 'sawtooth', 0.12, 980); }
  spin() { this.blip(700, 0.5, 'triangle', 0.2, 140); }
  bump() { this.blip(120, 0.12, 'square', 0.14, 70); }
  shieldPop() { this.blip(520, 0.2, 'sine', 0.2, 1180); }
  count(final) { this.blip(final ? 1046 : 523, final ? 0.5 : 0.18, 'square', 0.16); }
  lap() { this.blip(784, 0.12, 'triangle', 0.2); this.blip(1046, 0.2, 'triangle', 0.2, null, 0.1); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.blip(f, 0.28, 'triangle', 0.22, null, i * 0.14));
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
