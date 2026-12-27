/**
 * Tyuning qismlari: old/orqa bamper, porog, kapot, arka, spoyler, diffuzor, glushitel uchlari.
 * O'lchamlari mashinaning o'z konturidan olinadi (hull.ts), shuning uchun har modelga o'tiradi.
 */
import type { KitId, SpoilerId, TipsId } from '../vehicles/specs';
import { Builder, add, clamp, lerp, smooth, unit, type Look, type V3 } from './build/mesh';
import type { Edge, Hull } from './hull';

const BLACK: Look = { color: '#0d0e0f', metal: 0.1, rough: 0.42 };
const DARK: Look = { color: '#050506', metal: 0, rough: 0.9 };
const STEEL: Look = { color: '#a9adb2', metal: 0.95, rough: 0.26 };
const TIP: Look = { color: '#b9bcc0', metal: 1, rough: 0.16 };

/** Kontur bo'ylab profil: [tashqariga, balandlik] nuqtalari; t — kontur ulushi 0..1 */
function sweep(b: Builder, kind: string, line: Edge[], profile: (t: number) => [number, number][], look: Look = BLACK) {
  b.loft(kind, line.map((e, i) => profile(i / (line.length - 1)).map(([o, y]): V3 => [e.x + e.nx * o, y, e.z + e.nz * o])), look, 30);
}
const blade = (out: number, y: number, thick: number, inner = 0.12): [number, number][] => [[-inner, y], [out, y], [out + thick * 0.4, y + thick * 0.5], [out, y + thick], [-inner, y + thick]];
/** 0 uchlarda, 1 o'rtada */
const ends = (t: number, w = 0.12) => smooth(0, w, Math.min(t, 1 - t));

const slab = (b: Builder, kind: string, pts: V3[], shift: V3, look: Look = BLACK) => b.loft(kind, [pts, pts.map((p) => add(p, shift))], look, 20);

export function frontKit(b: Builder, h: Hull, id: KitId) {
  if (id === 'stock') return;
  const y = h.bottom(true);
  const line = h.contour(true, y, y + 0.09);
  const cut = (k: number) => line.slice(Math.round(line.length * k), Math.round(line.length * (1 - k)));
  if (id === 'a') {
    sweep(b, 'carbon', line, (t) => blade(0.022 + 0.026 * ends(t), y - 0.03 + 0.035 * (1 - ends(t, 0.2)), 0.02));
    return;
  }
  const corner = (k: number) => line[Math.round((line.length - 1) * k)];
  // Bamper yonidagi qanotchalar
  const canard = (k0: number, k1: number, Y: number, size: number, lift: number) => {
    for (const m of [0, 1]) {
      const rows: V3[][] = [];
      const at = h.contour(true, Y, Y + 0.05);
      const n = 8;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const k = lerp(k0, k1, t);
        const e = at[Math.round((at.length - 1) * (m ? 1 - k : k))];
        const o = size * Math.sin(Math.PI * clamp(0.25 + t * 0.6));
        const yy = Y + lift * (1 - t);
        rows.push([[e.x - e.nx * 0.03, yy, e.z - e.nz * 0.03], [e.x + e.nx * o, yy + 0.012, e.z + e.nz * o], [e.x + e.nx * o, yy + 0.02, e.z + e.nz * o], [e.x - e.nx * 0.03, yy + 0.008, e.z - e.nz * 0.03]]);
      }
      b.loft('carbon', rows, BLACK, 20);
    }
  };
  if (id === 'b') {
    const low = Math.max(0.07, y - 0.075);
    // Pastki bo'lak bamperga silliq ulanadi, ostida qora lab
    sweep(b, 'paint', line, (t) => { const e = ends(t, 0.16); return [[-0.05, y + 0.05], [0.004, y + 0.05], [0.016 + 0.012 * e, lerp(y + 0.02, low + 0.03, e)], [0.01 + 0.012 * e, lerp(y + 0.0, low + 0.012, e)], [-0.1, lerp(y, low + 0.012, e)]]; });
    sweep(b, 'carbon', line, (t) => blade(0.03 + 0.035 * ends(t), lerp(y - 0.012, low - 0.004, ends(t, 0.16)), 0.016));
    canard(0.05, 0.19, y + 0.17, 0.065, 0.05);
    return;
  }
  const low = Math.max(0.06, y - 0.1);
  sweep(b, 'plain', cut(0.02), () => [[-0.06, low], [0.002, low], [0.006, y + 0.045], [-0.03, y + 0.045]]);
  sweep(b, 'carbon', line, (t) => blade(0.05 + 0.07 * ends(t, 0.2), low - 0.012, 0.014, 0.3));
  canard(0.04, 0.2, y + 0.13, 0.085, 0.06);
  canard(0.05, 0.17, y + 0.25, 0.065, 0.05);
  for (const k of [0.035, 0.965]) {
    const e = corner(k);
    const f = corner(k < 0.5 ? 0.14 : 0.86);
    const p = (q: Edge, o: number, yy: number): V3 => [q.x + q.nx * o, yy, q.z + q.nz * o];
    slab(b, 'carbon', [p(e, 0.055, low), p(f, 0.1, low), p(f, 0.1, low + 0.05), p(e, 0.055, low + 0.13)], [Math.sign(e.x) * 0.008, 0, 0]);
  }
  for (const k of [0.4, 0.6]) {
    const e = corner(k);
    b.tube('plain', [[e.x + e.nx * 0.1, low, e.z + e.nz * 0.1], [e.x + e.nx * 0.0, y + 0.13, e.z + e.nz * 0.0]], 0.006, STEEL, 8);
  }
}

