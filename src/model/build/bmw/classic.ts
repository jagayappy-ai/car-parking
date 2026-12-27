/** Klassika: M3 E30, M5 E34, 7-seriya E38, 3.0 CSL E9. Kuzovi kvadrat, chiroqlari dumaloq. */
import type { CarPlan } from '../assemble';
import type { CarBody, Shape } from '../car';
import { rounded, type Pt } from '../cut';
import { C, exhaust, intake, kidney, lamp, tailLamp, type LampPart } from '../details';
import { lerp, type Builder, type Look, type V3 } from '../mesh';
import type { Hull } from '../../hull';
import type { FactoryLivery } from '../../livery';
import { airfoil, archKit, frontKit, sillKit, spoilerKit, wing } from '../../kit';
import { base, dress, type BaseSize } from './common';

function boxy(o: BaseSize, more: Partial<Shape> = {}): Shape {
  const s = base(o);
  return {
    ...s,
    nose: { deep: 0.2, n: 5.5, m: 2 },
    tail: { deep: 0.18, n: 6, m: 2 },
    side: [[0, 0.05], [0.12, 0.018], [0.35, 0.004], [0.6, 0], [0.76, 0.004], [0.8, 0.014], [1, 0.034]],
    front: [[0.16, 0.05], [0.24, 0.01], [0.44, 0], [0.52, 0.022], [o.nose, 0.03]],
    rear: [[0.2, 0.06], [0.32, 0.01], [0.5, 0], [0.57, 0.035], [o.boot - 0.05, 0.05], [o.boot, 0.052]],
    creases: [0.78],
    fillet: 0.05,
    deckP: 3.4,
    bumps: [],
    cab: { ...s.cab, n: [5, 4.5], bow: 0.022 },
    ...more,
  };
}

/** Dumaloq faralar qora panelda */
function rounds(c: CarBody, us: number[], y: number, r: number, box: [u0: number, u1: number, y0: number, y1: number], ring = true, floor: Look = C.black) {
  const [u0, u1, y0, y1] = box;
  const parts: LampPart[] = us.flatMap((u): LampPart[] => [{ type: 'beam', u, y, r: r * 0.92, inset: 0.022 }, ...(ring ? [{ type: 'ring', u, y, r, inset: 0.014 } as LampPart] : [])]);
  lamp(c, rounded([[u0, y0], [u1, y0], [u1, y1], [u0, y1]], 0.012), parts, { depth: 0.045, floor });
}
const oldKidney = (c: CarBody, y0: number, y1: number, w: number) => kidney(c, rounded([[0.016, y0], [w * 0.85, y0], [w, y0 + 0.03], [w, y1 - 0.02], [w * 0.88, y1], [0.016, y1]], 0.016), { slats: 0.017, r: 0.008, slatLook: C.black });
/** To'g'ri burchakli orqa chiroq: ichki oq, o'rtasi qizil, cheti to'q sariq */
function boxTail(c: CarBody, u0: number, u1: number, y0: number, y1: number) {
  const p = (a: number, b: number): Pt => [c.total - lerp(u0, u1, a), lerp(y0, y1, b)];
  tailLamp(c, rounded([p(0, 0), p(1, 0), p(1, 1), p(0, 1)], 0.012), [
    ...[0.3, 0.5, 0.7].map((b): LampPart => ({ type: 'tube', path: [p(0.05, b), p(0.62, b)], w: 0.011 })),
    { type: 'amber', u: p(0.82, 0)[0], y: lerp(y0, y1, 0.5), r: (y1 - y0) * 0.36, inset: 0.012 },
  ]);
}
/** Bamper bo'ylab molding va chok */
const mould = (c: CarBody, y: number, w: number, look: Look, d = 0.75) => {
  c.ribbon([[0, y], [c.sd(d), y]], w, look, { lift: 0.006 });
  c.ribbon([[c.sd(c.s.length - 0.62), y], [c.total, y]], w, look, { lift: 0.006 });
};
/** Bagaj ustidagi tik spoyler */
function bootWing(b: Builder, h: Hull, up: number, chord: number, w = 0.8) {
  const deck = h.deck(24, w), e = deck.length - 1;
  b.loft('paint:off', deck.map((p, i): V3[] => { const t = Math.min(i, e - i) / e, k = Math.min(1, 0.25 + t * 7); return airfoil(chord, 0.03, 0.12, 0.03).map(([z, y]) => [p.x, p.y + up * k + y, p.z - chord * 0.75 + z]); }), {}, 45);
  for (const s of [-1, 1]) b.box('paint:off', [s * h.half * w * 0.93, deck[2].y + up * 0.42, deck[2].z - chord * 0.35], [0.03, up * 1.1, chord * 0.8]);
}

