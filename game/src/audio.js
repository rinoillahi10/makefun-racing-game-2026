// Synthesised sound: no audio files, everything is built with WebAudio —
// an engine hum that follows speed, tyre scrub when drifting, beeps for
// the start lights and a short jingle at the finish.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.skidGain = null;
    this.muted = false;
    this.ready = false;
  }

  /** Call from a user gesture; browsers block audio before one. */
  unlock() {
    if (this.ready) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
      // Engine: two detuned saws through a lowpass.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineOsc2.frequency.value = 82;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 640;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      this.engineOsc2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineOsc2.start();
      // Skid: looped noise through a bandpass.
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900;
      bp.Q.value = 1.2;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      noise.connect(bp);
      bp.connect(this.skidGain);
      this.skidGain.connect(this.master);
      noise.start();
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  /** Per-frame engine + skid levels from the player's speed and drift. */
  update(speedRatio, drifting, racing) {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + speedRatio * 175;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.494, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.11 : 0, t, 0.1);
    this.skidGain.gain.setTargetAtTime(drifting && racing ? 0.14 : 0, t, 0.05);
  }

  beep(freq, dur = 0.12, vol = 0.5) {
    if (!this.ready || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  goBeep() {
    this.beep(880, 0.35, 0.7);
  }

  finishJingle() {
    if (!this.ready || this.muted) return;
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.beep(f, 0.22, 0.55), i * 130);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.16;
    return this.muted;
  }
}
