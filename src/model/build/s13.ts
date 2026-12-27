/** Nissan 180SX S13: pona burun, yopiladigan faralar, katta orqa oyna (xetchbek). */
import type { CarPlan } from './assemble';
import { rounded } from './cut';
import { C, exhaust, intake, lamp, tailLamp } from './details';
import { diffuserKit, frontKit, sillKit, spoilerKit } from '../kit';
import { base, dress } from './bmw/common';

const S = base(
  { L: 4.52, W: 0.84, H: 1.29, f: 0.94, wb: 2.475, r: 0.303, nose: 0.63, hood: 0.8, cowl: 0.885, belt: 0.87, boot: 0.96, cab: [1.52, 2.14, 2.86, 4.1], roofW: 0.56, bottom: 0.17, flares: [{ out: 0.02, ring: 0.18 }, { out: 0.025, ring: 0.2 }] },
  { nose: { deep: 0.3, n: 4, m: 2 }, bumps: [{ x: 0, w: 0.5, d0: 0.5, d1: 1.7, h: 0.018, sharp: 0.7 }] },
);
export const s13: CarPlan = {
  shape: S, track: [1.5, 1.51], tire: [0.205, 0.225], rimScale: 0.72,
  wheel: { style: 'five', depth: 0.5 }, rim: { color: '#c4c8cc', metalness: 0.95, roughness: 0.24 },
  detail(c) {
    // Yopiq fara qopqoqlari
    c.deckLine([[0.36, 0.2], [0.68, 0.24], [0.685, 0.25], [0.67, 0.42], [0.66, 0.43], [0.36, 0.4], [0.355, 0.39], [0.355, 0.21]], 0.006, C.gap);
    lamp(c, rounded([[0.24, 0.525], [0.8, 0.53], [0.86, 0.6], [0.24, 0.595]], 0.015), [{ type: 'amber', u: 0.7, y: 0.562, r: 0.026 }, { type: 'beam', u: 0.42, y: 0.56, r: 0.026 }, { type: 'fill', path: [[0.5, 0.56], [0.62, 0.562]], w: 0.012, kind: 'plain', look: C.chrome }], { depth: 0.045 });
    intake(c, rounded([[-0.02, 0.24], [0.5, 0.24], [0.56, 0.38], [-0.02, 0.4]], [0, 0.03, 0.04, 0]), { depth: 0.12, slats: 0.05 });
    lamp(c, rounded([[0.62, 0.27], [0.76, 0.27], [0.77, 0.37], [0.63, 0.37]], 0.025), [{ type: 'beam', u: 0.695, y: 0.32, r: 0.036 }]);
    dress(c, { pillar: 2.72, trim: C.black, quarter: 0.1, noBadge: true, noBoot: true, plate: 0.6, handle: 0.76 });
    c.deckLine([[0, 0.12], [0.3, 0.13], [0.34, 0.16], [0.7, 0.5], [0.74, 1.0], [0.74, 1.55]], 0.006, C.gap);
    c.ribbon(c.side([[0.5, 0.47], [1.3, 0.47]]), 0.008, C.black);
    c.ribbon(c.side([[1.6, 0.47], [4.1, 0.47]]), 0.008, C.black);
    tailLamp(c, c.back(rounded([[0.32, 0.72], [0.92, 0.72], [0.96, 0.84], [0.32, 0.855]], 0.02)), [
      ...[0.76, 0.81].map((y) => ({ type: 'tube' as const, path: c.back([[0.36, y], [0.72, y]]), w: 0.014 })), { type: 'amber', u: c.ru(0.83), y: 0.785, r: 0.034, inset: 0.014 },
    ]);
    c.ribbon(c.back([[0, 0.66], [0.9, 0.66]]), 0.006, C.gap);
    exhaust(c.solo, [0.46, 0.27, c.z0 + 4.52], [0, 0.04, 1], 0.052);
  },
  kit(b, h) { frontKit(b, h, 'a'); sillKit(b, h, 'a'); diffuserKit(b, h, 'a'); },
  wing: (b, h) => spoilerKit(b, h, 'duck'),
};
