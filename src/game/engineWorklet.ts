/**
 * Dvigatel ovozi (AudioWorklet). Ikki qatlam:
 * 1) haqiqiy yozuv — aylanish bo'yicha belgilangan yozuvdan kerakli oborotdagi bo'lakchalar uzluksiz ulanadi;
 * 2) sintez — har silindr o'z vaqtida impuls beradi, impuls truba (qaytuvchi to'lqin) va rezonanslardan o'tadi.
 * Ustiga: drossel so'rishi, turbina, uzatma tishlari, elektromotor, otish, uzatma zarbasi.
 */
const CODE = /* js */ `
class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return ['rpm', 'throttle', 'boost', 'speed'].map((name) => ({ name, defaultValue: 0, minValue: 0, maxValue: 40000, automationRate: 'k-rate' }));
  }
  constructor(options) {
    super();
    const { voice: c, redline, idle, cylinders } = options.processorOptions;
    this.c = c; this.red = redline; this.idle = idle; this.cyl = cylinders;
    let at = 0;
    this.off = c.gaps.map((g) => { const o = at; at += g; return o; });
    this.modes = c.modes.map(([f, bw, g]) => {
      const r = Math.exp(-Math.PI * bw / sampleRate);
      return { a: 2 * r * Math.cos(2 * Math.PI * f / sampleRate), b: -r * r, g: g * (1 - r) * 6, y1: 0, y2: 0 };
    });
    this.dl = new Float32Array(4096); this.di = 0;
    this.pipe = Math.max(8, Math.round(c.pipe[0] * sampleRate / 1000));
    this.pl = 0;
    this.ph = 0; this.rpm = idle; this.thr = 0; this.env = 0; this.lp = 0; this.slow = 0; this.limPh = 0; this.boost = 0; this.speed = 0;
    this.nl = 0; this.nb = 0; this.dcI = 0; this.dcO = 0; this.scr = 0; this.pg = 0; this.pe1 = 0; this.pe2 = 0; this.pt = 0; this.on = 1;
    this.cyc = c.gaps.map(() => 1); this.shift = 0; this.bang = 0; this.flut = 0; this.flp = 0; this.fph = 0; this.dump = 0; this.dn = 0; this.lastThr = 0; this.tr = 0; this.trl = 0;
    this.kr = 1 - Math.exp(-1 / (0.012 * sampleRate));
    this.kt = 1 - Math.exp(-1 / (0.03 * sampleRate));
    this.kb = 1 - Math.exp(-1 / (0.05 * sampleRate));
    this.envDecay = Math.exp(-1 / (0.0016 * sampleRate));
    this.rec = null; this.g = [null, null]; this.gt = 0; this.recIn = 0;
    this.lo = 0; this.hi = 0; this.lev = 0.05;
    this.port.onmessage = ({ data }) => {
      if (data.rec) { this.rec = data.rec; this.top = 0; this.bot = 1e9; for (const m of data.rec.marks) { this.top = Math.max(this.top, m[1]); this.bot = Math.min(this.bot, m[1]); } }
      if (data.shift) { this.shift = 1; this.bang = c.shift; }
    };
  }
  /** Yozuvdan shu oborotga yaqin bo'lakcha: oldingisi bilan to'lqini mos joydan boshlanadi */
  grain(hz) {
    const { data, marks, sr } = this.rec;
    let best = 0, bd = 1e9;
    for (let i = 0; i < marks.length; i++) { const d = Math.abs(Math.log(marks[i][1] / hz)) + Math.random() * 0.035; if (d < bd) { bd = d; best = i; } }
    const [t, f] = marks[best];
    const rate = Math.min(2.6, Math.max(0.4, hz / f)) * sr / sampleRate;
    const len = Math.round(0.11 * sampleRate);
    let pos = Math.min(data.length - len * rate - 2 * sr / f - 4, Math.max(0, t * sr - (len * rate) / 2));
    const old = this.g[1];
    if (old) {
      // Ulanish joyida to'lqin shakli mos kelsin (bir davr ichida qidiriladi)
      const span = sr / f, a0 = old.pos;
      let top = -1e9, at = 0;
      for (let k = 0; k < 40; k++) {
        const o = (k / 40) * span * 2;
        let s = 0;
        for (let j = 0; j < 90; j++) s += (data[(a0 + j * 6 * old.rate) | 0] || 0) * (data[(pos + o + j * 6 * rate) | 0] || 0);
        if (s > top) { top = s; at = o; }
      }
      pos += at;
    }
    return { pos, rate, n: 0, len };
  }
  recorded(hz) {
    if (!this.rec) return 0;
    const half = Math.round(0.055 * sampleRate);
    if (this.gt <= 0) { this.g[0] = this.g[1]; this.g[1] = this.grain(hz); this.gt = half; }
    this.gt--;
    let s = 0;
    const d = this.rec.data;
    for (const g of this.g) {
      if (!g || g.n >= g.len) continue;
      const i = g.pos | 0, f = g.pos - i;
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * g.n) / g.len);
      s += ((d[i] || 0) * (1 - f) + (d[i + 1] || 0) * f) * w;
      g.pos += g.rate; g.n++;
    }
    return s;
  }
  process(_in, outs, p) {
    const out = outs[0][0];
    if (!out) return true;
    const c = this.c, n = this.off.length, red = this.red, sr = sampleRate, tau = 2 * Math.PI / sr;
    const rpmT = p.rpm[0], thrT = p.throttle[0], bT = p.boost[0], spT = p.speed[0];
    if (this.lastThr > 0.55 && thrT < 0.2 && this.boost > 0.35 && c.turbo) { this.dump = this.boost * c.turbo.dump; this.flut = this.boost * c.turbo.flutter; }
    this.lastThr += (thrT - this.lastThr) * 0.2;
    for (let i = 0; i < out.length; i++) {
      this.rpm += (rpmT - this.rpm) * this.kr;
      this.thr += (thrT - this.thr) * this.kt;
      this.boost += (bT - this.boost) * this.kb;
      this.speed += (spT - this.speed) * this.kb;
      const rpm = this.rpm, thr = this.thr, load = Math.min(1.2, rpm / red);
      let cut = 1;
      if (rpm > red * 0.985 && thr > 0.5) { this.limPh += 14 / sr; if (this.limPh >= 1) this.limPh -= 1; if (this.limPh < 0.5) cut = 0.12; }
      this.shift *= 0.99985; if (this.shift > 0.25) cut *= 0.18;
      // Gibrid: sekinda dvigatel o'chiq
      const want = c.silent > 0 && this.speed < 38 && thr < 0.45 ? 1 - c.silent : 1;
      this.on += (want - this.on) * 0.00006;
      const prev = this.ph;
      this.ph += rpm / 120 / sr; if (this.ph >= 1) this.ph -= 1;
      let u = 0;
      for (let k = 0; k < n; k++) {
        const o = this.off[k];
        if (prev <= this.ph ? (prev < o && o <= this.ph) : (o > prev || o <= this.ph)) {
          // Notekislik past oborotda kattaroq
          this.cyc[k] += (1 + (Math.random() - 0.5) * 2 * c.rough * (1.6 - load) - this.cyc[k]) * 0.7;
          u += c.amps[k] * this.cyc[k] * (0.2 + 0.8 * thr) * cut;
        }
      }
      // Yonmagan yoqilg'i egzozda portlaydi
      if (c.pops[0] > 0 && thr < 0.08 && rpm > red * 0.32 && Math.random() < (c.pops[0] * load) / sr) this.pg = c.pops[1] * (0.6 + Math.random() * 0.9);
      if (this.shift > 0.23 && this.shift < 0.25 && this.bang) { this.pg = Math.max(this.pg, this.bang * 1.1); this.bang = 0; }
      u += this.pg * (Math.random() * 1.6 - 0.5); this.pg *= 0.9965;
      // Truba: uchidan teskari qaytgan to'lqin
      const back = this.dl[(this.di + 4096 - this.pipe) & 4095];
      this.pl += (back - this.pl) * 0.55;
      const e = u - this.pl * c.pipe[1];
      this.dl[this.di] = e; this.di = (this.di + 1) & 4095;
      this.env = this.env * this.envDecay + e;
      this.lp += (this.env - this.lp) * (0.045 + 0.2 * thr);
      this.slow += (this.lp - this.slow) * 0.0015;
      let s = 0;
      for (const m of this.modes) { const y = m.a * m.y1 + m.b * m.y2 + m.g * e; m.y2 = m.y1; m.y1 = y; s += y; }
      const hz = (rpm / 120) * n;
      // Yuqori oborotdagi chinqiriq: yonish chastotasining yuqori garmonikalari
      this.scr += hz * tau; if (this.scr > 6.2831853) this.scr -= 6.2831853;
      const sc = Math.max(0, (load - c.scream[1]) / (1.02 - c.scream[1])) * c.scream[0] * (0.25 + 0.75 * thr);
      const scream = sc > 0 ? (Math.sin(this.scr) * 0.5 + Math.sin(this.scr * 2) * 0.42 + Math.sin(this.scr * 3 + 0.7) * 0.26 + Math.sin(this.scr * 4) * 0.12) * sc * 0.42 : 0;
      // Drossel so'rishi: shovqin yonish ritmida ochilib yopiladi
      const w = Math.random() * 2 - 1;
      const f = 2 * Math.sin(Math.PI * Math.min(0.2, (c.intakeHz + rpm * 0.12) / sr));
      this.nl += f * this.nb;
      this.nb += f * (w - this.nl - 0.5 * this.nb);
      const noise = this.nb * (0.008 + 0.1 * thr * (0.3 + load)) * c.intake * (0.55 + 0.45 * Math.sin(this.scr));
      let x = (s + (this.lp - this.slow) * 1.1 * c.thump) * cut;
      x = Math.tanh(x * c.drive) / Math.tanh(c.drive);
      if (this.rec) {
        // Yozuv o'tkir va bo'g'iq qismlarga ajratilib, mashinaga mos ranglanadi
        const v = this.recorded(hz) * (0.42 + 0.58 * thr) * (0.75 + 0.25 * load) * (0.25 + 0.75 * cut);
        this.lo += (v - this.lo) * 0.035; this.hi += (v - this.hi) * 0.3;
        const t = c.rec.tone, col = this.lo * t[0] + (this.hi - this.lo) * t[1] + (v - this.hi) * t[2];
        this.recIn += (1 - this.recIn) * 0.0001;
        // Yozuvda yo'q oborotda (juda cho'zilsa) sintez ustun keladi
        const over = hz > this.top ? hz / this.top : hz < this.bot ? this.bot / hz : 1;
        const mix = c.rec.mix * this.recIn * Math.max(0, Math.min(1, 1 - (over - 1.35) / 1.1));
        x = x * (1 - mix * 0.82) + Math.tanh(col * 2.4) * 1.25 * mix;
      }
      x = (x + scream * cut + noise) * this.on;
      // Uzatma tishlari: tezlikka bog'liq ingichka ohang
      if (c.gear) { this.pe1 += (rpm / 60) * 11.3 * tau + this.speed * 9 * tau; if (this.pe1 > 6.2831853) this.pe1 -= 6.2831853; x += (Math.sin(this.pe1) + 0.5 * Math.sin(this.pe1 * 2)) * c.gear * 0.05 * Math.min(1, this.speed / 60) * (0.4 + 0.6 * thr); }
      if (c.electric) { this.pe2 += (180 + this.speed * 31) * tau; if (this.pe2 > 6.2831853) this.pe2 -= 6.2831853; x += (Math.sin(this.pe2) + 0.35 * Math.sin(this.pe2 * 2.01) + 0.2 * Math.sin(this.pe2 * 6)) * c.electric * 0.07 * Math.min(1, this.speed / 12) * (0.35 + 0.65 * thr) * (1.35 - 0.6 * this.on); }
      if (c.turbo) {
        const B = this.boost;
        this.pt += (900 + B * 5200 / (0.6 + c.turbo.size * 0.6) + rpm * 0.15) * tau; if (this.pt > 6.2831853) this.pt -= 6.2831853;
        x += (Math.sin(this.pt) * 0.8 + w * 0.35) * B * B * c.turbo.whistle * 0.075;
        if (this.dump > 0.001) { this.dn += (w - this.dn) * 0.42; x += (w - this.dn) * this.dump * 0.3; this.dump *= 0.99988; }
        // "stututu": havo parrakka qaytib uriladi
        if (this.flut > 0.01) { this.fph += (15 + 13 * this.flut) / sr; if (this.fph >= 1) this.fph -= 1; const g = Math.max(0, 1 - this.fph * 2.6); this.flp += (w - this.flp) * 0.16; x += this.flp * g * g * this.flut * 0.75; this.flut *= 0.999955; }
      }
      if (c.tread) { this.tr += (this.speed / 3.6 / 0.085) * tau; if (this.tr > 6.2831853) this.tr -= 6.2831853; this.trl += (w - this.trl) * 0.08; x += (Math.sin(this.tr) * 0.05 + this.trl * (0.16 + 0.12 * Math.sin(this.tr))) * c.tread * Math.min(1, this.speed / 90); }
      // Balandlik tekisligi: rezonansga tushgan oborotda birdan baqirib yubormasin
      const ac = x - this.dcI + 0.995 * this.dcO;
      this.dcI = x; this.dcO = ac;
      this.lev += (ac * ac - this.lev) * 0.00012;
      const goal = (0.2 + 0.42 * thr + 0.16 * load) * (0.3 + 0.7 * this.on);
      const y = ac * Math.min(8, Math.max(0.45, goal / Math.sqrt(this.lev + 0.004)));
      out[i] = Number.isFinite(y) ? Math.max(-1.5, Math.min(1.5, y)) * c.level : 0;
      if (!Number.isFinite(y)) { for (const m of this.modes) { m.y1 = 0; m.y2 = 0; } this.nl = this.nb = this.dcO = this.env = this.lp = this.pl = 0; this.dl.fill(0); }
    }
    return true;
  }
}
registerProcessor('engine', EngineProcessor);
`;

export const ENGINE_WORKLET_URL = () => URL.createObjectURL(new Blob([CODE], { type: 'application/javascript' }));
export const ENGINE_WORKLET_CODE = CODE;
