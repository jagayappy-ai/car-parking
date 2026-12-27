/** G82/G80 oilasi: M4 GT3, M4 xrom, M4 yashil, M3 G80. Bazasi bitta, yuzi va qismlari har birida o'ziniki. */
import type { CarPlan } from '../assemble';
import type { CarBody } from '../car';
import { rounded, type Pt } from '../cut';
import { C, intake, kidney } from '../details';
import { add, type Builder } from '../mesh';
import type { Hull } from '../../hull';
import type { FactoryLivery } from '../../livery';
import { archKit, diffuserKit, frontKit, rearKit, sillKit, spoilerKit, wing } from '../../kit';
import { base, dress, led, rearEnd, tails } from './common';

const G82 = base({ L: 4.79, W: 0.92, H: 1.39, f: 0.86, wb: 2.86, r: 0.35, nose: 0.76, hood: 0.92, cowl: 1.0, belt: 0.965, boot: 1.06, cab: [1.52, 2.14, 3.4, 4.08], look: 'sharp' });
const G80 = base({ L: 4.79, W: 0.925, H: 1.43, f: 0.86, wb: 2.86, r: 0.35, nose: 0.76, hood: 0.93, cowl: 1.01, belt: 0.985, boot: 1.09, cab: [1.46, 2.04, 3.56, 4.14], look: 'sharp' });
const GT3 = base(
  { L: 5.02, W: 0.94, H: 1.25, f: 0.98, wb: 2.92, r: 0.345, nose: 0.68, hood: 0.83, cowl: 0.9, belt: 0.875, boot: 0.93, cab: [1.78, 2.42, 3.42, 4.3], bottom: 0.09, flares: [{ out: 0.1, ring: 0.27, box: 0.75 }, { out: 0.11, ring: 0.28, box: 0.75 }] },
);

/** Baland ikki bo'lakli panjara */
const tall = (c: CarBody, y0: number, y1: number, w = 0.2, o: Parameters<typeof kidney>[2] = {}) =>
  kidney(c, rounded([[0.03, y0 + 0.05], [0.08, y0], [w * 0.92, y0 + 0.015], [w + 0.03, y0 + (y1 - y0) * 0.45], [w + 0.02, y1 - 0.03], [w * 0.85, y1], [0.03, y1 - 0.005]], [0.02, 0.04, 0.05, 0.08, 0.04, 0.03, 0.02]), { slats: 0.034, double: true, angle: 0, frame: C.gloss, r: 0.009, slatLook: C.black, ...o });

const corner = (c: CarBody, o: Parameters<typeof intake>[2] = {}, k = 0) => {
  intake(c, rounded([[0.4 + k, 0.22], [0.78, 0.22], [0.85, 0.34], [0.74, 0.47], [0.48 + k, 0.36]], [0.03, 0.03, 0.03, 0.03, 0.05]), { depth: 0.09, ...o });
};

const roofScoop = (b: Builder, h: Hull, z: number) => {
  const y = h.top.soft(0, z, 1);
  b.loft('carbon', Array.from({ length: 10 }, (_, i) => { const t = i / 9, w = 0.17 * (1 - t * 0.35), e = 0.075 * (1 - t) ** 0.7, zz = z + t * 0.55, y0 = h.top.soft(0, zz, 1) - 0.004; return [[-w, y0, zz], [-w * 0.85, y0 + e, zz], [w * 0.85, y0 + e, zz], [w, y0, zz]] as [number, number, number][]; }), {}, 30);
  b.box('plain', [0, y + 0.034, z - 0.001], [0.25, 0.046, 0.004], C.hole);
};
const rods = (b: Builder, h: Hull, ks: number[], out = 0.09) => {
  const y = h.bottom(true), line = h.contour(true, y, y + 0.09);
  for (const k of ks) { const e = line[Math.round((line.length - 1) * k)]; b.tube('plain', [[e.x + e.nx * out, y - 0.03, e.z + e.nz * out], [e.x, y + 0.14, e.z]], 0.005, C.steel, 8); }
};

