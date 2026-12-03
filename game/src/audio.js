// Mistridge Rush — all sound is synthesised with WebAudio, no audio files.
// Engine hum follows speed, tyres hiss while drifting, beeps count the start.
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.engineGain = null;
    this.skid = null;
    this.skidGain = null;
  }

  // Must be called from a user gesture at least once.
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = this.ctx;
      this.engine = ctx.createOscillator();
      this.engine.type = 'sawtooth';
      this.engine.frequency.value = 60;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 700;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engine.connect(lp); lp.connect(this.engineGain); this.engineGain.connect(ctx.destination);
      this.engine.start();
      // Skid: looped noise through a bandpass.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.skid = ctx.createBufferSource();
      this.skid.buffer = buf; this.skid.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
      this.skidGain = ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skid.connect(bp); bp.connect(this.skidGain); this.skidGain.connect(ctx.destination);
      this.skid.start();
    } catch { this.ctx = null; }
  }

  engineUpdate(speedFrac, drifting, racing) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const target = racing ? 0.045 + speedFrac * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, t, 0.08);
    this.engine.frequency.setTargetAtTime(55 + speedFrac * 165 + (drifting ? 18 : 0), t, 0.06);
    this.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.05);
  }

  beep(freq = 440, dur = 0.12, vol = 0.12) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur);
  }

  go() { this.beep(880, 0.3, 0.16); }
  count() { this.beep(440, 0.12, 0.12); }
  finish() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, 0.22, 0.14), i * 130));
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
