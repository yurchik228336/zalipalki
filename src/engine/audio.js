// Синтезированные звуки на WebAudio — никаких файлов, всё генерируется на лету.
const PENTA = [0, 2, 4, 7, 9];

export class Sound {
  constructor() { this.ctx = null; this.enabled = false; this.last = {}; this.volume = 0.6; }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 6;
      this.master.connect(comp);
      comp.connect(ctx.destination);
      this.dest = ctx.createMediaStreamDestination();
      comp.connect(this.dest);
      const len = ctx.sampleRate;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }
  setEnabled(v) { this.enabled = !!v; if (v) this.ensure(); }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  get stream() { return this.ctx && this.enabled ? this.dest.stream : null; }

  tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, when = 0) {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, freq = 2000, vol = 0.3, q = 0.8) {
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  note(i, vol = 0.25, dur = 0.4) {
    const deg = PENTA[((i % 5) + 5) % 5] + 12 * (Math.floor(i / 5) % 3);
    const f = 261.63 * Math.pow(2, deg / 12);
    this.tone(f, dur, 'triangle', vol);
    this.tone(f * 2, dur * 0.6, 'sine', vol * 0.35);
  }

  play(name, o = {}) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const gap = { bounce: 0.035, note: 0.05, pop: 0.03, tick: 0.025, laser: 0.07, shatter: 0.09, boom: 0.15, thud: 0.06, clone: 0.05, exit: 0.06 }[name] ?? 0.04;
    if (this.last[name] && now - this.last[name] < gap) return;
    this.last[name] = now;
    const v = Math.max(0.15, Math.min(1, o.v ?? 0.7));
    switch (name) {
      case 'bounce': this.tone(160 + 260 * v + (o.i ?? 0) * 6, 0.14, 'sine', 0.45 * v, 70); break;
      case 'note': this.note(o.i ?? 0, 0.28 * v); break;
      case 'pop': this.tone(500 + Math.random() * 700, 0.07, 'sine', 0.18 * v, 1400); break;
      case 'tick': this.tone(900 + (o.i ?? 0) * 70, 0.05, 'square', 0.06 * v, 400); break;
      case 'clone': this.note(o.i ?? 0, 0.16, 0.18); break;
      case 'exit': this.tone(660, 0.12, 'triangle', 0.22, 990); break;
      case 'laser': this.tone(1600 + Math.random() * 600, 0.06, 'sawtooth', 0.025, 500); break;
      case 'thud': this.tone(140, 0.2, 'sine', 0.6 * v, 50); this.noise(0.1, 800, 0.2); break;
      case 'shatter': this.noise(0.4, 2600, 0.45 * v, 0.6); this.tone(110, 0.3, 'sine', 0.4 * v, 40); break;
      case 'boom': this.noise(0.7, 500, 0.8, 0.5); this.tone(70, 0.6, 'sine', 0.8, 30); break;
    }
  }
}
