/** Umumiy asos: bir nechta o'lchamdan kuzov shakli, eshik-oyna-salon va tayyor fara/chiroq/quvur turlari. */
import type { CarBody, Curve, Flare, Shape } from '../car';
import { curve } from '../car';
import { rounded, type Pt } from '../cut';
import { add, lerp, type Look } from '../mesh';
import { C, REAR, archCut, cabinInside, door, exhaust, intake, lamp, mirror, plate, rearGlass, roundel, sideGlass, tailLamp, windshield, type LampPart } from '../details';

export interface BaseSize {
  L: number;
  /** yarim kenglik (arka kengaytmasisiz) */
  W: number;
  H: number;
  /** old o'q va g'ildirak bazasi */
  f: number;
  wb: number;
  r: number;
  /** balandliklar: nos, kapot (old o'q ustida), kapot oxiri, bel chizig'i, bagaj */
  nose: number;
  hood: number;
  cowl: number;
  belt: number;
  boot: number;
  /** kabina (o'rta chiziq): old oyna tagi, tepasi, orqa oyna tepasi, tagi */
  cab: [number, number, number, number];
  /** tomning yarim kengligi */
  roofW?: number;
  bottom?: number;
  flares?: [Flare, Flare];
  gap?: number;
  /** Yon devor xarakteri: keskin ikki qirra, yumshoq, mushakdor orqa, kvadratroq */
  look?: 'sharp' | 'soft' | 'muscle' | 'square';
}

const SIDES: Record<NonNullable<BaseSize['look']>, { side: Curve; creases: number[] }> = {
  sharp: { side: [[0, 0.065], [0.09, 0.022], [0.2, 0.02], [0.3, 0.034], [0.5, 0.014], [0.68, 0], [0.72, 0.004], [0.77, 0.024], [0.9, 0.036], [1, 0.055]], creases: [0.7, 0.21] },
  soft: { side: [[0, 0.05], [0.12, 0.014], [0.36, 0.004], [0.6, 0], [0.66, 0.004], [0.82, 0.02], [1, 0.06]], creases: [0.63] },
  muscle: { side: [[0, 0.07], [0.1, 0.026], [0.28, 0.03], [0.46, 0.022], [0.64, 0.002], [0.7, 0], [0.76, 0.012], [0.9, 0.03], [1, 0.05]], creases: [0.7] },
  square: { side: [[0, 0.045], [0.12, 0.01], [0.4, 0.008], [0.74, 0], [0.77, 0.004], [0.81, 0.02], [1, 0.042]], creases: [0.765, 0.16] },
};

export function base(o: BaseSize, more: Partial<Shape> = {}): Shape {
  const { L, W, H, f, wb, r, nose, hood, cowl, belt, boot, cab } = o;
  const rr = f + wb, bot = o.bottom ?? 0.155, rw = o.roofW ?? W * 0.67;
  const [a, b, c, d] = cab;
  const { side, creases } = SIDES[o.look ?? 'sharp'];
  const haunch = o.look === 'muscle' ? 0.03 : 0;
  return {
    length: L,
    height: H,
    axles: [f, rr],
    radius: r,
    half: [[0.4, W * 0.955], [f, W * 0.985], [a, W * 0.985 - haunch * 0.4], [(a + d) / 2, W - haunch * 0.7], [rr, W * 0.995 + haunch * 0.5], [L - 0.36, W * 0.95]],
    nose: { deep: 0.4, n: 3.7, m: 2 },
    tail: { deep: 0.34, n: 3.8, m: 2 },
    bottom: [[0, bot], [f, bot + 0.01], [a, bot + 0.015], [rr - 0.4, bot + 0.015], [L - 0.5, bot + 0.04], [L, bot + 0.07]],
    shoulder: [[0, nose - 0.01], [0.15, nose + 0.02], [f * 0.6, lerp(nose, hood, 0.62) - 0.02], [f, hood - 0.055], [a, cowl - 0.05], [(a + d) / 2, belt], [rr, belt + 0.03 + haunch * 0.7], [L - 0.35, boot - 0.045], [L, boot - 0.05]],
    deck: [[0, nose], [0.12, nose + 0.035], [f * 0.6, lerp(nose, hood, 0.72)], [f, hood], [a, cowl], [d, boot - 0.025], [L - 0.35, boot], [L - 0.1, boot + 0.004], [L, boot - 0.02]],
    side,
    front: [[bot, 0.06], [bot + 0.08, 0.012], [0.36, 0], [0.52, 0.004], [nose - 0.12, 0.018], [nose - 0.04, 0.035], [nose, 0.06]],
    rear: [[bot + 0.05, 0.1], [0.32, 0.03], [0.46, 0], [0.6, 0.006], [0.66, 0.03], [boot - 0.14, 0.05], [boot - 0.03, 0.012], [boot, 0.012]],
    creases,
    fillet: 0.09,
    flares: o.flares ?? [{ out: 0.05, ring: 0.3 }, { out: 0.065, ring: 0.33 }],
    arch: [r + (o.gap ?? 0.038), r + (o.gap ?? 0.038)],
    bumps: [{ x: 0.36, w: 0.16, d0: 0.35, d1: a + 0.15, h: 0.02, sharp: 0.2 }],
    cab: {
      front: [a, a + 0.36, b, b + 0.21],
      rear: [d, d - 0.33, c, c - 0.18],
      belt: [[a, W * 0.9], [(a + d) / 2, W * 0.935], [d - 0.4, W * 0.915], [d, W * 0.86]],
      top: [[b, rw * 0.97], [(b + c) / 2, rw], [c, rw * 0.95]],
      topY: [[b, H - 0.072], [b + 0.3, H - 0.043], [(b + c) / 2, H - 0.04], [c, H - 0.1]],
      roof: [[b, H - 0.04], [b + 0.3, H - 0.008], [(b + c) / 2, H], [c - 0.2, H - 0.022], [c, H - 0.058]],
      bow: 0.03,
      n: [3.2, 3.2],
    },
    ...more,
  };
}

