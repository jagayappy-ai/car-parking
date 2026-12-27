/** M4 F82, M6 F13 va M3 E92. */
import type { CarPlan } from '../assemble';
import type { CarBody } from '../car';
import { rounded } from '../cut';
import { C, intake, kidney } from '../details';
import { add } from '../mesh';
import { diffuserKit, frontKit, rearKit, sillKit, spoilerKit, wing } from '../../kit';
import { base, dress, led, rearEnd, tails } from './common';

const F82 = base({ L: 4.67, W: 0.905, H: 1.38, f: 0.84, wb: 2.81, r: 0.342, nose: 0.75, hood: 0.905, cowl: 0.985, belt: 0.95, boot: 1.05, cab: [1.5, 2.12, 3.26, 3.92], look: 'muscle' });
const F13 = base({ L: 4.9, W: 0.925, H: 1.37, f: 0.92, wb: 2.85, r: 0.35, nose: 0.75, hood: 0.905, cowl: 0.985, belt: 0.95, boot: 1.04, cab: [1.66, 2.36, 3.34, 4.24], look: 'soft', flares: [{ out: 0.09, ring: 0.42 }, { out: 0.11, ring: 0.46 }] });
const E92 = base({ L: 4.62, W: 0.875, H: 1.42, f: 0.83, wb: 2.76, r: 0.336, nose: 0.74, hood: 0.9, cowl: 0.985, belt: 0.955, boot: 1.055, cab: [1.46, 2.02, 3.2, 3.86], look: 'soft' },
  { bumps: [{ x: 0, w: 0.27, d0: 0.4, d1: 1.7, h: 0.036, sharp: 0.62 }] });

const grille = (c: CarBody, y0: number, y1: number, w: number, o: Parameters<typeof kidney>[2] = {}) =>
  kidney(c, rounded([[0.026, y0 + 0.01], [w * 0.8, y0], [w, y0 + (y1 - y0) * 0.4], [w * 0.97, y1 - 0.02], [w * 0.86, y1], [0.026, y1]], [0.015, 0.05, 0.04, 0.02, 0.02, 0.015]), { double: true, slats: 0.034, frame: C.gloss, slatLook: C.black, ...o });

export const m4f82: CarPlan = {
  shape: { ...F82, flares: [{ out: 0.05, ring: 0.32 }, { out: 0.07, ring: 0.35 }] }, track: [1.67, 1.7], tire: [0.265, 0.29], rimScale: 0.75,
  wheel: { style: 'multi', depth: 0.5 }, rim: { color: '#b8903e', metalness: 0.9, roughness: 0.26 },
  detail(c) {
    grille(c, 0.52, 0.71, 0.27);
    led(c, [0.36, 0.92], [0.575, 0.7], 'hex');
    intake(c, rounded([[-0.02, 0.21], [0.38, 0.21], [0.46, 0.4], [0.4, 0.44], [-0.02, 0.44]], [0, 0.03, 0.03, 0.03, 0]), { depth: 0.12, mesh: 0.032 });
    intake(c, rounded([[0.48, 0.21], [0.82, 0.22], [0.9, 0.42], [0.8, 0.49], [0.56, 0.42]], 0.03), { depth: 0.1, mesh: 0.032 });
    intake(c, c.side(rounded([[1.32, 0.62], [1.5, 0.63], [1.52, 0.68], [1.34, 0.72]], 0.012)), { depth: 0.04, frame: C.gloss });
    dress(c, { pillar: 2.8, trim: C.gloss, roof: 'carbon', mirror: { kind: 'carbon' } });
    tails(c, [0.34, 1.0], [0.75, 0.9], 'L');
    rearEnd(c, [0.33, 0.44], 0.3, 0.044);
  },
  kit(b, h) { frontKit(b, h, 'a'); sillKit(b, h, 'a'); diffuserKit(b, h, 'b'); rearKit(b, h, 'a'); },
  wing: (b, h) => spoilerKit(b, h, 'gt'),
};

