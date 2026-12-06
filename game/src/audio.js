// Kestrel Survey — sounds, synthesised with WebAudio. No audio files: every
// beep is an oscillator, so the game stays offline and self-contained.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustNodes = null;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctor();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopThrust();
    return this.muted;
  }

  blip(freq, seconds, type = 'sine', gain = 0.08, slideTo = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  scanStart() { this.blip(520, 0.25, 'sine', 0.07, 780); }

  scanDone() {
    this.blip(660, 0.15, 'sine', 0.08);
    setTimeout(() => this.blip(990, 0.3, 'sine', 0.08), 120);
  }

  collect() {
    this.blip(523, 0.12, 'triangle', 0.09);
    setTimeout(() => this.blip(784, 0.2, 'triangle', 0.09), 100);
  }

  hit() { this.blip(140, 0.3, 'sawtooth', 0.1, 60); }

  dock() { this.blip(440, 0.2, 'sine', 0.06, 660); }

  startThrust() {
    if (this.muted || this.thrustNodes) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, ctx.currentTime);
    amp.gain.setValueAtTime(0.0, ctx.currentTime);
    amp.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.15);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    this.thrustNodes = { osc, amp };
  }

  stopThrust() {
    if (!this.thrustNodes || !this.ctx) return;
    const { osc, amp } = this.thrustNodes;
    this.thrustNodes = null;
    amp.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 0.1);
    osc.stop(this.ctx.currentTime + 0.15);
  }
}
