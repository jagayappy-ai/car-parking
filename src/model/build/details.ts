/** Kuzovga o'rnatiladigan detallar: oyna, fara, panjara, havo teshigi, arka ichi, ko'zgu, salon, karkas. */
import { dashY, wheelD, type CarBody, type Region } from './car';
import type { Pt } from './cut';
import { rounded } from './cut';
import { Builder, add, lerp, smooth, unit, type Look, type V3 } from './mesh';

export const C = {
  black: { color: '#0c0d0e', metal: 0.1, rough: 0.5 } as Look,
  gloss: { color: '#08090a', metal: 0.2, rough: 0.12 } as Look,
  hole: { color: '#030304', metal: 0, rough: 1 } as Look,
  gap: { color: '#040405', metal: 0, rough: 0.9 } as Look,
  chrome: { color: '#d4d7da', metal: 1, rough: 0.12 } as Look,
  steel: { color: '#8f9398', metal: 0.95, rough: 0.35 } as Look,
  alu: { color: '#a9adb1', metal: 0.9, rough: 0.42 } as Look,
  rubber: { color: '#0b0b0c', metal: 0, rough: 0.8 } as Look,
  seat: { color: '#17181b', metal: 0, rough: 0.85 } as Look,
  lampDark: { color: '#111316', metal: 0.6, rough: 0.35 } as Look,
};

const FRONT: V3 = [0, 0, 1];
export const REAR: V3 = [0, 0, -1];

/** Kesilgan bo'lakning o'rtacha ichki yo'nalishi */
export function inward(r: Region, flat = true): V3 {
  const s: V3 = [0, 0, 0];
  const { nor, index } = r.soup;
  for (const v of index) for (let c = 0; c < 3; c++) s[c] -= nor[v * 3 + c];
  if (flat) s[1] = 0;
  return unit(s);
}

/** Havo teshigi: chuqur qora quti, to'r yoki qovurg'alar */
export function intake(c: CarBody, poly: Pt[], o: { depth?: number; mesh?: number; slats?: number; slatAngle?: number; slatLook?: Look; dir?: V3; frame?: Look; frameR?: number; floor?: Look; wall?: Look; thick?: number } = {}) {
  const r = c.cutShell(poly);
  const dir = o.dir ?? inward(r);
  c.recess(r, dir, o.depth ?? 0.07, o.floor ?? C.hole, o.wall ?? C.black);
  if (o.mesh) for (const angle of [35, 145]) c.bars(poly, { gap: o.mesh, angle, thick: 0.003, deep: 0.004, inset: 0.022, look: C.black, dir });
  if (o.slats) c.bars(poly, { gap: o.slats, angle: o.slatAngle ?? 0, thick: o.thick ?? 0.012, deep: 0.03, inset: 0.012, look: o.slatLook ?? C.black, dir });
  if (o.frame) c.frame(poly, o.frameR ?? 0.006, o.frame);
  return r;
}

export interface LampPart {
  type: 'ring' | 'beam' | 'tube' | 'amber' | 'fill';
  u?: number;
  y?: number;
  r?: number;
  path?: Pt[];
  /** sirtdan ichkariga */
  inset?: number;
  w?: number;
  kind?: string;
  look?: Look;
}