export function rearKit(b: Builder, h: Hull, id: KitId) {
  if (id === 'stock') return;
  const y = h.bottom(false);
  const line = h.contour(false, y, y + 0.09);
  const wing = (k0: number, k1: number, prof: (t: number) => [number, number][], kind = 'carbon') => {
    for (const m of [0, 1]) {
      const n = line.length - 1;
      const part = line.slice(Math.round(n * (m ? 1 - k1 : k0)), Math.round(n * (m ? 1 - k0 : k1)) + 1);
      sweep(b, kind, part, (t) => prof(m ? 1 - t : t));
    }
  };
  if (id === 'a') {
    sweep(b, 'carbon', line, (t) => blade(0.014 + 0.016 * ends(t), y - 0.022, 0.018));
    return;
  }
  if (id === 'b') {
    const low = Math.max(0.09, y - 0.06);
    wing(0, 0.33, (t) => { const e = ends(t, 0.3); return [[-0.06, y + 0.07], [0.004, y + 0.07], [0.03 * e + 0.006, y + 0.03], [0.036 * e + 0.006, low], [-0.08, low]]; }, 'paint');
    wing(0, 0.34, (t) => blade(0.03 + 0.03 * ends(t, 0.3), low - 0.012, 0.013));
    return;
  }
  const low = Math.max(0.07, y - 0.09);
  wing(0, 0.36, (t) => [[-0.1, low], [0.02, low], [0.03, y + 0.1], [-0.02, y + 0.1 - 0.03 * t]], 'plain');
  wing(0, 0.37, (t) => blade(0.06 + 0.03 * ends(t, 0.3), low - 0.012, 0.012));
  for (const k of [0.1, 0.17, 0.24]) for (const q of [k, 1 - k]) {
    const e = line[Math.round((line.length - 1) * q)];
    const p = (o: number, yy: number): V3 => [e.x + e.nx * o, yy, e.z + e.nz * o];
    slab(b, 'carbon', [p(-0.02, low), p(0.08, low), p(0.075, y + 0.08), p(0.0, y + 0.24)], [e.nz * 0.008, 0, -e.nx * 0.008]);
  }
}

