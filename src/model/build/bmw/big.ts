/** M5 G90, M Hybrid V8 (Le Mans prototipi) va X6 E71 off-road. */
import type { CarPlan } from '../assemble';
import { rounded, type Pt } from '../cut';
import { C, exhaust, intake, kidney, lamp, tailLamp } from '../details';
import { add, lerp, type V3 } from '../mesh';
import { archKit, diffuserKit, frontKit, rearKit, sillKit, spoilerKit, wing } from '../../kit';
import { base, dress, led, rearEnd, tails } from './common';

const G90 = base({ L: 5.1, W: 0.95, H: 1.5, f: 0.89, wb: 3.01, r: 0.365, nose: 0.82, hood: 0.99, cowl: 1.07, belt: 1.03, boot: 1.13, cab: [1.48, 2.1, 3.84, 4.4], look: 'square', flares: [{ out: 0.045, ring: 0.34 }, { out: 0.065, ring: 0.36 }] });
export const m5g90: CarPlan = {
  shape: G90, track: [1.72, 1.74], tire: [0.285, 0.305], rimScale: 0.75,
  wheel: { style: 'blade', depth: 0.3 }, rim: { color: '#6d7176', metalness: 0.9, roughness: 0.28 },
  detail(c) {
    kidney(c, rounded([[0.026, 0.57], [0.09, 0.545], [0.36, 0.56], [0.41, 0.64], [0.36, 0.755], [0.026, 0.765]], [0.015, 0.03, 0.04, 0.03, 0.03, 0.015]), { double: true, slats: 0.04, frame: C.gloss, slatLook: C.black, r: 0.012 });
    led(c, [0.47, 0.96], [0.68, 0.765], 'line', { floor: C.hole });
    intake(c, rounded([[-0.02, 0.24], [0.4, 0.24], [0.46, 0.34], [0.38, 0.44], [-0.02, 0.44]], [0, 0.03, 0.04, 0.03, 0]), { depth: 0.12, mesh: 0.034 });
    intake(c, rounded([[0.54, 0.24], [0.88, 0.24], [0.94, 0.5], [0.88, 0.58], [0.8, 0.44], [0.58, 0.38]], [0.03, 0.03, 0.02, 0.02, 0.03, 0.03]), { depth: 0.1, slats: 0.09, slatAngle: 30 });
    intake(c, c.side(rounded([[1.36, 0.66], [1.46, 0.64], [1.5, 0.84], [1.4, 0.85]], 0.015)), { depth: 0.04, frame: C.gloss });
    dress(c, { pillar: 2.72, four: true, trim: C.gloss, roof: 'carbon', mirror: { kind: 'plain', look: C.gloss }, quarter: 0.16, plate: 0.6 });
    tails(c, [0.38, 1.06], [0.86, 0.98], 'slim');
    rearEnd(c, [0.42, 0.55], 0.34, 0.052, { look: C.steel, seam: 0.72 });
  },
  kit(b, h) { frontKit(b, h, 'a'); sillKit(b, h, 'b'); diffuserKit(b, h, 'b'); },
  wing: (b, h) => spoilerKit(b, h, 'lip'),
};

