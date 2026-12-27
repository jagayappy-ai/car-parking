/** Alohida kuzovlar: 3.0 CSL Hommage, i8, M1 Procar, Z4 GT3. */
import type { CarPlan } from '../assemble';
import { rounded, type Pt } from '../cut';
import { C, exhaust, intake, kidney, lamp, tailLamp } from '../details';
import type { V3 } from '../mesh';
import type { FactoryLivery } from '../../livery';
import { diffuserKit, frontKit, rearKit, sillKit, spoilerKit, wing } from '../../kit';
import { base, dress, rearEnd, tails } from './common';

const HOM = base({ L: 4.7, W: 0.925, H: 1.3, f: 0.9, wb: 2.75, r: 0.352, nose: 0.76, hood: 0.875, cowl: 0.94, belt: 0.905, boot: 0.99, cab: [1.72, 2.32, 3.2, 4.02], look: 'muscle', flares: [{ out: 0.05, ring: 0.34 }, { out: 0.105, ring: 0.36 }] });
export const csl_hommage: CarPlan = {
  shape: HOM, track: [1.74, 1.8], tire: [0.275, 0.31], rimScale: 0.78,
  wheel: { style: 'multi', depth: 0.4 }, rim: { color: '#cfd2d5', metalness: 1, roughness: 0.15 },
  detail(c) {
    kidney(c, rounded([[0.03, 0.4], [0.13, 0.4], [0.165, 0.5], [0.165, 0.7], [0.13, 0.735], [0.03, 0.735]], 0.025), { slats: 0.018, r: 0.011, slatLook: C.steel });
    // LED fara panjaraga qarab cho'zilgan
    lamp(c, rounded([[0.19, 0.625], [0.5, 0.6], [0.88, 0.605], [0.94, 0.665], [0.88, 0.705], [0.5, 0.7], [0.19, 0.655]], [0.008, 0.04, 0.03, 0.02, 0.03, 0.04, 0.008]), [
      { type: 'tube', path: [[0.21, 0.64], [0.5, 0.65], [0.9, 0.66]], w: 0.005 }, { type: 'beam', u: 0.6, y: 0.652, r: 0.034, inset: 0.034 }, { type: 'beam', u: 0.76, y: 0.655, r: 0.034, inset: 0.034 },
      { type: 'tube', path: [[0.55, 0.612], [0.65, 0.692]], w: 0.004 }, { type: 'tube', path: [[0.71, 0.614], [0.81, 0.694]], w: 0.004 },
    ], { floor: C.gloss });
    intake(c, rounded([[-0.02, 0.2], [0.5, 0.2], [0.56, 0.3], [-0.02, 0.31]], [0, 0.03, 0.03, 0]), { depth: 0.12, mesh: 0.034 });
    intake(c, rounded([[0.62, 0.22], [0.9, 0.24], [0.93, 0.44], [0.8, 0.47]], 0.03), { depth: 0.08 });
    for (const y of [0.62, 0.665, 0.71]) intake(c, c.side(rounded([[1.36, y], [1.62, y + 0.004], [1.64, y + 0.026], [1.38, y + 0.024]], 0.008)), { depth: 0.04 });
    dress(c, { pillar: 2.98, trim: C.chrome, mirror: { kind: 'carbon' }, plate: null, badge: 0.82 });
    intake(c, c.side(rounded([[3.02, 0.5], [3.12, 0.5], [3.2, 0.76], [3.1, 0.76]], 0.02)), { depth: 0.08, wall: C.gloss });
    // Orqa chiroq: spoyler chizig'i bo'ylab U
    tailLamp(c, c.back(rounded([[0.3, 0.8], [0.9, 0.77], [0.96, 0.62], [1.02, 0.64], [1.0, 0.86], [0.3, 0.86]], 0.015)), [{ type: 'tube', path: c.back([[0.33, 0.832], [0.93, 0.83], [0.98, 0.66]]), w: 0.009 }]);
    rearEnd(c, [0.4], 0.28, 0.05, { look: C.steel, seam: 0.56 });
  },
  kit(b, h) {
    frontKit(b, h, 'a'); sillKit(b, h, 'a'); diffuserKit(b, h, 'b');
    b.loft('carbon', Array.from({ length: 17 }, (_, i): V3[] => { const x = 0.55 * (i / 8 - 1), z = 0.88 - 0.06 * Math.abs(i / 8 - 1) ** 2, y = h.top.soft(x, z - 0.05, 1); return [[x, y - 0.004, z - 0.12], [x, y + 0.035, z + 0.05], [x, y + 0.022, z + 0.055], [x, y - 0.02, z - 0.02]]; }), {}, 30);
  },
  wing: (b, h) => spoilerKit(b, h, 'duck'),
};

