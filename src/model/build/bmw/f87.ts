/** F87/G87: M2 oq widebody, M2 turbo loyihasi, M2 G87 binafsha. */
import type { CarPlan } from '../assemble';
import type { CarBody } from '../car';
import { rounded, type Pt } from '../cut';
import { C, intake, kidney, lamp } from '../details';
import type { V3 } from '../mesh';
import { archKit, diffuserKit, frontKit, rearKit, sillKit, spoilerKit } from '../../kit';
import { base, dress, led, rearEnd, tails } from './common';

const F87 = base({ L: 4.47, W: 0.9, H: 1.41, f: 0.82, wb: 2.69, r: 0.335, nose: 0.76, hood: 0.92, cowl: 1.0, belt: 0.97, boot: 1.07, cab: [1.4, 1.98, 3.2, 3.8], look: 'muscle' });
const G87 = base({ L: 4.58, W: 0.92, H: 1.4, f: 0.83, wb: 2.75, r: 0.345, nose: 0.77, hood: 0.92, cowl: 1.0, belt: 0.965, boot: 1.07, cab: [1.44, 2.0, 3.28, 3.86], look: 'square' });

const small = (c: CarBody, o: Parameters<typeof kidney>[2] = {}) =>
  kidney(c, rounded([[0.026, 0.535], [0.2, 0.53], [0.255, 0.59], [0.26, 0.69], [0.22, 0.715], [0.026, 0.72]], [0.015, 0.04, 0.03, 0.03, 0.02, 0.015]), { double: true, slats: 0.034, frame: C.gloss, slatLook: C.black, r: 0.01, ...o });

export const m2f87: CarPlan = {
  shape: { ...F87, flares: [{ out: 0.065, ring: 0.32 }, { out: 0.09, ring: 0.36 }] }, track: [1.68, 1.72], tire: [0.265, 0.3], rimScale: 0.74,
  wheel: { style: 'y', depth: 0.6 }, rim: { color: '#131416', metalness: 0.6, roughness: 0.28 },
  detail(c) {
    small(c);
    led(c, [0.35, 0.88], [0.585, 0.71], 'hex');
    intake(c, rounded([[-0.02, 0.21], [0.4, 0.21], [0.46, 0.32], [0.4, 0.42], [-0.02, 0.42]], [0, 0.03, 0.04, 0.03, 0]), { depth: 0.12, mesh: 0.032 });
    intake(c, rounded([[0.54, 0.21], [0.8, 0.22], [0.88, 0.42], [0.8, 0.5], [0.6, 0.42]], 0.035), { depth: 0.1, slats: 0.1, slatAngle: 70 });
    dress(c, { pillar: 2.72, trim: C.gloss, mirror: { kind: 'plain', look: C.gloss } });
    // Eshikdan orqa arkaga egri qora havo yo'lagi
    intake(c, c.side(rounded([[2.5, 0.34], [2.86, 0.3], [2.98, 0.44], [3.02, 0.62], [2.96, 0.78], [2.88, 0.62], [2.76, 0.46]], [0.02, 0.03, 0.04, 0.04, 0.02, 0.05, 0.05])), { depth: 0.06, wall: C.gloss });
    tails(c, [0.36, 0.98], [0.76, 0.92], 'L');
    rearEnd(c, [0.32, 0.43], 0.3, 0.044);
  },
  kit(b, h) { frontKit(b, h, 'b'); sillKit(b, h, 'b'); diffuserKit(b, h, 'b'); },
  wing: (b, h) => spoilerKit(b, h, 'duck'),
};

