/** BMW M3 GTR E46: kumush kupe, ko'k arkalar, chuqur bamper, splitter, yon glushitel, baland GT qanot. */
import { rounded, type Pt } from '../cut';
import type { CarPlan } from '../assemble';
import { frontKit, sillKit, diffuserKit, spoilerKit, wing } from '../../kit';
import type { FactoryLivery } from '../../livery';
import { C, REAR, archCut, cabinInside, door, exhaust, intake, kidney, lamp, mirror, plate, rearGlass, roundel, sideGlass, tailLamp, windshield } from '../details';
import type { CarBody, Shape } from '../car';
import { add } from '../mesh';

export const E46: Shape = {
  length: 4.49,
  height: 1.37,
  axles: [0.8, 3.53],
  radius: 0.333,
  half: [[0.42, 0.8], [0.8, 0.838], [1.4, 0.852], [2.2, 0.862], [3.2, 0.862], [3.75, 0.848], [4.15, 0.81]],
  nose: { deep: 0.44, n: 2.9, m: 1.9 },
  tail: { deep: 0.36, n: 3.8, m: 2 },
  bottom: [[0, 0.13], [0.5, 0.14], [1.2, 0.165], [3, 0.165], [3.9, 0.19], [4.49, 0.21]],
  shoulder: [[0, 0.705], [0.12, 0.72], [0.35, 0.765], [0.8, 0.83], [1.4, 0.893], [2.2, 0.925], [3.2, 0.952], [3.9, 0.972], [4.49, 0.965]],
  deck: [[0, 0.71], [0.1, 0.735], [0.35, 0.82], [0.8, 0.895], [1.4, 0.955], [1.7, 0.965], [3.4, 0.99], [3.8, 1.01], [4.3, 1.02], [4.49, 1.0]],
  side: [[0, 0.055], [0.1, 0.022], [0.3, 0.004], [0.5, 0], [0.66, 0.004], [0.72, 0.012], [0.88, 0.03], [1, 0.055]],
  front: [[0.13, 0.05], [0.2, 0.015], [0.34, 0], [0.48, 0.004], [0.54, 0.02], [0.62, 0.032], [0.71, 0.055]],
  rear: [[0.2, 0.09], [0.32, 0.02], [0.46, 0], [0.58, 0.004], [0.64, 0.035], [0.8, 0.045], [0.93, 0.03], [0.97, 0.028]],
  creases: [0.68],
  fillet: 0.09,
  flares: [{ out: 0.075, ring: 0.3 }, { out: 0.085, ring: 0.32 }],
  arch: [0.372, 0.372],
  bumps: [{ x: 0, w: 0.36, d0: 0.3, d1: 1.65, h: 0.022, sharp: 0.55 }],
  cab: {
    front: [1.42, 1.78, 2.02, 2.24],
    rear: [3.84, 3.5, 3.16, 2.98],
    belt: [[1.4, 0.76], [2.2, 0.8], [3.2, 0.79], [3.6, 0.74]],
    top: [[2.0, 0.56], [2.5, 0.585], [3.2, 0.555]],
    topY: [[2.0, 1.302], [2.3, 1.328], [2.7, 1.33], [3.2, 1.276]],
    roof: [[2.0, 1.33], [2.3, 1.362], [2.6, 1.37], [3.0, 1.348], [3.2, 1.31]],
    bow: 0.03,
    n: [3.2, 3.2],
  },
};

const BLUE = '#0e2050', DEEP = '#080f24';

const livery: FactoryLivery = (p) => {
  const L = p.L, H = p.H;
  p.sides((pen, up) => {
    const P = (pts: Pt[], c: string) => p.shape(pen, pts, c, up);
    // Old qanot va arka to'q ko'k, orqasi o'tkir tishlar bilan tugaydi
    P([[0.36, 0], [0.4, 0.5], [0.52, 0.74], [0.9, 0.82], [1.5, 0.95], [1.16, 0.74], [1.62, 0.78], [1.2, 0.6], [1.5, 0.6], [1.2, 0.44], [1.36, 0.3], [1.2, 0]], BLUE);
    // Eshikdan orqaga qiyshiq chiziqlar
    P([[1.55, 0.12], [2.05, 0.12], [3.05, 0.95], [2.78, 0.95]], BLUE);
    P([[2.12, 0.12], [2.24, 0.12], [3.2, 0.95], [3.1, 0.95]], DEEP);
    P([[2.4, 0.12], [3.0, 0.12], [3.25, 0.5], [3.5, 0.76], [4.1, 0.86], [L, 0.9], [L, 1.02], [3.35, 1.02], [3.26, 0.95]], BLUE);
    P([[3.0, 0], [4.05, 0], [4.12, 0.5], [4.4, 0.66], [L, 0.7], [L, 0.9], [4.1, 0.87], [3.5, 0.77], [3.2, 0.5]], BLUE);
    P([[1.36, 0.12], [1.46, 0.12], [2.7, 0.95], [2.62, 0.95]], DEEP);
    void H;
  });
  p.on('top', (pen) => {
    const w = p.W;
    for (const m of [0, 1]) {
      const Y = (v: number) => (m ? w - v : v);
      p.shape(pen, [[0.55, Y(0)], [0.62, Y(0.24)], [1.15, Y(0.36)], [0.95, Y(0.25)], [1.45, Y(0.3)], [1.6, Y(0)]], BLUE);
      p.shape(pen, [[3.0, Y(0)], [3.3, Y(0.3)], [3.7, Y(0.2)], [3.62, Y(0.26)], [4.1, Y(0.26)], [L, Y(0.3)], [L, Y(0)]], BLUE);
    }
  });
  p.on('rear', (pen) => {
    for (const m of [0, 1]) p.shape(pen, ([[0, 0.62], [0.3, 0.68], [0.22, 0.86], [0, 1.0]] as Pt[]).map(([x, y]) => [m ? p.W - x : x, H - y]), BLUE);
  });
};