export function sillKit(b: Builder, h: Hull, id: KitId) {
  if (id === 'stock') return;
  const { y, line } = h.sill();
  for (const s of [-1, 1]) {
    const edge: Edge[] = line.map((p) => ({ x: p.x * s, z: p.z, nx: s, nz: 0 }));
    if (id === 'a') sweep(b, 'carbon', edge, (t) => blade(0.012 + 0.02 * ends(t, 0.1), y - 0.02, 0.018));
    else if (id === 'b') {
      const low = Math.max(0.08, y - 0.055);
      sweep(b, 'paint', edge, (t) => { const f = smooth(0.7, 1, t); return [[-0.05, y + 0.06 + 0.07 * f], [0.003, y + 0.06 + 0.07 * f], [0.026 + 0.03 * f, y + 0.02], [0.03 + 0.03 * f, low], [-0.08, low]]; });
      sweep(b, 'carbon', edge, (t) => blade(0.045 + 0.03 * smooth(0.6, 1, t), low - 0.012, 0.013));
    } else {
      const low = Math.max(0.065, y - 0.075);
      sweep(b, 'plain', edge, () => [[-0.06, low], [0.012, low], [0.008, y + 0.04], [-0.03, y + 0.04]]);
      sweep(b, 'carbon', edge, (t) => blade(0.1 + 0.02 * smooth(0.5, 1, t), low - 0.012, 0.013));
      const tail = edge[edge.length - 1];
      const q = (dz: number, o: number, yy: number): V3 => [tail.x + s * o, yy, tail.z + dz];
      slab(b, 'carbon', [q(-0.3, 0.115, low), q(0, 0.12, low), q(0, 0.12, low + 0.17), q(-0.05, 0.12, low + 0.17)], [s * 0.008, 0, 0]);
      for (const t of [0.25, 0.6]) {
        const e = edge[Math.round((edge.length - 1) * t)];
        b.tube('plain', [[e.x + s * 0.09, low, e.z], [e.x + s * 0.0, y + 0.09, e.z]], 0.005, STEEL, 6);
      }
    }
  }
}

export function hoodKit(b: Builder, h: Hull, id: KitId) {
  if (id !== 'a' && id !== 'b') return;
  const { start, end, half } = h.hood();
  const len = end - start;
  if (len < 0.35) return;
  const Y = (x: number, z: number) => (h.top.soft(x, z, 2) + h.top.soft(-x, z, 2)) / 2;
  const patch = (kind: string, x0: number, x1: number, z0: number, z1: number, lift: (u: number, v: number) => number, look: Look, n = 14) => {
    const rows: V3[][] = [];
    for (let i = 0; i <= n; i++) rows.push(Array.from({ length: n + 1 }, (_, j): V3 => { const x = lerp(x0, x1, j / n), z = lerp(z0, z1, i / n); return [x, Y(x, z) + lift(j / n, i / n), z]; }));
    b.grid(kind, rows, look, { flip: true });
  };
  if (id === 'a') {
    // Ikki tomonda qiya tirqishlar, o'rtada katta havo chiqishi
    for (const s of [-1, 1]) {
      const x0 = s * half * 0.36, x1 = s * half * 0.72;
      const z0 = start + len * 0.38, z1 = start + len * 0.76;
      patch('plain', Math.min(x0, x1), Math.max(x0, x1), z0, z1, () => 0.003, DARK, 10);
      for (let i = 0; i < 5; i++) {
        const z = lerp(z0, z1, (i + 0.1) / 5);
        const d = (z1 - z0) / 5;
        const rows = Array.from({ length: 9 }, (_, j): V3[] => { const x = lerp(x0, x1, j / 8); const e = 0.4 + 0.6 * ends(j / 8, 0.25); return [[x, Y(x, z) + 0.002, z], [x, Y(x, z + d * 0.8) + 0.024 * e, z + d * 0.86], [x, Y(x, z + d * 0.8) + 0.018 * e, z + d * 0.88], [x, Y(x, z) - 0.004, z + 0.004]]; });
        b.loft('paint', rows, {}, 25);
      }
    }
    return;
  }
  const w = half * 0.42;
  const z0 = start + len * 0.42, z1 = end - len * 0.02;
  const tall = 0.068;
  patch('paint', -w, w, z0, z1, (u, v) => 0.003 + tall * smooth(0, 0.16, Math.min(u, 1 - u)) * (1 - smooth(0.35, 1, v)) , {}, 26);
  const mouth = (k: number, dz: number) => Array.from({ length: 21 }, (_, j): V3 => { const u = j / 20, x = lerp(-w, w, u); return [x, Y(x, z0) + 0.002 + tall * k * smooth(0, 0.16, Math.min(u, 1 - u)), z0 + dz]; });
  b.grid('plain', [mouth(0, 0.03), mouth(0.96, 0.03)], DARK);
  const rim = mouth(1, 0);
  b.tube('paint', rim, 0.006, {}, 6);
}

