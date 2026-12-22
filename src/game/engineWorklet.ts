/**
 * Motor sintezatori (AudioWorklet). Har bir silindr o'z vaqtida egzoz impulsini beradi,
 * impuls egzoz trubasining rezonanslari (modal filtrlar) orqali o'tadi — shuning uchun
 * balandlik aylanishga bog'liq, tembr esa trubaga bog'liq (haqiqiy motordagidek).
 */
import type { Tuning, VehicleSpec } from '../vehicles/specs';

export interface EngineConfig {
  /** Silindr zarbalarining nisbiy kuchi (zarba tartibi bo'yicha) */
  amps: number[];
  /** [chastota Hz, o'tkazish polosasi Hz, kuch] */
  modes: [number, number, number][];
  drive: number;
  level: number;
  intake: number;
  /** quruq zarba (past "dum-dum") kuchi */
  thump: number;
  /** gaz tashlanganda egzozdagi "pat-pat" soni (sekundiga), 0 = yo'q */
  crackle: number;
}

type Modes = [number, number, number][];

const PIPES: Record<string, Modes> = {
  v8: [[85, 40, 1], [170, 60, 0.8], [340, 90, 0.6], [640, 160, 0.35], [1250, 300, 0.2], [2400, 600, 0.1]],
  v10: [[110, 50, 0.8], [230, 70, 0.8], [460, 110, 0.7], [900, 200, 0.5], [1800, 400, 0.35], [3300, 800, 0.2]],
  flat8: [[120, 50, 0.7], [240, 70, 0.7], [480, 100, 0.7], [960, 200, 0.6], [1900, 400, 0.5], [3600, 800, 0.35]],
  i6: [[90, 40, 0.9], [180, 60, 0.8], [360, 80, 0.7], [700, 140, 0.45], [1400, 300, 0.25], [2600, 600, 0.12]],
  i4: [[100, 45, 0.9], [200, 60, 0.8], [400, 90, 0.6], [780, 160, 0.4], [1500, 300, 0.25], [2700, 600, 0.12]],
  bike: [[160, 60, 0.7], [330, 90, 0.8], [700, 150, 0.7], [1400, 300, 0.6], [2800, 600, 0.5], [4800, 900, 0.3]],
};

export function engineConfig(spec: VehicleSpec, sound: Pick<Tuning, 'engine' | 'exhaust'>): EngineConfig {
  const n = spec.cylinders;
  let pipe = 'i4';
  let amps: number[] = Array.from({ length: n }, () => 1);
  if (spec.kind === 'bike') pipe = 'bike';
  else if (n >= 10) pipe = 'v10';
  else if (n === 8) {
    if (spec.id === 'ferrari') pipe = 'flat8';
    else {
      pipe = 'v8';
      // yarim-tekis (cross-plane) V8: ketma-ket zarbalar notekis — o'ziga xos "g'o'ldirash"
      amps = Array.from({ length: n }, (_, i) => (i % 4 === 0 ? 1 : i % 4 === 1 ? 0.62 : i % 4 === 2 ? 0.95 : 0.7));
    }
  } else if (n === 6) pipe = 'i6';
  if (n === 4 && spec.kind === 'car') amps = [1, 0.92, 0.97, 0.9];

  const open = sound.exhaust === 'open' ? 1.3 : sound.exhaust === 'sport' ? 1 : 0.62;
  const modes = PIPES[pipe].map(([f, bw, g], i): [number, number, number] => [f, bw * (open > 1 ? 1.25 : 1), g * (i >= 3 ? open : 1)]);
  const race = sound.engine === 'race' ? 1 : sound.engine === 'sport' ? 0.5 : 0;
  return {
    amps,
    modes,
    drive: 1.3 + race * 1.1 + (sound.exhaust === 'open' ? 0.9 : sound.exhaust === 'sport' ? 0.4 : 0),
    level: (spec.kind === 'bike' ? 0.42 : 0.34) * (sound.exhaust === 'open' ? 1.15 : 1),
    intake: spec.turbo ? 1.25 : 1,
    thump: pipe === 'v8' || pipe === 'v10' ? 1.1 : 0.8,
    crackle: (sound.exhaust === 'open' ? 12 : sound.exhaust === 'sport' ? 7 : 0) + race * 6,
  };
}