export const m4gt3: CarPlan = {
  shape: GT3, track: [1.76, 1.78], tire: [0.31, 0.33], rimScale: 0.74,
  wheel: { style: 'race', depth: 0.55, centerLock: true },
  rim: { color: '#17181a', metalness: 0.7, roughness: 0.35 },
  detail(c) {
    tall(c, 0.2, 0.655, 0.23, { angle: 90, slats: 0.04 });
    led(c, [0.38, 0.86], [0.5, 0.635], 'hook');
    corner(c, { slats: 0.07, slatAngle: 12, thick: 0.01 }, -0.02);
    intake(c, rounded([[0.36, 0.42], [0.62, 0.43], [0.6, 0.475], [0.37, 0.47]], 0.012), { depth: 0.04 });
    for (const [x, d] of [[0.2, 0.62], [0.52, 0.78]] as const) for (const k of [0, 0.1, 0.2]) { const r = c.cutDeck(rounded([[x, d + k], [x + 0.24, d + k + 0.03], [x + 0.24, d + k + 0.085], [x, d + k + 0.055]], 0.01)); c.recess(r, [0, -1, 0.4], 0.05, C.hole, C.black); }
    intake(c, c.side(rounded([[1.42, 0.3], [1.62, 0.3], [1.68, 0.62], [1.5, 0.66]], 0.03)), { depth: 0.07, slats: 0.06, slatAngle: 0 });
    dress(c, { pillar: 3.02, race: true, plate: null, roof: 'carbon' });
    tails(c, [0.42, 0.99], [0.68, 0.83], 'L');
    rearEnd(c, [0.2], 0.3, 0.05, { w: 0.72, seam: 0.6 });
  },
  kit(b, h) { frontKit(b, h, 'c'); rearKit(b, h, 'c'); sillKit(b, h, 'c'); diffuserKit(b, h, 'c'); },
  wing: (b, h) => wing(b, { y: 1.18, z: 2.3, span: 1.96, chord: 0.34, mount: 'swan', footX: 0.42, footY: h.top.soft(0.42, 2.12, 2), footZ: 2.12, plate: 0.17, flap: true }),
};

const mirrorNose: FactoryLivery = (p) => {
  const K = '#050506';
  p.sides((pen, up) => p.shape(pen, [[0, 0], [0, 1.2], [0.62, 1.2], [0.5, 0.75], [0.62, 0.45], [0.46, 0]], K, up));
  p.on('front', ({ ctx, w, h }) => { ctx.fillStyle = K; ctx.fillRect(0, 0, w, h); });
  p.on('top', (pen) => p.shape(pen, [[0, 0], [0.62, 0], [0.36, pen.h / 2], [0.62, pen.h], [0, pen.h]], K));
};
export const m4g82chrome: CarPlan = {
  shape: { ...G82, flares: [{ out: 0.03, ring: 0.28 }, { out: 0.04, ring: 0.3 }] }, track: [1.76, 1.78], tire: [0.295, 0.32], rimScale: 0.74,
  wheel: { style: 'cross', depth: 0.9 },
  rim: { color: '#e4e6e8', metalness: 1, roughness: 0.06 },
  livery: mirrorNose,
  detail(c) {
    tall(c, 0.24, 0.735, 0.215);
    led(c, [0.4, 0.88], [0.62, 0.72], 'hook', { floor: C.hole });
    corner(c, { mesh: 0.03 });
    intake(c, c.side(rounded([[1.32, 0.62], [1.47, 0.6], [1.5, 0.74], [1.36, 0.76]], 0.015)), { depth: 0.04 });
    dress(c, { pillar: 2.86, trim: C.gloss, mirror: { kind: 'carbon' } });
    tails(c, [0.36, 1.0], [0.75, 0.9], 'L');
    rearEnd(c, [0.3, 0.42], 0.31, 0.05, { look: C.steel });
  },
  kit(b, h) { archKit(b, h, 'b'); frontKit(b, h, 'c'); sillKit(b, h, 'c'); diffuserKit(b, h, 'c'); },
  wing: (b, h) => wing(b, { y: 1.45, z: 2.12, span: 2.04, chord: 0.31, mount: 'swan', footX: 0.45, footY: h.top.soft(0.45, 2.04, 2), footZ: 2.02, plate: 0.16 }),
};

export const m4g82: CarPlan = {
  shape: { ...G82, flares: [{ out: 0.065, ring: 0.34 }, { out: 0.08, ring: 0.36 }] }, track: [1.7, 1.71], tire: [0.28, 0.305], rimScale: 0.74,
  wheel: { style: 'multi', depth: 0.5 },
  rim: { color: '#131416', metalness: 0.6, roughness: 0.3 },
  detail(c) {
    // Trapetsiya panjara: tepasi keng, pasti tor
    kidney(c, rounded([[0.028, 0.34], [0.11, 0.33], [0.2, 0.42], [0.27, 0.69], [0.22, 0.735], [0.028, 0.735]], [0.02, 0.03, 0.05, 0.03, 0.03, 0.02]), { slats: 0.036, double: true, angle: 0, frame: C.gloss, r: 0.009, slatLook: C.black });
    led(c, [0.38, 0.9], [0.6, 0.715], 'hook');
    corner(c, { slats: 0.045, slatAngle: 0, thick: 0.013 });
    intake(c, rounded([[-0.02, 0.2], [0.33, 0.2], [0.3, 0.29], [-0.02, 0.29]], [0, 0.02, 0.02, 0]), { depth: 0.08, slats: 0.04 });
    intake(c, c.side(rounded([[1.32, 0.62], [1.47, 0.6], [1.5, 0.74], [1.36, 0.76]], 0.015)), { depth: 0.04, frame: C.gloss });
    dress(c, { pillar: 2.86, trim: C.gloss, roof: 'carbon', mirror: { kind: 'carbon' } });
    tails(c, [0.36, 1.0], [0.75, 0.9], 'L');
    rearEnd(c, [0.3, 0.42], 0.31, 0.05);
  },
  kit(b, h) {
    frontKit(b, h, 'b'); sillKit(b, h, 'b'); diffuserKit(b, h, 'b'); rearKit(b, h, 'a');
    // Arka orqasidagi yon qanotchalar
    const { line, y } = h.sill();
    for (const s of [-1, 1]) for (const k of [0.04, 0.9]) { const q = line[Math.round((line.length - 1) * k)]; b.loft('carbon', [[[s * (q.x - 0.02), y + 0.1, q.z], [s * (q.x + 0.055), y + 0.1, q.z + 0.03], [s * (q.x + 0.055), y + 0.108, q.z + 0.03], [s * (q.x - 0.02), y + 0.108, q.z]], [[s * (q.x - 0.02), y + 0.16, q.z + 0.2], [s * (q.x + 0.045), y + 0.17, q.z + 0.22], [s * (q.x + 0.045), y + 0.178, q.z + 0.22], [s * (q.x - 0.02), y + 0.168, q.z + 0.2]]], {}, 20); }
  },
  wing: (b, h) => spoilerKit(b, h, 'gt'),
};

