// ---------- Procedural audio (Web Audio API) ----------
class AudioSys {
  constructor() { this.ctx = null; this.vol = { master: 0.8, sfx: 0.9, engine: 0.8, warn: 0.7 }; this.loops = {}; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = this.vol.master;
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = this.vol.sfx; this.sfx.connect(this.master);
    this.warnBus = c.createGain(); this.warnBus.gain.value = this.vol.warn; this.warnBus.connect(this.master);
    // engine bus with cockpit muffling filter
    this.engBus = c.createGain(); this.engBus.gain.value = 0; this.engLP = c.createBiquadFilter(); this.engLP.type = 'lowpass'; this.engLP.frequency.value = 18000;
    this.engBus.connect(this.engLP); this.engLP.connect(this.master);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    const bb = c.createBuffer(1, len, c.sampleRate), db = bb.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; db[i] = last * 3.5; }
    this.brown = bb;
    this.gunBufs = {};
  }
  noiseSrc(brown) { const s = this.ctx.createBufferSource(); s.buffer = brown ? this.brown : this.noise; s.loop = true; s.loopStart = Math.random(); return s; }
  // ---- player engine ----
  startEngine(cfg) {
    if (!this.ctx) return; this.stopEngine();
    const c = this.ctx, E = {};
    E.roar = this.noiseSrc(true); E.roarF = c.createBiquadFilter(); E.roarF.type = 'lowpass'; E.roarF.frequency.value = 400; E.roarG = c.createGain(); E.roarG.gain.value = 0;
    E.roar.connect(E.roarF); E.roarF.connect(E.roarG); E.roarG.connect(this.engBus);
    E.hiss = this.noiseSrc(false); E.hissF = c.createBiquadFilter(); E.hissF.type = 'bandpass'; E.hissF.Q.value = 0.9; E.hissG = c.createGain(); E.hissG.gain.value = 0;
    E.hiss.connect(E.hissF); E.hissF.connect(E.hissG); E.hissG.connect(this.engBus);
    E.oscs = [];
    const n = cfg.twin ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(); o.type = 'sawtooth'; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6; const g = c.createGain(); g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(this.engBus); o.start(); E.oscs.push({ o, f, g, det: i ? 1.013 : 1 });
      const o2 = c.createOscillator(); o2.type = 'triangle'; const g2 = c.createGain(); g2.gain.value = 0; o2.connect(g2); g2.connect(this.engBus); o2.start(); E.oscs.push({ o: o2, g: g2, det: (i ? 1.007 : 1) * 0.5, sub: true });
    }
    E.ab = this.noiseSrc(true); E.abF = c.createBiquadFilter(); E.abF.type = 'lowpass'; E.abF.frequency.value = 160; E.abG = c.createGain(); E.abG.gain.value = 0;
    E.ab.connect(E.abF); E.abF.connect(E.abG); E.abG.connect(this.engBus);
    E.crk = this.noiseSrc(false); E.crkF = c.createBiquadFilter(); E.crkF.type = 'highpass'; E.crkF.frequency.value = 1500; E.crkG = c.createGain(); E.crkG.gain.value = 0;
    E.crk.connect(E.crkF); E.crkF.connect(E.crkG); E.crkG.connect(this.engBus);
    E.wind = this.noiseSrc(false); E.windF = c.createBiquadFilter(); E.windF.type = 'bandpass'; E.windF.Q.value = 0.6; E.windG = c.createGain(); E.windG.gain.value = 0;
    E.wind.connect(E.windF); E.windF.connect(E.windG); E.windG.connect(this.master);
    for (const s of [E.roar, E.hiss, E.ab, E.crk, E.wind]) s.start();
    E.cfg = cfg; this.eng = E;
    this.engBus.gain.setTargetAtTime(this.vol.engine, c.currentTime, 0.3);
  }
  stopEngine() {
    if (!this.eng) return; const E = this.eng;
    try { for (const s of [E.roar, E.hiss, E.ab, E.crk, E.wind]) s.stop(); for (const o of E.oscs) o.o.stop(); } catch (e) { }
    this.eng = null;
  }
  engine(rpm, ab, speed, mach, cockpit, alive) {
    if (!this.eng) return; const E = this.eng, c = this.ctx, t = c.currentTime, cfg = E.cfg, k = 0.08;
    const on = alive ? 1 : 0;
    E.roarF.frequency.setTargetAtTime(cfg.roar * (2 + rpm * 4) * (cockpit ? 0.7 : 1), t, k);
    E.roarG.gain.setTargetAtTime(on * (0.25 + rpm * 0.55) * cfg.rumble, t, k);
    E.hissF.frequency.setTargetAtTime(900 + rpm * 2600 * cfg.harsh, t, k);
    E.hissG.gain.setTargetAtTime(on * (0.04 + rpm * 0.14) * cfg.harsh, t, k);
    for (const o of E.oscs) {
      const f = cfg.whine * (0.42 + rpm * 0.62) * o.det;
      o.o.frequency.setTargetAtTime(o.sub ? f * 0.25 : f, t, k);
      if (o.f) o.f.frequency.setTargetAtTime(f, t, k);
      o.g.gain.setTargetAtTime(on * (o.sub ? 0.03 + rpm * 0.03 : 0.025 + rpm * 0.05) * (cockpit ? 1.2 : 0.8), t, k);
    }
    E.abG.gain.setTargetAtTime(on * ab * 1.2 * cfg.rumble, t, 0.15);
    E.crkG.gain.setTargetAtTime(on * ab * 0.08 * (0.6 + Math.random() * 0.8), t, 0.03);
    E.windF.frequency.setTargetAtTime(300 + speed * 2.2, t, k);
    E.windG.gain.setTargetAtTime(clamp(speed / 500, 0, 1) * (cockpit ? 0.12 : 0.22) + (mach > 0.97 && mach < 1.03 ? 0.15 : 0), t, k);
    this.engLP.frequency.setTargetAtTime(cockpit ? 1800 : 16000, t, 0.2);
  }
  // ---- guns ----
  gunBuffer(kind) {
    if (this.gunBufs[kind]) return this.gunBufs[kind];
    const c = this.ctx, sr = c.sampleRate, dur = 1.0, b = c.createBuffer(1, sr * dur, sr), d = b.getChannelData(0);
    const rate = { vulcan: 100, gatling23: 130, heavy: 28, twin23: 57 }[kind] || 60;
    const decay = { vulcan: 0.004, gatling23: 0.003, heavy: 0.03, twin23: 0.012 }[kind];
    const thump = { vulcan: 0.5, gatling23: 0.45, heavy: 1.0, twin23: 0.8 }[kind];
    for (let s = 0; s < rate * dur; s++) {
      const t0 = Math.floor((s / rate) * sr);
      for (let i = 0; i < sr * decay * 6 && t0 + i < d.length; i++) {
        const tt = i / sr, env = Math.exp(-tt / decay);
        d[t0 + i] += (Math.random() * 2 - 1) * env * 0.6 + Math.sin(tt * 2 * Math.PI * (kind === 'heavy' ? 70 : 120)) * env * thump;
      }
    }
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 1.5) * 0.7;
    return (this.gunBufs[kind] = b);
  }
  gun(on, kind) {
    if (!this.ctx) return;
    if (on && !this.gunSrc) {
      const s = this.ctx.createBufferSource(); s.buffer = this.gunBuffer(kind); s.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'heavy' ? 2500 : 5000;
      const g = this.ctx.createGain(); g.gain.value = 0.55; s.connect(f); f.connect(g); g.connect(this.sfx); s.start(); this.gunSrc = { s, g };
    } else if (!on && this.gunSrc) {
      const { s, g } = this.gunSrc; g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02); s.stop(this.ctx.currentTime + 0.1); this.gunSrc = null;
    }
  }
  // ---- one-shots ----
  burst(o) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const s = this.noiseSrc(o.brown); const f = c.createBiquadFilter(); f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(o.f1, 20), t + o.dur); f.Q.value = o.q || 0.7;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(o.vol, 0.0002), t + (o.att || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    s.connect(f); f.connect(g); g.connect(o.bus || this.sfx); s.start(t); s.stop(t + o.dur + 0.05);
  }
  tone(freq, dur, vol = 0.2, type = 'sine', bus, t0 = 0, f1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + t0;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + dur - 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.warnBus); o.start(t); o.stop(t + dur + 0.02);
  }
  explosion(dist) {
    const v = clamp(1.4 / (1 + dist / 600), 0.02, 1.4);
    this.burst({ brown: true, f0: 900 / (1 + dist / 3000), f1: 40, dur: 2.2 + dist / 3000, vol: v, att: 0.01 + dist / 340000 * 0 });
    this.burst({ f0: 3000 / (1 + dist / 1000), f1: 200, dur: 0.5, vol: v * 0.5 });
  }
  missileLaunch() { this.burst({ f0: 2400, f1: 300, dur: 1.6, vol: 0.7, att: 0.05 }); this.burst({ brown: true, f0: 600, f1: 80, dur: 1.2, vol: 0.9 }); }
  hit() { this.burst({ type: 'bandpass', f0: 1800, f1: 900, q: 6, dur: 0.12, vol: 0.6 }); this.burst({ brown: true, f0: 500, f1: 100, dur: 0.2, vol: 0.5 }); }
  cm() { this.burst({ type: 'bandpass', f0: 1200, f1: 400, q: 2, dur: 0.15, vol: 0.4 }); }
  click() { this.tone(1800, 0.04, 0.08, 'square', this.sfx); }
  hover() { this.tone(1200, 0.025, 0.03, 'sine', this.sfx); }
  lockTone() { this.tone(1000, 0.08, 0.16, 'sine'); this.tone(1000, 0.08, 0.16, 'sine', null, 0.12); }
  flyby(v) { this.burst({ type: 'bandpass', f0: 1600, f1: 250, q: 0.8, dur: 1.4, vol: 0.6 * v, att: 0.25 }); }
  // ---- continuous warning/seeker tones ----
  setLoop(name, on, freq, vol, pattern) {
    if (!this.ctx) return; const c = this.ctx, L = this.loops;
    if (on && !L[name]) {
      const o = c.createOscillator(); o.type = name === 'growl' ? 'triangle' : 'sine'; const g = c.createGain(); g.gain.value = 0;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'square'; lfo.frequency.value = pattern || 0; lg.gain.value = pattern ? vol * 0.5 : 0;
      const base = c.createConstantSource ? c.createConstantSource() : null; const bg = c.createGain();
      o.connect(g); g.connect(this.warnBus); lfo.connect(lg); lg.connect(g.gain);
      o.start(); lfo.start(); L[name] = { o, g, lfo, lg };
    }
    const l = L[name]; if (!l) return;
    const t = c.currentTime;
    if (on) { l.o.frequency.setTargetAtTime(freq, t, 0.03); l.g.gain.setTargetAtTime(pattern ? vol * 0.5 : vol, t, 0.03); if (pattern) { l.lfo.frequency.value = pattern; l.lg.gain.value = vol * 0.5; } }
    else { l.g.gain.setTargetAtTime(0, t, 0.02); l.lg.gain.value = 0; }
  }
  silence() { for (const k in this.loops) this.setLoop(k, false); this.gun(false); }
  setVolumes(v) { Object.assign(this.vol, v); if (!this.ctx) return; this.master.gain.value = this.vol.master; this.sfx.gain.value = this.vol.sfx; this.warnBus.gain.value = this.vol.warn; if (this.eng) this.engBus.gain.value = this.vol.engine; }
}
const AUDIO = new AudioSys();