export interface Dress {
  /** eshiklar orasi (B ustun); 4 eshikda orqa eshik ham bor */
  pillar: number;
  four?: boolean;
  race?: boolean;
  trim?: Look;
  handle?: number;
  mirror?: { arms?: boolean; kind?: string; look?: Look };
  roof?: string;
  seat?: Look;
  /** eshikning oldi */
  doorAt?: number;
  /** C ustun qalinligi */
  quarter?: number;
  noBoot?: boolean;
  noBadge?: boolean;
  /** Orqa oyna burchagining oldinga qaytishi (Hofmeister burchagi) */
  kink?: number;
  badge?: number;
  plate?: number | null;
  glassTop?: number;
  louver?: boolean;
  archLip?: number;
}

/** Eshiklar, oynalar, ko'zgular, salon, kapot va bagaj chiziqlari */
export function dress(c: CarBody, o: Dress) {
  const { s } = c, { cab } = s;
  const topY = curve(cab.topY), mid = (cab.front[0] + cab.rear[0]) / 2;
  const belt = c.deckAt(10, mid);
  const low = curve(s.bottom)(mid) + 0.075;
  const A = (t: number, k = 0): Pt => [lerp(cab.front[1], cab.front[3], t) + k, lerp(belt + 0.018, topY(cab.front[3]) - 0.05, t)];
  const Q = (t: number, k = 0): Pt => [lerp(cab.rear[1], cab.rear[3], t) - k, lerp(belt + 0.03, topY(cab.rear[3]) - 0.05, t)];
  const df = o.doorAt ?? cab.front[0] + 0.02, db = o.pillar, T = topY(mid) - 0.004;
  if (s.arch[0]) archCut(c, { lip: o.archLip });
  const ax = s.axles[1] - s.arch[1];
  const hy = o.handle ?? belt - 0.13;
  door(c, [[df, belt - 0.05], [df - 0.02, low + 0.27], [df + 0.01, low], [db - (o.four ? 0.02 : 0.14), low], [db - (o.four ? 0.01 : 0.03), low + 0.2], [db, belt - 0.2], [db - 0.01, belt], [db - 0.09, T], [cab.front[3] + 0.05, T], [A(0)[0] - 0.05, belt + 0.004]], [db - 0.18, hy]);
  if (o.four) door(c, [[db, low], [ax - 0.06, low], [ax - 0.02, low + 0.12], [ax + 0.1, low + 0.38], [ax + 0.2, belt - 0.08], [Q(0)[0] - 0.02, belt + 0.01], [Q(1)[0] + 0.02, T], [db - 0.075, T], [db + 0.005, belt]], [ax + 0.02, hy + 0.01]);
  const q = o.quarter ?? 0.12;
  sideGlass(c, rounded([A(0, 0.08), A(0.45, 0.075), A(1, 0.06), [mid, topY(mid) - 0.046], Q(1, 0.02), Q(0.6, q * 0.75), Q(0.26, q), Q(-0.02, q + 0.05 + (o.kink ?? 0.1)), [mid, belt + 0.02]], [0.02, 0.2, 0.08, 0.2, 0.12, 0.1, 0.03, 0.05, 0.2]), {
    trim: o.trim, pillars: o.four ? [[db + 0.005, db - 0.07, 0.085], [ax + 0.17, ax + 0.1, 0.03]] : [[db + 0.005, db - 0.075, 0.08]],
  });
  windshield(c, { r1: o.glassTop });
  rearGlass(c, { louver: o.louver });
  const m = A(0, 0.17);
  mirror(c, m[0], belt + 0.02, { arms: o.race, ...o.mirror });
  if (!o.noBoot) {
    if (s.nose.n > 4.4) { const w = s.half[0][1]; c.deckLine([[0, 0.05], [w * 0.8, 0.06], [w * 0.91, 0.1], [w * 0.92, 0.3], [w * 0.92, cab.front[0] + 0.05]], 0.006, C.gap); }
    else c.deckLine([[0, 0.09], [0.3, 0.11], [s.half[0][1] * 0.8, 0.34], [s.half[0][1] * 0.87, 0.7], [s.half[0][1] * 0.88, cab.front[0] + 0.05]], 0.006, C.gap);
    c.deckLine([[s.half[0][1] * 0.76, cab.rear[0] - 0.12], [s.half[0][1] * 0.78, s.length - 0.4], [s.half[0][1] * 0.76, s.length - 0.05]], 0.006, C.gap);
  }
  if (!o.noBadge) roundel(c.solo, [0, c.deckAt(0, 0.11) + 0.002, c.z0 + 0.105], [0, 0.75, -0.6], 0.038);
  const ty = o.badge ?? c.deckAt(0, s.length - 0.05) - 0.09;
  if (!o.noBadge) roundel(c.solo, [0, ty, c.at(c.total, ty).p[2] + 0.004], [0, 0.1, 1], 0.036);
  if (o.plate !== null) plate(c, o.plate ?? 0.53);
  if (o.roof) c.roofKind = o.roof;
  // Mayda detallar: antenna "akula suzgichi", benzin qopqog'i, yon chiroqchalar, bamper qaytargichlari
  if (!o.race && s.nose.n < 4.4) {
    const d1 = cab.rear[2] - 0.12, y1 = c.roofAt(0, d1);
    c.solo.loft('paint:off', [0, 1, 2, 3, 4].map((i): [number, number, number][] => { const t = i / 4, w = 0.026 * (1 - 0.55 * t), h = 0.052 * t ** 0.8; const z = c.z0 + d1 + t * 0.13; return [[-w, y1 - 0.012, z], [-w * 0.3, y1 - 0.008 + h, z], [w * 0.3, y1 - 0.008 + h, z], [w, y1 - 0.012, z]]; }), {}, 40);
    const fd = s.axles[1] + 0.2, fy = belt - 0.115, r = 0.062;
    c.ribbon(Array.from({ length: 20 }, (_, i): Pt => { const t = (i / 20) * Math.PI * 2, k = Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))) ** 0.55; return [c.sd(fd + (Math.cos(t) / k) * r), fy + (Math.sin(t) / k) * r]; }), 0.004, C.gap, { closed: true });
    c.ribbon(c.side([[0.36, 0.52], [0.47, 0.525]]), 0.022, { color: '#c9731a', metal: 0.1, rough: 0.25 }, { lift: 0.004 });
    c.ribbon(c.back([[0.62, 0.42], [0.8, 0.43]]), 0.022, { color: '#7d0f0c', metal: 0.1, rough: 0.2 }, { lift: 0.004 });
  }
  cabinInside(c, { race: o.race, rear: !o.race, seat: o.seat });
}