export const m3e30: CarPlan = {
  shape: boxy({ L: 4.35, W: 0.815, H: 1.37, f: 0.74, wb: 2.56, r: 0.308, nose: 0.735, hood: 0.835, cowl: 0.905, belt: 0.885, boot: 0.985, cab: [1.34, 1.88, 2.92, 3.5], roofW: 0.575, flares: [{ out: 0.02, ring: 0.2, box: 0.6 }, { out: 0.02, ring: 0.2, box: 0.6 }] }),
  track: [1.6, 1.62], tire: [0.245, 0.265], rimScale: 0.72, camber: -2.5,
  wheel: { style: 'mesh', depth: 0.9 }, rim: { color: '#4a4d52', metalness: 0.8, roughness: 0.3 },
  detail(c) {
    oldKidney(c, 0.545, 0.72, 0.1);
    rounds(c, [0.36, 0.56], 0.64, 0.062, [0.135, 0.66, 0.56, 0.715]);
    c.bars([[0.135, 0.565], [0.29, 0.565], [0.29, 0.71], [0.135, 0.71]], { gap: 0.022, angle: 0, thick: 0.005, deep: 0.01, inset: 0.012, look: C.black });
    // M3 belgisi: uch rangli chiziq va harflar
    ['#7fb2dd', '#23418f', '#c8281e'].forEach((color, i) => c.solo.box('plain', [-(0.165 + i * 0.014), 0.6, c.at(0.18, 0.6).p[2] - 0.004], [0.011, 0.034, 0.006], { color, rough: 0.4 }));
    const L: Pt[][] = [[[0, 0], [0, 1], [0.5, 0.35], [1, 1], [1, 0]], [[1.5, 1], [2.3, 1], [2.3, 0], [1.5, 0]], [[1.6, 0.5], [2.3, 0.5]]];
    for (const l of L) c.solo.tube('plain', l.map(([x, y]): V3 => [-(0.215 + x * 0.022), 0.584 + y * 0.032, c.at(0.22, 0.6).p[2] - 0.005]), 0.0028, C.chrome, 6);
    intake(c, rounded([[-0.02, 0.24], [0.38, 0.24], [0.42, 0.38], [-0.02, 0.38]], [0, 0.03, 0.03, 0]), { depth: 0.12, slats: 0.045 });
    intake(c, rounded([[0.48, 0.25], [0.68, 0.25], [0.7, 0.36], [0.5, 0.37]], 0.02), { depth: 0.08, mesh: 0.03 });
    mould(c, 0.475, 0.035, C.black);
    mould(c, 0.5, 0.009, { color: '#c8281e', rough: 0.4 });
    dress(c, { pillar: 2.56, trim: C.black, handle: 0.77, quarter: 0.1, badge: 0.86, plate: 0.72 });
    c.ribbon(c.side([[0.4, 0.5], [3.9, 0.5]]), 0.03, C.black, { lift: 0.004 });
    boxTail(c, 0.38, 0.8, 0.66, 0.82);
    exhaust(c.solo, [-0.42, 0.24, c.z0 + 4.36], [0, 0, 1], 0.036); exhaust(c.solo, [-0.51, 0.24, c.z0 + 4.36], [0, 0, 1], 0.036);
  },
  kit(b, h) { archKit(b, h, 'b', 'paint:off'); frontKit(b, h, 'b'); sillKit(b, h, 'a'); },
  wing: (b, h) => bootWing(b, h, 0.13, 0.2),
};