/** Old oynadagi yozuv lentasi: harflar chiziqlardan */
const LETTERS: Record<string, Pt[][]> = {
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]], U: [[[0, 1], [0, 0.15], [0.2, 0], [0.8, 0], [1, 0.15], [1, 1]]], R: [[[0, 0], [0, 1], [0.8, 1], [1, 0.8], [1, 0.6], [0.8, 0.45], [0, 0.45]], [[0.5, 0.45], [1, 0]]],
  B: [[[0, 0], [0, 1], [0.8, 1], [1, 0.8], [0.8, 0.52], [0, 0.52]], [[0.8, 0.52], [1, 0.25], [0.8, 0], [0, 0]]], O: [[[0.2, 0], [0, 0.2], [0, 0.8], [0.2, 1], [0.8, 1], [1, 0.8], [1, 0.2], [0.8, 0], [0.2, 0]]],
};
function banner(c: CarBody, text: string) {
  const on = (k: number, r: number): { p: V3; n: V3 } => { const s = k < 0 ? -1 : 1; const { p, n } = c.cabAt(Math.abs(k), r); return { p: [p[0] * s, p[1], p[2]], n: [n[0] * s, n[1], n[2]] }; };
  c.solo.grid('plain', [0.8, 0.88, 0.955].map((r) => Array.from({ length: 41 }, (_, i): V3 => { const { p, n } = on(0.84 * (i / 20 - 1), r); return [p[0] + n[0] * 0.003, p[1] + n[1] * 0.003, p[2] + n[2] * 0.003]; })), C.gloss);
  const w = 0.075, step = 0.115;
  [...text].forEach((ch, i) => { const x0 = (i - text.length / 2) * step + 0.02; for (const line of LETTERS[ch] ?? []) c.ribbon(line.map(([x, y]): Pt => [-(x0 + x * w), 0.825 + y * 0.1]), 0.011, { color: '#e9e6dc', metal: 0, rough: 0.5 }, { on, lift: 0.006, b: c.solo }); });
}

export const m2turbo: CarPlan = {
  shape: { ...F87, flares: [{ out: 0.03, ring: 0.28 }, { out: 0.045, ring: 0.3 }] }, track: [1.76, 1.78], tire: [0.275, 0.31], rimScale: 0.72, camber: -6,
  wheel: { style: 'dish', depth: 0.95 }, rim: { color: '#c6c9cc', metalness: 1, roughness: 0.16 },
  detail(c) {
    small(c);
    led(c, [0.35, 0.88], [0.585, 0.71], 'hex');
    // Yirik interkuler
    const poly = rounded([[-0.02, 0.2], [0.62, 0.2], [0.68, 0.3], [0.6, 0.45], [-0.02, 0.46]], [0, 0.03, 0.04, 0.03, 0]);
    intake(c, poly, { depth: 0.11 });
    const z = c.at(0, 0.32).p[2] + 0.06;
    for (let i = 0; i < 9; i++) c.solo.box('plain', [0, 0.215 + i * 0.027, z + 0.02], [1.0, 0.017, 0.05], { color: '#b9bdc1', metal: 0.9, rough: 0.4 });
    for (const s of [-1, 1]) c.solo.box('plain', [s * 0.53, 0.32, z + 0.03], [0.07, 0.25, 0.06], C.alu);
    intake(c, rounded([[0.72, 0.24], [0.88, 0.26], [0.92, 0.44], [0.76, 0.42]], 0.025), { depth: 0.06 });
    dress(c, { pillar: 2.72, trim: C.gloss });
    tails(c, [0.36, 0.98], [0.76, 0.92], 'L');
    rearEnd(c, [0.4], 0.3, 0.062, { look: C.steel });
    banner(c, 'TURBO');
    // Kapotdan chiqqan turbina, truba va filtr
    const hole = c.cutDeck(rounded([[0.12, 0.62], [0.56, 0.62], [0.56, 1.12], [0.12, 1.12]], 0.05));
    c.recess(hole, [0, -1, 0], 0.12, C.hole, C.black);
    const s = c.solo, y = c.deckAt(0.3, 0.86), Z = c.z0;
    s.lathe('plain', [0.34, y + 0.045, Z + 0.86], [0, 0.35, -1], [[0.045, 0.1], [0.075, 0.095], [0.078, 0.07], [0.055, 0.05], [0.06, 0.035], [0.11, 0.03], [0.128, 0], [0.11, -0.035], [0.05, -0.045], [0.05, -0.09], [0.1, -0.1], [0.105, -0.14], [0.07, -0.17]], C.alu, 32);
    s.lathe('plain', [0.34, y + 0.045, Z + 0.86], [0, 0.35, -1], [[0.072, 0.09], [0.02, 0.05], [0.001, 0.075]], C.steel, 12);
    s.tube('plain', [[0.34, y + 0.17, Z + 0.86], [0.1, y + 0.17, Z + 0.83], [-0.12, y + 0.11, Z + 0.78], [-0.24, y + 0.0, Z + 0.72], [-0.28, y - 0.12, Z + 0.68]], 0.042, { color: '#c9cdd1', metal: 1, rough: 0.14 }, 14);
    s.tube('plain', [[0.4, y - 0.02, Z + 0.98], [0.47, y + 0.09, Z + 1.0], [0.52, y + 0.16, Z + 1.06]], 0.046, { color: '#6a5a4c', metal: 0.9, rough: 0.35 }, 14, { open: true });
    const w = c.cutDeck(rounded([[0.2, 0.6], [0.36, 0.6], [0.36, 0.615], [0.2, 0.615]], 0.004)); void w;
  },
  kit(b, h) { archKit(b, h, 'b'); frontKit(b, h, 'a'); sillKit(b, h, 'a'); diffuserKit(b, h, 'b'); },
  wing: (b, h) => spoilerKit(b, h, 'duck'),
};