const LMP = base(
  { L: 4.99, W: 0.93, H: 1.18, f: 1.02, wb: 3.15, r: 0.35, nose: 0.52, hood: 0.62, cowl: 0.62, belt: 0.62, boot: 0.72, cab: [1.35, 2.25, 2.95, 4.5], bottom: 0.075, roofW: 0.4, flares: [{ out: 0.045, ring: 0.3 }, { out: 0.045, ring: 0.32 }] },
  {
    nose: { deep: 0.5, n: 4, m: 1.8 }, bumps: [], deckP: 5, fillet: 0.12,
    // O'rtasi past, g'ildirak ustidagi qanotlari baland
    shoulder: [[0, 0.5], [0.3, 0.62], [0.95, 0.83], [1.5, 0.74], [2.2, 0.6], [3.0, 0.62], [3.6, 0.79], [4.2, 0.86], [4.8, 0.78], [4.99, 0.74]],
    deck: [[0, 0.5], [0.3, 0.52], [1.0, 0.56], [1.35, 0.6], [2.5, 0.63], [3.6, 0.7], [4.6, 0.72], [4.99, 0.7]],
    tweak: ({ d, t, front, rear }) => (front || rear ? 0 : -0.16 * Math.sin(Math.PI * Math.min(1, Math.max(0, (d - 1.55) / 2.1))) * Math.min(1, t * 3) * (t > 0.2 ? 1 : 0.4)),
  },
);
LMP.cab.belt = [[1.35, 0.46], [2.2, 0.56], [3.2, 0.5], [4.5, 0.22]];
LMP.cab.top = [[2.25, 0.36], [2.6, 0.39], [2.95, 0.36]];
export const mhybrid: CarPlan = {
  shape: LMP, track: [1.68, 1.68], tire: [0.31, 0.34], rimScale: 0.74,
  wheel: { style: 'race', depth: 0.35, centerLock: true }, rim: { color: '#141517', metalness: 0.6, roughness: 0.3 },
  livery(p) {
    const [B, V, R, K] = ['#1c4fb0', '#5b2d91', '#d3262f', '#0c0d10'];
    p.sides((pen, up) => {
      const P = (pts: Pt[], c: string) => p.shape(pen, pts, c, up);
      P([[0, 0.05], [1.5, 0.05], [0.9, 0.42], [0, 0.32]], B);
      P([[1.5, 0.05], [2.0, 0.05], [1.2, 0.55], [0.9, 0.42]], V);
      P([[2.0, 0.05], [2.25, 0.05], [1.42, 0.62], [1.2, 0.55]], R);
      P([[3.0, 0.05], [3.4, 0.05], [4.4, 1.0], [3.9, 1.0]], B);
      P([[3.4, 0.05], [3.9, 0.05], [4.99, 0.9], [4.99, 1.0], [4.4, 1.0]], V);
      P([[4.05, 0.05], [4.99, 0.1], [4.99, 0.8]], R);
      P([[1.6, 0.05], [3.5, 0.05], [3.4, 0.14], [1.7, 0.14]], K);
    });
    p.on('top', (pen) => { const w = pen.h; for (const m of [0, 1]) { const Y = (v: number) => (m ? w - v : v); p.shape(pen, [[0, Y(0.95)], [1.4, Y(0.62)], [1.4, Y(0.5)], [0, Y(0.72)]], B); p.shape(pen, [[0, Y(0.72)], [1.4, Y(0.5)], [1.4, Y(0.42)], [0, Y(0.55)]], V); p.shape(pen, [[0, Y(0.55)], [1.4, Y(0.42)], [1.4, Y(0.37)], [0, Y(0.46)]], R); p.shape(pen, [[3.3, Y(0.1)], [4.99, Y(0.0)], [4.99, Y(0.42)]], B); } });
    p.on('front', (pen) => { for (const m of [0, 1]) { const X = (v: number) => (m ? pen.w - v : v); p.shape(pen, [[X(0), pen.h], [X(0), pen.h - 0.32], [X(0.42), pen.h - 0.2], [X(0.6), pen.h]], B); } });
    p.on('rear', (pen) => { for (const m of [0, 1]) { const X = (v: number) => (m ? pen.w - v : v); p.shape(pen, [[X(0), pen.h], [X(0), pen.h - 0.8], [X(0.24), pen.h - 0.66], [X(0.36), pen.h]], R); } });
    for (const f of ['left', 'right'] as const) p.on(f, ({ ctx, w, h }) => { const x = f === 'left' ? 2.3 : w - 2.3; ctx.fillStyle = '#f4f3ee'; ctx.fillRect(x - 0.26, h - 0.56, 0.52, 0.36); p.text(ctx, '25', x, h - 0.38, 0.28, '#111215'); });
    p.on('top', ({ ctx, h }) => { ctx.save(); ctx.translate(0.72, h / 2); ctx.rotate(-Math.PI / 2); p.text(ctx, '25', 0, 0, 0.3, '#111215'); ctx.restore(); });
  },
  detail(c) {
    // Ulkan ikki panjara konturi
    kidney(c, rounded([[0.04, 0.16], [0.4, 0.16], [0.5, 0.26], [0.46, 0.44], [0.3, 0.48], [0.04, 0.48]], [0.04, 0.06, 0.05, 0.06, 0.05, 0.04]), { frame: { color: '#e9edf2', metal: 0.2, rough: 0.2 }, r: 0.012, slats: 0.06, angle: 0, slatLook: C.black, depth: 0.12 });
    lamp(c, rounded([[0.6, 0.38], [0.84, 0.36], [0.98, 0.54], [0.9, 0.6], [0.62, 0.48]], 0.03), [0, 1, 2].map((i) => ({ type: 'tube' as const, path: [[0.66 + i * 0.09, 0.39 + i * 0.01], [0.7 + i * 0.09, 0.47 + i * 0.035]] as Pt[], w: 0.011 })), { floor: C.gloss });
    for (const k of [0, 0.09, 0.18]) { const r = c.cutDeck(rounded([[0.62, 0.86 + k], [0.86, 0.86 + k], [0.86, 0.91 + k], [0.62, 0.91 + k]], 0.012)); c.recess(r, [0, -1, 0.3], 0.05, C.hole, C.black); }
    dress(c, { pillar: 2.62, race: true, trim: C.gloss, plate: null, noBoot: true, badge: 0.62, handle: 0.5, mirror: { kind: 'carbon' }, quarter: 0.2, doorAt: 1.62 });
    intake(c, c.side(rounded([[1.62, 0.2], [2.0, 0.24], [1.9, 0.5], [1.66, 0.54]], 0.04)), { depth: 0.14 });
    tailLamp(c, c.back(rounded([[0.6, 0.46], [0.82, 0.46], [0.86, 0.7], [0.78, 0.72]], 0.02)), [{ type: 'tube', path: c.back([[0.7, 0.49], [0.81, 0.69]]), w: 0.012 }]);
    intake(c, c.back(rounded([[-0.02, 0.2], [0.55, 0.2], [0.6, 0.54], [-0.02, 0.56]], [0, 0.04, 0.05, 0])), { depth: 0.14, slats: 0.09, dir: [0, 0, -1] });
    // Tomdagi havo olgich va orqaga cho'zilgan suzgich
    const z = (d: number) => c.z0 + d;
    c.solo.loft('paint:off', Array.from({ length: 14 }, (_, i): V3[] => { const t = i / 13, d = 2.55 + t * 1.5, y = c.roofAt(0, Math.min(d, 2.95)) - 0.03 - Math.max(0, d - 2.95) * 0.2, w = 0.15 * (1 - 0.75 * t), h = 0.13 * (1 - 0.6 * t); return [[-w, y, z(d)], [-w * 0.75, y + h, z(d)], [w * 0.75, y + h, z(d)], [w, y, z(d)]]; }), {}, 35);
    c.solo.box('plain', [0, c.roofAt(0, 2.55) + 0.045, z(2.549)], [0.21, 0.075, 0.004], C.hole);
    const fin: V3[] = [[0, 1.2, z(3.0)], [0, 1.24, z(3.5)], [0, 1.22, z(4.55)], [0, 1.08, z(4.72)], [0, 0.72, z(4.72)], [0, 0.72, z(3.9)], [0, 0.95, z(3.0)]];
    c.solo.loft('paint:off', [fin.map((p) => add(p, [-0.008, 0, 0])), fin.map((p) => add(p, [0.008, 0, 0]))], {}, 20);
  },
  kit(b, h) { frontKit(b, h, 'a'); sillKit(b, h, 'a'); diffuserKit(b, h, 'c'); },
  wing: (b, h) => wing(b, { y: 1.05, z: 2.13, span: 1.84, chord: 0.3, mount: 'post', footX: 0.36, footY: h.top.soft(0.36, 2.1, 2), footZ: 2.1, plate: 0.34, flap: true }),
};