/** Fara: chuqur korpus, ichida linza, halqa va LED chiziqlar, ustidan shaffof qopqoq */
export function lamp(c: CarBody, poly: Pt[], parts: LampPart[], o: { depth?: number; floor?: Look; lens?: string; dir?: V3; rim?: Look | null; b?: Builder } = {}) {
  const r = c.cutShell(poly);
  const dir = o.dir ?? inward(r);
  const depth = o.depth ?? 0.07;
  c.recess(r, dir, depth, o.floor ?? C.lampDark, o.floor ?? C.lampDark);
  c.b.soup(o.lens ?? 'lens', r.soup);
  if (o.rim !== null) c.ribbon(poly, 0.007, o.rim ?? C.gap, { closed: true });
  const out: V3 = [-dir[0], -dir[1], -dir[2]];
  const at = (u: number, y: number, inset: number) => add(c.at(u, y).p, dir, inset);
  for (const p of parts) {
    const inset = p.inset ?? 0.03;
    const rr = p.r ?? 0.05;
    if (p.type === 'tube' || p.type === 'fill') {
      const path = dense(p.path!).map(([u, y]) => at(u, y, inset));
      c.b.tube(p.kind ?? 'head', path, p.w ?? 0.005, p.look ?? {}, 8);
    } else {
      const q = at(p.u!, p.y!, inset);
      if (p.type === 'ring') c.b.lathe(p.kind ?? 'head', q, out, [[rr - 0.004, -0.004], [rr - 0.003, 0.004], [rr + 0.002, 0.006], [rr + 0.006, 0.003], [rr + 0.006, -0.006]], p.look ?? {}, 36);
      else if (p.type === 'beam') {
        // Yaltiroq kosa va linza
        c.b.lathe('plain', q, out, [[rr, 0.004], [rr * 0.97, -0.002], [rr * 0.8, -0.022], [rr * 0.62, -0.03]], p.look ?? C.chrome, 32);
        c.b.lathe('plain', q, out, [[rr * 0.66, -0.03], [rr * 0.6, -0.014], [rr * 0.4, -0.004], [0.0005, 0]], { color: '#aeb9c4', metal: 0.75, rough: 0.05 }, 28);
        c.b.lathe('head', q, out, [[rr * 0.26, 0.0], [0.0005, 0.002]], {}, 16);
      } else c.b.lathe('amber', q, out, [[rr, -0.01], [rr * 0.9, 0], [0.0005, 0.003]], {}, 20);
    }
  }
  return r;
}

/** Orqa chiroq: qizil yarim shaffof qopqoq, ichida yonadigan chiziqlar */
export function tailLamp(c: CarBody, poly: Pt[], parts: LampPart[], o: { depth?: number; floor?: Look; lens?: string; dir?: V3 } = {}) {
  return lamp(c, poly, parts.map((p) => ({ kind: 'tail', inset: 0.02, ...p })), { depth: 0.045, floor: { color: '#1c0304', metal: 0.3, rough: 0.4 }, lens: 'redglass', ...o });
}

export function dense(path: Pt[], step = 0.03): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const n = Math.max(1, Math.ceil(Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) / step));
    for (let k = 0; k < n; k++) out.push([lerp(path[i][0], path[i + 1][0], k / n), lerp(path[i][1], path[i + 1][1], k / n)]);
  }
  out.push(path[path.length - 1]);
  return out;
}

/** BMW panjarasi: bitta "burun teshigi" (o'ng) */
export function kidney(c: CarBody, poly: Pt[], o: { frame?: Look; r?: number; out?: number; slats?: number; double?: boolean; slatLook?: Look; angle?: number; depth?: number; mesh?: number; kind?: string } = {}) {
  const r = c.cutShell(poly);
  const dir = inward(r);
  c.recess(r, dir, o.depth ?? 0.07, C.hole, C.black);
  const look = o.slatLook ?? C.gloss;
  if (o.mesh) for (const angle of [35, 145]) c.bars(poly, { gap: o.mesh, angle, thick: 0.0035, deep: 0.004, inset: 0.02, look, dir });
  else c.bars(poly, { gap: o.slats ?? 0.022, angle: o.angle ?? 90, thick: o.double ? 0.012 : 0.007, deep: 0.03, inset: 0.008, look, dir });
  c.frame(poly, o.r ?? 0.011, o.frame ?? C.chrome, { out: o.out ?? 0.002, tall: (o.r ?? 0.011) * 1.1, kind: o.kind });
}

