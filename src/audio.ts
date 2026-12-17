// Audio: synthesized SFX (Web Audio) + generated character voice lines (mp3 files in /audio).
export class AudioManager {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private lastPlay = new Map<string, number>();

  unlock() {
    if (!this.ctx) {
      const Ctor = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(this.ctx.destination);
      // load generated voice lines (silently skip if not present yet)
      for (const id of ['player-1', 'player-2', 'player-3', 'enemy-1', 'enemy-2', 'enemy-3']) {
        fetch(`audio/${id}.mp3`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('missing'))))
          .then((b) => this.ctx!.decodeAudioData(b))
          .then((buf) => this.buffers.set(id, buf))
          .catch(() => {});
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  speak(id: string, cooldown = 0): boolean {
    if (!this.ctx || !this.master) return false;
    const now = this.ctx.currentTime;
    if (now - (this.lastPlay.get(id) ?? -10) < cooldown) return false;
    const buf = this.buffers.get(id);
    if (!buf) return false; // voice file not loaded yet — caller still shows the subtitle
    this.lastPlay.set(id, now);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = 1;
    src.connect(g);
    g.connect(this.master);
    src.start();
    return true;
  }

  private noiseBurst(dur: number, gain: number, lpFrom: number, lpTo: number) {
    const ctx = this.ctx!, master = this.master!;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(lpFrom, t);
    f.frequency.exponentialRampToValueAtTime(lpTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  private thump(from: number, to: number, gain: number, dur: number) {
    const ctx = this.ctx!, master = this.master!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  shoot() {
    if (!this.ctx) return;
    this.noiseBurst(0.16, 0.65, 3200, 420);
    this.thump(170, 52, 0.55, 0.12);
  }

  enemyShoot() {
    if (!this.ctx) return;
    this.noiseBurst(0.13, 0.32, 2200, 380);
    this.thump(120, 44, 0.3, 0.1);
  }

  hurt() {
    if (!this.ctx) return;
    this.noiseBurst(0.12, 0.5, 600, 180);
    this.thump(110, 60, 0.4, 0.12);
  }

  hit() {
    if (!this.ctx) return;
    this.thump(1300, 320, 0.22, 0.05);
  }

  reload() {
    if (!this.ctx) return;
    this.noiseBurst(0.05, 0.35, 2400, 700);
    window.setTimeout(() => this.noiseBurst(0.05, 0.35, 2000, 600), 190);
  }
}
