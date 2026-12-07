// 100% offline procedural Web Audio API sound engine: whistles, leather kicks, net swish, post clang, grass slide, and reactive crowd roar.

export class StadiumAudioEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.crowdGain = null;
    this.crowdFilter = null;
    this.enabled = true;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked || !this.enabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.noiseBuffer = this.buildNoiseBuffer(2.0);
      this.startAmbientCrowdBed();
      this.unlocked = true;
    } catch {
      // Ignore headless autoplay restrictions gracefully
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(this.enabled ? 0.032 : 0, this.ctx.currentTime, 0.08);
    }
    if (this.enabled && !this.unlocked) this.unlock();
    return this.enabled;
  }

  buildNoiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Gentle pink-like smoothing for natural stadium rumble
      last = last * 0.65 + white * 0.35;
      data[i] = last;
    }
    return buf;
  }

  startAmbientCrowdBed() {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.7;

    const gain = this.ctx.createGain();
    gain.gain.value = this.enabled ? 0.03 : 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
    this.crowdFilter = filter;
    this.crowdGain = gain;
  }

  updateCrowdBed(excitement) {
    if (!this.ctx || !this.crowdGain || !this.crowdFilter || !this.enabled) return;
    const now = this.ctx.currentTime;
    const targetGain = 0.024 + excitement * 0.095;
    const targetFreq = 460 + excitement * 620;
    this.crowdGain.gain.setTargetAtTime(targetGain, now, 0.16);
    this.crowdFilter.frequency.setTargetAtTime(targetFreq, now, 0.18);
  }

  playKick(power01 = 0.5, isCurled = false) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Punchy leather ball thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const baseF = 115 + power01 * 70;
    osc.frequency.setValueAtTime(baseF, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.095);
    g.gain.setValueAtTime(0.16 + power01 * 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    // Subtle air-whip whoosh on curled power shots
    if (isCurled || power01 > 0.65) {
      this.playNoiseBurst(0.14, 900 + power01 * 900, 1.4, 0.06 + power01 * 0.07);
    }
  }

  playBounce(strength = 0.5) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    g.gain.setValueAtTime(0.05 + strength * 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playSlideTackle() {
    if (!this.ctx || !this.enabled) return;
    this.playNoiseBurst(0.24, 1450, 0.85, 0.1);
  }

  playPostClang() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (const [freq, amp, decay] of [[420, 0.22, 0.36], [890, 0.14, 0.28], [1640, 0.08, 0.2]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + decay);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + decay);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + decay + 0.02);
    }
  }

  playNetSwish() {
    if (!this.ctx || !this.enabled) return;
    this.playNoiseBurst(0.28, 2200, 1.1, 0.14);
  }

  playWhistle(pattern = 'short') {
    if (!this.ctx || !this.enabled) return;
    const seq =
      pattern === 'fulltime'
        ? [[0, 0.22], [0.28, 0.22], [0.56, 0.56]]
        : pattern === 'halftime'
          ? [[0, 0.22], [0.28, 0.44]]
          : [[0, 0.26]];

    const baseNow = this.ctx.currentTime;
    for (const [offset, dur] of seq) {
      const t0 = baseNow + offset;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2820, t0);
      lfo.frequency.setValueAtTime(34, t0); // authentic pea-whistle trill
      lfoGain.gain.setValueAtTime(115, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      g.gain.setValueAtTime(0.1, t0 + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + dur + 0.02);
      lfo.stop(t0 + dur + 0.02);
    }
  }

  playCrowdGoalRoar() {
    if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.linearRampToValueAtTime(1350, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(620, now + 2.4);
    filter.Q.value = 0.55;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.22);
    g.gain.setValueAtTime(0.24, now + 1.0);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 2.55);

    // Subtle triumphant stadium brass horn fifth chord
    for (const freq of [261.6, 392.0, 523.2]) {
      const osc = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      osc.frequency.setValueAtTime(freq, now + 0.05);
      hg.gain.setValueAtTime(0.001, now + 0.05);
      hg.gain.linearRampToValueAtTime(0.028, now + 0.14);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(lp);
      lp.connect(hg);
      hg.connect(this.ctx.destination);
      osc.start(now + 0.05);
      osc.stop(now + 0.9);
    }
  }

  playNoiseBurst(duration, freq, q, peakGain) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peakGain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }
}