const CODE = /* js */ `
class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 900, minValue: 0, maxValue: 30000, automationRate: 'k-rate' },
      { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'redline', defaultValue: 7000, minValue: 1000, maxValue: 30000, automationRate: 'k-rate' },
    ];
  }
  constructor(options) {
    super();
    const c = options.processorOptions;
    this.c = c;
    this.n = c.amps.length;
    this.off = c.amps.map((_, i) => i / c.amps.length);
    this.modes = c.modes.map(([f, bw, g]) => {
      const r = Math.exp(-Math.PI * bw / sampleRate);
      return { a: 2 * r * Math.cos(2 * Math.PI * f / sampleRate), b: -r * r, g: g * (1 - r) * 6, y1: 0, y2: 0 };
    });
    this.ph = 0; this.rpm = 900; this.thr = 0; this.env = 0; this.lp = 0; this.slow = 0; this.limPh = 0;
    this.nl = 0; this.nb = 0; this.dcI = 0; this.dcO = 0; this.k = 0;
    this.kr = 1 - Math.exp(-1 / (0.012 * sampleRate));
    this.kt = 1 - Math.exp(-1 / (0.03 * sampleRate));
    this.envDecay = Math.exp(-1 / (0.0016 * sampleRate));
  }
  process(_in, outs, p) {
    const out = outs[0][0];
    if (!out) return true;
    const c = this.c, n = this.n;
    const rpmT = p.rpm[0], thrT = p.throttle[0], red = p.redline[0];
    for (let i = 0; i < out.length; i++) {
      this.rpm += (rpmT - this.rpm) * this.kr;
      this.thr += (thrT - this.thr) * this.kt;
      const load = Math.min(1.2, this.rpm / red);
      let cut = 1;
      if (this.rpm > red * 0.985 && this.thr > 0.5) {
        this.limPh += 14 / sampleRate;
        if (this.limPh >= 1) this.limPh -= 1;
        if (this.limPh < 0.5) cut = 0.1;
      }
      const prev = this.ph;
      this.ph += this.rpm / 120 / sampleRate;
      if (this.ph >= 1) this.ph -= 1;
      let u = 0;
      for (let k = 0; k < n; k++) {
        const o = this.off[k];
        const hit = prev <= this.ph ? (prev < o && o <= this.ph) : (o > prev || o <= this.ph);
        if (hit) u += c.amps[k] * (0.82 + 0.36 * Math.random()) * (0.22 + 0.78 * this.thr) * cut;
      }
      // gaz qo'yib yuborilganda yonmagan yoqilg'i egzozda portlaydi
      if (c.crackle > 0 && this.thr < 0.08 && this.rpm > red * 0.3 && Math.random() < c.crackle * (this.rpm / red) / sampleRate) u += 1.6 + 1.8 * Math.random();
      this.env = this.env * this.envDecay + u;
      // quruq zarba: past chastotali yumshoq ovoz
      this.lp += (this.env - this.lp) * (0.05 + 0.2 * this.thr);
      // sekin o'rtachani ayirish: yuqori aylanishda zarbalar yig'ilib to'yinishga olib kelmasin
      this.slow += (this.lp - this.slow) * 0.0015;
      let s = 0;
      for (const m of this.modes) {
        const y = m.a * m.y1 + m.b * m.y2 + m.g * u;
        m.y2 = m.y1; m.y1 = y;
        s += y;
      }
      // kirish shovqini (bandpass, havo sho'rillashi)
      const w = Math.random() * 2 - 1;
      const f = 2 * Math.sin(Math.PI * Math.min(0.2, (350 + this.rpm * 0.35) / sampleRate));
      this.nl += f * this.nb;
      const hp = w - this.nl - 0.7 * this.nb;
      this.nb += f * hp;
      const noise = this.nb * (0.012 + 0.1 * this.thr * (0.3 + load)) * c.intake;
      let x = (s + (this.lp - this.slow) * 1.1 * c.thump) * cut + noise;
      x = Math.tanh(x * c.drive) / Math.tanh(c.drive);
      // doimiy tashkil etuvchini olib tashlash
      const y = x - this.dcI + 0.995 * this.dcO;
      this.dcI = x; this.dcO = y;
      out[i] = Number.isFinite(y) ? y * c.level : 0;
      if (!Number.isFinite(y)) { for (const m of this.modes) { m.y1 = 0; m.y2 = 0; } this.nl = this.nb = this.dcO = 0; }
    }
    return true;
  }
}
registerProcessor('engine', EngineProcessor);
`;

export const ENGINE_WORKLET_URL = () => URL.createObjectURL(new Blob([CODE], { type: 'application/javascript' }));
export const ENGINE_WORKLET_CODE = CODE;
