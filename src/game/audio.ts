/** Web Audio bilan sintez qilingan motor, shina, urilish va shamol ovozi. */
import type { Engine, VehicleSpec } from '../vehicles/specs';

type Partial_ = [type: OscillatorType, mult: number, gain: number];

const VOICES: Record<string, Partial_[]> = {
  v10: [['sawtooth', 1, 0.34], ['sawtooth', 0.5, 0.2], ['square', 2, 0.05], ['sine', 0.2, 0.3]],
  v8: [['sawtooth', 1, 0.3], ['square', 0.5, 0.2], ['sawtooth', 1.5, 0.09], ['sine', 0.25, 0.36]],
  i4: [['sawtooth', 1, 0.3], ['triangle', 0.5, 0.34], ['square', 2, 0.035], ['sine', 0.5, 0.2]],
  bike: [['sawtooth', 1, 0.34], ['sawtooth', 2, 0.13], ['square', 0.5, 0.11], ['triangle', 1.01, 0.2]],
};

function distortion(amount: number) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

export interface AudioFrame {
  rpm: number;
  redline: number;
  throttle: number;
  speed: number;
  screech: number;
  scrape: boolean;
}

class GameAudio {
  private ctx?: AudioContext;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private screech!: GainNode;
  private squeal!: OscillatorNode;
  private squealGain!: GainNode;
  private scrape!: GainNode;
  private wind!: GainNode;
  private engine?: {
    nodes: AudioScheduledSourceNode[];
    oscs: { osc: OscillatorNode; mult: number }[];
    out: GainNode;
    filter: BiquadFilterNode;
    intake: BiquadFilterNode;
    intakeGain: GainNode;
    lfo: OscillatorNode;
    firing: number;
    level: number;
    pops: boolean;
  };
  private lastThrottle = 0;
  private horn?: GainNode;

