// audio.js — every sound in Far Ledger is synthesised with the Web Audio API:
// no audio files, nothing to load, nothing borrowed. A soft engine hum follows
// the throttle, the scanner answers with a sonar ping, and a discovery lands
// with a small two-note chime the crew comes to listen for.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  // Browsers only allow audio after a gesture; main calls this on the first
  // key press or click, and every later call is a no-op.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, seconds, type = 'sine', volume = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  noise(seconds, volume = 0.15, lowpass = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  startEngine() {
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 42;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  // throttle is 0..1; called every frame from the main loop.
  setEngine(throttle) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : throttle * 0.11, t, 0.09);
    this.engineOsc.frequency.setTargetAtTime(42 + throttle * 55, t, 0.09);
  }

  ping() {
    this.tone(880, 0.55, 'sine', 0.16, 660);
    this.tone(1320, 0.3, 'sine', 0.07, 990, 0.05);
  }

  pingAnswer() {
    this.tone(1174, 0.18, 'triangle', 0.14);
    this.tone(1568, 0.28, 'triangle', 0.12, null, 0.09);
  }

  surveyTick(progress) {
    this.tone(500 + progress * 500, 0.05, 'square', 0.045);
  }

  discovery() {
    this.tone(523, 0.16, 'triangle', 0.18);
    this.tone(784, 0.22, 'triangle', 0.18, null, 0.1);
    this.tone(1046, 0.4, 'sine', 0.16, null, 0.2);
    this.noise(0.35, 0.05, 4000, 0.05);
  }

  pickup() {
    this.tone(660, 0.09, 'triangle', 0.14, 990);
  }

  thud(strength) {
    this.noise(0.22, Math.min(0.4, 0.12 + strength * 0.3), 500);
    this.tone(70, 0.25, 'sine', 0.25, 40);
  }

  buy() {
    this.tone(740, 0.09, 'triangle', 0.14);
    this.tone(988, 0.16, 'triangle', 0.14, null, 0.08);
  }

  denied() {
    this.tone(196, 0.16, 'square', 0.1);
  }

  charterComplete() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.16, null, i * 0.11));
  }

  // A contract honoured: the Guild's stamp coming down, two firm notes.
  contractMet() {
    this.tone(659, 0.14, 'triangle', 0.16);
    this.tone(988, 0.3, 'triangle', 0.16, null, 0.09);
    this.noise(0.12, 0.04, 3000, 0.02);
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.14, null, i * 0.16));
  }
}