const I8 = base(
  { L: 4.69, W: 0.94, H: 1.29, f: 0.98, wb: 2.8, r: 0.35, nose: 0.66, hood: 0.8, cowl: 0.85, belt: 0.86, boot: 0.99, cab: [1.35, 2.2, 2.95, 4.25], roofW: 0.56, flares: [{ out: 0.07, ring: 0.3 }, { out: 0.075, ring: 0.34 }] },
  { nose: { deep: 0.62, n: 2.6, m: 1.7 }, side: [[0, 0.07], [0.14, 0.02], [0.28, 0.035], [0.45, 0.05], [0.6, 0.02], [0.7, 0], [0.82, 0.012], [1, 0.06]], bumps: [{ x: 0.42, w: 0.2, d0: 0.35, d1: 1.6, h: 0.03, sharp: 0.1 }] },
);
export const i8: CarPlan = {
  shape: I8, track: [1.76, 1.78], tire: [0.245, 0.285], rimScale: 0.8, doorsUp: true,
  wheel: { style: 'multi', depth: 0.5 }, rim: { color: '#121315', metalness: 0.7, roughness: 0.25 },
  livery: (p) => { p.sides((pen, up) => { p.shape(pen, [[0.6, 0], [4.1, 0], [3.9, 0.3], [1.5, 0.24]], '#0b0c0d', up); }); p.on('top', (pen) => p.shape(pen, [[1.35, 0], [4.05, 0.35], [4.05, pen.h - 0.35], [1.35, pen.h]], '#0b0c0d')); },
  detail(c) {
    kidney(c, rounded([[0.03, 0.47], [0.3, 0.475], [0.4, 0.55], [0.34, 0.6], [0.03, 0.605]], [0.02, 0.04, 0.02, 0.04, 0.02]), { frame: { color: '#2f6fae', metal: 0.8, rough: 0.25 }, r: 0.009, slats: 0.03, angle: 0, slatLook: C.black });
    lamp(c, rounded([[0.46, 0.56], [0.86, 0.6], [1.0, 0.7], [0.92, 0.715], [0.5, 0.64]], [0.02, 0.03, 0.01, 0.02, 0.02]), [
      { type: 'tube', path: [[0.93, 0.7], [0.52, 0.625], [0.49, 0.6], [0.52, 0.578], [0.86, 0.615]], w: 0.006 }, { type: 'beam', u: 0.68, y: 0.622, r: 0.02, inset: 0.035 },
    ], { floor: C.gloss });
    intake(c, rounded([[-0.02, 0.2], [0.42, 0.2], [0.5, 0.34], [-0.02, 0.35]], [0, 0.03, 0.03, 0]), { depth: 0.1, slats: 0.05 });
    intake(c, rounded([[0.6, 0.2], [0.92, 0.2], [1.02, 0.42], [0.9, 0.46], [0.66, 0.38]], 0.03), { depth: 0.09, slats: 0.1, slatAngle: 60 });
    dress(c, { pillar: 2.72, trim: C.gloss, mirror: { kind: 'plain', look: C.gloss }, plate: null, doorAt: 1.5, handle: 0.76, badge: 0.86, noBoot: true });
    c.deckLine([[0, 0.35], [0.5, 0.45], [0.72, 0.8], [0.7, 1.3]], 0.006, C.gap);
    intake(c, c.side(rounded([[2.9, 0.4], [3.1, 0.42], [3.2, 0.7], [3.1, 0.74]], 0.025)), { depth: 0.12, wall: C.gloss });
    tailLamp(c, c.back(rounded([[0.42, 0.7], [0.98, 0.78], [1.06, 0.86], [0.96, 0.88], [0.44, 0.76]], 0.015)), [{ type: 'tube', path: c.back([[1.0, 0.855], [0.46, 0.745], [0.46, 0.72], [0.96, 0.8]]), w: 0.008 }]);
    rearEnd(c, [], 0.3, 0.04, { w: 0.6, seam: 0.58 });
    c.roofKind = c.cabinKind = 'plain';
    // Orqa ustun yonida uchib turgan kuzov qirrasi
    const path = Array.from({ length: 15 }, (_, i) => { const t = i / 14, d = 2.62 + t * 1.75, k = Math.sin(Math.PI * t); const y = 1.13 - 0.2 * t ** 1.6; return { x: 0.66 + 0.09 * t + 0.07 * k, y, z: c.z0 + d, w: 0.045 + 0.07 * t }; });
    c.b.loft('paint:off', path.map((q): V3[] => [[q.x - q.w, q.y - 0.01, q.z], [q.x + q.w, q.y - 0.05, q.z], [q.x + q.w, q.y - 0.034, q.z], [q.x - q.w, q.y + 0.014, q.z]]), {}, 40);
  },
  kit(b, h) { frontKit(b, h, 'c'); sillKit(b, h, 'c'); diffuserKit(b, h, 'c'); },
};