const g80Look: FactoryLivery = (p) => {
  const K = '#0b0c0e';
  p.sides((pen, up) => {
    const P = (pts: Pt[]) => p.shape(pen, pts, K, up);
    P([[0, 0], [0.9, 0], [0.55, 0.42], [0.95, 0.55], [0.3, 0.62], [0, 0.6]]);
    P([[1.3, 0.1], [2.2, 0.1], [3.3, 0.62], [2.5, 0.56], [2.9, 0.8], [2.0, 0.55], [2.2, 0.72]]);
    P([[2.7, 0.1], [3.3, 0.1], [3.25, 0.5], [3.9, 0.82], [4.79, 0.72], [4.79, 0.95], [3.7, 1.0], [3.4, 0.75]]);
    P([[1.0, 0.78], [2.1, 0.92], [3.2, 0.95], [2.1, 0.88]]);
  });
  p.on('top', (pen) => { const w = pen.h; for (const m of [0, 1]) { const Y = (v: number) => (m ? w - v : v); p.shape(pen, [[0.1, Y(0.62)], [1.5, Y(0.5)], [1.5, Y(0.72)], [0.7, Y(0.8)]], K); p.shape(pen, [[0.6, Y(0.1)], [1.2, Y(0.36)], [1.5, Y(0.3)], [1.1, Y(0.1)]], K); } });
  p.on('front', (pen) => { for (const m of [0, 1]) { const X = (v: number) => (m ? pen.w - v : v); p.shape(pen, [[X(0), pen.h], [X(0), pen.h - 0.5], [X(0.5), pen.h - 0.34], [X(0.62), pen.h]], K); } });
};
export const m3g80: CarPlan = {
  shape: { ...G80, flares: [{ out: 0.075, ring: 0.34 }, { out: 0.085, ring: 0.36 }] }, track: [1.7, 1.72], tire: [0.285, 0.305], rimScale: 0.74,
  wheel: { style: 'star', depth: 0.45 },
  rim: { color: '#cdd0d3', metalness: 1, roughness: 0.18 },
  livery: g80Look,
  detail(c) {
    tall(c, 0.19, 0.74, 0.235, { r: 0.012 });
    led(c, [0.4, 0.92], [0.61, 0.725], 'hook');
    intake(c, rounded([[0.34, 0.2], [0.82, 0.2], [0.9, 0.42], [0.8, 0.52], [0.66, 0.4], [0.4, 0.36]], [0.03, 0.03, 0.02, 0.02, 0.03, 0.03]), { depth: 0.1, slats: 0.09, slatAngle: 20, thick: 0.014 });
    intake(c, c.side(rounded([[1.3, 0.62], [1.45, 0.6], [1.48, 0.74], [1.34, 0.76]], 0.015)), { depth: 0.04, frame: C.gloss });
    dress(c, { pillar: 2.56, four: true, trim: C.gloss, roof: 'carbon', mirror: { kind: 'carbon' }, quarter: 0.16, kink: 0.18 });
    tails(c, [0.36, 1.0], [0.78, 0.93], 'L');
    rearEnd(c, [0.3, 0.42], 0.31, 0.05);
  },
  kit(b, h) {
    frontKit(b, h, 'c');
    // Ikkinchi qavat splitter
    const y = h.bottom(true), line = h.contour(true, y, y + 0.09);
    b.loft('carbon', line.map((e) => [[-0.1, 0], [0.045, 0], [0.045, 0.012], [-0.1, 0.012]].map(([o, q]) => [e.x + e.nx * o, y - 0.045 + q, e.z + e.nz * o] as [number, number, number])), {}, 25);
    sillKit(b, h, 'c'); diffuserKit(b, h, 'b'); rearKit(b, h, 'b'); roofScoop(b, h, -0.18); rods(b, h, []);
  },
  wing: (b, h) => spoilerKit(b, h, 'duck'),
};
void add;
