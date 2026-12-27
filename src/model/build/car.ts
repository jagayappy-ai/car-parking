/**
 * Umumiy mashina quruvchi. Kuzov — old markazdan yon orqali orqa markazgacha yoyilgan sirt: har ustunda tepadan
 * ko'rinish konturi, har qatorda balandlik; nos, yon va orqa kesimlar yo'nalishga qarab aralashadi. Ustiga kapot va
 * bagaj, keyin kabina quriladi. Oyna, fara, panjara, havo teshigi, arka va eshik shu sirtdan aniq kesib olinadi.
 * Faqat o'ng yarmi yasaladi, chapi ko'zgudagi nusxasi.
 *
 * O'lchamlar metrda. d — old bamperdan orqaga masofa, u — kontur bo'ylab old markazdan masofa, y — yerdan balandlik.
 */
import { cutSoup, inPolygon, type Pt, type Soup } from './cut';
import { Builder, add, clamp, cross, dot, lerp, smooth, sub, unit, type Look, type V3 } from './mesh';

export type Curve = [at: number, value: number][];

/** Monoton kubik egri: nuqtalar orasida to'lqin hosil qilmaydi */
export function curve(p: Curve): (v: number) => number {
  const n = p.length;
  if (n === 1) return () => p[0][1];
  const s = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0] || 1e-9));
  const m = p.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])));
  return (v) => {
    if (v <= p[0][0]) return p[0][1];
    if (v >= p[n - 1][0]) return p[n - 1][1];
    let i = 0;
    while (v > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0];
    const t = (v - p[i][0]) / h;
    const a = t * t * (3 - 2 * t);
    return p[i][1] * (1 - a) + p[i + 1][1] * a + h * m[i] * t * (1 - t) * (1 - t) - h * m[i + 1] * t * t * (1 - t);
  };
}

export interface Flare {
  /** tashqariga chiqishi */
  out: number;
  /** arka chetidan qancha masofada yo'qoladi */
  ring: number;
  /** 0 — silliq, 1 — qutisimon (yuzasi tekis, qirrasi keskin) */
  box?: number;
}

export interface Bump {
  /** markazi, yarim kengligi, boshlanishi va oxiri, balandligi */
  x: number;
  w: number;
  d0: number;
  d1: number;
  h: number;
  /** chetining o'tkirligi 0..1 */
  sharp?: number;
}

export interface Shape {
  length: number;
  height: number;
  /** o'qlar (old bamperdan), g'ildirak radiusi */
  axles: [number, number];
  radius: number;
  /** Tepadan ko'rinish: yarim kenglik */
  half: Curve;
  /** Old va orqa burchak: chuqurligi (d), n — tekislik darajasi (katta — tekisroq yuz) */
  nose: { deep: number; n: number; m?: number };
  tail: { deep: number; n: number; m?: number };
  /** Pastki qirra va yelka (yon devor tepasi) balandligi */
  bottom: Curve;
  shoulder: Curve;
  /** Kapot va bagajning o'rta chizig'i */
  deck: Curve;
  deckP?: number;
  /** Yon kesim: [0..1 balandlik ulushi, ichkariga] */
  side: Curve;
  /** Old va orqa siluet: [balandlik, ichkariga] */
  front: Curve;
  rear: Curve;
  /** Keskin qirra o'tadigan balandlik ulushlari */
  creases?: number[];
  /** yelka yumaloqligi (ulush) */
  fillet?: number;
  flares: [Flare, Flare];
  /** Arka o'yig'i radiusi (g'ildirakdan keyin), markazining balandlik farqi */
  arch: [number, number];
  archLift?: number;
  bumps?: Bump[];
  /** Sirtni erkin o'zgartirish: tashqariga qo'shiladigan siljish */
  tweak?: (at: { d: number; u: number; t: number; y: number; front: number; rear: number }) => number;
  cab: {
    /** oldi oyna: tagi (markaz, chet), tepasi (markaz, chet); orqa oyna: xuddi shunday */
    front: [number, number, number, number];
    rear: [number, number, number, number];
    belt: Curve;
    top: Curve;
    topY: Curve;
    roof: Curve;
    bow?: number;
    /** oldi va orqa oynaning tekislik darajasi */
    n?: [number, number];
  };
}

/** Rulning joyi (d) va torpedo balandligi */
export const wheelD = (s: Shape) => Math.max(s.cab.front[1] + 0.18, s.cab.front[3] - 0.22);
export const dashY = (s: Shape) => curve(s.shoulder)(s.cab.front[1]) + 0.005;

interface Column {
  x: number;
  z: number;
  nx: number;
  nz: number;
  u: number;
  d: number;
  f: number;
  r: number;
}

type On = (a: number, b: number) => { p: V3; n: V3 };
export interface Region {
  on: On;
  /** kesilgan bo'lak */
  soup: Soup;
  poly: Pt[];
}

