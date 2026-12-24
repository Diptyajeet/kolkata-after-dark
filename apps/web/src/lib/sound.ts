import type { FrameInfo } from "@kad/scene";
/** All sound is made here from noise and simple tones. Sources have positions, so turning the camera changes them. */
type Source = { gain: GainNode; pan: PannerNode };
export class Sound {
  private ctx = new AudioContext(); private out = this.ctx.createGain(); private rain: GainNode; private roof: GainNode; private hush: GainNode; private river: Source; private kettle: Source; private crickets: GainNode; private traffic: Source;
  private clock = 0; private next = { horn: 12, bell: 20, bird: 3, drum: 6 };
  constructor() {
    this.out.gain.value = 0; this.out.connect(this.ctx.destination);
    const noise = this.noise();
    const band = (type: BiquadFilterType, freq: number, q: number, to: AudioNode) => { const s = this.ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random() * 2; const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = this.ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(to); s.start(0, Math.random() * 3); return g; };
    this.rain = band("highpass", 2600, 0.3, this.out); this.roof = band("bandpass", 620, 0.7, this.out); this.hush = band("lowpass", 190, 0.4, this.out); this.crickets = band("bandpass", 4700, 28, this.out);
    const at = (x: number, y: number, z: number, type: BiquadFilterType, f: number, q: number, ref: number): Source => { const pan = this.panner(x, y, z, ref); return { pan, gain: band(type, f, q, pan) }; };
    this.river = at(20, 0, -40, "bandpass", 380, 0.9, 22); this.kettle = at(60, 7, -15, "bandpass", 5200, 6, 3); this.traffic = at(-20, 14, -150, "lowpass", 260, 0.8, 45);
  }
  private noise() { const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 5, this.ctx.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = last * 0.55 + w * 0.45; d[i] = last; } return b; }
  private panner(x: number, y: number, z: number, ref: number) { const p = new PannerNode(this.ctx, { panningModel: "HRTF", distanceModel: "inverse", refDistance: ref, positionX: x, positionY: y, positionZ: z }); p.connect(this.out); return p; }
  private tone(freqs: number[], seconds: number, volume: number, to: AudioNode, shape: OscillatorType = "sine", glide = 1, attack = 0.02) {
    const t = this.ctx.currentTime, g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds); g.connect(to);
    freqs.forEach((f, i) => { const o = this.ctx.createOscillator(); o.type = shape; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * glide, t + seconds); o.connect(g); o.start(t); o.stop(t + seconds + 0.05); if (i === freqs.length - 1) o.onended = () => g.disconnect(); });
  }
  async start() { await this.ctx.resume(); this.out.gain.setTargetAtTime(0.75, this.ctx.currentTime, 0.8); }
  stop() { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25); setTimeout(() => { if (this.out.gain.value < 0.05) void this.ctx.suspend(); }, 1500); }
  /** A lantern being opened, or arriving. */
  chime() { this.tone([523.25, 784, 1046.5], 2.6, 0.05, this.out); }
  update(f: FrameInfo, dt: number, rain: number) {
    if (this.ctx.state !== "running") return;
    const l = this.ctx.listener, t = this.ctx.currentTime, set = (p: AudioParam | undefined, v: number) => p?.setTargetAtTime(v, t, 0.1);
    set(l.positionX, f.x); set(l.positionY, f.y); set(l.positionZ, f.z); set(l.forwardX, f.fx); set(l.forwardZ, f.fz);
    const level = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, t, 0.5);
    level(this.rain, rain * 0.075); level(this.roof, rain * 0.05); level(this.hush, 0.12 + f.day.traffic * 0.1); level(this.river.gain, 0.5); level(this.kettle.gain, 0.12 * f.day.lamps); level(this.traffic.gain, f.day.traffic * 1.6); level(this.crickets, (1 - rain) * (1 - f.day.traffic) * f.day.lamps * 0.02);
    this.clock += dt;
    if (this.clock > this.next.horn) { this.next.horn = this.clock + 35 + Math.random() * 40; const p = this.panner(-14, 5, -74, 40); this.tone([98, 147, 196.5], 3.4, 0.16, p, "sawtooth", 0.97, 0.25); setTimeout(() => p.disconnect(), 4000); }
    if (this.clock > this.next.bell) { this.next.bell = this.clock + 18 + Math.random() * 26; const p = this.panner(310, 8, 41, 26); this.tone([1240, 1861, 2790], 1.5, 0.12, p); setTimeout(() => this.tone([1240, 1861, 2790], 1.7, 0.1, p), 330); setTimeout(() => p.disconnect(), 3000); }
    if (this.clock > this.next.drum) { this.next.drum = this.clock + 5.2; if (f.day.lamps > 0.5) { const p = this.panner(300, 7, -262, 16); [0, 260, 390, 650, 780].forEach((ms, i) => setTimeout(() => this.tone([i % 2 ? 190 : 88], 0.28, 0.3, p, "sine", 0.6, 0.004), ms)); setTimeout(() => p.disconnect(), 2000); } }
    if (this.clock > this.next.bird) { this.next.bird = this.clock + 0.6 + Math.random() * 2.6; if (Math.random() < f.day.birds) { const h = 2300 + Math.random() * 1700; this.tone([h], 0.16, 0.02, this.out, "sine", 1.25); setTimeout(() => this.tone([h * 1.12], 0.2, 0.018, this.out, "sine", 0.8), 170); } }
  }
  close() { void this.ctx.close(); }
}