/** Zamonaviy ingichka LED fara: ichki past burchak, tashqi uchi ko'tarilgan */
export function led(c: CarBody, u: [number, number], y: [number, number], style: 'hook' | 'line' | 'rings' | 'u' | 'hex' = 'hook', o: { floor?: Look; rise?: number } = {}) {
  const [u0, u1] = u, [y0, y1] = y, h = y1 - y0, k = o.rise ?? 0.35;
  const p = (a: number, b: number): Pt => [lerp(u0, u1, a), y0 + h * (b * (1 - k * a) + k * a)];
  const poly = rounded([p(0, 0.25), p(0.08, 0), p(0.8, 0.02), p(1, 0.75), p(0.94, 1), p(0, 0.92)], [0.012, 0.02, 0.05, 0.02, 0.03, 0.012]);
  const parts: LampPart[] = [];
  const tube = (path: Pt[], w = 0.0055) => parts.push({ type: 'tube', path, w, inset: 0.02 });
  if (style === 'hook') for (const a of [0.12, 0.54]) tube([p(a + 0.06, 0.82), p(a, 0.72), p(a + 0.03, 0.2), p(a + 0.32, 0.17)]);
  if (style === 'line') { tube([p(0.05, 0.75), p(0.9, 0.8)]); for (const a of [0.25, 0.6]) parts.push({ type: 'beam', u: p(a, 0)[0], y: p(a, 0.38)[1], r: h * 0.24, inset: 0.035 }); }
  if (style === 'u') { tube([p(0.1, 0.78), p(0.06, 0.25), p(0.88, 0.22)]); tube([p(0.12, 0.8), p(0.9, 0.82)], 0.004); }
  if (style === 'rings' || style === 'hex') for (const a of [0.24, 0.64]) {
    const [cu, cy] = p(a, 0.5), r = h * 0.36;
    parts.push({ type: 'beam', u: cu, y: cy, r: r * 0.86, inset: 0.036 });
    if (style === 'rings') parts.push({ type: 'ring', u: cu, y: cy, r, inset: 0.026 });
    else tube([[cu - r * 1.15, cy + r * 0.95], [cu - r * 1.25, cy - r * 0.35], [cu - r * 0.6, cy - r], [cu + r * 0.7, cy - r], [cu + r * 1.25, cy - r * 0.2]], 0.006);
  }
  return lamp(c, poly, parts, { floor: o.floor });
}