const ROWS = 40;

export class CarBody {
  readonly s: Shape;
  readonly z0: number;
  /** o'ng yarim: ko'zguda takrorlanadi */
  readonly b = new Builder();
  /** takrorlanmaydigan qismlar */
  readonly solo = new Builder();
  /** eshikka tegishli qismlar (o'ng) */
  readonly doors: Builder[] = [];
  shell: Soup;
  deckSoup: Soup;
  cabin: Soup;
  roof: Soup;
  readonly cols: Column[] = [];
  readonly total: number;
  private pts: V3[][] = [];
  private nor: V3[][] = [];
  private deckC: (d: number) => number;
  private roofC: (d: number) => number;
  private topY: (d: number) => number;
  private topW: (d: number) => number;
  private edge: { d: number; x: number; y: number }[] = [];
  private doorPolys: Pt[][] = [];

  constructor(s: Shape, coarse = false) {
    this.s = s;
    this.z0 = -s.length / 2;
    this.deckC = curve(s.deck);
    this.roofC = curve(s.cab.roof);
    this.topY = curve(s.cab.topY);
    this.topW = curve(s.cab.top);
    this.outline(coarse ? 0.09 : 0.03);
    this.total = this.cols[this.cols.length - 1].u;
    const [shell, deck] = this.makeShell(coarse ? 14 : ROWS);
    this.shell = shell;
    this.deckSoup = deck;
    const [cabin, roof] = this.makeCabin(coarse);
    this.cabin = cabin;
    this.roof = roof;
  }

  // ---------------------------------------------------------------- sirt

