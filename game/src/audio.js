// Synthesised sounds, WebAudio only — no audio files, nothing fetched.
// Every sound is built from oscillators and filtered noise at play time, so the
// game stays a handful of static files. Audio starts only after a user gesture.
export class Sounds {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, gain, filterFreq, type = 'bandpass') {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = filterFreq;
    filt.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  /** A boot thump when the ball is kicked. */
  kick(power = 1) {
    this._noise(0.09, 0.5 * power, 320, 'lowpass');
    this._tone(140, 0.1, 'sine', 0.5 * power, 55);
  }

  /** A soft touch when the ball is passed. */
  pass() {
    this._noise(0.06, 0.28, 700, 'bandpass');
    this._tone(220, 0.07, 'triangle', 0.18, 160);
  }

  /** The referee's whistle: two short blasts, or one long one. */
  whistle(long = false) {
    const blast = (delay, dur) => {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t0);
      osc.frequency.linearRampToValueAtTime(2150, t0 + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.02);
      g.gain.setValueAtTime(0.16, t0 + dur - 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      // A tremolo makes it sound like a pea whistle, not a beep.
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 32;
      const lg = this.ctx.createGain();
      lg.gain.value = 0.07;
      lfo.connect(lg).connect(g.gain);
      osc.connect(g).connect(this.master);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + dur + 0.02);
      lfo.stop(t0 + dur + 0.02);
    };
    if (long) blast(0, 1.1);
    else {
      blast(0, 0.22);
      blast(0.3, 0.22);
    }
  }

  /** A crowd swell when a goal goes in. */
  cheer() {
    this._noise(1.6, 0.5, 900, 'bandpass');
    this._noise(1.1, 0.3, 2400, 'highpass');
    this._tone(523, 0.5, 'triangle', 0.1, 784);
  }

  /** The post rattling when the ball clips the woodwork. */
  post() {
    this._tone(1180, 0.16, 'triangle', 0.3, 900);
    this._tone(1780, 0.1, 'sine', 0.14, 1500);
  }

  click() {
    this._tone(880, 0.05, 'sine', 0.15, 660);
  }
}