/** Yon oynalar: [d, y] da; ustunlar qora tasma bilan ajratiladi */
export function sideGlass(c: CarBody, poly: Pt[], o: { trim?: Look; pillars?: [d0: number, d1: number, w: number][]; trimR?: number } = {}) {
  const on = (d: number, y: number) => c.glassAt(d, y);
  const ys = poly.map((p) => p[1]);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const r = c.cutSide(poly);
  c.glass(r);
  const pos = r.soup.pos;
  for (let i = 0; i < pos.length; i++) pos[i] -= r.soup.nor[i] * 0.004;
  // Ramka eshikka tegishli bo'lagi eshik bilan ochiladi
  const pts = dense([...poly, poly[0]], 0.02);
  let run: Pt[] = [pts[0]];
  let own = c.owner(...pts[0]);
  for (const p of pts.slice(1)) {
    const now = c.owner(...p);
    run.push(p);
    if (now !== own) {
      if (run.length > 1) c.frame(run, o.trimR ?? 0.007, o.trim ?? C.black, { closed: false, on, b: own });
      run = [p];
      own = now;
    }
  }
  if (run.length > 1) c.frame(run, o.trimR ?? 0.007, o.trim ?? C.black, { closed: false, on, b: own });
  for (const [d0, d1, w] of o.pillars ?? []) c.ribbon([[d0, y0], [d1, y1]], w, C.gloss, { on, lift: 0.001, b: c.owner((d0 + d1) / 2 - 0.05, (y0 + y1) / 2) });
}

/** Old oyna: k (0 markaz .. 1 ustun), r (0 past .. 1 tom) */
export function windshield(c: CarBody, o: { k?: number; r0?: number; r1?: number; frit?: Look } = {}) {
  const k = o.k ?? 0.9;
  const poly = rounded([[-0.02, o.r0 ?? 0.03], [k, o.r0 ?? 0.03], [k * 0.985, o.r1 ?? 0.965], [-0.02, o.r1 ?? 0.965]], [0, 0.05, 0.05, 0], 5);
  c.glass(c.cutCab(poly));
  edgeCab(c, poly, 0.02, o.frit ?? C.gloss);
  // Artgichlar
  for (const [k0, k1, s] of [[0.1, 0.62, 1], [-0.62, 0.02, -1]] as const) {
    const a = onCab(c, Math.abs(k0), 0.05), b = onCab(c, Math.abs(k1), 0.14);
    c.solo.tube('plain', [add([Math.sign(k0) * a.p[0], a.p[1], a.p[2]], a.n, 0.012), add([Math.sign(k1) * b.p[0], b.p[1], b.p[2]], b.n, 0.012)], 0.006, C.rubber, 6);
    void s;
  }
}
export function rearGlass(c: CarBody, o: { k?: number; r0?: number; r1?: number; louver?: boolean } = {}) {
  const k = 3 - (o.k ?? 0.9);
  const poly = rounded([[k, o.r0 ?? 0.06], [3.02, o.r0 ?? 0.06], [3.02, o.r1 ?? 0.95], [k, o.r1 ?? 0.95]], [0.05, 0, 0, 0.05], 5);
  c.glass(c.cutCab(poly));
  edgeCab(c, poly, 0.018, C.gloss);
  if (o.louver) for (let i = 0; i < 6; i++) {
    const v = lerp(0.12, 0.9, i / 5);
    const rows = Array.from({ length: 12 }, (_, j): V3[] => { const kk = lerp(3, k + 0.03, j / 11); const { p, n } = onCab(c, kk, v); const { p: q } = onCab(c, kk, Math.min(1, v + 0.1)); return [add(p, n, 0.03), add(p, n, 0.036), add(q, n, 0.012), add(q, n, 0.006)]; });
    c.b.loft('plain', rows, C.black, 25);
  }
}

/** Kabina parametridagi nuqta (kesishdan oldingi sirt) */
export function onCab(c: CarBody, k: number, r: number): { p: V3; n: V3 } {
  return c.cabAt(k, r);
}
function edgeCab(c: CarBody, poly: Pt[], w: number, look: Look) {
  const inner = poly.filter((p) => p[0] >= 0 && p[0] <= 3);
  c.ribbon(inner, w, look, { on: (k, r) => c.cabAt(k, r), lift: 0.0012 });
}