const X6 = base(
  { L: 4.88, W: 0.95, H: 1.88, f: 0.86, wb: 2.93, r: 0.42, nose: 1.1, hood: 1.27, cowl: 1.35, belt: 1.31, boot: 1.42, cab: [1.42, 2.1, 3.2, 4.68], bottom: 0.46, flares: [{ out: 0.02, ring: 0.2 }, { out: 0.02, ring: 0.2 }], gap: 0.07 },
  { front: [[0.46, 0.09], [0.56, 0.02], [0.7, 0], [0.86, 0.005], [1.02, 0.02], [1.1, 0.06]], rear: [[0.5, 0.1], [0.66, 0.02], [0.8, 0], [0.98, 0.02], [1.2, 0.05], [1.42, 0.02]] },
);
const GREEN = { color: '#6fe01d', metal: 0.1, rough: 0.35 };
export const x6: CarPlan = {
  shape: X6, track: [1.74, 1.76], tire: [0.31, 0.31], rimScale: 0.6,
  wheel: { style: 'six', depth: 0.35 }, rim: { color: '#6fe01d', metalness: 0.3, roughness: 0.35 },
  livery(p) {
    const B = '#1450a8', G = '#6fe01d';
    p.sides((pen, up) => {
      p.shape(pen, [[0, 0], [4.88, 0], [4.88, 0.95], [3.4, 0.8], [2.2, 0.95], [1.2, 0.8], [0, 1.1]], B, up);
      p.shape(pen, [[0, 1.1], [1.2, 0.8], [2.2, 0.95], [3.4, 0.8], [4.88, 0.95], [4.88, 1.0], [3.4, 0.86], [2.2, 1.0], [1.2, 0.86], [0, 1.16]], G, up);
      p.shape(pen, [[4.0, 1.9], [4.4, 0.95], [4.88, 1.0], [4.88, 1.9]], B, up);
    });
    for (const f of ['front', 'rear'] as const) p.on(f, (pen) => p.shape(pen, [[0, pen.h - 0.9], [pen.w, pen.h - 0.9], [pen.w, pen.h], [0, pen.h]], B));
    p.on('top', (pen) => { const m = pen.h / 2; p.shape(pen, [[0, m - 0.3], [1.4, m - 0.42], [1.4, m + 0.42], [0, m + 0.3]], B); p.shape(pen, [[0, m - 0.33], [1.4, m - 0.46], [1.4, m - 0.42], [0, m - 0.3]], G); p.shape(pen, [[0, m + 0.33], [1.4, m + 0.46], [1.4, m + 0.42], [0, m + 0.3]], G); });
    for (const f of ['left', 'right'] as const) p.on(f, ({ ctx, w, h }) => p.text(ctx, '70', f === 'left' ? 2.2 : w - 2.2, h - 0.95, 0.46, G, '#0b0c0d'));
  },
  detail(c) {
    kidney(c, rounded([[0.03, 0.85], [0.24, 0.855], [0.29, 0.94], [0.26, 1.04], [0.03, 1.05]], [0.02, 0.05, 0.04, 0.04, 0.02]), { frame: GREEN, r: 0.012, slats: 0.03, slatLook: C.black });
    led(c, [0.4, 0.92], [0.91, 1.04], 'rings');
    intake(c, rounded([[-0.02, 0.58], [0.6, 0.58], [0.66, 0.7], [0.58, 0.76], [-0.02, 0.77]], [0, 0.03, 0.04, 0.03, 0]), { depth: 0.12, mesh: 0.036 });
    dress(c, { pillar: 2.5, four: true, race: true, trim: C.black, mirror: { kind: 'plain', look: GREEN }, plate: null, badge: 1.26, quarter: 0.2, handle: 1.16 });
    tails(c, [0.4, 1.0], [1.08, 1.26], 'L');
    const z = (d: number) => c.z0 + d, s = c.solo;
    for (const x of [-0.5, 0.5]) exhaust(s, [x, 0.52, z(4.9)], [0, 0, 1], 0.045);
    // Himoya trubasi va qo'shimcha chiroqlar
    s.tube('plain', [[-0.8, 0.56, z(0.32)], [-0.72, 0.58, z(-0.08)], [0.72, 0.58, z(-0.08)], [0.8, 0.56, z(0.32)]], 0.034, C.black, 12);
    s.tube('plain', [[-0.5, 0.58, z(-0.08)], [-0.46, 1.0, z(-0.1)], [-0.36, 1.08, z(-0.08)], [0.36, 1.08, z(-0.08)], [0.46, 1.0, z(-0.1)], [0.5, 0.58, z(-0.08)]], 0.03, C.black, 12);
    s.box('plain', [0, 0.46, z(0.02)], [1.1, 0.012, 0.3], C.alu);
    const spot = (x: number, y: number, d: number, r: number) => { s.lathe('plain', [x, y, z(d)], [0, 0, -1], [[0.02, -0.09], [r * 0.8, -0.06], [r, 0], [r, 0.02], [r * 0.93, 0.022]], C.black, 26); s.lathe('head', [x, y, z(d)], [0, 0, -1], [[r * 0.93, 0.012], [0.001, 0.024]], {}, 22); };
    for (const x of [-0.24, 0.24]) spot(x, 0.7, -0.1, 0.085);
    const ry = c.roofAt(0, 2.25);
    s.tube('plain', [[-0.6, ry - 0.06, z(2.24)], [-0.58, ry + 0.03, z(2.24)], [0.58, ry + 0.03, z(2.24)], [0.6, ry - 0.06, z(2.24)]], 0.018, C.black, 10);
    for (const x of [-0.45, -0.15, 0.15, 0.45]) spot(x, ry + 0.13, 2.22, 0.1);
    // Tom bagaji va snorkel (o'ng old ustun yonida)
    for (const m of [-1, 1]) s.tube('plain', [[m * 0.56, ry - 0.05, z(2.3)], [m * 0.56, ry + 0.05, z(2.36)], [m * 0.54, ry + 0.05, z(3.1)], [m * 0.54, ry - 0.06, z(3.18)]], 0.016, C.black, 8);
    const A = c.glassAt(1.95, 1.45).p, T = c.glassAt(2.2, 1.68).p;
    s.tube('plain', [[0.93, 1.16, z(1.15)], [0.965, 1.24, z(1.3)], [0.95, 1.33, z(1.55)], [A[0] + 0.08, 1.45, A[2]], [T[0] + 0.09, 1.7, T[2]], [T[0] + 0.08, 1.94, T[2] + 0.03]], 0.036, C.black, 12);
    s.box('plain', [T[0] + 0.08, 1.99, T[2]], [0.1, 0.13, 0.12], C.black);
    // Loyqaytargich va pastki himoya
    for (const m of [-1, 1]) for (const d of [1.36, 4.32]) s.box('plain', [m * 0.86, 0.36, z(d)], [0.26, 0.3, 0.012], C.rubber);
    for (const m of [-1, 1]) s.tube('plain', [[m * 0.93, 0.44, z(1.42)], [m * 1.0, 0.43, z(1.5)], [m * 1.0, 0.43, z(3.2)], [m * 0.93, 0.44, z(3.28)]], 0.03, C.black, 10);
    // Osma: ko'priklar va prujinalar
    for (const d of c.s.axles) { s.tube('plain', [[-0.75, 0.42, z(d)], [0.75, 0.42, z(d)]], 0.05, C.black, 10); for (const m of [-1, 1]) s.tube('plain', Array.from({ length: 50 }, (_, i): V3 => [m * 0.58 + Math.cos(i * 0.75) * 0.055, lerp(0.46, 0.85, i / 49), z(d) + Math.sin(i * 0.75) * 0.055]), 0.008, GREEN, 6); }
  },
  kit(b, h) { archKit(b, h, 'b'); },
};
void rearKit;