const M1 = base(
  { L: 4.36, W: 0.87, H: 1.14, f: 0.98, wb: 2.56, r: 0.32, nose: 0.52, hood: 0.7, cowl: 0.745, belt: 0.75, boot: 0.86, cab: [1.42, 2.08, 2.72, 3.75], roofW: 0.57, bottom: 0.1, flares: [{ out: 0.12, ring: 0.23, box: 0.7 }, { out: 0.14, ring: 0.25, box: 0.7 }] },
  { nose: { deep: 0.24, n: 4.8, m: 2 }, tail: { deep: 0.12, n: 7, m: 2 }, bumps: [], fillet: 0.05, side: [[0, 0.04], [0.2, 0.01], [0.55, 0], [0.62, 0.012], [1, 0.03]], creases: [0.6], rear: [[0.18, 0.04], [0.4, 0], [0.7, 0], [0.86, 0.02]] },
);
const amber = { color: '#e07b16', metal: 0.1, rough: 0.25 };
export const m1procar: CarPlan = {
  shape: M1, track: [1.72, 1.74], tire: [0.29, 0.34], rimScale: 0.68, camber: -2,
  wheel: { style: 'cross', depth: 1, centerLock: true, text: 'PROCAR', textColor: '#e0b81f' }, rim: { color: '#c79a3a', metalness: 0.95, roughness: 0.22 },
  detail(c) {
    kidney(c, rounded([[0.012, 0.4], [0.07, 0.4], [0.078, 0.49], [0.012, 0.49]], 0.01), { slats: 0.014, r: 0.005 });
    // Uzun qora panjara va burilish chiroqlari
    intake(c, rounded([[0.1, 0.4], [0.62, 0.4], [0.62, 0.48], [0.1, 0.48]], 0.012), { depth: 0.06, slats: 0.02, thick: 0.004 });
    const { soup } = c.cutShell(rounded([[0.66, 0.4], [0.84, 0.4], [0.84, 0.48], [0.66, 0.48]], 0.01)); c.b.soup('plain', soup, amber);
    for (const u of [0.3, 0.48, 0.66]) intake(c, Array.from({ length: 24 }, (_, i): Pt => [u + 0.06 * Math.cos((i / 24) * 6.2832), 0.26 + 0.06 * Math.sin((i / 24) * 6.2832)]), { depth: 0.08, frame: C.black, frameR: 0.005 });
    intake(c, [[-0.02, 0.19], [0.16, 0.19], [0.16, 0.32], [-0.02, 0.32]], { depth: 0.1, mesh: 0.03 });
    // Yopiq faralar qopqog'i va kapot havo chiqishi
    c.deckLine([[0.34, 0.36], [0.68, 0.38], [0.68, 0.39], [0.67, 0.62], [0.66, 0.63], [0.34, 0.61], [0.34, 0.6], [0.34, 0.37]], 0.006, C.gap);
    for (const k of [0, 1, 2, 3]) { const d = 0.82 + k * 0.09; const r = c.cutDeck([[0.08, d], [0.44, d], [0.44, d + 0.055], [0.08, d + 0.055]]); c.recess(r, [0, -1, 0.5], 0.04, C.hole, C.black); }
    dress(c, { pillar: 2.62, race: true, trim: C.black, handle: 0.66, plate: null, noBoot: true, badge: 0.77, louver: true });
    intake(c, c.side(rounded([[2.72, 0.42], [2.86, 0.42], [2.9, 0.64], [2.76, 0.64]], 0.015)), { depth: 0.1, slats: 0.05, slatAngle: 0 });
    tailLamp(c, c.back(rounded([[0.3, 0.6], [0.78, 0.6], [0.78, 0.72], [0.3, 0.72]], 0.01)), [0.63, 0.66, 0.69].map((y) => ({ type: 'tube' as const, path: c.back([[0.32, y], [0.6, y]]), w: 0.01 })).concat([{ type: 'tube' as const, path: c.back([[0.64, 0.66], [0.75, 0.66]]), w: 0.02, kind: 'amber' } as never]));
    intake(c, c.back([[-0.02, 0.24], [0.7, 0.24], [0.7, 0.5], [-0.02, 0.5]]), { depth: 0.06, slats: 0.045, dir: [0, 0, -1] });
    for (const x of [0.12, 0.24]) exhaust(c.b, [x, 0.3, c.z0 + 4.4], [0, 0, 1], 0.045, C.steel);
  },
  kit(b, h) { frontKit(b, h, 'c'); sillKit(b, h, 'c'); },
  wing: (b, h) => wing(b, { y: 1.08, z: 1.98, span: 1.72, chord: 0.36, mount: 'post', footX: 0.48, footY: h.top.soft(0.48, 1.95, 2), footZ: 1.95, plate: 0.16, tilt: 0.13, kind: 'paint:off', plateKind: 'paint:off' }),
};