/** Arka o'yig'i, ichki devor va qanot ichi */
export function archCut(c: CarBody, o: { lip?: number; front?: boolean; rear?: boolean } = {}) {
  const { s } = c;
  s.axles.forEach((a, i) => {
    if ((i === 0 && o.front === false) || (i === 1 && o.rear === false)) return;
    const R = s.arch[i], cy = s.radius + (s.archLift ?? 0);
    const poly: Pt[] = [];
    for (let k = 0; k <= 44; k++) {
      const t = Math.PI * (k / 44);
      poly.push([c.sd(a + Math.cos(t) * R), cy + Math.sin(t) * R]);
    }
    poly.push([c.sd(a - R * 1.02), -0.1], [c.sd(a + R * 1.02), -0.1]);
    const r = c.cutShell(poly);
    c.recess(r, [-1, 0, 0], o.lip ?? 0.03, null, C.black);
    const X = Math.max(...c.cols.map((q) => q.x)) - 0.03 + s.flares[i].out;
    const ring = (x: number, rr: number) => Array.from({ length: 23 }, (_, k): V3 => { const t = lerp(-0.42, Math.PI + 0.42, k / 22); const d = a + Math.cos(t) * rr; return [x, Math.min(c.deckAt(x, d) - 0.03, Math.max(s.radius * 0.27, cy + Math.sin(t) * rr)), c.z0 + d]; });
    c.b.grid('plain', [ring(X, R + 0.004), ring(X - 0.42, R + 0.004)], C.hole);
    c.b.grid('plain', [ring(X - 0.42, R + 0.004), ring(X - 0.42, 0.02)], C.hole);
  });
}

/** Eshik: tirqish chizig'i va tutqich */
export function door(c: CarBody, poly: Pt[], handle: [d: number, y: number] | null, look: Look | 'paint' = 'paint') {
  c.door(poly);
  c.ribbon(c.side(poly.filter((p) => p[1] <= 2)), 0.006, C.gap, { closed: false, on: (u, y) => c.onSide(u, y) });
  if (!handle) return;
  const { p, n } = c.at(c.sd(handle[0]), handle[1]);
  const b = c.owner(...handle);
  const kind = look === 'paint' ? 'paint' : 'plain', lk = look === 'paint' ? {} : look;
  b.loft(kind, Array.from({ length: 9 }, (_, i): V3[] => { const t = i / 8, h = 0.011 + 0.006 * Math.sin(Math.PI * t), e = 0.012 + 0.016 * Math.sin(Math.PI * t); const q = add([p[0], p[1], p[2] + (t - 0.5) * 0.2], n, 0); return [add([q[0], q[1] - h, q[2]], n, -0.002), add([q[0], q[1] - h * 0.8, q[2]], n, e), add([q[0], q[1] + h * 0.8, q[2]], n, e), add([q[0], q[1] + h, q[2]], n, -0.002)]; }), lk, 50);
}

/** Superellipsoid: ko'zgu, tosh kabi yumaloq qismlar */
export function pod(b: Builder, kind: string, at: V3, s: V3, look: Look = {}, n = 2.6, shape?: (p: V3) => V3) {
  const e = 2 / n;
  const f = (v: number) => Math.sign(v) * Math.abs(v) ** e;
  const rows = Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * Math.PI; return Array.from({ length: 20 }, (_, k): V3 => { const t = (k / 20) * Math.PI * 2; const p: V3 = [f(Math.cos(a)) * f(Math.cos(t)) * s[0], f(Math.sin(a)) * s[1], f(Math.cos(a)) * f(Math.sin(t)) * s[2]]; const q = shape ? shape(p) : p; return [at[0] + q[0], at[1] + q[1], at[2] + q[2]]; }); });
  b.grid(kind, rows, look, { closeU: true, crease: 60 });
}