export function archKit(b: Builder, h: Hull, id: KitId, kind = id === 'b' ? 'plain' : 'paint') {
  if (id !== 'b' && id !== 'c') return;
  const { axleF, axleR, radius } = h.info;
  for (const front of [true, false]) {
    const { a, r } = h.arch(front);
    const zc = front ? axleF : axleR;
    const wide = id === 'b' ? 0.085 : 0.115;
    const out = id === 'b' ? 0.045 : 0.062;
    const from = a.findIndex((t) => t > -0.12), to = a.findIndex((t) => t > Math.PI + 0.12);
    const pick = a.map((_, i) => i).filter((i) => i >= from && i <= (to < 0 ? a.length - 1 : to));
    const xs = pick.map((i) => {
      const q = (rr: number) => { const v = h.side.soft(zc + Math.cos(a[i]) * rr, Math.max(0.1, radius + Math.sin(a[i]) * rr), 1); return v > h.half * 0.7 ? v : NaN; };
      const list = [q(r[i] + 0.02), q(r[i] + wide * 0.5), q(r[i] + wide)].filter((v) => v === v);
      return list.length ? [list[0], list[list.length - 1]] : null;
    });
    const mid = xs.filter(Boolean) as number[][];
    if (!mid.length) continue;
    const base = [Math.max(...mid.map((m) => m[0])), mid.map((m) => m[1])];
    void base;
    const fixed = xs.map((v, i) => v ?? xs.slice(i).find(Boolean) ?? xs.slice(0, i).reverse().find(Boolean) ?? mid[0]) as number[][];
    const soft = fixed.map((_, i) => [0, 1].map((k) => { const w = fixed.slice(Math.max(0, i - 2), i + 3); return w.reduce((s, v) => s + v[k], 0) / w.length; }));
    // Tashqi yuzasi tekis: eng chiqqan joyga tenglashadi
    const face = Math.max(...soft.map((v) => v[0])) + out;
    for (const s of [-1, 1]) {
      const rows = pick.map((i, n): V3[] => {
        const c = Math.cos(a[i]), q = Math.sin(a[i]);
        const P = (rr: number, x: number): V3 => [x * s, Math.max(0.05, radius + q * rr), zc + c * rr];
        const [xi, xo] = soft[n];
        const X = lerp(xi + out, face, 0.6);
        const R = r[i];
        return id === 'b'
          ? [P(R - 0.012, xi - 0.04), P(R - 0.014, X - 0.012), P(R - 0.004, X), P(R + 0.02, X - 0.002), P(R + 0.055, lerp(X, xo, 0.45)), P(R + wide, xo + 0.003), P(R + wide, xo - 0.02)]
          : [P(R - 0.012, xi - 0.05), P(R - 0.014, face - 0.006), P(R - 0.006, face), P(R + 0.075, face - 0.004), P(R + 0.083, face - 0.014), P(R + wide, xo + 0.003), P(R + wide, xo - 0.02)];
      });
      b.loft(kind, s > 0 ? rows : rows.map((q) => [...q].reverse()), { color: '#121315', metal: 0.1, rough: 0.5 }, id === 'b' ? 40 : 28);
      if (id === 'b') {
        for (let n = 1; n < pick.length - 1; n += 5) {
          const i = pick[n];
          const rr = r[i] + 0.068;
          const x = lerp(lerp(soft[n][0] + out, face, 0.6), soft[n][1], 0.68);
          b.lathe('plain', [s * (x + 0.004), radius + Math.sin(a[i]) * rr, zc + Math.cos(a[i]) * rr], [s, 0, 0], [[0.011, -0.012], [0.011, 0.001], [0.0085, 0.005], [0, 0.005]], STEEL, 10);
        }
      }
    }
  }
}