export const m2g87: CarPlan = {
  shape: { ...G87, flares: [{ out: 0.075, ring: 0.31, box: 0.35 }, { out: 0.09, ring: 0.33, box: 0.35 }] }, track: [1.74, 1.77], tire: [0.285, 0.31], rimScale: 0.75,
  wheel: { style: 'mesh', depth: 0.85 }, rim: { color: '#141517', metalness: 0.6, roughness: 0.3 },
  detail(c) {
    // Kvadrat panjara ichida X to'siq
    const k: Pt[] = rounded([[0.026, 0.47], [0.26, 0.47], [0.29, 0.52], [0.285, 0.69], [0.25, 0.72], [0.026, 0.725]], 0.018);
    kidney(c, k, { frame: C.gloss, r: 0.011, slats: 0.13, angle: 45, slatLook: C.gloss });
    c.bars(k, { gap: 0.13, angle: 135, thick: 0.012, deep: 0.02, inset: 0.012, look: C.gloss });
    // Bitta halqali ingichka fara
    lamp(c, rounded([[0.4, 0.61], [0.8, 0.6], [0.88, 0.65], [0.86, 0.7], [0.42, 0.715]], 0.022), [{ type: 'beam', u: 0.6, y: 0.657, r: 0.034, inset: 0.034 }, { type: 'ring', u: 0.6, y: 0.657, r: 0.04, inset: 0.022 }, { type: 'tube', path: [[0.68, 0.66], [0.84, 0.665]], w: 0.004, inset: 0.02 }], { floor: C.hole });
    intake(c, rounded([[-0.02, 0.21], [0.34, 0.21], [0.36, 0.39], [-0.02, 0.39]], [0, 0.02, 0.02, 0]), { depth: 0.12, slats: 0.06, slatAngle: 0 });
    intake(c, rounded([[0.46, 0.21], [0.86, 0.21], [0.88, 0.45], [0.5, 0.45]], 0.02), { depth: 0.11, slats: 0.13, slatAngle: 90 });
    dress(c, { pillar: 2.8, kink: 0.2, quarter: 0.18, trim: C.gloss, roof: 'carbon', mirror: { kind: 'plain', look: C.gloss } });
    // Orqa arka oldida vertikal qora teshik
    intake(c, c.side(rounded([[2.86, 0.32], [2.97, 0.32], [3.04, 0.56], [3.08, 0.8], [2.98, 0.8], [2.9, 0.58]], 0.02)), { depth: 0.08 });
    tails(c, [0.38, 0.98], [0.76, 0.9], 'bars');
    rearEnd(c, [0.12, 0.23], 0.31, 0.046, { w: 0.68 });
  },
  kit(b, h) { frontKit(b, h, 'b'); sillKit(b, h, 'c'); diffuserKit(b, h, 'b'); rearKit(b, h, 'a'); },
  wing: (b, h) => spoilerKit(b, h, 'lip'),
};
