/** F92 oilasi: M8 widebody (ko'k), M8 Competition (kumush), M8 GTE (qizil va qora). */
import type { CarPlan } from '../assemble';
import type { CarBody } from '../car';
import { rounded } from '../cut';
import { C, exhaust, intake, kidney } from '../details';
import type { FactoryLivery } from '../../livery';
import { archKit, diffuserKit, frontKit, rearKit, sillKit, spoilerKit, wing } from '../../kit';
import { base, dress, led, rearEnd, tails } from './common';

const F92 = base({ L: 4.87, W: 0.935, H: 1.36, f: 0.89, wb: 2.83, r: 0.352, nose: 0.72, hood: 0.88, cowl: 0.965, belt: 0.935, boot: 1.03, cab: [1.58, 2.28, 3.3, 4.2], look: 'soft', flares: [{ out: 0.035, ring: 0.3 }, { out: 0.06, ring: 0.36 }] });
const GTE = base({ L: 4.98, W: 0.94, H: 1.21, f: 0.94, wb: 2.88, r: 0.345, nose: 0.62, hood: 0.8, cowl: 0.865, belt: 0.835, boot: 0.92, cab: [1.78, 2.44, 3.36, 4.3], bottom: 0.085, flares: [{ out: 0.105, ring: 0.3, box: 0.5 }, { out: 0.115, ring: 0.32, box: 0.5 }] });

/** Keng, oltiburchakka yaqin panjara */
const wide = (c: CarBody, y0: number, y1: number, w: number, o: Parameters<typeof kidney>[2] = {}, x0 = 0.022) =>
  kidney(c, rounded([[x0, y0 + 0.02], [x0 + 0.05, y0], [w * 0.78, y0 + 0.01], [w, y0 + (y1 - y0) * 0.6], [w * 0.93, y1], [x0, y1]], [0.015, 0.03, 0.04, 0.03, 0.03, 0.015]), { slats: 0.026, frame: C.gloss, slatLook: C.black, r: 0.009, ...o });

export const m8wb: CarPlan = {
  shape: { ...F92, flares: [{ out: 0.075, ring: 0.36 }, { out: 0.09, ring: 0.38 }] }, track: [1.74, 1.76], tire: [0.285, 0.32], rimScale: 0.75,
  wheel: { style: 'multi', depth: 0.85 }, rim: { color: '#121315', metalness: 0.7, roughness: 0.24 },
  detail(c) {
    wide(c, 0.43, 0.68, 0.33);
    led(c, [0.42, 0.95], [0.585, 0.68], 'hook');
    for (const [y, k] of [[0.22, 0], [0.3, 0.03], [0.38, 0.06]]) intake(c, rounded([[0.46 + k, y], [0.82, y], [0.86, y + 0.055], [0.5 + k, y + 0.055]], 0.016), { depth: 0.08, wall: C.gloss });
    intake(c, rounded([[-0.02, 0.2], [0.34, 0.2], [0.38, 0.33], [-0.02, 0.33]], [0, 0.03, 0.03, 0]), { depth: 0.09, mesh: 0.03 });
    intake(c, c.side(rounded([[1.38, 0.5], [1.52, 0.48], [1.56, 0.7], [1.42, 0.72]], 0.02)), { depth: 0.05, frame: C.gloss });
    dress(c, { pillar: 2.98, kink: 0, quarter: 0.08, trim: C.gloss, roof: 'carbon', mirror: { kind: 'carbon' } });
    tails(c, [0.36, 1.02], [0.74, 0.88], 'L');
    rearEnd(c, [0.44, 0.56], 0.3, 0.046, { look: C.steel });
  },
  kit(b, h) { frontKit(b, h, 'b'); sillKit(b, h, 'c'); diffuserKit(b, h, 'c'); rearKit(b, h, 'a'); },
  wing: (b, h) => wing(b, { y: 1.42, z: 2.12, span: 1.84, chord: 0.29, mount: 'post', footX: 0.45, footY: h.top.soft(0.45, 2.06, 2), footZ: 2.06, plate: 0.13 }),
};

export const m8comp: CarPlan = {
  shape: F92, track: [1.7, 1.72], tire: [0.275, 0.3], rimScale: 0.75,
  wheel: { style: 'star', depth: 0.4 }, rim: { color: '#141517', metalness: 0.7, roughness: 0.22 },
  detail(c) {
    wide(c, 0.44, 0.665, 0.32, { double: true, slats: 0.034 });
    led(c, [0.41, 0.94], [0.58, 0.675], 'line');
    intake(c, rounded([[0.44, 0.21], [0.82, 0.21], [0.88, 0.4], [0.76, 0.48], [0.5, 0.36]], 0.03), { depth: 0.09, slats: 0.09, slatAngle: 0 });
    intake(c, rounded([[-0.02, 0.21], [0.36, 0.21], [0.42, 0.36], [-0.02, 0.36]], [0, 0.03, 0.04, 0]), { depth: 0.09, mesh: 0.03 });
    intake(c, c.side(rounded([[1.38, 0.5], [1.5, 0.48], [1.54, 0.7], [1.42, 0.72]], 0.02)), { depth: 0.05, frame: C.gloss });
    dress(c, { pillar: 2.98, kink: 0, quarter: 0.08, trim: C.gloss, roof: 'carbon', mirror: { kind: 'plain', look: C.gloss } });
    tails(c, [0.36, 1.02], [0.74, 0.88], 'L');
    rearEnd(c, [0.44, 0.56], 0.3, 0.046);
  },
  kit(b, h) { archKit(b, h, 'b'); frontKit(b, h, 'a'); sillKit(b, h, 'a'); diffuserKit(b, h, 'a'); },
  wing: (b, h) => spoilerKit(b, h, 'lip'),
};