/** Qanot kesimi: z orqaga, y yuqoriga; teskari (bosim beradigan) profil */
export function airfoil(chord: number, thick: number, tilt: number, camber = 0.08, n = 9): [z: number, y: number][] {
  const top: [number, number][] = [], low: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (1 - Math.cos((i / n) * Math.PI)) / 2;
    const h = thick * 2.6 * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4);
    const c = -camber * 4 * t * (1 - t);
    top.push([t, c + h / 2 / chord]);
    low.push([t, c - h / 2 / chord]);
  }
  const s = Math.sin(tilt), k = Math.cos(tilt);
  return [...top, ...low.slice(1, -1).reverse()].map(([z, y]) => [(z * k - y * s) * chord, (z * s + y * k) * chord]);
}

export interface WingShape {
  /** old qirrasining markazi */
  y: number;
  z: number;
  span: number;
  chord: number;
  tilt?: number;
  /** ustunlar: past (GT), bo'yin (swan) */
  mount: 'post' | 'swan' | 'none';
  /** ustun tagidagi nuqta */
  footY: number;
  footZ: number;
  footX: number;
  plate?: number;
  flap?: boolean;
  kind?: string;
  plateKind?: string;
  look?: Look;
}

export function wing(b: Builder, w: WingShape) {
  const kind = w.kind ?? 'carbon';
  const look = w.look ?? BLACK;
  const tilt = w.tilt ?? 0.14;
  const row = (sec: [number, number][], y: number, z: number) => Array.from({ length: 15 }, (_, i) => { const x = (w.span / 2) * ((2 * i) / 14 - 1); return sec.map(([a, c]): V3 => [x, y + c, z + a]); });
  b.loft(kind, row(airfoil(w.chord, w.chord * 0.11, tilt), w.y, w.z), look, 40);
  let top = Math.sin(tilt) * w.chord;
  if (w.flap) {
    b.loft(kind, row(airfoil(w.chord * 0.38, w.chord * 0.05, tilt + 0.42), w.y + top + 0.022, w.z + w.chord * 0.93), look, 40);
    top += w.chord * 0.24;
  }
  const deep = w.plate ?? 0.07;
  for (const s of [-1, 1]) {
    const x = (s * w.span) / 2;
    const z0 = w.z - 0.025, z1 = w.z + w.chord * (w.flap ? 1.32 : 1.06);
    const pts: V3[] = [[x, w.y + 0.025, z0], [x, w.y - deep * 0.55, z0 + 0.02], [x, w.y - deep, z0 + 0.09], [x, w.y - deep, z1 - 0.03], [x, w.y - deep * 0.5, z1], [x, w.y + top + 0.035, z1], [x, w.y + top + 0.035, z1 - w.chord * 0.35], [x, w.y + 0.05, z0 + 0.05]];
    slab(b, w.plateKind ?? kind, pts, [s * 0.009, 0, 0], look);
    if (w.mount === 'none') continue;
    const fx = s * w.footX;
    const mid = w.z + w.chord * 0.38;
    const pts2: V3[] = w.mount === 'post'
      ? [[fx, w.footY - 0.03, w.footZ - 0.1], [fx, w.footY - 0.03, w.footZ + 0.09], [fx, w.y - 0.004, mid + 0.09], [fx, w.y - 0.004, mid - 0.07]]
      : [];
    if (w.mount === 'post') slab(b, 'plain', pts2, [s * 0.009, 0, 0], BLACK);
    else {
      // Bo'yin: tagidan oldinga-yuqoriga chiqib, qanotni ustidan ushlaydi
      const path: [number, number, number][] = [[w.footZ, w.footY - 0.03, 0.16], [w.footZ - 0.02, lerp(w.footY, w.y, 0.45), 0.1], [w.z - 0.06, w.y + 0.01, 0.085], [w.z - 0.03, w.y + 0.085, 0.075], [w.z + w.chord * 0.2, w.y + 0.115, 0.06], [w.z + w.chord * 0.42, w.y + 0.06, 0.1], [w.z + w.chord * 0.45, w.y + 0.005, 0.13]];
      const fine: [number, number, number][] = [];
      for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < 5; k++) {
        const p = [path[Math.max(0, i - 1)], path[i], path[i + 1], path[Math.min(path.length - 1, i + 2)]];
        const t = k / 5;
        fine.push([0, 1, 2].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t ** 3)) as [number, number, number]);
      }
      fine.push(path[path.length - 1]);
      const rows = fine.map(([z, y, ww], i): V3[] => {
        const a = fine[Math.max(0, i - 1)], c = fine[Math.min(fine.length - 1, i + 1)];
        const d = unit([0, c[1] - a[1], c[0] - a[0]]);
        const n: V3 = [0, -d[2], d[1]];
        const q = (o: number, dx: number): V3 => [fx + dx, y + n[1] * o * ww, z + n[2] * o * ww];
        return [q(-0.5, -0.005), q(0.5, -0.005), q(0.5, 0.005), q(-0.5, 0.005)];
      });
      b.loft('plain', rows, BLACK, 30);
    }
  }
}