const grey34: FactoryLivery = (p) => {
  p.sides((pen, up) => p.shape(pen, [[0, 0], [p.L, 0], [p.L, 0.36], [0, 0.36]], '#55585c', up));
  for (const f of ['front', 'rear'] as const) p.on(f, (pen) => p.shape(pen, [[0, pen.h - 0.36], [pen.w, pen.h - 0.36], [pen.w, pen.h], [0, pen.h]], '#55585c'));
};
export const m5e34: CarPlan = {
  shape: boxy({ L: 4.72, W: 0.873, H: 1.39, f: 0.84, wb: 2.76, r: 0.325, nose: 0.73, hood: 0.85, cowl: 0.935, belt: 0.915, boot: 1.02, cab: [1.42, 2.04, 3.24, 3.94], roofW: 0.6, flares: [{ out: 0.012, ring: 0.12 }, { out: 0.014, ring: 0.12 }] }),
  track: [1.55, 1.56], tire: [0.235, 0.255], rimScale: 0.75,
  wheel: { style: 'cross', depth: 0.75 }, rim: { color: '#dcdfe2', metalness: 1, roughness: 0.07 },
  livery: grey34,
  detail(c) {
    oldKidney(c, 0.545, 0.715, 0.115);
    rounds(c, [0.36, 0.58], 0.632, 0.066, [0.15, 0.69, 0.55, 0.71]);
    c.b.soup('amber', c.cutShell(rounded([[0.7, 0.555], [0.8, 0.555], [0.8, 0.705], [0.7, 0.705]], 0.008)).soup);
    intake(c, rounded([[-0.02, 0.22], [0.42, 0.22], [0.44, 0.33], [-0.02, 0.33]], [0, 0.02, 0.02, 0]), { depth: 0.1, slats: 0.035 });
    lamp(c, rounded([[0.54, 0.25], [0.7, 0.25], [0.7, 0.33], [0.54, 0.33]], 0.02), [{ type: 'beam', u: 0.62, y: 0.29, r: 0.032 }], {});
    mould(c, 0.47, 0.05, C.black);
    dress(c, { pillar: 2.5, four: true, trim: C.chrome, handle: 0.8, quarter: 0.14, badge: 0.9, plate: 0.76 });
    c.ribbon(c.side([[1.25, 0.47], [3.2, 0.47]]), 0.045, C.black, { lift: 0.006 });
    boxTail(c, 0.36, 0.86, 0.68, 0.84);
    exhaust(c.solo, [-0.4, 0.23, c.z0 + 4.72], [0, 0, 1], 0.038); exhaust(c.solo, [-0.5, 0.23, c.z0 + 4.72], [0, 0, 1], 0.038);
  },
};