export function mirror(c: CarBody, d: number, y: number, o: { size?: V3; kind?: string; look?: Look; arms?: boolean; reach?: number } = {}) {
  const { p } = c.glassAt(d, y);
  const s = o.size ?? [0.1, 0.062, 0.055];
  const reach = o.reach ?? 0.11;
  const at: V3 = [p[0] + reach + s[0] * 0.4, p[1] + 0.045, p[2] - 0.0];
  const b = c.owner(d + 0.05, y - 0.15) === c.b ? c.b : c.owner(d + 0.05, y - 0.15);
  // Old tomoni yumaloq, orqasi yassi (oynasi)
  pod(b, o.kind ?? 'paint:off', at, s, o.look ?? {}, 2.9, (q) => [q[0], q[1] * (1 - 0.18 * smooth(0, s[0], q[0])), q[2] > 0 ? q[2] * 0.35 : q[2] * (1 - 0.3 * smooth(0, s[0], q[0]))]);
  pod(b, 'plain', [at[0], at[1], at[2] + s[2] * 0.33], [s[0] * 0.86, s[1] * 0.8, 0.004], { color: '#9aa4ac', metal: 1, rough: 0.04 }, 3.2);
  const foot: V3 = [p[0] - 0.02, p[1] - 0.03, p[2] + 0.01];
  if (o.arms) for (const k of [-0.6, 0.5]) b.tube('plain', [add(foot, [0, 1, 0], k * 0.03), [at[0] - s[0] * 0.5, at[1] + k * s[1] * 0.7, at[2]]], 0.008, C.black, 8);
  else b.loft('plain', [0, 1].map((t): V3[] => { const q: V3 = [lerp(foot[0], at[0] - s[0] * 0.5, t), lerp(foot[1], at[1] - s[1] * 0.55, t), foot[2]]; return [[q[0], q[1] - 0.018, q[2] - 0.03], [q[0], q[1] + 0.018, q[2] - 0.03], [q[0], q[1] + 0.018, q[2] + 0.025], [q[0], q[1] - 0.018, q[2] + 0.025]]; }), C.black, 40);
}