  /** Brauzer talabiga ko'ra foydalanuvchi bosishi ichida chaqiriladi. */
  unlock() {
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      const limiter = ctx.createDynamicsCompressor();
      limiter.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(limiter);

      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      this.screech = this.loop([['bandpass', 1250, 9], ['peaking', 2400, 3]]);
      this.scrape = this.loop([['highpass', 1400, 0.7], ['bandpass', 3100, 0.9]]);
      this.wind = this.loop([['lowpass', 420, 0.5]]);
      this.squeal = ctx.createOscillator();
      this.squeal.type = 'triangle';
      this.squealGain = ctx.createGain();
      this.squealGain.gain.value = 0;
      this.squeal.connect(this.squealGain).connect(this.master);
      this.squeal.start();
    }
    void this.ctx.resume();
  }

  setHorn(on: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.horn) {
      this.horn = ctx.createGain();
      this.horn.gain.value = 0;
      this.horn.connect(this.master);
      for (const f of [415, 523]) {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = f;
        osc.connect(this.horn);
        osc.start();
      }
    }
    this.horn.gain.setTargetAtTime(on ? 0.14 : 0, ctx.currentTime, 0.015);
  }

  /** Titrash yo'q qurilmalarda qisqa "tuk". */
  tick(level: number) {
    if (this.ctx) this.burst(0, 500 + level * 900, 0.15 + level * 0.5, 0.05 + level * 0.1);
  }

  private loop(filters: [BiquadFilterType, number, number][]) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    let node: AudioNode = src;
    for (const [type, freq, q] of filters) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      node.connect(f);
      node = f;
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    node.connect(gain).connect(this.master);
    src.start();
    return gain;
  }

  setVehicle(spec: VehicleSpec, tune: Engine) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.engine?.nodes.forEach((n) => n.stop());
    this.engine?.out.disconnect();

    const voice = spec.kind === 'bike' ? 'bike' : spec.cylinders >= 10 ? 'v10' : spec.cylinders === 8 ? 'v8' : 'i4';
    const drive = tune === 'race' ? 3.6 : tune === 'sport' ? 2.4 : 1.5;
    const mix = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    shaper.curve = distortion(drive);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = tune === 'race' ? 3.5 : tune === 'sport' ? 2.2 : 0.9;
    const out = ctx.createGain();
    out.gain.value = 0;
    mix.connect(shaper).connect(filter).connect(out).connect(this.master);

    const nodes: AudioScheduledSourceNode[] = [];
    const partials = [...VOICES[voice]];
    if (tune === 'race') partials.push(['sawtooth', 1.012, 0.2]);
    const oscs = partials.map(([type, mult, level]) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      g.gain.value = level;
      osc.connect(g).connect(mix);
      osc.start();
      nodes.push(osc);
      return { osc, mult };
    });

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const intake = ctx.createBiquadFilter();
    intake.type = 'bandpass';
    intake.Q.value = 1.4;
    const intakeGain = ctx.createGain();
    src.connect(intake).connect(intakeGain).connect(mix);
    src.start();
    nodes.push(src);

    // Salt yurishdagi notekis "g'o'ldirash"
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    depth.gain.value = tune === 'race' ? 0.05 : 0.025;
    lfo.connect(depth).connect(out.gain);
    lfo.start();
    nodes.push(lfo);

    const level = (tune === 'race' ? 0.3 : tune === 'sport' ? 0.25 : 0.2) * (spec.cylinders === 4 && spec.kind === 'car' ? 0.8 : 1);
    this.engine = { nodes, oscs, out, filter, intake, intakeGain, lfo, firing: spec.cylinders / 2, level, pops: tune !== 'stock' };
  }

  update(f: AudioFrame) {
    const ctx = this.ctx;
    const e = this.engine;
    if (!ctx || !e) return;
    const t = ctx.currentTime;
    const set = (p: AudioParam, v: number, tau = 0.035) => p.setTargetAtTime(v, t, tau);
    const freq = (f.rpm / 60) * e.firing;
    e.oscs.forEach((o) => set(o.osc.frequency, freq * o.mult, 0.02));
    const load = f.rpm / f.redline;
    set(e.filter.frequency, 380 + load * 2600 + f.throttle * 1500);
    set(e.intake.frequency, 300 + freq * 2.2);
    set(e.intakeGain.gain, 0.05 + f.throttle * 0.22 * (0.4 + load));
    set(e.out.gain, e.level * (0.45 + f.throttle * 0.4 + load * 0.25));
    set(e.lfo.frequency, f.rpm / 120);

    const s = Math.max(0, f.screech - 0.15);
    set(this.screech.gain, s * s * 0.55, 0.05);
    set(this.squealGain.gain, s * s * 0.045, 0.05);
    set(this.squeal.frequency, 820 + f.speed * 1.4 + Math.sin(t * 23) * 28, 0.02);
    set(this.scrape.gain, f.scrape ? 0.32 : 0, 0.02);
    set(this.wind.gain, Math.min(0.3, (f.speed / 300) ** 2 * 0.5), 0.2);

    // Gaz qo'yib yuborilganda egzozdan "pat-pat"
    if (e.pops && this.lastThrottle > 0.6 && f.throttle < 0.2 && load > 0.5) {
      for (let i = 0; i < 4; i++) this.burst(0.05 + i * 0.07 * Math.random(), 700 + Math.random() * 500, 0.16, 0.05);
    }
    this.lastThrottle = f.throttle;
  }

  private burst(delay: number, cutoff: number, level: number, length: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + length + 0.02);
  }

  impact(speed: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const strength = Math.min(1, speed / 14);
    this.burst(0, 900 + strength * 1400, 0.3 + strength * 0.7, 0.18 + strength * 0.3);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime;
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.25);
    gain.gain.setValueAtTime(0.25 + strength * 0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  setMuted(muted: boolean) {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.08);
  }
}

export const audio = new GameAudio();