  private outline(step: number) {
    const { s } = this;
    const half = curve(s.half);
    const raw: [number, number][] = [];
    const corner = (deep: number, n: number, m: number, w: number, rear: boolean) => {
      const list: [number, number][] = [];
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * (Math.PI / 2);
        const x = w * Math.sin(a) ** (2 / n);
        const d = deep * (1 - Math.cos(a) ** (2 / m));
        list.push([x, rear ? s.length - d : d]);
      }
      return rear ? list.reverse() : list;
    };
    raw.push(...corner(s.nose.deep, s.nose.n, s.nose.m ?? 2, half(s.nose.deep), false));
    for (let d = s.nose.deep + 0.02; d < s.length - s.tail.deep; d += 0.02) raw.push([half(d), d]);
    raw.push(...corner(s.tail.deep, s.tail.n, s.tail.m ?? 2, half(s.length - s.tail.deep), true));
    const acc = [0];
    for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const all = acc[acc.length - 1];
    const count = Math.round(all / step);
    let j = 0;
    const pos: [number, number, number][] = [];
    for (let i = 0; i <= count; i++) {
      const u = (all * i) / count;
      while (j < raw.length - 2 && acc[j + 1] < u) j++;
      const t = (u - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]);
      pos.push([lerp(raw[j][0], raw[j + 1][0], t), lerp(raw[j][1], raw[j + 1][1], t), u]);
    }
    pos.forEach(([x, d, u], i) => {
      // Markazda (x = 0) normal aniq oldinga yoki orqaga
      const a = pos[Math.max(0, i - 1)], b = pos[Math.min(pos.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      if (i === 0) { tx = 1; tz = 0; }
      if (i === pos.length - 1) { tx = -1; tz = 0; }
      const l = Math.hypot(tx, tz) || 1;
      const nx = tz / l, nz = -tx / l;
      this.cols.push({ x, z: this.z0 + d, nx, nz, u, d, f: smooth(0.2, 0.9, -nz), r: smooth(0.2, 0.9, nz) });
    });
  }

  /** Arka kengaytmasi */
  private flare(d: number, y: number) {
    const { s } = this;
    let out = 0;
    s.axles.forEach((a, i) => {
      const f = s.flares[i];
      if (!f.out) return;
      const r = Math.hypot(d - a, (y - s.radius - (s.archLift ?? 0)) * 1.0) - s.arch[i];
      const soft = 1 - smooth(0, f.ring, r);
      const hard = 1 - smooth(f.ring * 0.55, f.ring, r);
      out = Math.max(out, f.out * lerp(soft, hard, f.box ?? 0));
    });
    return out;
  }

  private makeShell(rows: number): [Soup, Soup] {
    const { s } = this;
    const bot = curve(s.bottom), sh = curve(s.shoulder), side = curve(s.side), front = curve(s.front), rear = curve(s.rear);
    const ts: number[] = [];
    for (let i = 0; i <= rows; i++) ts.push(i / rows);
    if (rows > 20) for (const c of s.creases ?? []) ts.push(c - 0.012, c - 0.003, c + 0.003, c + 0.012);
    ts.sort((a, b) => a - b);
    const ft = s.fillet ?? 0.07;
    const grid: V3[][] = this.cols.map((c) => {
      const y0 = bot(c.d), y1 = sh(c.d);
      const at = (t: number): V3 => {
        const y = lerp(y0, y1, t);
        const w = 1 - c.f - c.r;
        let o = -(w * side(t) + c.f * front(y) + c.r * rear(y));
        o += this.flare(c.d, y) * w;
        if (s.tweak) o += s.tweak({ d: c.d, u: c.u, t, y, front: c.f, rear: c.r });
        return [Math.max(0, c.x + c.nx * o), y, c.z + c.nz * o];
      };
      return ts.map(at);
    });
    // Yelka: yon devor kapotga yumaloq o'tadi
    const top = grid.map((col) => col[col.length - 1]);
    this.edge = top.map((p) => ({ d: p[2] - this.z0, x: p[0], y: p[1] }));
    const deckRows: V3[][] = top.map((p, i) => {
      const d = p[2] - this.z0;
      const n = rows > 20 ? 22 : 8;
      const out: V3[] = [];
      for (let k = 0; k <= n; k++) {
        const x = p[0] * (1 - k / n);
        out.push([x, this.deckAt(x, d, p), p[2]]);
      }
      const from = ts.findIndex((t) => t >= 1 - ft);
      const A = grid[i][from], C: V3 = [Math.max(0, p[0] - ft * 0.55), 0, p[2]];
      C[1] = this.deckAt(C[0], d, p);
      const m = ts.length - 1 - from;
      const q = (t: number): V3 => [0, 1, 2].map((c) => (1 - t) ** 2 * A[c] + 2 * t * (1 - t) * p[c] + t * t * C[c]) as V3;
      {
        // Markazga yaqin yumaloqlash so'nib boradi (nos uchida tirqish qolmasin)
        const w = smooth(0, 0.22, p[0]);
        const soft = (a: V3, b: V3): V3 => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
        for (let k = 0; k <= m; k++) grid[i][from + k] = soft(grid[i][from + k], q((k / m) * 0.62));
        out[0] = grid[i][ts.length - 1];
        const x1 = Math.max(0, p[0] - ft * 0.55 * w);
        const e = [x1, this.deckAt(x1, d, p), p[2]] as V3;
        out[1] = soft([lerp(p[0], x1, 0.5), this.deckAt(lerp(p[0], x1, 0.5), d, p), p[2]], q(0.8));
        out[2] = e;
        for (let k = 3; k <= n; k++) {
          const x = x1 * (1 - (k - 2) / (n - 2));
          out[k] = [x, this.deckAt(x, d, p), p[2]];
        }
      }
      return out;
    });
    this.pts = grid;
    // Yon devor va kapot bitta to'r sifatida normal oladi: yelkada chok ko'rinmaydi
    const whole = grid.map((g, i) => [...g, ...deckRows[i].slice(1)]);
    const nor = normals(whole);
    this.nor = nor.map((r) => r.slice(0, ts.length));
    const uvA = grid.map((g, i) => g.map((p): Pt => [this.cols[i].u, p[1]]));
    return [soupOf(grid, this.nor, uvA), soupOf(deckRows, nor.map((r) => r.slice(ts.length - 1)))];
  }

  private edgeAt(d: number) {
    const e = this.edge;
    let i = 0;
    while (i < e.length - 2 && e[i + 1].d < d) i++;
    const t = clamp((d - e[i].d) / Math.max(1e-6, e[i + 1].d - e[i].d));
    return { x: lerp(e[i].x, e[i + 1].x, t), y: lerp(e[i].y, e[i + 1].y, t) };
  }

  /** Kapot/bagaj balandligi */
  deckAt(x: number, d: number, edge?: V3): number {
    const e = edge ? { x: edge[0], y: edge[1] } : this.edgeAt(d);
    const c = this.deckC(d);
    const k = clamp(x / Math.max(0.02, e.x));
    let y = c + (e.y - c) * k ** (this.s.deckP ?? 2.4);
    for (const b of this.s.bumps ?? []) {
      const q = Math.abs(Math.abs(x) - b.x) / b.w;
      if (q >= 1 || d < b.d0 || d > b.d1) continue;
      const sharp = b.sharp ?? 0.4;
      const run = (b.d1 - b.d0) * 0.3;
      y += b.h * (1 - smooth(sharp, 1, q)) * smooth(b.d0, b.d0 + run, d) * (1 - smooth(b.d1 - run, b.d1, d));
    }
    return y;
  }

  roofAt(x: number, d: number) {
    const c = this.roofC(d);
    return c + (this.topY(d) - c) * clamp(x / this.topW(d)) ** 2.3;
  }

  private makeCabin(coarse: boolean): [Soup, Soup] {
    const { cab } = this.s;
    const belt = curve(cab.belt);
    const [n0, n1] = cab.n ?? [3.4, 3.4];
    const F = coarse ? 8 : 26, S = coarse ? 16 : 70, R = coarse ? 8 : 24, V = coarse ? 6 : 20;
    const base: V3[] = [], top: V3[] = [];
    const seg = (list: V3[], k: number, i: number, wide: (d: number) => number, f0: number, f1: number, r0: number, r1: number) => {
      if (k < 1) {
        const a = k * (Math.PI / 2);
        const d = f0 + (f1 - f0) * (1 - Math.cos(a) ** (2 / 2));
        list.push([wide(f1) * Math.sin(a) ** (2 / n0), 0, d]);
      } else if (k <= 2) {
        const d = lerp(f1, r1, k - 1);
        list.push([wide(d), 0, d]);
      } else {
        const a = (3 - k) * (Math.PI / 2);
        const d = r0 + (r1 - r0) * (1 - Math.cos(a) ** (2 / 2));
        list.push([wide(r1) * Math.sin(a) ** (2 / n1), 0, d]);
      }
      void i;
    };
    const ks: number[] = [];
    for (let i = 0; i < F; i++) ks.push(i / F);
    for (let i = 0; i <= S; i++) ks.push(1 + i / S);
    for (let i = 1; i <= R; i++) ks.push(2 + i / R);
    ks.forEach((k, i) => {
      seg(base, k, i, belt, cab.front[0], cab.front[1], cab.rear[0], cab.rear[1]);
      seg(top, k, i, this.topW, cab.front[2], cab.front[3], cab.rear[2], cab.rear[3]);
    });
    const bow = cab.bow ?? 0.02;
    const grid = base.map((b, i) => {
      const t = top[i];
      const y0 = this.deckAt(b[0], b[2]) - 0.012;
      const y1 = this.roofAt(t[0], t[2]);
      const a = base[Math.max(0, i - 1)], c = base[Math.min(base.length - 1, i + 1)];
      const tx = c[0] - a[0], tz = c[2] - a[2], l = Math.hypot(tx, tz) || 1;
      const mid = i === 0 || i === base.length - 1;
      const nx = mid ? 0 : tz / l, nz = mid ? (i ? 1 : -1) : -tx / l;
      return Array.from({ length: V + 1 }, (_, j): V3 => {
        const r = j / V;
        // Tepaga yaqin tomga yumaloq o'tadi
        const o = bow * 4 * r * (1 - r) + 0.012 * smooth(0.8, 1, r) * (1 - r) * 5;
        return [Math.max(0, lerp(b[0], t[0], r) + nx * o), lerp(y0, y1, r), this.z0 + lerp(b[2], t[2], r) + nz * o];
      });
    });
    const N = coarse ? 5 : 14;
    const cap = grid.map((col) => {
      const p = col[col.length - 1];
      return Array.from({ length: N + 1 }, (_, k): V3 => { const x = p[0] * (1 - (k / N) ** 0.8); return [x, k ? this.roofAt(x, p[2] - this.z0) : p[1], p[2]]; });
    });
    const nor = normals(grid.map((g, i) => [...g, ...cap[i].slice(1)]));
    this.cabGrid = { p: grid, n: nor.map((r) => r.slice(0, V + 1)), ks };
    const uv = grid.map((g, i) => g.map((_, j): Pt => [ks[i], j / V]));
    return [soupOf(grid, nor.map((r) => r.slice(0, V + 1)), uv), soupOf(cap, nor.map((r) => r.slice(V)))];
  }

  // ---------------------------------------------------------------- sirtdagi nuqta

  /** Yoyilgan koordinatadagi nuqta va normal */
  at(u: number, y: number): { p: V3; n: V3 } {
    const { cols } = this;
    let i = Math.min(cols.length - 2, Math.max(0, Math.floor((u / this.total) * (cols.length - 1))));
    while (i > 0 && cols[i].u > u) i--;
    while (i < cols.length - 2 && cols[i + 1].u < u) i++;
    const t = clamp((u - cols[i].u) / (cols[i + 1].u - cols[i].u));
    const one = (c: number) => {
      const g = this.pts[c], n = this.nor[c];
      let j = 0;
      while (j < g.length - 2 && g[j + 1][1] < y) j++;
      const k = clamp((y - g[j][1]) / Math.max(1e-6, g[j + 1][1] - g[j][1]));
      return { p: [0, 1, 2].map((q) => lerp(g[j][q], g[j + 1][q], k)) as V3, n: [0, 1, 2].map((q) => lerp(n[j][q], n[j + 1][q], k)) as V3 };
    };
    const a = one(i), b = one(i + 1);
    return { p: [0, 1, 2].map((q) => lerp(a.p[q], b.p[q], t)) as V3, n: unit([0, 1, 2].map((q) => lerp(a.n[q], b.n[q], t)) as V3) };
  }
  /** Yon tomondagi d ga mos u */
  sd(d: number) {
    const c = this.cols;
    let i = c.findIndex((q) => q.d >= this.s.nose.deep * 0.5 && q.d >= d);
    if (i < 1) i = 1;
    return lerp(c[i - 1].u, c[i].u, clamp((d - c[i - 1].d) / Math.max(1e-6, c[i].d - c[i - 1].d)));
  }
  /** Orqa markazdan o'lchangan u */
  ru = (u: number) => this.total - u;
  side = (pts: Pt[]): Pt[] => pts.map(([d, y]) => [this.sd(d), y]);
  back = (pts: Pt[]): Pt[] => pts.map(([u, y]) => [this.total - u, y]);

  /** Kabina yon sirtidagi nuqta: [d, y] */
  glassAt(d: number, y: number): { p: V3; n: V3 } {
    // Sirtdan yuqoriroq nuqta tom chetiga tushiriladi
    for (let k = 0; k < 40; k++) { const hit = this.hitSide(d, y - k * 0.008); if (hit) return hit; }
    return { p: [this.topW(d), y, this.z0 + d], n: [1, 0, 0] };
  }
  private hitSide(d: number, y: number): { p: V3; n: V3 } | null {
    const { pos, nor, index } = this.cabinFull;
    const z = this.z0 + d;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      const D = (pos[b + 2] - pos[a + 2]) * (pos[c + 1] - pos[a + 1]) - (pos[b + 1] - pos[a + 1]) * (pos[c + 2] - pos[a + 2]);
      if (Math.abs(D) < 1e-9 || nor[a] < 0.45) continue;
      const v = ((z - pos[a + 2]) * (pos[c + 1] - pos[a + 1]) - (y - pos[a + 1]) * (pos[c + 2] - pos[a + 2])) / D;
      const w = ((pos[b + 2] - pos[a + 2]) * (y - pos[a + 1]) - (pos[b + 1] - pos[a + 1]) * (z - pos[a + 2])) / D;
      if (v < -1e-4 || w < -1e-4 || v + w > 1.0001) continue;
      const f = (arr: Float32Array) => [0, 1, 2].map((k) => arr[a + k] + (arr[b + k] - arr[a + k]) * v + (arr[c + k] - arr[a + k]) * w) as V3;
      return { p: f(pos), n: unit(f(nor)) };
    }
    return null;
  }
  private cabGrid: { p: V3[][]; n: V3[][]; ks: number[] } = { p: [], n: [], ks: [] };
  /** Kabina sirtidagi nuqta: k 0..3, r 0..1 */
  cabAt(k: number, r: number): { p: V3; n: V3 } {
    const { p, n, ks } = this.cabGrid;
    let i = 0;
    while (i < ks.length - 2 && ks[i + 1] < k) i++;
    const t = clamp((k - ks[i]) / (ks[i + 1] - ks[i]));
    const v = clamp(r) * (p[0].length - 1), j = Math.min(p[0].length - 2, Math.floor(v)), w = v - j;
    const f = (g: V3[][]) => [0, 1, 2].map((c) => lerp(lerp(g[i][j][c], g[i][j + 1][c], w), lerp(g[i + 1][j][c], g[i + 1][j + 1][c], w), t)) as V3;
    return { p: f(p), n: unit(f(n)) };
  }
  roofHalf(d: number) {
    return this.topW(d);
  }
  /** Eshik chizig'i: beldan pastda kuzov, tepada kabina */
  onSide(u: number, y: number) {
    const c = this.at(u, y);
    if (y <= c.p[1] + 0.004) return c;
    const g = this.glassAt(c.p[2] - this.z0, y);
    return g;
  }
  private full?: Soup;
  private get cabinFull() {
    return (this.full ??= this.cabin);
  }

  // ---------------------------------------------------------------- kesish

  /** Yon devordan [u, y] ko'pburchagini kesib oladi */
  cutShell(poly: Pt[]): Region {
    const [inside, rest] = cutSoup(this.shell, (_x, _y, _z, u, v) => [u, v], poly);
    this.shell = rest;
    return { soup: inside, poly, on: (u, y) => this.at(u, y) };
  }
  /** Kapotdan (tepadan qaraganda) [x, d] ko'pburchagini kesadi */
  cutDeck(poly: Pt[]): Region {
    const [inside, rest] = cutSoup(this.deckSoup, (x, _y, z) => [x, z - this.z0], poly);
    this.deckSoup = rest;
    return { soup: inside, poly, on: this.onDeck };
  }
  /** Kabina yonidan [d, y] ko'pburchagini kesadi */
  cutSide(poly: Pt[]): Region {
    void this.cabinFull;
    const [inside, rest] = cutSoup(this.cabin, (_x, y, z) => [z - this.z0, y], poly, (_x, _y, _z, nx) => nx > 0.5);
    this.cabin = rest;
    return { soup: inside, poly, on: (d, y) => this.glassAt(d, y) };
  }
  /** Kabina parametrida [k 0..3, r 0..1]: 0–1 old oyna, 1–2 yon, 2–3 orqa oyna */
  cutCab(poly: Pt[]): Region {
    void this.cabinFull;
    const [inside, rest] = cutSoup(this.cabin, (_x, _y, _z, u, v) => [u, v], poly);
    this.cabin = rest;
    return { soup: inside, poly, on: (k, v) => this.cabAt(k, v) };
  }

  /** Chuqurlik: kesilgan bo'lak dir bo'ylab ichkariga suriladi, devorlari quriladi */
  recess(r: Region, dir: V3, depth: number, floor: Look | null, wall: Look = floor ?? {}, wallKind = 'plain', b = this.b) {
    const { pos, index } = r.soup;
    const at = (i: number): V3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const move = (p: V3): V3 => add(p, dir, depth);
    if (floor) {
      const list: number[] = [];
      for (let i = 0; i < index.length; i++) list.push(...move(at(index[i])));
      b.tris('plain', list, floor);
    }
    // Devor ko'pburchak chizig'idan quriladi (markaz tekisligidagi bo'lagi kerak emas)
    const line = this.trace(r.poly, 0.02);
    const list: number[] = [];
    for (let i = 0; i < line.length; i++) {
      const A = line[i], B = line[(i + 1) % line.length];
      const p = r.on(...A).p, q = r.on(...B).p;
      if (p[0] < 0.002 && q[0] < 0.002) continue;
      list.push(...p, ...move(q), ...q, ...p, ...move(p), ...move(q));
    }
    b.tris(wallKind, list, wall, 50);
  }

  /** Ko'pburchak chetini sirt bo'ylab zich nuqtalarga ajratadi */
  private trace(poly: Pt[], step = 0.02, closed = true) {
    const out: Pt[] = [];
    for (let i = 0; i < poly.length - (closed ? 0 : 1); i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let k = 0; k < n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
    }
    if (!closed) out.push(poly[poly.length - 1]);
    return out;
  }

  /** Sirtga yopishgan tasma (panel tirqishi, rezina, molding). on — nuqtani sirtga tushiruvchi funksiya */
  ribbon(poly: Pt[], width: number, look: Look, o: { closed?: boolean; lift?: number; on?: (a: number, b: number) => { p: V3; n: V3 }; b?: Builder; kind?: string } = {}) {
    const on = o.on ?? ((u, y) => this.at(u, y));
    const closed = o.closed ?? false;
    const line = this.trace(poly, 0.025, closed).map(([a, b]) => on(a, b));
    const lift = o.lift ?? 0.0012;
    const rows = line.map(({ p, n }, i): V3[] => {
      const a = line[closed ? (i + line.length - 1) % line.length : Math.max(0, i - 1)].p;
      const c = line[closed ? (i + 1) % line.length : Math.min(line.length - 1, i + 1)].p;
      const w = unit(cross(n, unit(sub(c, a))));
      const base = add(p, n, lift);
      return [add(base, w, width / 2), add(base, w, -width / 2)];
    });
    (o.b ?? this.b).grid(o.kind ?? 'plain', rows, look, { closeV: closed });
  }

  /** Chet bo'ylab ramka: dumaloq yoki yassi profil */
  frame(poly: Pt[], r: number, look: Look, o: { closed?: boolean; out?: number; on?: (a: number, b: number) => { p: V3; n: V3 }; kind?: string; b?: Builder; tall?: number } = {}) {
    const on = o.on ?? ((u, y) => this.at(u, y));
    const closed = o.closed ?? true;
    const line = this.trace(poly, 0.018, closed).map(([a, b]) => on(a, b));
    const tall = o.tall ?? r;
    const rows = line.map(({ p, n }, i): V3[] => {
      const a = line[closed ? (i + line.length - 1) % line.length : Math.max(0, i - 1)].p;
      const c = line[closed ? (i + 1) % line.length : Math.min(line.length - 1, i + 1)].p;
      const w = unit(cross(n, unit(sub(c, a))));
      const base = add(p, n, o.out ?? 0);
      return Array.from({ length: 8 }, (_, k) => { const t = (k / 8) * Math.PI * 2; return add(add(base, w, Math.cos(t) * r), n, Math.sin(t) * tall); });
    });
    const b = o.b ?? this.b;
    if (closed) b.grid(o.kind ?? 'plain', rows, look, { closeU: true, closeV: true, crease: 60 });
    else b.loft(o.kind ?? 'plain', rows, look, 60);
  }

  /** Ko'pburchak ichidagi parallel to'siqlar (panjara qovurg'alari, to'r) */
  bars(poly: Pt[], o: { gap: number; angle?: number; thick?: number; deep?: number; inset?: number; look?: Look; dir?: V3; kind?: string; bow?: number }) {
    const a = ((o.angle ?? 90) * Math.PI) / 180;
    const t: Pt = [Math.cos(a), Math.sin(a)], n: Pt = [-t[1], t[0]];
    const ns = poly.map((p) => p[0] * n[0] + p[1] * n[1]);
    const lo = Math.min(...ns), hi = Math.max(...ns);
    const count = Math.max(1, Math.round((hi - lo) / o.gap));
    const thick = (o.thick ?? 0.006) / 2, deep = o.deep ?? 0.02, inset = o.inset ?? 0.012;
    for (let i = 0; i < count; i++) {
      const h = lo + ((i + 0.5) / count) * (hi - lo);
      const cuts: number[] = [];
      for (let k = 0; k < poly.length; k++) {
        const p = poly[k], q = poly[(k + 1) % poly.length];
        const a0 = p[0] * n[0] + p[1] * n[1] - h, a1 = q[0] * n[0] + q[1] * n[1] - h;
        if (a0 > 0 === a1 > 0) continue;
        const m = a0 / (a0 - a1);
        cuts.push(lerp(p[0], q[0], m) * t[0] + lerp(p[1], q[1], m) * t[1]);
      }
      cuts.sort((x, y) => x - y);
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        const len = cuts[k + 1] - cuts[k];
        if (len < 0.006) continue;
        const steps = Math.max(1, Math.ceil(len / 0.05));
        const rows: V3[][] = [];
        for (let j = 0; j <= steps; j++) {
          const s = lerp(cuts[k], cuts[k + 1], j / steps);
          const { p, n: N } = this.at(t[0] * s + n[0] * h, t[1] * s + n[1] * h);
          const inn: V3 = o.dir ?? [-N[0], -N[1], -N[2]];
          const { p: p2 } = this.at(t[0] * s + n[0] * h + n[0] * 0.01, t[1] * s + n[1] * h + n[1] * 0.01);
          const w = unit(sub(p2, p));
          const c = add(p, inn, inset);
          rows.push([add(c, w, -thick), add(c, w, thick), add(add(c, w, thick), inn, deep), add(add(c, w, -thick), inn, deep)]);
        }
        this.b.loft(o.kind ?? 'plain', rows, o.look ?? { color: '#0c0d0e', rough: 0.45, metal: 0.2 }, 30);
      }
    }
  }

  /** Kapot/bagaj sirtidagi nuqta: [x, d] */
  onDeck = (x: number, d: number): { p: V3; n: V3 } => {
    const e = 0.01, q = Math.max(0, x);
    const n = unit([-(this.deckAt(q + e, d) - this.deckAt(Math.max(0, q - e), d)) / (q > e ? 2 * e : e), 1, -(this.deckAt(q, d + e) - this.deckAt(q, d - e)) / (2 * e)]);
    return { p: [q, this.deckAt(q, d), this.z0 + d], n };
  };
  /** Kapot ustidagi chiziq: [x, d], burchaklari silliqlanadi */
  deckLine(pts: Pt[], width: number, look: Look) {
    let line = pts;
    for (let k = 0; k < 2; k++) line = [line[0], ...line.slice(0, -1).flatMap((a, i): Pt[] => { const b = line[i + 1]; return [[lerp(a[0], b[0], 0.25), lerp(a[1], b[1], 0.25)], [lerp(a[0], b[0], 0.75), lerp(a[1], b[1], 0.75)]]; }), line[line.length - 1]];
    this.ribbon(line, width, look, { on: this.onDeck, lift: 0.002 });
  }

  /** Eshik: [d, y] ko'pburchagi. Yon devor va oynadan kesiladi, chetiga tirqish chiziladi */
  door(poly: Pt[]) {
    this.doorPolys.push(poly);
  }

  /** Har qanday to'plamni eshiklarga ajratib quruvchiga qo'shadi */
  private place(soup: Soup, kind: string, look: Look = {}) {
    let rest = soup;
    this.doorPolys.forEach((poly, i) => {
      const [inside, outside] = cutSoup(rest, (_x, y, z) => [z - this.z0, y], poly, (_x, _y, _z, nx) => nx > 0.35);
      this.doorB(i).soup(kind, inside, look);
      rest = outside;
    });
    this.b.soup(kind, rest, look);
  }
  doorB(i: number) {
    return (this.doors[i] ??= new Builder());
  }
  /** [d, y] nuqta qaysi eshikda (bo'lmasa kuzov) */
  owner(d: number, y: number) {
    const i = this.doorPolys.findIndex((p) => inPolygon([d, y], p));
    return i < 0 ? this.b : this.doorB(i);
  }

  roofKind = 'paint:top';
  cabinKind = 'paint:side';
  glasses: { soup: Soup; kind: string }[] = [];
  glass(r: Region, kind = 'glass') {
    this.glasses.push({ soup: r.soup, kind });
  }

  /** Kabina tagidagi kapotni ochib, qolgan sirtlarni yig'adi */
  finish() {
    const { cab } = this.s;
    const belt = curve(cab.belt);
    // Salon ochiq bo'lishi uchun kabina tagidagi sirt olib tashlanadi
    const hole: Pt[] = [];
    const [n0, n1] = cab.n ?? [3.4, 3.4];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); hole.push([Math.max(-0.01, belt(cab.front[1]) * Math.sin(a) ** (2 / n0) - 0.012) - (i ? 0 : 0.02), cab.front[0] + 0.02 + (cab.front[1] - cab.front[0]) * (1 - Math.cos(a))]); }
    for (let i = 1; i < 14; i++) { const d = lerp(cab.front[1], cab.rear[1], i / 14); hole.push([belt(d) - 0.012, d]); }
    for (let i = 14; i >= 0; i--) { const a = (i / 14) * (Math.PI / 2); hole.push([Math.max(-0.01, belt(cab.rear[1]) * Math.sin(a) ** (2 / n1) - 0.012) - (i ? 0 : 0.02), cab.rear[0] - 0.02 + (cab.rear[1] - cab.rear[0]) * (1 - Math.cos(a))]); }
    this.cutDeck(hole);
    this.place(this.shell, 'paint:side');
    this.place(this.cabin, this.cabinKind, { color: '#08090a', metal: 0.2, rough: 0.12 });
    this.b.soup('paint:top', this.deckSoup);
    this.b.soup(this.roofKind, this.roof);
    for (const g of this.glasses) this.place(g.soup, g.kind);
    // Eshikning ichki tomoni
    this.doorPolys.forEach((poly, i) => {
      const inner: number[] = [];
      const [inside] = cutSoup(this.shell, (_x, y, z) => [z - this.z0, y], poly, (_x, _y, _z, nx) => nx > 0.35);
      const { pos, index } = inside;
      for (const v of index) inner.push(pos[v * 3] - 0.055, pos[v * 3 + 1], pos[v * 3 + 2]);
      this.doorB(i).tris('plain', inner, { color: '#1a1b1d', rough: 0.8 });
    });
  }
}

