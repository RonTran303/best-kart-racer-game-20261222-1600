// BLOOMKART GP - audio.js
// All sound is synthesized with WebAudio: engine hum that follows speed,
// countdown beeps, drift-tier chimes, item jingles, bloom sparkles, spin
// whistle. No audio files, no network. Starts on the first user gesture.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      gain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 520;
      osc.connect(filter).connect(gain).connect(this.ctx.destination);
      osc.start();
      this.engine = { osc, gain };
    } catch (e) { this.ctx = null; }
  }
  setEngine(speedRatio, racing) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const target = this.muted || !racing ? 0 : 0.018 + speedRatio * 0.03;
    this.engine.gain.gain.setTargetAtTime(target, t, 0.08);
    this.engine.osc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.06);
  }
  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.10); }
  click() { this.tone(660, 0.07, 'triangle', 0.08); }
  pickup() { this.tone(740, 0.10, 'triangle', 0.12); this.tone(1108, 0.14, 'triangle', 0.12, null, 0.08); }
  tier(n) { this.tone(520 + n * 240, 0.12, 'sine', 0.10); }
  boost() { this.tone(300, 0.35, 'sawtooth', 0.07, 900); }
  bloom() { this.tone(1180, 0.16, 'sine', 0.10); this.tone(1560, 0.22, 'sine', 0.09, null, 0.07); }
  spin() { this.tone(900, 0.45, 'sine', 0.11, 180); }
  thud() { this.tone(120, 0.16, 'sine', 0.16, 55); }
  zap() { this.tone(1400, 0.25, 'square', 0.06, 220); }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.13, null, i * 0.14));
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.engine) this.engine.gain.gain.value = 0;
    return this.muted;
  }
}