const Z4 = base(
  { L: 4.39, W: 0.9, H: 1.21, f: 0.92, wb: 2.51, r: 0.34, nose: 0.66, hood: 0.83, cowl: 0.885, belt: 0.84, boot: 0.9, cab: [1.86, 2.36, 2.92, 3.62], bottom: 0.09, roofW: 0.6, flares: [{ out: 0.125, ring: 0.3, box: 0.45 }, { out: 0.13, ring: 0.32, box: 0.45 }] },
  { nose: { deep: 0.5, n: 2.8, m: 1.9 } },
);
export const z4gt3: CarPlan = {
  shape: Z4, track: [1.74, 1.76], tire: [0.31, 0.33], rimScale: 0.75,
  wheel: { style: 'race', depth: 0.5, centerLock: true }, rim: { color: '#c6c9cc', metalness: 0.95, roughness: 0.2 },
  detail(c) {
    kidney(c, rounded([[0.03, 0.47], [0.2, 0.475], [0.25, 0.54], [0.22, 0.61], [0.03, 0.62]], [0.02, 0.04, 0.03, 0.04, 0.02]), { frame: C.gloss, r: 0.009, slats: 0.024, slatLook: C.black });
    lamp(c, rounded([[0.42, 0.5], [0.72, 0.51], [0.93, 0.62], [0.86, 0.68], [0.5, 0.63]], [0.03, 0.05, 0.02, 0.04, 0.04]), [
      { type: 'beam', u: 0.54, y: 0.568, r: 0.046, inset: 0.032 }, { type: 'ring', u: 0.54, y: 0.568, r: 0.052, inset: 0.02 }, { type: 'beam', u: 0.7, y: 0.592, r: 0.046, inset: 0.032 }, { type: 'ring', u: 0.7, y: 0.592, r: 0.052, inset: 0.02 },
    ], { floor: C.gloss });
    intake(c, rounded([[-0.02, 0.15], [0.52, 0.15], [0.6, 0.27], [0.5, 0.4], [-0.02, 0.41]], [0, 0.04, 0.05, 0.05, 0]), { depth: 0.16, mesh: 0.038 });
    intake(c, rounded([[0.68, 0.16], [0.92, 0.17], [0.98, 0.36], [0.82, 0.42], [0.7, 0.32]], 0.03), { depth: 0.1, slats: 0.06, slatAngle: 0 });
    for (const [x, d] of [[0.12, 0.9], [0.44, 1.02]] as const) for (const k of [0, 0.1, 0.2]) { const r = c.cutDeck(rounded([[x, d + k], [x + 0.24, d + k + 0.03], [x + 0.24, d + k + 0.085], [x, d + k + 0.055]], 0.01)); c.recess(r, [0, -1, 0.4], 0.05, C.hole, C.black); }
    intake(c, c.side(rounded([[1.38, 0.22], [1.6, 0.22], [1.72, 0.56], [1.48, 0.62]], 0.03)), { depth: 0.08, slats: 0.07, slatAngle: 0 });
    dress(c, { pillar: 2.9, race: true, plate: null, badge: 0.78, mirror: { kind: 'carbon' }, quarter: 0.09 });
    tails(c, [0.4, 0.98], [0.64, 0.78], 'bars');
    rearEnd(c, [0.36], 0.28, 0.05, { w: 0.74, seam: 0.56 });
  },
  kit(b, h) { frontKit(b, h, 'c'); rearKit(b, h, 'c'); sillKit(b, h, 'c'); diffuserKit(b, h, 'c'); },
  wing: (b, h) => wing(b, { y: 1.18, z: 1.98, span: 1.9, chord: 0.33, mount: 'post', footX: 0.42, footY: h.top.soft(0.42, 1.9, 2), footZ: 1.9, plate: 0.18, flap: true }),
};
export type { FactoryLivery };
