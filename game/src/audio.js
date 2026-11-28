// audio.js — all sound synthesised with WebAudio; no audio files, no network.
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).
// Every call is guarded: if the AudioContext cannot start (headless, no
// gesture yet), the game still runs silently.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.stepPhase = 0;
    this.heartTimer = 0;
  }

  // Try to start audio. Safe to call repeatedly; safe when it fails.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  }

  // A short oscillator blip with an envelope.
  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* silent */ }
  }

  // Filtered noise burst (footsteps, rustling corn).
  noise(dur, vol, freq) {
    if (!this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = freq || 800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t);
    } catch (e) { /* silent */ }
  }

  gobble() {
    // Two-note turkey gobble: a low cluck then a rising chirp.
    this.blip(180, 0.09, 'square', 0.18, 120);
    setTimeout(() => this.blip(520, 0.12, 'triangle', 0.22, 760), 90);
  }

  pickup() {
    this.blip(660, 0.1, 'sine', 0.22, 880);
    setTimeout(() => this.blip(990, 0.14, 'sine', 0.2, 1320), 80);
  }

  step() {
    this.stepPhase = 1 - this.stepPhase;
    this.noise(0.07, this.stepPhase ? 0.12 : 0.09, 500);
  }

  // The farmer's heavy boot, louder the closer he is (0..1).
  farmerStep(closeness) {
    this.noise(0.12, 0.08 + closeness * 0.3, 220);
    this.blip(70, 0.12, 'sine', 0.1 + closeness * 0.25, 45);
  }

  // A heartbeat thump when the farmer is hunting you.
  heartbeat(dt) {
    if (!this.ctx) return;
    this.heartTimer -= dt;
    if (this.heartTimer <= 0) {
      this.heartTimer = 0.85;
      this.blip(55, 0.14, 'sine', 0.3, 40);
      setTimeout(() => this.blip(50, 0.12, 'sine', 0.22, 38), 160);
    }
  }

  gateCreak() {
    this.blip(140, 0.5, 'sawtooth', 0.12, 90);
    this.noise(0.4, 0.1, 300);
  }

  knifeWhizz() {
    this.noise(0.18, 0.14, 2400);
  }

  caught() {
    this.blip(220, 0.25, 'sawtooth', 0.25, 110);
    setTimeout(() => this.blip(160, 0.4, 'sawtooth', 0.25, 70), 200);
  }

  escaped() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, 0.22, 'triangle', 0.22), i * 130));
  }
}