/** To'r nuqtalarida silliq normallar (qo'shni nuqtalar farqidan) */
function normals(g: V3[][]): V3[][] {
  const R = g.length, C = g[0].length;
  return g.map((row, i) => row.map((_, j) => {
    const a = g[Math.max(0, i - 1)][j], b = g[Math.min(R - 1, i + 1)][j];
    let k0 = Math.max(0, j - 1), k1 = Math.min(C - 1, j + 1);
    while (k0 > 0 && Math.hypot(...sub(g[i][k0], g[i][j])) < 1e-6) k0--;
    while (k1 < C - 1 && Math.hypot(...sub(g[i][k1], g[i][j])) < 1e-6) k1++;
    let du = sub(b, a);
    const dv = sub(g[i][k1], g[i][k0]);
    // Markaz tekisligida ko'zgu tomoni bilan silliq ulanadi
    if (g[i][j][0] < 1e-5) {
      const q = i === 0 ? g[1][j] : i === R - 1 ? g[R - 2][j] : null;
      if (q) du = [(i === 0 ? 1 : -1) * 1, 0, 0];
      else {
        const inn = g[i][Math.max(0, j - 1)];
        const slope: V3 = [2 * inn[0], 0, 0];
        const n0 = unit(cross(du, slope));
        return n0[1] < 0 ? ([-n0[0], -n0[1], -n0[2]] as V3) : n0;
      }
    }
    return unit(cross(dv, du));
  }));
}

function soupOf(g: V3[][], n: V3[][], uv?: Pt[][]): Soup {
  const C = g[0].length;
  const index: number[] = [];
  for (let i = 0; i + 1 < g.length; i++) for (let j = 0; j + 1 < C; j++) {
    const a = i * C + j, b = a + 1, c = a + C, d = c + 1;
    const area = (x: number, y: number, z: number) => { const P = (q: number) => g[Math.floor(q / C)][q % C]; const k = cross(sub(P(y), P(x)), sub(P(z), P(x))); return dot(k, k); };
    if (area(a, b, d) > 1e-14) index.push(a, b, d);
    if (area(a, d, c) > 1e-14) index.push(a, d, c);
  }
  return { pos: new Float32Array(g.flat(2)), nor: new Float32Array(n.flat(2)), uv: uv ? new Float32Array(uv.flat(2)) : undefined, index: new Uint32Array(index) };
}