const line38: FactoryLivery = (p) => p.sides((pen, up) => p.shape(pen, [[0.1, 0.44], [1.4, 0.5], [4.9, 0.58], [4.9, 0.6], [1.4, 0.525], [0.1, 0.47]], '#6dff5a', up));
export const e38: CarPlan = {
  shape: boxy({ L: 4.98, W: 0.925, H: 1.44, f: 0.88, wb: 2.93, r: 0.348, nose: 0.72, hood: 0.87, cowl: 0.965, belt: 0.945, boot: 1.04, cab: [1.5, 2.18, 3.5, 4.24], roofW: 0.62, flares: [{ out: 0.075, ring: 0.3 }, { out: 0.085, ring: 0.32 }] }, { nose: { deep: 0.27, n: 4.6, m: 2 } }),
  track: [1.76, 1.78], tire: [0.285, 0.3], rimScale: 0.77,
  wheel: { style: 'tri', depth: 0.45 }, rim: { color: '#1a1b1d', metalness: 0.7, roughness: 0.25 },
  livery: line38,
  detail(c) {
    oldKidney(c, 0.56, 0.7, 0.15);
    // Qora panelda yonadigan X va O
    lamp(c, rounded([[0.2, 0.565], [0.84, 0.555], [0.88, 0.69], [0.2, 0.7]], 0.015), [
      { type: 'fill', path: [[0.31, 0.585], [0.41, 0.68]], w: 0.009, inset: 0.012 }, { type: 'fill', path: [[0.41, 0.585], [0.31, 0.68]], w: 0.009, inset: 0.012 },
      { type: 'ring', u: 0.6, y: 0.632, r: 0.046, inset: 0.012 }, { type: 'ring', u: 0.6, y: 0.632, r: 0.04, inset: 0.013 },
    ], { floor: C.gloss, depth: 0.04 });
    intake(c, rounded([[-0.02, 0.22], [0.6, 0.22], [0.64, 0.4], [-0.02, 0.4]], [0, 0.03, 0.04, 0]), { depth: 0.14, mesh: 0.04 });
    mould(c, 0.49, 0.035, C.black);
    dress(c, { pillar: 2.62, four: true, trim: C.gloss, handle: 0.82, quarter: 0.14, plate: 0.76 });
    boxTail(c, 0.34, 0.9, 0.72, 0.86);
    for (const x of [0.44, 0.55]) exhaust(c.b, [x, 0.24, c.z0 + 4.97], [0, 0, 1], 0.042);
    // Old tomondagi ochiq quvurlar
    for (const y of [0.19, 0.33]) c.solo.tube('plain', [[-0.86, y, c.z0 + 0.5], [-0.8, y, c.z0 + 0.06], [-0.62, y, c.z0 - 0.09], [0.62, y, c.z0 - 0.09], [0.8, y, c.z0 + 0.06], [0.86, y, c.z0 + 0.5]], 0.016, C.steel, 10);
    for (const x of [-0.55, -0.2, 0.2, 0.55]) c.solo.tube('plain', [[x, 0.12, c.z0 - 0.09], [x, 0.33, c.z0 - 0.09], [x * 0.9, 0.42, c.z0 + 0.1]], 0.013, C.steel, 8);
  },
  kit(b, h) { frontKit(b, h, 'c'); sillKit(b, h, 'c'); },
  wing: (b, h) => spoilerKit(b, h, 'lip'),
};

