/** Web Audio bilan sintez qilingan motor, shina, urilish va shamol ovozi. */
import type { Tuning, VehicleSpec } from '../vehicles/specs';
import { SOUNDS } from 'virtual:drift-assets';
import { ENGINE_WORKLET_URL } from './engineWorklet';
import { voiceOf } from './voices';
import recordings from './recordings.json';

export interface AudioFrame {
  rpm: number;
  redline: number;
  throttle: number;
  speed: number;
  screech: number;
  scrape: boolean;
  /** turbo bosimi 0..1 */
  boost?: number;
  /** asfaltdan tashqaridagi g'ildiraklar ulushi 0..1 */
  offroad?: number;
  /** tormoz bosilishi 0..1 */
  brake?: number;
  /** uzatma: o'zgarsa almashish ovozi chiqadi */
  gear?: string;
  /** salon ichidan eshitilishi (bo'g'iq) */
  inside?: boolean;
}

export type SoundTune = Pick<Tuning, 'exhaust' | 'power'>;

/** Haqiqiy yozuv: namunalar va [soniya, yonish chastotasi] belgilari */
interface Recording {
  data: Float32Array;
  sr: number;
  marks: [number, number][];
}
const RATE = 32000;
const tapes = new Map<string, Promise<Recording | null>>();

async function decode(url: string): Promise<Float32Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await res.arrayBuffer());
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += d[i] / buffer.numberOfChannels;
  }
  return mono;
}

/**
 * Foydalanuvchi qo'ygan yozuvlar: public/sounds/<id>/. Fayl nomidagi son — oborot (3000.mp3); son bo'lmasa
 * idle/low/mid/high so'zlari qizil chiziqqa nisbatan olinadi.
 */
async function ownTape(spec: VehicleSpec): Promise<Recording | null> {
  const files = (SOUNDS[spec.id] ?? []).filter((f) => !/\.json$/i.test(f));
  if (!files.length) return null;
  const parts = await Promise.all(files.map(async (f) => {
    const n = Number(/(\d{3,5})/.exec(f)?.[1]);
    const word = /idle|salt/i.test(f) ? spec.idle / spec.redline : /low|past/i.test(f) ? 0.35 : /high|yuqori/i.test(f) ? 0.9 : 0.6;
    return { data: await decode(`/sounds/${spec.id}/${encodeURIComponent(f)}`), rpm: n || word * spec.redline };
  }));
  const data = new Float32Array(parts.reduce((t, p) => t + p.data.length, 0));
  const marks: [number, number][] = [];
  let at = 0;
  for (const p of parts) {
    data.set(p.data, at);
    for (let t = 0.12; t < p.data.length / RATE - 0.12; t += 0.12) marks.push([at / RATE + t, (p.rpm / 120) * spec.cylinders]);
    at += p.data.length;
  }
  return { data, sr: RATE, marks };
}

function tapeOf(spec: VehicleSpec, file?: string): Promise<Recording | null> {
  const own = (SOUNDS[spec.id] ?? []).length > 0;
  const key = own ? `own/${spec.id}` : (file ?? '');
  if (!key) return Promise.resolve(null);
  let task = tapes.get(key);
  if (!task) {
    task = (own ? ownTape(spec) : decode(`/sounds/_rec/${file}.mp3`).then((data) => ({ data, sr: RATE, marks: (recordings as unknown as Record<string, [number, number][]>)[file!] }))).catch((error) => {
      console.warn('Yozuv yuklanmadi:', error);
      return null;
    });
    tapes.set(key, task);
  }
  return task;
}

class GameAudio {
  private ctx?: AudioContext;
  private master!: GainNode;
  private muffle!: BiquadFilterNode;
  private boom!: BiquadFilterNode;
  private brake!: GainNode;
  private lastGear?: string;
  private noise!: AudioBuffer;
  private screech!: GainNode;
  private squeal!: OscillatorNode;
  private squealGain!: GainNode;
  private scrape!: GainNode;
  private wind!: GainNode;
  private rainHigh!: GainNode;
  private rainLow!: GainNode;
  private roll!: GainNode;
  private gravel!: GainNode;
  private workletReady = false;
  private vehicle?: { spec: VehicleSpec; sound: SoundTune };
  private engine?: { node: AudioWorkletNode; out: GainNode };
  private volume = 0.8;
  private muted = true;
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
      // Salon ichida tashqi tovushlar bo'g'iq, past bas esa kuchliroq
      this.muffle = ctx.createBiquadFilter();
      this.muffle.type = 'lowpass';
      this.muffle.frequency.value = 20000;
      this.muffle.Q.value = 0.4;
      this.boom = ctx.createBiquadFilter();
      this.boom.type = 'lowshelf';
      this.boom.frequency.value = 170;
      this.boom.gain.value = 0;
      this.master.connect(this.muffle).connect(this.boom).connect(limiter);

      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      this.screech = this.loop([['bandpass', 1250, 9], ['peaking', 2400, 3]]);
      this.scrape = this.loop([['highpass', 1400, 0.7], ['bandpass', 3100, 0.9]]);
      this.wind = this.loop([['lowpass', 420, 0.5]]);
      this.rainHigh = this.loop([['highpass', 2600, 0.4], ['lowpass', 9000, 0.4]]);
      this.rainLow = this.loop([['bandpass', 700, 0.6]]);
      this.roll = this.loop([['lowpass', 650, 0.7]]);
      this.gravel = this.loop([['bandpass', 1900, 0.5], ['highpass', 900, 0.5]]);
      this.brake = this.loop([['bandpass', 2300, 5], ['highpass', 1200, 0.6]]);
      this.squeal = ctx.createOscillator();
      this.squeal.type = 'triangle';
      this.squealGain = ctx.createGain();
      this.squealGain.gain.value = 0;
      this.squeal.connect(this.squealGain).connect(this.master);
      this.squeal.start();
      if (ctx.audioWorklet) {
        const url = ENGINE_WORKLET_URL();
        ctx.audioWorklet
          .addModule(url)
          .then(() => {
            this.workletReady = true;
            if (this.vehicle) this.setVehicle(this.vehicle.spec, this.vehicle.sound);
          })
          .catch(() => undefined)
          .finally(() => URL.revokeObjectURL(url));
      }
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

