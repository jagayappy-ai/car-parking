/** Mark II modeli skaner: ichi bo'sh. Salon kamerasida uning o'rniga shu kuzov (torpedo, o'rindiqlar, ustunlar) ko'rsatiladi. */
import type { CarPlan } from './assemble';
import { C } from './details';
import { base, dress } from './bmw/common';

export const jzx100: CarPlan = {
  shape: base({ L: 4.76, W: 0.875, H: 1.35, f: 0.87, wb: 2.73, r: 0.31, nose: 0.68, hood: 0.83, cowl: 0.92, belt: 0.9, boot: 0.99, cab: [1.45, 2.08, 3.34, 4.02], look: 'square' }),
  track: [1.6, 1.6], tire: [0.235, 0.235],
  wheel: { style: 'five', depth: 0.4 },
  detail: (c) => dress(c, { pillar: 2.55, four: true, trim: C.black, noBadge: true, plate: null }),
};