/** Pol, o'rindiqlar, old va orqa to'siq; race — karkas va bitta o'rindiq */
export function cabinInside(c: CarBody, o: { race?: boolean; rear?: boolean; seat?: Look; cage?: Look; floorY?: number } = {}) {
  const { s, z0 } = c;
  const { cab } = s;
  const bot = (o.floorY ?? s.bottom[Math.floor(s.bottom.length / 2)][1]) + 0.035;
  const mid = Math.max(...s.half.map((h) => h[1]));
  const dF = cab.front[0], dR = cab.rear[0];
  const beltY = c.deckAt(mid * 0.9, (dF + dR) / 2);
  // Kabinasi kuzovdan tor bo'lsa (prototip), ichki qismlar kabinaga sig'adi
  const wide = Math.min(mid - 0.1, Math.max(...cab.belt.map((q) => q[1])) - 0.05);
  const z = (d: number) => z0 + d;
  const slab = (x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, look: Look) => c.solo.box('plain', [(x0 + x1) / 2, (y0 + y1) / 2, z((d0 + d1) / 2)], [x1 - x0, y1 - y0, d1 - d0], look);
  const [a0, a1] = s.axles;
  slab(-wide, wide, bot, bot + 0.012, a0 + s.arch[0] + 0.02, a1 - s.arch[1] - 0.02, C.black);
  slab(-wide * 0.55, wide * 0.55, bot + 0.01, bot + 0.02, 0.28, s.length - 0.25, C.black);
  // Dvigatel to'sig'i va orqa tokcha
  const cowl = c.deckAt(wide * 0.8, dF + 0.3) - 0.04;
  c.solo.box('plain', [0, (bot + cowl) / 2, z(dF + 0.3)], [wide * 1.6, cowl - bot, 0.02], C.black);
  const shelf = c.deckAt(0.3, dR - 0.2) - 0.05;
  slab(-wide * 0.8, wide * 0.8, shelf - 0.02, shelf, cab.rear[2] - 0.05, dR - 0.05, C.black);
  c.solo.box('plain', [0, (bot + shelf) / 2, z(cab.rear[2] - 0.1)], [wide * 1.6, shelf - bot, 0.02], C.black);
  // Eshik ichki devori
  const seat = o.seat ?? C.seat;
  const sd = wheelD(s) + 0.62;
  const bench = (x: number, d: number, w: number, tall: number) => {
    c.solo.loft('plain', [0, 1, 2, 3].map((i): V3[] => { const t = i / 3; const dd = z(d - 0.42 + t * 0.44), y = bot + 0.2 + 0.05 * (1 - t); return [[x - w, y - 0.1, dd], [x + w, y - 0.1, dd], [x + w, y + 0.05, dd], [x + w * 0.7, y + 0.01, dd], [x - w * 0.7, y + 0.01, dd], [x - w, y + 0.05, dd]]; }), seat, 50);
    c.solo.loft('plain', [0, 1, 2, 3, 4].map((i): V3[] => { const t = i / 4; const y = bot + 0.18 + t * tall, dd = z(d + 0.02 + t * 0.17), ww = w * (t > 0.85 ? 0.55 : 1 - 0.12 * t); return [[x - ww, y, dd - 0.05], [x - ww * 0.7, y, dd], [x + ww * 0.7, y, dd], [x + ww, y, dd - 0.05], [x + ww, y, dd + 0.09], [x - ww, y, dd + 0.09]]; }), seat, 50);
  };
  // Torpedo: old oyna shakliga ergashadi
  const dy = dashY(s), dw = wheelD(s) - 0.1;
  const arc = (x: number) => lerp(cab.front[0], cab.front[1], 1 - Math.sqrt(Math.max(0, 1 - Math.min(1, x / (wide * 0.92)) ** 2.4))) + 0.13;
  c.solo.loft('plain', Array.from({ length: 21 }, (_, i): V3[] => { const x = wide * 0.86 * (i / 10 - 1), f = Math.min(dw - 0.05, arc(Math.abs(x))); const hood = 0.03 * Math.max(0, 1 - Math.abs(x + mid * 0.42) / 0.22) ** 0.5; return [[x, dy - 0.05, z(f)], [x, dy - 0.012 + hood * 0.3, z(lerp(f, dw, 0.5))], [x, dy - 0.02 + hood, z(dw - 0.03)], [x, dy - 0.06 + hood, z(dw)], [x, dy - 0.24, z(dw + 0.02)], [x, dy - 0.26, z(f)]]; }), C.black, 45);
  // Kapot tagi salondan ko'rinmasin
  c.solo.grid('plain', Array.from({ length: 21 }, (_, i): V3[] => { const x = wide * 0.95 * (i / 10 - 1), f = arc(Math.abs(x)); return [f - 0.16, f - 0.05, f + 0.08].map((d, k): V3 => [x, k < 2 ? c.deckAt(Math.abs(x), d) - 0.02 - k * 0.02 : dy - 0.06, z(d)]); }), C.black);
  slab(-0.11, 0.11, bot, dy - 0.2, dw - 0.05, dw + 0.75, C.black);
  const off = mid * 0.42;
  bench(-off, sd, 0.24, 0.68);
  if (!o.race) bench(off, sd, 0.24, 0.68);
  if (o.rear) bench(0, sd + 0.85, mid * 0.66, 0.52);
  if (o.race) {
    const look = o.cage ?? C.alu;
    const T = (d: number, x: number, drop = 0.045): V3 => [x, c.roofAt(x, d) - drop, z(d)];
    const xr = (d: number) => c.roofHalf(d) - 0.05;
    const hoop = sd + 0.3;
    for (const m of [-1, 1]) {
      const A: V3 = [m * wide * 0.93, bot, z(cab.front[1] + 0.1)];
      c.solo.tube('plain', [A, [m * wide * 0.92, beltY - 0.05, z(cab.front[1] + 0.12)], T(cab.front[3] + 0.08, m * xr(cab.front[3] + 0.08)), T(hoop, m * xr(hoop)), T(cab.rear[2], m * (xr(cab.rear[2]) - 0.05), 0.07), [m * wide * 0.7, bot + 0.35, z(a1)]], 0.02, look, 8);
      c.solo.tube('plain', [[m * wide * 0.93, bot, z(hoop)], [m * wide * 0.9, beltY, z(hoop)], T(hoop, m * xr(hoop))], 0.02, look, 8);
      c.solo.tube('plain', [[m * wide * 0.92, bot + 0.18, z(cab.front[1] + 0.1)], [m * wide * 0.92, beltY - 0.12, z(hoop)]], 0.018, look, 8);
      c.solo.tube('plain', [[m * wide * 0.92, beltY - 0.12, z(cab.front[1] + 0.1)], [m * wide * 0.92, bot + 0.18, z(hoop)]], 0.018, look, 8);
    }
    c.solo.tube('plain', [T(hoop, -xr(hoop)), T(hoop, xr(hoop))], 0.02, look, 8);
    c.solo.tube('plain', [T(cab.front[3] + 0.08, -xr(cab.front[3] + 0.08)), T(cab.front[3] + 0.08, xr(cab.front[3] + 0.08))], 0.02, look, 8);
    c.solo.tube('plain', [[-wide * 0.9, bot + 0.1, z(hoop + 0.02)], T(hoop, xr(hoop))], 0.018, look, 8);
  }
}