export function spoilerKit(b: Builder, h: Hull, id: SpoilerId) {
  if (id === 'stock' || id === 'none') return;
  const deck = h.deck();
  const mid = deck[deck.length >> 1];
  if (id === 'lip' || id === 'duck') {
    const duck = id === 'duck';
    const rows = deck.map((p, i): V3[] => {
      const e = 0.25 + 0.75 * ends(i / (deck.length - 1), 0.22);
      const up = (duck ? 0.085 : 0.026) * e, back = (duck ? 0.075 : 0.03) * e, run = duck ? 0.2 : 0.07;
      const under = h.top.soft(p.x, p.z - run, 1);
      const y0 = under > 0.2 && Math.abs(under - p.y) < 0.14 ? under : p.y;
      return [[p.x, y0 + 0.001, p.z - run], [p.x, lerp(y0, p.y, 0.6) + up * 0.28, p.z - run * 0.42], [p.x, p.y + up * 0.8, p.z + back * 0.55], [p.x, p.y + up, p.z + back], [p.x, p.y + up - 0.012, p.z + back + 0.004], [p.x, p.y - 0.01, p.z - 0.006], [p.x, p.y - 0.03, p.z - run]];
    });
    b.loft(duck ? 'paint' : 'carbon', rows, BLACK, 42);
    return;
  }
  const W = h.half * 2;
  const set = { gt: { span: 0.86, up: 0.2, chord: 0.24, back: -0.12, flap: false }, swan: { span: 0.95, up: 0.25, chord: 0.27, back: -0.04, flap: false }, big: { span: 1.0, up: 0.36, chord: 0.31, back: 0.0, flap: true } }[id];
  const y = Math.min(h.info.height + 0.12, Math.max(mid.y + set.up, id === 'big' ? h.info.height - 0.06 : 0));
  const footZ = mid.z - 0.16;
  const footX = W * 0.27;
  const footY = Math.max(0.3, h.top.soft(footX, footZ, 2));
  wing(b, { y, z: mid.z + set.back, span: W * set.span, chord: set.chord, mount: id === 'gt' ? 'post' : 'swan', footX, footY, footZ, plate: id === 'big' ? 0.15 : 0.08, flap: set.flap });
}

