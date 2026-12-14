import { getSave } from "./store";

// WebAudio tabanlı prosedürel ses sistemi (dosya gerektirmez)
class SoundSys {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxBus!: GainNode;
  engBus!: GainNode;
  musBus!: GainNode;
  noiseBuf!: AudioBuffer;
  // motor
  eng: { o1: OscillatorNode; o2: OscillatorNode; o3: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
  tire: { src: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode } | null = null;
  wind: { src: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode } | null = null;
  musicTimer: number | null = null;
  musicStep = 0;

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain();
    this.master.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    this.engBus = c.createGain(); this.engBus.connect(this.master);
    this.musBus = c.createGain(); this.musBus.connect(this.master);
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = getSave().settings;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.volMaster, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(s.volSfx, t, 0.05);
    this.engBus.gain.setTargetAtTime(s.volEngine * 0.55, t, 0.05);
    this.musBus.gain.setTargetAtTime(s.volMusic * 0.35, t, 0.05);
  }

  tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.3, slideTo?: number, bus?: GainNode) {
    if (!this.ctx) return;
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(); o.stop(c.currentTime + dur + 0.02);
  }

  click() { this.tone(880, 0.06, "triangle", 0.12); }
  hover() { this.tone(1200, 0.03, "sine", 0.04); }
  back() { this.tone(500, 0.08, "triangle", 0.12, 300); }
  buy() { this.tone(660, 0.1, "square", 0.1); setTimeout(() => this.tone(990, 0.16, "square", 0.1), 90); }
  error() { this.tone(180, 0.18, "sawtooth", 0.15); }
  beep(go = false) { this.tone(go ? 1320 : 760, go ? 0.5 : 0.18, "square", 0.18); }
  pickup(kind: "cash" | "nitro") {
    if (kind === "cash") { this.tone(1200, 0.08, "square", 0.1); setTimeout(() => this.tone(1800, 0.12, "square", 0.1), 70); }
    else this.tone(400, 0.3, "sawtooth", 0.12, 1200);
  }
  horn() { this.tone(420, 0.35, "square", 0.1); this.tone(520, 0.35, "square", 0.1); }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, "triangle", 0.18), i * 130)); }
  levelUp() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, "triangle", 0.16), i * 90)); }
  crash(intensity: number) {
    if (!this.ctx) return;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 600 + intensity * 800;
    const g = c.createGain();
    g.gain.setValueAtTime(Math.min(0.8, 0.15 + intensity * 0.5), c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.35);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(); src.stop(c.currentTime + 0.4);
    this.tone(90, 0.25, "sine", 0.4 * Math.min(1, intensity + 0.3), 40);
  }

  startRaceAudio() {
    if (!this.ctx || this.eng) return;
    const c = this.ctx;
    const o1 = c.createOscillator(); o1.type = "sawtooth";
    const o2 = c.createOscillator(); o2.type = "square";
    const o3 = c.createOscillator(); o3.type = "triangle";
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 600; f.Q.value = 1.5;
    const g = c.createGain(); g.gain.value = 0;
    const g1 = c.createGain(); g1.gain.value = 0.5;
    const g2 = c.createGain(); g2.gain.value = 0.18;
    const g3 = c.createGain(); g3.gain.value = 0.5;
    o1.connect(g1); o2.connect(g2); o3.connect(g3);
    g1.connect(f); g2.connect(f); g3.connect(f);
    f.connect(g); g.connect(this.engBus);
    o1.start(); o2.start(); o3.start();
    this.eng = { o1, o2, o3, f, g };
    const mk = (freq: number, type: BiquadFilterType, q: number) => {
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = freq; fl.Q.value = q;
      const gg = c.createGain(); gg.gain.value = 0;
      src.connect(fl); fl.connect(gg); gg.connect(this.sfxBus); src.start();
      return { src, g: gg, f: fl };
    };
    this.tire = mk(1800, "bandpass", 2);
    this.wind = mk(500, "lowpass", 0.5);
  }

  updateRace(rpm: number, cyl: number, throttle: number, speedMs: number, slip: number, nitro: boolean) {
    if (!this.ctx || !this.eng) return;
    const t = this.ctx.currentTime;
    const base = (rpm / 60) * (cyl / 2);
    this.eng.o1.frequency.setTargetAtTime(base, t, 0.03);
    this.eng.o2.frequency.setTargetAtTime(base * 0.5, t, 0.03);
    this.eng.o3.frequency.setTargetAtTime(base * 2, t, 0.03);
    this.eng.f.frequency.setTargetAtTime(350 + throttle * 1400 + rpm * 0.25 + (nitro ? 800 : 0), t, 0.05);
    this.eng.g.gain.setTargetAtTime(0.35 + throttle * 0.45, t, 0.05);
    if (this.tire) {
      this.tire.g.gain.setTargetAtTime(Math.min(0.35, slip * 0.3), t, 0.05);
      this.tire.f.frequency.setTargetAtTime(1400 + slip * 800, t, 0.1);
    }
    if (this.wind) this.wind.g.gain.setTargetAtTime(Math.min(0.4, (speedMs / 110) ** 2 * 0.5), t, 0.1);
  }

  stopRaceAudio() {
    for (const n of [this.eng?.o1, this.eng?.o2, this.eng?.o3, this.tire?.src, this.wind?.src]) {
      try { n?.stop(); } catch { /* ignore */ }
    }
    this.eng = null; this.tire = null; this.wind = null;
  }

  // Basit prosedürel müzik
  startMusic() {
    if (!this.ctx || this.musicTimer !== null) return;
    const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
    const bpm = 108;
    const stepMs = (60 / bpm / 2) * 1000;
    this.musicStep = 0;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx) return;
      const st = this.musicStep++;
      const chord = chords[Math.floor(st / 16) % 4];
      const arp = [0, 1, 2, 1, 2, 1, 0, 2][st % 8];
      this.tone(chord[arp] * 2, 0.28, "triangle", 0.2, undefined, this.musBus);
      if (st % 4 === 0) this.tone(chord[0] / 2, 0.45, "sine", 0.45, undefined, this.musBus);
      if (st % 8 === 4) this.tone(60, 0.15, "sine", 0.6, 35, this.musBus);
      if (st % 16 === 0) chord.forEach((f) => this.tone(f, 1.8, "sawtooth", 0.04, undefined, this.musBus));
    }, stepMs);
  }
  stopMusic() {
    if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}

export const sound = new SoundSys();