export const m6f13: CarPlan = {
  shape: F13, track: [1.78, 1.8], tire: [0.29, 0.325], rimScale: 0.74,
  wheel: { style: 'dish', depth: 0.85 }, rim: { color: '#1a1b1e', metalness: 0.95, roughness: 0.1 },
  detail(c) {
    grille(c, 0.49, 0.7, 0.3, { angle: 90, double: false, slats: 0.024, r: 0.012 });
    led(c, [0.4, 0.94], [0.575, 0.685], 'rings');
    intake(c, rounded([[-0.02, 0.2], [0.44, 0.2], [0.52, 0.3], [0.46, 0.42], [-0.02, 0.42]], [0, 0.04, 0.05, 0.04, 0]), { depth: 0.13, mesh: 0.034 });
    intake(c, rounded([[0.58, 0.2], [0.86, 0.21], [0.94, 0.42], [0.86, 0.47], [0.62, 0.42]], 0.04), { depth: 0.09, mesh: 0.034 });
    // Bamperda ikkitadan dumaloq chiroq
    for (const u of [0.68, 0.8]) { const { p, n } = c.at(u, 0.325); const q = add(p, n, -0.02); c.b.lathe('plain', q, n, [[0.05, -0.03], [0.05, 0.012], [0.043, 0.016], [0.04, 0]], C.chrome, 26); c.b.lathe('head', q, n, [[0.041, 0.002], [0.02, 0.009], [0.001, 0.01]], {}, 22); }
    intake(c, c.side(rounded([[1.42, 0.6], [1.58, 0.6], [1.61, 0.7], [1.44, 0.72]], 0.015)), { depth: 0.04, frame: C.gloss });
    dress(c, { pillar: 3.02, kink: 0.02, trim: C.gloss, mirror: { kind: 'plain', look: C.gloss } });
    tails(c, [0.36, 1.04], [0.75, 0.885], 'L');
    rearEnd(c, [0.44, 0.56], 0.3, 0.05, { look: C.steel });
  },
  kit(b, h) { frontKit(b, h, 'a'); sillKit(b, h, 'b'); diffuserKit(b, h, 'c'); },
  wing: (b, h) => spoilerKit(b, h, 'duck'),
};

export const m3e92: CarPlan = {
  shape: { ...E92, flares: [{ out: 0.045, ring: 0.32 }, { out: 0.06, ring: 0.35 }] }, track: [1.61, 1.62], tire: [0.255, 0.28], rimScale: 0.74,
  wheel: { style: 'ten', depth: 0.5 }, rim: { color: '#3b3d41', metalness: 0.8, roughness: 0.3 },
  detail(c) {
    grille(c, 0.535, 0.7, 0.245, { angle: 90, double: false, slats: 0.02, r: 0.01 });
    led(c, [0.33, 0.9], [0.575, 0.705], 'rings', { rise: 0.25 });
    intake(c, rounded([[-0.02, 0.21], [0.36, 0.21], [0.42, 0.33], [0.36, 0.41], [-0.02, 0.41]], [0, 0.04, 0.05, 0.04, 0]), { depth: 0.12, mesh: 0.032 });
    intake(c, rounded([[0.48, 0.22], [0.78, 0.23], [0.82, 0.38], [0.7, 0.43], [0.52, 0.38]], 0.04), { depth: 0.1, mesh: 0.032 });
    for (const s of [1]) for (const x of [0.13]) { const r = c.cutDeck(rounded([[x * s, 1.0], [x + 0.12, 1.04], [x + 0.12, 1.12], [x, 1.08]], 0.01)); c.recess(r, [0, -1, 0.4], 0.04, C.hole, C.black); }
    intake(c, c.side(rounded([[1.28, 0.64], [1.46, 0.65], [1.48, 0.7], [1.3, 0.73]], 0.012)), { depth: 0.04, frame: C.chrome, frameR: 0.004 });
    dress(c, { pillar: 2.76, kink: 0.16, trim: C.gloss, roof: 'carbon' });
    tails(c, [0.36, 0.98], [0.75, 0.91], 'L');
    rearEnd(c, [0.08, 0.19], 0.29, 0.042, { w: 0.42 });
  },
  kit(b, h) { frontKit(b, h, 'b'); sillKit(b, h, 'a'); diffuserKit(b, h, 'a'); },
  wing: (b, h) => wing(b, { y: 1.42, z: 1.98, span: 1.62, chord: 0.21, mount: 'post', footX: 0.42, footY: h.top.soft(0.42, 1.98, 2), footZ: 1.98, plate: 0.09 }),
};