  setVehicle(spec: VehicleSpec, sound: SoundTune) {
    this.vehicle = { spec, sound };
    const ctx = this.ctx;
    if (!ctx || !this.workletReady) return;
    if (this.engine) {
      this.engine.node.disconnect();
      this.engine.node.port.close();
      this.engine.out.disconnect();
    }
    const voice = voiceOf(spec, sound);
    const own = (SOUNDS[spec.id] ?? []).length > 0;
    if (own) voice.rec = { file: '', mix: 1, tone: [1, 1, 1] };
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(this.master);
    const node = new AudioWorkletNode(ctx, 'engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { voice, redline: spec.redline, idle: spec.idle, cylinders: spec.cylinders, electric: !!spec.electric } });
    node.connect(out);
    this.engine = { node, out };
    this.lastGear = undefined;
    if (voice.rec) void tapeOf(spec, voice.rec.file).then((rec) => rec && this.engine?.node === node && node.port.postMessage({ rec }));
  }

  update(f: AudioFrame) {
    const ctx = this.ctx;
    const e = this.engine;
    if (!ctx || !e) return;
    const t = ctx.currentTime;
    const set = (p: AudioParam, v: number, tau = 0.035) => p.setTargetAtTime(v, t, tau);
    const load = f.rpm / f.redline;
    const p = e.node.parameters;
    p.get('rpm')!.setValueAtTime(f.rpm, t);
    p.get('throttle')!.setValueAtTime(f.throttle, t);
    p.get('boost')!.setValueAtTime(f.boost ?? 0, t);
    p.get('speed')!.setValueAtTime(Math.abs(f.speed), t);
    set(e.out.gain, 0.8 + load * 0.2);
    if (f.gear !== undefined) {
      if (this.lastGear !== undefined && f.gear !== this.lastGear && f.throttle > 0.4) e.node.port.postMessage({ shift: 1 });
      this.lastGear = f.gear;
    }
    set(this.muffle.frequency, f.inside ? 1100 : 20000, 0.08);
    set(this.boom.gain, f.inside ? 5 : 0, 0.08);
    // Kuchli tormozda disk va kolodka vizillashi
    set(this.brake.gain, (f.brake ?? 0) > 0.35 ? Math.min(1, f.speed / 90) * (f.brake ?? 0) * 0.05 : 0, 0.06);

    const s = Math.max(0, f.screech - 0.15);
    set(this.screech.gain, s * s * 0.55, 0.05);
    set(this.squealGain.gain, s * s * 0.045, 0.05);
    set(this.squeal.frequency, 820 + f.speed * 1.4 + Math.sin(t * 23) * 28, 0.02);
    set(this.scrape.gain, f.scrape ? 0.32 : 0, 0.02);
    set(this.wind.gain, Math.min(0.3, (f.speed / 300) ** 2 * 0.5), 0.2);
    // Shina shovqini va shag'al/tuproq shitirlashi
    const off = f.offroad ?? 0;
    set(this.roll.gain, Math.min(0.12, (f.speed / 160) ** 1.3 * 0.12) * (1 - 0.5 * off), 0.15);
    set(this.gravel.gain, off * Math.min(1, f.speed / 70) * 0.2, 0.1);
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
    // Kuchli urilishda oyna parchalari sachraydi
    if (strength > 0.45) this.glass(strength);
  }

  /** Sinayotgan oyna: tasodifiy balandlikdagi qisqa, tiniq chertishlar. */
  private glass(level: number) {
    const ctx = this.ctx!;
    const n = 5 + Math.round(level * 7);
    for (let i = 0; i < n; i++) {
      const delay = 0.02 + Math.random() * 0.55;
      const t = ctx.currentTime + delay;
      const len = 0.03 + Math.random() * 0.07;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3200 + Math.random() * 5200;
      bp.Q.value = 7;
      const g = ctx.createGain();
      g.gain.setValueAtTime((0.12 + level * 0.25) * (1 - delay * 0.9), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t, Math.random());
      src.stop(t + len + 0.02);
    }
  }

  /** Yomg'ir shovqini (0..1) */
  setRain(level: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.rainHigh.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.4);
    this.rainLow.gain.setTargetAtTime(level * 0.2, ctx.currentTime, 0.4);
  }

  /** Eshik ochilishi/yopilishi: past "tuk" va qulf chertishi. */
  door(open: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.burst(0, open ? 500 : 380, open ? 0.35 : 0.6, open ? 0.1 : 0.16);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(open ? 150 : 95, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    gain.gain.setValueAtTime(open ? 0.15 : 0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.2);
    this.burst(open ? 0.01 : 0.02, 4200, 0.12, 0.025);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.ctx) return;
    // Quloq balandlikni logarifmik sezadi: slayder kvadrat bo'yicha
    this.master.gain.setTargetAtTime(muted ? 0 : 1.15 * this.volume ** 1.6, this.ctx.currentTime, 0.08);
  }

  /** 0..1 */
  setVolume(volume: number) {
    this.volume = volume;
    this.setMuted(this.muted);
  }
}

export const audio = new GameAudio();
/** 2-o‘yinchi mashinasi uchun alohida dvigatel ovozi. */
export const audio2 = new GameAudio();
export const audios = [audio, audio2];