const teal: FactoryLivery = (p) => {
  const T = '#19a9a3';
  p.sides((pen, up) => {
    const P = (pts: [number, number][]) => p.shape(pen, pts, T, up);
    P([[0.05, 0.2], [0.55, 0.2], [0.55, 0.222], [0.05, 0.222]]);
    P([[0.5, 0.6], [1.0, 0.76], [1.75, 0.8], [3.1, 0.84], [3.1, 0.855], [1.75, 0.82], [1.0, 0.78], [0.5, 0.63]]);
    P([[1.4, 0.13], [3.3, 0.13], [3.55, 0.42], [3.52, 0.42], [3.28, 0.15], [1.4, 0.15]]);
    P([[4.3, 0.3], [4.98, 0.36], [4.98, 0.385], [4.3, 0.325]]);
    P([[3.1, 0.855], [4.2, 0.9], [4.98, 0.86], [4.98, 0.88], [4.2, 0.92], [3.1, 0.87]]);
  });
  p.on('top', (pen) => { for (const m of [0, 1]) { const Y = (v: number) => (m ? pen.h - v : v); p.shape(pen, [[0.05, Y(0.86)], [1.8, Y(0.5)], [1.8, Y(0.52)], [0.05, Y(0.9)]], T); p.shape(pen, [[2.4, Y(0.42)], [3.4, Y(0.46)], [3.4, Y(0.48)], [2.4, Y(0.44)]], T); } });
};

const gte = (black: boolean): CarPlan => ({
  shape: GTE, track: [1.76, 1.78], tire: [0.31, 0.33], rimScale: 0.76,
  wheel: { style: 'multi', depth: 0.45, centerLock: true },
  rim: black ? { color: '#8a5a2c', metalness: 0.85, roughness: 0.3 } : { color: '#c9ccd0', metalness: 0.95, roughness: 0.2 },
  livery: black ? teal : undefined,
  detail(c) {
    // Birlashgan panjara: o'rtada faqat ingichka to'siq
    wide(c, 0.3, 0.575, 0.38, { slats: 0.036, r: 0.011 }, 0.008);
    led(c, [0.46, 0.96], [0.49, 0.585], 'line');
    intake(c, rounded([[0.46, 0.15], [0.86, 0.15], [0.9, 0.33], [0.78, 0.42], [0.5, 0.36]], 0.03), { depth: 0.12, mesh: 0.036 });
    intake(c, rounded([[-0.02, 0.13], [0.4, 0.13], [0.42, 0.24], [-0.02, 0.25]], [0, 0.03, 0.03, 0]), { depth: 0.1, mesh: 0.036 });
    for (const k of [0, 0.12, 0.24]) { const r = c.cutDeck(rounded([[0.18, 0.62 + k], [0.5, 0.7 + k], [0.5, 0.76 + k], [0.18, 0.68 + k]], 0.012)); c.recess(r, [0, -1, 0.4], 0.05, C.hole, C.black); }
    intake(c, c.side(rounded([[1.4, 0.22], [1.6, 0.22], [1.7, 0.6], [1.5, 0.66]], 0.03)), { depth: 0.08, slats: 0.07, slatAngle: 0 });
    intake(c, c.side(rounded([[3.02, 0.3], [3.2, 0.32], [3.28, 0.6], [3.14, 0.62]], 0.02)), { depth: 0.08 });
    dress(c, { pillar: 3.0, race: true, plate: null, badge: 0.79, mirror: { kind: 'carbon' } });
    tails(c, [0.4, 1.02], [0.66, 0.78], 'L');
    rearEnd(c, [], 0.3, 0.05, { w: 0.76, seam: 0.58 });
    // Porogdagi yon glushitel
    const s = c.at(c.sd(2.55), 0.16).p;
    for (const k of [0, 0.12]) exhaust(c.b, [s[0] + 0.075, 0.155, s[2] + k], [1, 0, 0.35], 0.042, C.steel);
    if (black) c.solo.tube('plain', [[0, 1.2, c.z0 + 2.9], [0, 1.42, c.z0 + 3.02]], 0.004, C.black, 6);
    if (black) c.solo.box('plain', [0.22, 1.21, c.z0 + 3.0], [0.05, 0.05, 0.12], C.gloss);
  },
  kit(b, h) { frontKit(b, h, 'c'); rearKit(b, h, 'c'); sillKit(b, h, 'c'); diffuserKit(b, h, 'c'); },
  wing: (b, h) => wing(b, { y: 1.14, z: 2.3, span: 1.98, chord: 0.34, mount: 'swan', footX: 0.4, footY: h.top.soft(0.4, 2.1, 2), footZ: 2.1, plate: 0.2 }),
});
export const m8gte = gte(false);
export const m8gteblack = gte(true);