export function diffuserKit(b: Builder, h: Hull, id: KitId) {
  if (id === 'stock') return;
  const y = h.bottom(false);
  const n = { a: 3, b: 5, c: 7 }[id];
  const w = h.half * { a: 0.55, b: 0.66, c: 0.78 }[id];
  const out = { a: 0.01, b: 0.035, c: 0.08 }[id];
  const low = Math.max(0.075, y - { a: 0.07, b: 0.1, c: 0.13 }[id]);
  const line = h.contour(false, y, y + 0.06);
  const zAt = (x: number) => line.reduce((best, e) => (Math.abs(e.x - x) < Math.abs(best.x - x) ? e : best), line[0]).z;
  const run = { a: 0.35, b: 0.45, c: 0.6 }[id];
  const roof = Array.from({ length: 17 }, (_, i): V3[] => { const x = lerp(-w, w, i / 16); const z = zAt(x) + out; return [[x, low - 0.004, z - run], [x, y + 0.012, z - 0.04], [x, y + 0.02, z], [x, y + 0.032, z], [x, y + 0.03, z - 0.05], [x, low + 0.012, z - run]]; });
  b.loft('plain', roof, { color: '#0a0b0c', metal: 0.1, rough: 0.55 }, 25);
  for (let i = 0; i < n; i++) {
    const x = lerp(-w, w, i / (n - 1)) * 0.98;
    const z = zAt(x) + out;
    const edge = i === 0 || i === n - 1;
    slab(b, 'carbon', [[x - 0.004, low - 0.006, z - run], [x - 0.004, low - 0.012, z - 0.06], [x - 0.004, low + 0.02, z + (edge ? 0.0 : 0.012)], [x - 0.004, y + 0.026, z + (edge ? 0.0 : 0.006)], [x - 0.004, y + 0.014, z - 0.05]], [0.008, 0, 0]);
  }
}

export function tipsKit(b: Builder, h: Hull, id: TipsId) {
  if (id === 'stock') return;
  /** Quvur uchi: tashqi yaltiroq halqa, ichi qora */
  const tip = (c: V3, d: V3, r: number, squash = 1, len = 0.16) => {
    const start = b.buckets.get('plain')?.pos.length ?? 0;
    b.lathe('plain', c, d, [[r * 0.98, -len], [r, -0.012], [r * 0.985, 0], [r * 0.9, -0.002], [r * 0.87, -0.02], [r * 0.85, -len * 0.7]], TIP, 28);
    b.lathe('plain', c, d, [[r * 0.86, -len * 0.62], [0.001, -len * 0.62]], DARK, 20);
    if (squash !== 1) {
      const p = b.buckets.get('plain')!.pos;
      for (let i = start; i < p.length; i += 3) p[i] = c[0] + (p[i] - c[0]) * squash;
    }
  };
  if (id === 'side') {
    const { y, line } = h.sill();
    const p = line[Math.round((line.length - 1) * 0.86)];
    for (const s of [-1, 1]) for (const k of [0, 0.1]) tip([s * (p.x + 0.03), y + 0.005, p.z - k], unit([s, 0, 0.25]), 0.036);
    return;
  }
  const y = h.bottom(false);
  const line = h.contour(false, y, y + 0.06);
  const at = (x: number) => line.reduce((best, e) => (Math.abs(e.x - x) < Math.abs(best.x - x) ? e : best), line[0]).z + 0.025;
  const Y = y + 0.012;
  const W = h.half;
  if (id === 'big') tip([W * 0.52, Y + 0.012, at(W * 0.52) + 0.02], [0, 0.04, 1], 0.062, 1, 0.22);
  for (const s of [-1, 1]) {
    if (id === 'dual') tip([s * W * 0.58, Y, at(W * 0.58)], [0, 0, 1], 0.046);
    if (id === 'quad') for (const k of [0.5, 0.63]) tip([s * W * k, Y, at(W * k)], [0, 0, 1], 0.042);
    if (id === 'oval') tip([s * W * 0.58, Y, at(W * 0.58)], [0, 0, 1], 0.04, 1.75);
  }
}