const csl: FactoryLivery = (p) => {
  const [A, B, R] = ['#5aa9dc', '#1b3a86', '#c8281e'];
  p.sides((pen, up) => {
    [A, B, R].forEach((c, i) => p.shape(pen, [[0.0, 0.5 - i * 0.075], [2.6, 0.5 - i * 0.075], [3.4, 0.62 - i * 0.075], [4.63, 0.7 - i * 0.075], [4.63, 0.63 - i * 0.075], [3.4, 0.55 - i * 0.075], [2.6, 0.43 - i * 0.075], [0, 0.43 - i * 0.075]], c, up));
  });
  p.on('front', (pen) => [A, B, R].forEach((c, i) => p.shape(pen, [[0, pen.h - 0.5 + i * 0.075], [pen.w, pen.h - 0.5 + i * 0.075], [pen.w, pen.h - 0.43 + i * 0.075], [0, pen.h - 0.43 + i * 0.075]], c)));
  p.on('top', (pen) => { const m = pen.h / 2; [A, B, R].forEach((c, i) => { for (const s of [-1, 1]) { const y = m + s * (0.14 + i * 0.085), e = s * 0.08; p.shape(pen, [[0, y], [1.5, y + e * 1.2], [1.5, y + e * 2.2], [0, y + e]], c); p.shape(pen, [[3.6, y], [4.63, y], [4.63, y + e], [3.6, y + e]], c); } }); });
};
export const csl_e9: CarPlan = {
  shape: boxy(
    { L: 4.63, W: 0.85, H: 1.37, f: 0.88, wb: 2.63, r: 0.322, nose: 0.75, hood: 0.835, cowl: 0.895, belt: 0.865, boot: 0.935, cab: [1.5, 2.06, 3.1, 3.72], roofW: 0.58, flares: [{ out: 0.055, ring: 0.2, box: 0.5 }, { out: 0.085, ring: 0.26, box: 0.55 }] },
    // "Akula burun": tepasi oldinga chiqqan
    { front: [[0.14, 0.05], [0.24, 0.05], [0.4, 0.06], [0.52, 0.055], [0.72, 0.0], [0.75, 0.002]], nose: { deep: 0.24, n: 5, m: 2 }, rear: [[0.2, 0.09], [0.45, 0.01], [0.6, 0.02], [0.93, 0.0]] },
  ),
  track: [1.6, 1.66], tire: [0.265, 0.31], rimScale: 0.7,
  wheel: { style: 'cross', depth: 0.95, centerLock: true }, rim: { color: '#c9ccd0', metalness: 1, roughness: 0.16 },
  livery: csl,
  detail(c) {
    oldKidney(c, 0.52, 0.735, 0.085);
    rounds(c, [0.37, 0.58], 0.635, 0.07, [0.13, 0.7, 0.555, 0.72], false);
    c.bars([[0.13, 0.56], [0.29, 0.56], [0.29, 0.715], [0.13, 0.715]], { gap: 0.02, angle: 0, thick: 0.004, deep: 0.01, inset: 0.01, look: C.black });
    intake(c, rounded([[-0.02, 0.2], [0.4, 0.2], [0.42, 0.31], [-0.02, 0.31]], [0, 0.03, 0.03, 0]), { depth: 0.12, mesh: 0.034 });
    intake(c, rounded([[0.52, 0.2], [0.66, 0.2], [0.66, 0.3], [0.52, 0.3]], 0.03), { depth: 0.1, mesh: 0.034 });
    dress(c, { pillar: 2.72, trim: C.chrome, handle: 0.76, quarter: 0.07, race: true, badge: 0.84, plate: null });
    // Orqa arka oldidagi havo teshigi
    intake(c, c.side(rounded([[2.84, 0.5], [2.96, 0.5], [3.04, 0.72], [2.92, 0.72]], 0.015)), { depth: 0.08, slats: 0.05, slatAngle: 0 });
    c.ribbon(c.side([[1.3, 0.79], [4.4, 0.79]]), 0.01, C.chrome, { lift: 0.003 });
    boxTail(c, 0.34, 0.76, 0.68, 0.79);
    mould(c, 0.58, 0.012, C.chrome, 0.1);
    for (const k of [0, 0.1]) exhaust(c.solo, [0.93, 0.17, c.z0 + 2.5 + k], [1, 0, 0.3], 0.034);
  },
  kit(b, h) {
    frontKit(b, h, 'b'); sillKit(b, h, 'a');
    // Tomning orqa chetidagi spoyler
    const z = 0.78;
    b.loft('paint:off', Array.from({ length: 17 }, (_, i): V3[] => { const x = 0.5 * (i / 8 - 1), y = h.top.soft(x, z - 0.05, 1); return [[x, y - 0.004, z - 0.1], [x, y + 0.05, z + 0.06], [x, y + 0.036, z + 0.066], [x, y - 0.02, z - 0.02]]; }), {}, 30);
    for (const s of [-1, 1]) b.loft('plain', [[[s * 0.72, h.top.soft(0.72, -1.3, 2), -1.3], [s * 0.72, h.top.soft(0.72, -1.3, 2) + 0.07, -1.28], [s * 0.726, h.top.soft(0.72, -1.3, 2) + 0.07, -1.28], [s * 0.726, h.top.soft(0.72, -1.3, 2), -1.3]], [[s * 0.7, h.top.soft(0.7, -0.95, 2) - 0.01, -0.95], [s * 0.7, h.top.soft(0.7, -0.95, 2) + 0.05, -0.95], [s * 0.706, h.top.soft(0.7, -0.95, 2) + 0.05, -0.95], [s * 0.706, h.top.soft(0.7, -0.95, 2) - 0.01, -0.95]]], C.black);
  },
  wing: (b, h) => { const y = h.top.soft(0.6, 2.0, 2); wing(b, { y: y + 0.24, z: 1.98, span: 1.56, chord: 0.3, mount: 'none', footX: 0, footY: 0, footZ: 0, plate: 0.26, tilt: 0.1, kind: 'paint:off', plateKind: 'paint:off' }); },
};