/** Orqa chiroq: L shaklidagi yoki ingichka */
export function tails(c: CarBody, u: [number, number], y: [number, number], style: 'L' | 'slim' | 'bars' = 'L') {
  const [u0, u1] = u, [y0, y1] = y, h = y1 - y0;
  const p = (a: number, b: number): Pt => [c.total - lerp(u0, u1, a), y0 + h * b];
  const poly = style === 'slim' ? rounded([p(0, 0.5), p(0.5, 0.3), p(0.9, 0), p(1, 0.5), p(0.97, 1), p(0, 0.95)], 0.02) : rounded([p(0, 0.35), p(0.42, 0.3), p(0.55, 0), p(1, 0.05), p(1, 0.85), p(0.9, 1), p(0, 0.96)], 0.02);
  const line = (path: Pt[], w: number): LampPart => ({ type: 'tube', path, w });
  const parts = style === 'slim' ? [line([p(0.06, 0.74), p(0.6, 0.62), p(0.92, 0.32)], 0.01)] : style === 'L' ? [line([p(0.06, 0.55), p(0.5, 0.5), p(0.62, 0.22), p(0.93, 0.24)], 0.011), line([p(0.08, 0.78), p(0.9, 0.76)], 0.007)] : [0.42, 0.62, 0.82].map((b) => line([p(0.07, b), p(0.92, b)], 0.009));
  return tailLamp(c, poly, parts);
}

/** Orqa bamperning qora pastki qismi va quvurlar */
export function rearEnd(c: CarBody, x: number[], y: number, r = 0.044, o: { look?: Look; w?: number; seam?: number; vents?: boolean } = {}) {
  const b = curve(c.s.bottom)(c.s.length);
  const w = o.w ?? 0.62;
  c.ribbon(c.back([[0, o.seam ?? 0.635], [w, o.seam ?? 0.635], [w + 0.3, (o.seam ?? 0.635) + 0.02]]), 0.006, C.gap);
  intake(c, c.back(rounded([[-0.02, b + 0.02], [w - 0.06, b + 0.02], [w, y + 0.06], [-0.02, y + 0.075]], [0, 0.04, 0.04, 0])), { depth: 0.05, dir: REAR, floor: C.black });
  if (o.vents !== false) intake(c, c.back(rounded([[w + 0.14, 0.33], [w + 0.22, 0.32], [w + 0.24, 0.56], [w + 0.19, 0.58]], 0.02)), { depth: 0.04 });
  for (const q of x) exhaust(c.b, add([q, y, c.at(c.ru(q), y + 0.02).p[2]], [0, 0, 1], 0.012), [0, 0, 1], r, o.look ?? C.chrome);
}

export const flat = (pts: Pt[], dy: number): Pt[] => pts.map(([a, b]) => [a, b + dy]);
export type { Curve };