/** Yumaloq BMW belgisi (umumiy ko'k-oq doira) */
export function roundel(b: Builder, at: V3, n: V3, r = 0.04) {
  b.lathe('plain', at, n, [[r, -0.004], [r, 0.003], [r * 0.86, 0.004]], C.chrome, 28);
  b.lathe('plain', at, n, [[r * 0.86, 0.004], [r * 0.6, 0.0045]], C.gloss, 28);
  const d = unit(n);
  const u = unit([d[2], 0, -d[0]] as V3), v: V3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  for (let q = 0; q < 4; q++) {
    const p: number[] = [];
    const P = (a: number, k: number): V3 => add(add(add(at, d, 0.005), u, Math.cos(a) * k), v, Math.sin(a) * k);
    for (let i = 0; i < 6; i++) { const a0 = (q + i / 6) * (Math.PI / 2), a1 = (q + (i + 1) / 6) * (Math.PI / 2); p.push(...P(0, 0), ...P(a0, r * 0.6), ...P(a1, r * 0.6)); }
    b.tris('plain', p, { color: q % 2 ? '#2f6fae' : '#e8eaea', metal: 0.1, rough: 0.3 });
  }
}

/** Orqa raqam taxtasi (yozuvsiz) */
export function plate(c: CarBody, y: number, rear = true, w = 0.26) {
  const { p } = c.at(rear ? c.total : 0, y);
  c.solo.box('plain', [0, y, p[2] + (rear ? 0.008 : -0.008)], [w * 2, 0.11, 0.012], { color: '#dcdcd6', metal: 0, rough: 0.5 });
}

/** Glushitel uchi */
export function exhaust(b: Builder, at: V3, dir: V3, r = 0.042, look: Look = C.chrome, len = 0.14) {
  b.lathe('plain', at, dir, [[r * 0.97, -len], [r, -0.01], [r * 0.98, 0], [r * 0.88, -0.003], [r * 0.85, -0.02], [r * 0.82, -len * 0.8]], look, 24);
  b.lathe('plain', at, dir, [[r * 0.83, -len * 0.7], [0.001, -len * 0.7]], C.hole, 16);
}

export { FRONT };
