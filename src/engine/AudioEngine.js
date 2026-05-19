// Web Audio ambient synth — gestures trigger evolving pads
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.pad = null;
    this.padGain = null;
    this.padFilter = null;
    this.started = false;
  }

  async start() {
    if (this.started) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;
    this.master.connect(this.ctx.destination);

    // Reverb-ish: feedback delay
    const delay = this.ctx.createDelay(2.0);
    delay.delayTime.value = 0.42;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.45;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(this.master);

    // Two detuned saws → filter → master
    this.padFilter = this.ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 600;
    this.padFilter.Q.value = 4;

    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.0;

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscA.frequency.value = 110;
    oscB.frequency.value = 110 * 1.005;

    oscA.connect(this.padGain);
    oscB.connect(this.padGain);
    this.padGain.connect(this.padFilter);
    this.padFilter.connect(this.master);
    this.padFilter.connect(delay);

    oscA.start();
    oscB.start();
    this.oscA = oscA;
    this.oscB = oscB;

    // Fade in master
    this.master.gain.linearRampToValueAtTime(0.18, this.ctx.currentTime + 1.5);
    this.padGain.gain.linearRampToValueAtTime(0.5, this.ctx.currentTime + 2.0);
    this.started = true;
  }

  // h: 0..1 hand height in screen (0 top, 1 bottom). Maps to pitch + filter
  setHand(h, energy) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const baseFreqs = [110, 130.81, 146.83, 164.81, 196];
    const idx = Math.min(baseFreqs.length - 1, Math.floor((1 - h) * baseFreqs.length));
    const f = baseFreqs[idx];
    this.oscA.frequency.setTargetAtTime(f, t, 0.15);
    this.oscB.frequency.setTargetAtTime(f * 1.005, t, 0.15);
    this.padFilter.frequency.setTargetAtTime(400 + (1 - h) * 2400, t, 0.2);
    this.padGain.gain.setTargetAtTime(0.35 + energy * 0.45, t, 0.25);
  }

  pluck(freq = 440) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.85);
  }
}
