/** Umumiy ovoz: musiqa va tovushlar alohida balandlikda, hammasi Web Audio'da yaratiladi. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useVolume = create<{ music: number; sfx: number }>()(persist(() => ({ music: 0.55, sfx: 0.8 }), { name: 'oyinlar-ovoz' }));

export interface Tone {
  f: number;
  /** oxirgi chastota (sirg'anish) */
  to?: number;
  type?: OscillatorType;
  len: number;
  gain?: number;
  attack?: number;
  at?: number;
  /** titrash: chastota, chuqurlik */
  vib?: [number, number];
}
export interface Burst {
  len: number;
  gain?: number;
  f?: number;
  to?: number;
  q?: number;
  type?: BiquadFilterType;
  at?: number;
  attack?: number;
}

export class Sound {
  ctx: AudioContext | null = null;
  music!: GainNode;
  sfx!: GainNode;
  noise!: AudioBuffer;
  private off = () => {};

  unlock() {
    if (this.ctx) return void this.ctx.resume();
    const ctx = (this.ctx = new AudioContext());
    const limit = ctx.createDynamicsCompressor();
    limit.connect(ctx.destination);
    this.music = ctx.createGain();
    this.sfx = ctx.createGain();
    this.music.connect(limit);
    this.sfx.connect(limit);
    const set = () => {
      const v = useVolume.getState();
      this.music.gain.value = v.music ** 1.6 * 0.7;
      this.sfx.gain.value = v.sfx ** 1.6;
    };
    set();
    this.off = useVolume.subscribe(set);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  get now() {
    return this.ctx?.currentTime ?? 0;
  }
  tone(o: Tone, out: AudioNode = this.sfx) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = o.at ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.len);
    if (o.vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = o.vib[0];
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(o.vib[1], t + Math.min(0.25, o.len));
      l.connect(lg).connect(osc.frequency);
      l.start(t);
      l.stop(t + o.len + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t + (o.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.len);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + o.len + 0.03);
  }
  burst(o: Burst, out: AudioNode = this.sfx) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = o.at ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.frequency.setValueAtTime(o.f ?? 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.len);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain ?? 0.3, t + (o.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.len);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random());
    src.stop(t + o.len + 0.03);
  }
  /** Doimiy shovqin (shamol, muxlislar): balandligi tashqaridan boshqariladi */
  bed(type: BiquadFilterType, freq: number, q: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.sfx);
    src.start();
    return { filter, gain, set: (v: number, tau = 0.1) => gain.gain.setTargetAtTime(v, ctx.currentTime, tau) };
  }
  /** Kuy: har qadamda play(qadam, vaqt) chaqiriladi; to'xtatuvchi funksiya qaytadi */
  loop(stepLen: () => number, play: (step: number, at: number) => void) {
    let step = 0;
    let at = this.now + 0.08;
    const id = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return void (at = this.now + 0.08);
      if (at < this.now - 0.3) at = this.now + 0.05;
      while (at < this.now + 0.18) {
        play(step++, at);
        at += stepLen();
      }
    }, 50);
    return () => clearInterval(id);
  }
  close() {
    this.off();
    void this.ctx?.close();
    this.ctx = null;
  }
}