function detail(c: CarBody, race: boolean) {
  // Panjara
  kidney(c, rounded([[0.022, 0.55], [0.215, 0.558], [0.27, 0.635], [0.24, 0.697], [0.028, 0.7]], [0.02, 0.04, 0.04, 0.03, 0.02]), { slats: 0.022, r: 0.011 });
  // Farasi: ikki halqa, pastki qirrasi to'lqinli
  lamp(c, rounded([[0.31, 0.6], [0.45, 0.572], [0.56, 0.586], [0.68, 0.57], [0.8, 0.59], [0.93, 0.655], [0.9, 0.7], [0.6, 0.705], [0.34, 0.69]], [0.02, 0.05, 0.02, 0.05, 0.05, 0.02, 0.03, 0.05, 0.02]), [
    { type: 'beam', u: 0.43, y: 0.637, r: 0.046, inset: 0.034 },
    { type: 'ring', u: 0.43, y: 0.637, r: 0.05, inset: 0.026 },
    { type: 'beam', u: 0.6, y: 0.637, r: 0.05, inset: 0.034 },
    { type: 'ring', u: 0.6, y: 0.637, r: 0.054, inset: 0.026 },
    { type: 'amber', u: 0.77, y: 0.64, r: 0.034, inset: 0.03 },
  ]);
  // Chuqur bamper: katta o'rta teshik va ikki yon kanal
  intake(c, rounded([[-0.02, 0.2], [0.4, 0.2], [0.47, 0.3], [0.42, 0.42], [-0.02, 0.44]], [0, 0.04, 0.05, 0.05, 0]), { depth: 0.16, mesh: 0.035 });
  if (race) c.bars([[-0.02, 0.2], [0.4, 0.2], [0.47, 0.3], [0.42, 0.42], [-0.02, 0.44]], { gap: 0.13, angle: 0, thick: 0.014, deep: 0.05, inset: 0.01, look: C.black });
  intake(c, rounded([[0.55, 0.21], [0.76, 0.22], [0.8, 0.34], [0.72, 0.43], [0.54, 0.4]], 0.04), { depth: 0.12, mesh: 0.035 });
  if (!race) {
    c.b.lathe('plain', add(c.at(0.66, 0.315).p, [0, 0, 1], 0.03), [0.3, 0, -1], [[0.062, 0.004], [0.056, 0.01], [0.05, -0.015], [0.02, -0.03], [0.001, -0.03]], C.chrome, 28);
    c.b.lathe('head', add(c.at(0.66, 0.315).p, [0, 0, 1], 0.03), [0.3, 0, -1], [[0.052, 0.004], [0.001, 0.012]], {}, 24);
  }
  if (race) intake(c, rounded([[0.4, 0.485], [0.7, 0.485], [0.72, 0.525], [0.42, 0.525]], 0.015), { depth: 0.05 });
  // Qanotdagi gorizontal tirqish va arka orqasidagi chiqish
  intake(c, c.side(rounded([[1.2, 0.665], [1.46, 0.672], [1.5, 0.725], [1.18, 0.735]], 0.015)), { depth: 0.05, slats: 0.03, thick: 0.006, frame: C.black, frameR: 0.004 });
  archCut(c);
  if (race) for (const d of [0.62, 0.72, 0.82]) { const r = c.cutDeck(rounded([[0.16, d], [0.42, d + 0.05], [0.42, d + 0.1], [0.16, d + 0.05]], 0.012)); c.recess(r, [0, -1, 0.4], 0.04, C.hole, C.black); }
  c.deckLine([[0.0, 0.1], [0.24, 0.12], [0.62, 0.3], [0.72, 0.6], [0.735, 1.1], [0.7, 1.5]], 0.006, C.gap);
  c.deckLine([[0.55, 3.62], [0.62, 3.9], [0.62, 4.4]], 0.006, C.gap);

  const dp: Pt[] = [[1.42, 0.9], [1.4, 0.5], [1.43, 0.24], [2.72, 0.24], [2.82, 0.42], [2.88, 0.7], [2.86, 0.94], [2.78, 1.28], [2.3, 1.32], [1.72, 0.955]];
  door(c, dp, [2.68, 0.79]);
  sideGlass(c, rounded([[1.86, 0.955], [2.0, 1.045], [2.3, 1.262], [2.5, 1.285], [2.95, 1.268], [3.2, 1.18], [3.36, 1.05], [3.32, 0.99], [2.6, 0.965]], [0.02, 0.2, 0.08, 0.1, 0.15, 0.1, 0.03, 0.05, 0.1]), { pillars: [[2.86, 2.76, 0.075]] });
  windshield(c);
  rearGlass(c);
  mirror(c, 1.98, 0.985, { arms: true });
  // Porog ustidagi molding va yon glushitel
  c.ribbon(c.side([[1.22, 0.3], [3.1, 0.3]]), 0.005, C.gap);
  if (race) for (const k of [0, 0.105]) exhaust(c.b, [0.905, 0.205, c.z0 + 2.72 + k], [1, -0.04, 0.3], 0.044);
  else for (const x of [0.4, 0.5]) exhaust(c.b, [x, 0.265, c.at(c.ru(x), 0.27).p[2] + 0.03], [0, 0, 1], 0.036);
  // Orqa chiroqlar
  tailLamp(c, c.back(rounded([[0.36, 0.72], [0.62, 0.7], [0.98, 0.735], [1.0, 0.8], [0.96, 0.875], [0.6, 0.885], [0.38, 0.88]], 0.025)), [
    { type: 'tube', path: c.back([[0.42, 0.755], [0.92, 0.77]]), w: 0.012 },
    { type: 'tube', path: c.back([[0.42, 0.845], [0.92, 0.845]]), w: 0.012 },
    { type: 'tube', path: c.back([[0.42, 0.8], [0.9, 0.808]]), w: 0.01, kind: 'plain', look: { color: '#c9b9b4', metal: 0.5, rough: 0.3 } },
  ]);
  c.ribbon(c.back([[0.0, 0.645], [0.7, 0.645], [0.95, 0.66]]), 0.006, C.gap);
  intake(c, c.back(rounded([[-0.02, 0.21], [0.5, 0.21], [0.58, 0.33], [-0.02, 0.35]], [0, 0.03, 0.04, 0])), { depth: 0.1, dir: REAR });
  plate(c, 0.53);
  const e = c.at(0, 0.712);
  roundel(c.solo, [0, c.deckAt(0, 0.13) + 0.002, c.z0 + 0.125], [0, 0.8, -0.6], 0.038);
  void e;
  roundel(c.solo, [0, 0.9, c.at(c.total, 0.9).p[2] + 0.004], [0, 0.1, 1], 0.036);
  cabinInside(c, { race, rear: !race });
}

export const m3gtr: CarPlan = {
  shape: E46,
  track: [1.56, 1.58],
  tire: [0.265, 0.29],
  camber: -2,
  wheel: { style: 'multi', depth: 0.45, centerLock: true, text: '' },
  rim: { color: '#c3c7cb', metalness: 0.95, roughness: 0.22 },
  livery,
  detail: (c) => detail(c, true),
  kit(b, h) {
    frontKit(b, h, 'c');
    sillKit(b, h, 'a');
    diffuserKit(b, h, 'b');
  },
  wing(b, h) {
    const y = h.top.soft(0.42, 1.95, 2);
    wing(b, { y: 1.36, z: 2.02, span: 1.68, chord: 0.3, mount: 'post', footX: 0.46, footY: y, footZ: 1.95, plate: 0.13, flap: false, tilt: 0.16, kind: 'paint:off', plateKind: 'paint:off' });
  },
};

/** M3 E46 widebody: to'q ko'k, silliq keng arka, tutqichli splitter, kichik ducktail, chuqur to'r disk */
export const m3e46: CarPlan = {
  shape: { ...E46, flares: [{ out: 0.06, ring: 0.34 }, { out: 0.075, ring: 0.36 }], bumps: [{ x: 0, w: 0.3, d0: 0.35, d1: 1.65, h: 0.032, sharp: 0.62 }] },
  track: [1.55, 1.57],
  tire: [0.255, 0.285],
  wheel: { style: 'mesh', depth: 0.7 },
  rim: { color: '#c9ccd0', metalness: 1, roughness: 0.14 },
  detail: (c) => detail(c, false),
  kit(b, h) {
    frontKit(b, h, 'a');
    const y = h.bottom(true);
    for (const e of [0.36, 0.64]) { const q = h.contour(true, y, y + 0.09)[Math.round(72 * e)]; b.tube('plain', [[q.x + q.nx * 0.04, y - 0.01, q.z + q.nz * 0.04], [q.x, y + 0.12, q.z]], 0.005, C.steel, 8); }
    sillKit(b, h, 'b');
    diffuserKit(b, h, 'a');
  },
  wing: (b, h) => spoilerKit(b, h, 'duck'),
};
