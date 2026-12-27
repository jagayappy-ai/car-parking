/**
 * Har mashinaning ovoz pasporti: silindrlar yonish oralig'i, truba rezonansi, turbina, uzatma g'uvillashi,
 * elektromotor, otish. Haqiqiy yozuv (rec) bo'lsa asosiy ovoz o'sha, sintez uni to'ldiradi.
 */
import type { Tuning, VehicleSpec } from '../vehicles/specs';

type Mode = [hz: number, width: number, gain: number];

export interface Voice {
  /** yonish oraliqlari (tirsakli val aylanishidagi ulushlar, jami 1) va silindr kuchlari */
  gaps: number[];
  amps: number[];
  modes: Mode[];
  /** truba uzunligi (ms) va qaytish kuchi: ohangning "metall"ligi */
  pipe: [ms: number, back: number];
  drive: number;
  level: number;
  /** past zarba */
  thump: number;
  /** drossel so'rishi */
  intake: number;
  intakeHz: number;
  /** yuqori oborotdagi chinqiriq: 0..1 va boshlanishi (qizil chiziq ulushi) */
  scream: [amount: number, from: number];
  /** salt yurishdagi notekislik */
  rough: number;
  /** uzatma tishlari g'uvillashi */
  gear: number;
  /** elektromotor */
  electric: number;
  /** sekinda dvigatel o'chib, faqat elektr */
  silent: number;
  turbo: { size: number; whistle: number; dump: number; flutter: number } | null;
  /** gaz qo'yganda otish: sekundiga soni va kuchi */
  pops: [rate: number, power: number];
  /** uzatma almashishdagi zarba */
  shift: number;
  /** loy shinasi guvillashi */
  tread: number;
  /** Haqiqiy yozuv: fayl, silindrlar soni (yozuvdagi), kuchi, tovush rangi */
  rec: { file: string; mix: number; tone: [low: number, mid: number, high: number] } | null;
  /** hisobot uchun */
  source: 'original' | 'oxshash' | 'sintez';
}

const even = (n: number) => Array.from({ length: n }, () => 1 / n);
/** Cross-plane V8: chap va o'ng truba navbati notekis, shuning uchun "gumburlaydi" */
const CROSS = { gaps: even(8), amps: [1, 0.55, 0.95, 0.9, 0.5, 1, 0.6, 0.85] };
const FLAT8 = { gaps: even(8), amps: [1, 0.96, 1, 0.94, 0.98, 1, 0.95, 0.97] };
const SIX = { gaps: even(6), amps: [1, 0.95, 0.98, 0.94, 1, 0.93] };
const TEN = { gaps: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1], amps: [1, 0.86, 1, 0.88, 0.97, 0.85, 1, 0.9, 0.96, 0.87] };
const FOUR = { gaps: even(4), amps: [1, 0.9, 0.97, 0.87] };
const THREE = { gaps: even(3), amps: [1, 0.86, 0.94] };

const BASE: Omit<Voice, 'gaps' | 'amps' | 'modes'> = {
  pipe: [4.2, 0.35], drive: 1.6, level: 0.3, thump: 0.8, intake: 0.6, intakeHz: 420, scream: [0, 0.7], rough: 0.12, gear: 0, electric: 0, silent: 0,
  turbo: null, pops: [0, 0.5], shift: 0.3, tread: 0, rec: null, source: 'sintez',
};
const make = (cyl: { gaps: number[]; amps: number[] }, modes: Mode[], o: Partial<Voice>): Voice => ({ ...BASE, ...cyl, modes, ...o });

const M = {
  deep8: [[62, 30, 1], [128, 45, 0.9], [250, 80, 0.55], [520, 150, 0.3], [1150, 350, 0.14]] as Mode[],
  race8: [[120, 60, 0.7], [270, 80, 0.8], [610, 130, 0.75], [1280, 260, 0.6], [2450, 500, 0.4], [4100, 900, 0.18]] as Mode[],
  smooth6: [[95, 45, 0.9], [190, 60, 0.8], [385, 90, 0.6], [760, 160, 0.35], [1500, 340, 0.18]] as Mode[],
  metal6: [[110, 50, 0.75], [230, 70, 0.8], [470, 100, 0.8], [980, 180, 0.6], [2050, 380, 0.4], [3300, 700, 0.2]] as Mode[],
  dry4: [[105, 50, 0.8], [215, 70, 0.85], [450, 100, 0.7], [930, 200, 0.5], [1900, 420, 0.3]] as Mode[],
  ten: [[115, 55, 0.7], [240, 75, 0.75], [480, 110, 0.8], [700, 170, 0.75], [970, 200, 0.65], [1950, 380, 0.5], [3400, 800, 0.25]] as Mode[],
};
/** Rezonanslarni surib, bir xil dvigatelga boshqa truba beradi */
const tuned = (m: Mode[], k: number, bright = 1): Mode[] => m.map(([f, w, g], i) => [f * k, w, g * bright ** (i - 1.5)]);
const turbo = (size: number, whistle: number, dump: number, flutter = 0) => ({ size, whistle, dump, flutter });

export const VOICES: Record<string, Voice> = {
  // --- V8 poyga, atmosfera
  m3gtr: make(FLAT8, M.race8, { drive: 2.6, level: 0.33, thump: 0.45, scream: [0.8, 0.55], gear: 0.8, intake: 0.9, intakeHz: 640, shift: 0.7, pops: [5, 0.6], pipe: [2.6, 0.5] , rec: { file: 'flat8', mix: 0.45, tone: [0.8,1.4,1.2] }, source: 'oxshash' }),
  z4gt3: make(FLAT8, tuned(M.race8, 1.17, 1.18), { drive: 2.9, level: 0.34, thump: 0.3, scream: [1, 0.5], gear: 0.6, intake: 0.8, intakeHz: 760, shift: 0.6, pops: [4, 0.6], pipe: [2.1, 0.58] , rec: { file: 'flat8', mix: 0.45, tone: [0.5,1.1,1.6] }, source: 'oxshash' }),
  m3: make(FLAT8, tuned(M.metal6, 1.12, 1.05), { drive: 1.7, thump: 0.5, scream: [0.75, 0.62], intake: 0.9, intakeHz: 560, pops: [1, 0.3], pipe: [3.1, 0.42] , rec: { file: 'flat8', mix: 0.35, tone: [1.2,1,0.7] }, source: 'oxshash' }),
  e38: make(CROSS, tuned(M.deep8, 0.95, 0.8), { drive: 1.25, level: 0.28, thump: 1.2, rough: 0.16, intake: 0.35, intakeHz: 260, pipe: [6.4, 0.25] , rec: { file: 'v8', mix: 0.6, tone: [1.4,0.8,0.4] }, source: 'oxshash' }),
  // --- V8 biturbo
  m8gte: make(CROSS, tuned(M.deep8, 1.25, 1.35), { drive: 2.7, level: 0.35, thump: 1.1, gear: 0.6, turbo: turbo(0.8, 0.5, 0.5), shift: 1, pops: [6, 0.8], scream: [0.3, 0.7], pipe: [3.8, 0.45] , rec: { file: 'v8', mix: 0.35, tone: [1.4,1.4,0.9] }, source: 'oxshash' }),
  m8gteblack: make(CROSS, tuned(M.deep8, 1.5, 1.6), { drive: 2.9, level: 0.34, thump: 0.8, gear: 0.7, turbo: turbo(0.8, 0.6, 0.5), shift: 0.9, pops: [7, 0.8], scream: [0.55, 0.6], pipe: [3, 0.5] , rec: { file: 'v8', mix: 0.35, tone: [0.8,1.4,1.5] }, source: 'oxshash' }),
  m8wb: make(CROSS, tuned(M.deep8, 0.84, 1.15), { drive: 1.9, level: 0.33, thump: 1.4, turbo: turbo(0.7, 0.28, 0.4), pops: [14, 0.7], shift: 0.6, pipe: [5.6, 0.32] , rec: { file: 'v8', mix: 0.55, tone: [1.4,1.1,0.8] }, source: 'oxshash' }),
  m8comp: make(CROSS, tuned(M.deep8, 0.92, 0.75), { drive: 1.35, level: 0.27, thump: 1.15, turbo: turbo(0.7, 0.16, 0.2), pops: [3, 0.35], shift: 0.4, pipe: [6, 0.24] , rec: { file: 'v8', mix: 0.6, tone: [1.3,0.8,0.5] }, source: 'oxshash' }),
  m6f13: make(CROSS, tuned(M.deep8, 1.12, 1.25), { drive: 2.4, level: 0.35, thump: 1.45, turbo: turbo(0.7, 0.22, 0.4), pops: [9, 0.9], shift: 0.6, rough: 0.2, pipe: [4.8, 0.42] , rec: { file: 'v8', mix: 0.55, tone: [1.2,1.4,1.1] }, source: 'oxshash' }),
  m5f10: make(CROSS, tuned(M.deep8, 1.34, 0.8), { drive: 1.6, level: 0.3, thump: 1.2, turbo: turbo(0.7, 0.22, 0.35), pops: [5, 0.5], shift: 0.5, pipe: [5.3, 0.3] , rec: { file: 'v8', mix: 0.45, tone: [0.9,1.6,0.4] }, source: 'oxshash' }),
  m5g90: make(CROSS, tuned(M.deep8, 0.74, 0.6), { drive: 1.45, level: 0.28, thump: 1.45, turbo: turbo(0.75, 0.15, 0.25), pops: [2, 0.35], electric: 0.35, silent: 0.75, shift: 0.4, pipe: [6.6, 0.22] , rec: { file: 'v8', mix: 0.5, tone: [1.7,0.7,0.4] }, source: 'oxshash' }),
  x6: make(CROSS, tuned(M.deep8, 0.88, 0.85), { drive: 1.8, level: 0.31, thump: 1.6, turbo: turbo(0.75, 0.25, 0.45), intake: 1.5, intakeHz: 230, pops: [3, 0.5], tread: 1, rough: 0.2, pipe: [6.2, 0.3] , rec: { file: 'v8', mix: 0.45, tone: [1.8,0.8,0.5] }, source: 'oxshash' }),
  mhybrid: make(CROSS, tuned(M.race8, 0.84, 0.92), { drive: 2.3, level: 0.33, thump: 0.8, turbo: turbo(0.8, 0.4, 0.4), gear: 1, electric: 0.6, silent: 1, shift: 0.8, scream: [0.35, 0.7], pops: [3, 0.6], pipe: [3.3, 0.4], rec: { file: 'v8', mix: 0.35, tone: [0.9,1.3,1.2] }, source: 'oxshash' }),
  ferrari: make(FLAT8, tuned(M.race8, 0.95, 0.95), { drive: 1.9, thump: 0.6, turbo: turbo(0.6, 0.25, 0.3), scream: [0.55, 0.6], pops: [6, 0.5], shift: 0.6, pipe: [3.1, 0.42] , rec: { file: 'flat8', mix: 0.75, tone: [1,1.1,1] }, source: 'oxshash' }),
  skyline: make({ gaps: [0.16, 0.173, 0.16, 0.173, 0.16, 0.174], amps: [1, 0.8, 0.96, 0.78, 1, 0.82] }, tuned(M.metal6, 0.95, 1.2), { drive: 2.5, level: 0.33, gear: 0.6, turbo: turbo(0.8, 0.5, 0.6), shift: 0.8, pops: [7, 0.8], pipe: [3.4, 0.46], rec: { file: 'race', mix: 0.6, tone: [1,1.2,1.1] }, source: 'oxshash' }),
  // --- V10
  m5: make(TEN, M.ten, { drive: 1.8, thump: 0.5, scream: [0.95, 0.58], intake: 0.9, intakeHz: 620, pops: [1, 0.3], shift: 0.45, pipe: [2.7, 0.46] , rec: { file: 'v10', mix: 0.35, tone: [0.8,1.1,1.1] }, source: 'oxshash' }),
  lambo: make(TEN, tuned(M.ten, 0.93, 1.12), { drive: 2.1, level: 0.32, thump: 0.7, scream: [0.7, 0.62], intake: 0.8, intakeHz: 520, pops: [8, 0.6], shift: 0.7, pipe: [3, 0.45] , rec: { file: 'v10', mix: 0.7, tone: [1.1,1,1] }, source: 'original' }),
  // --- qatorli 6, atmosfera
  m3e46: make(SIX, tuned(M.metal6, 1.08, 1.12), { drive: 2, thump: 0.5, scream: [0.7, 0.6], intake: 1.3, intakeHz: 480, rough: 0.14, pops: [1, 0.3], pipe: [2.9, 0.5] , rec: { file: 'r6', mix: 0.9, tone: [1,1,1.1] }, source: 'oxshash' }),
  m5e34: make(SIX, tuned(M.smooth6, 1, 1.05), { drive: 1.4, thump: 0.9, scream: [0.3, 0.75], intake: 1.1, intakeHz: 360, pipe: [4.6, 0.33] , rec: { file: 'r6', mix: 0.6, tone: [1.5,0.9,0.5] }, source: 'oxshash' }),
  csl_e9: make(SIX, tuned(M.metal6, 0.86, 1.15), { drive: 2.6, level: 0.34, thump: 0.8, scream: [0.55, 0.65], intake: 1.4, intakeHz: 390, rough: 0.34, gear: 0.3, pops: [4, 0.7], pipe: [3.7, 0.5] , rec: { file: 'r6', mix: 0.55, tone: [1.3,1.1,0.7] }, source: 'oxshash' }),
  m1procar: make(SIX, tuned(M.metal6, 1.28, 1.28), { drive: 2.7, level: 0.34, thump: 0.35, scream: [1, 0.55], intake: 1.5, intakeHz: 700, rough: 0.2, gear: 0.4, pops: [4, 0.6], pipe: [2.2, 0.56] , rec: { file: 'r6', mix: 0.5, tone: [0.5,1,1.5] }, source: 'oxshash' }),
  // --- qatorli 6, turbo
  m4gt3: make(SIX, tuned(M.metal6, 0.8, 1), { drive: 2.8, level: 0.35, thump: 1.1, turbo: turbo(0.8, 0.75, 0.6), gear: 0.7, shift: 1, pops: [10, 0.9], pipe: [4, 0.44], rec: { file: 'm6t', mix: 0.5, tone: [1.6,1.3,0.8] }, source: 'oxshash' }),
  m2g87: make(SIX, tuned(M.smooth6, 0.86, 0.95), { drive: 1.8, thump: 1.15, turbo: turbo(0.55, 0.2, 0.6), pops: [4, 0.4], shift: 0.5, scream: [0.25, 0.72], pipe: [4.9, 0.36] , rec: { file: 'm6t', mix: 0.65, tone: [1.5,0.8,0.6] }, source: 'oxshash' }),
  m3g80: make(SIX, tuned(M.smooth6, 0.8, 1.1), { drive: 2.3, level: 0.32, thump: 1.35, turbo: turbo(0.6, 0.25, 0.95), pops: [6, 0.6], shift: 0.6, pipe: [5.2, 0.4], rec: { file: 'm6t', mix: 0.65, tone: [1.7,1,0.7] }, source: 'oxshash' }),
  m4g82chrome: make(SIX, tuned(M.metal6, 0.84, 1.25), { drive: 3.1, level: 0.36, thump: 1.2, turbo: turbo(0.8, 0.9, 0.8), pops: [13, 1], shift: 0.8, pipe: [4.3, 0.5], rec: { file: 'm6t', mix: 0.6, tone: [1.2,1.5,1.2] }, source: 'oxshash' }),
  m4g82: make(SIX, tuned(M.metal6, 0.97, 1.35), { drive: 1.9, thump: 0.65, turbo: turbo(0.55, 0.28, 0.5), pops: [6, 0.5], shift: 0.55, scream: [0.45, 0.62], pipe: [2.7, 0.55], rec: { file: 'm6t', mix: 0.75, tone: [0.7,1.2,1.4] }, source: 'oxshash' }),
  m4f82: make(SIX, [[130, 50, 0.7], [280, 60, 0.9], [620, 90, 1], [1180, 160, 0.7], [2300, 420, 0.3]], { drive: 2.1, thump: 0.7, turbo: turbo(0.5, 0.2, 0.4), pops: [6, 0.6], shift: 1, pipe: [3.4, 0.48] , rec: { file: 'm6t', mix: 0.7, tone: [0.7,1.6,0.9] }, source: 'oxshash' }),
  m2f87: make(SIX, tuned(M.smooth6, 1.04, 0.95), { drive: 1.4, thump: 0.9, turbo: turbo(0.5, 0.18, 0.45), pops: [4, 0.4], pipe: [4.3, 0.33] , rec: { file: 'r6', mix: 0.45, tone: [1.4,1,0.5] }, source: 'oxshash' }),
  m2turbo: make(SIX, tuned(M.metal6, 0.88, 1.15), { drive: 2.6, level: 0.33, thump: 1, turbo: turbo(1.6, 1.1, 0.5, 1), pops: [12, 1], shift: 0.7, pipe: [4.1, 0.46], rec: { file: 'jz', mix: 0.5, tone: [1.3,1.1,1] }, source: 'oxshash' }),
  csl_hommage: make(SIX, tuned(M.smooth6, 0.96, 1.08), { drive: 1.5, thump: 0.95, turbo: turbo(0.6, 0.14, 0.25), intake: 0.8, intakeHz: 340, scream: [0.2, 0.75], pipe: [4.5, 0.36] , rec: { file: 'r6', mix: 0.4, tone: [1.6,0.8,0.5] }, source: 'oxshash' }),
  mark2: make(SIX, tuned(M.smooth6, 1.1, 1.15), { drive: 1.9, thump: 0.8, turbo: turbo(1.1, 0.65, 0.35, 1), pops: [5, 0.6], pipe: [4, 0.42], rec: { file: 'jz', mix: 0.8, tone: [1.1,1,0.8] }, source: 'oxshash' }),
  chaser: make(SIX, tuned(M.metal6, 0.92, 1.05), { drive: 2.3, level: 0.32, thump: 0.95, turbo: turbo(1.3, 0.8, 0.4, 0.8), pops: [9, 0.8], rough: 0.2, pipe: [3.6, 0.46], rec: { file: 'jz', mix: 0.75, tone: [0.8,1.3,1.1] }, source: 'oxshash' }),
  // --- 4 va 3 silindr
  m3e30: make(FOUR, M.dry4, { drive: 2.1, thump: 0.6, intake: 1.6, intakeHz: 520, scream: [0.7, 0.72], rough: 0.2, pipe: [3, 0.5] , rec: { file: 'f4', mix: 0.45, tone: [0.6,1.3,1.4] }, source: 'oxshash' }),
  s13: make(FOUR, tuned(M.dry4, 0.88, 0.95), { drive: 1.9, thump: 0.9, turbo: turbo(0.9, 0.55, 0.6, 0.5), pops: [6, 0.7], rough: 0.18, pipe: [4.4, 0.42] , rec: { file: 'f4', mix: 0.5, tone: [1.3,1.1,0.8] }, source: 'oxshash' }),
  nexia: make(FOUR, tuned(M.dry4, 0.82, 0.7), { drive: 1.2, level: 0.24, thump: 0.9, intake: 0.7, intakeHz: 330, rough: 0.2, pipe: [5.4, 0.25] , rec: { file: 'f4', mix: 0.55, tone: [1.4,0.7,0.35] }, source: 'oxshash' }),
  cobalt: make(FOUR, tuned(M.dry4, 0.94, 0.6), { drive: 1.1, level: 0.22, thump: 0.8, intake: 0.5, intakeHz: 380, rough: 0.1, pipe: [5, 0.2] , rec: { file: 'f4', mix: 0.5, tone: [1,0.6,0.3] }, source: 'oxshash' }),
  i8: make(THREE, [[80, 40, 1], [170, 60, 0.9], [360, 90, 0.7], [790, 180, 0.45], [1700, 400, 0.2]], { drive: 1.9, thump: 0.9, turbo: turbo(0.5, 0.25, 0.3), electric: 0.8, silent: 0.95, rough: 0.2, pipe: [4.4, 0.36] }),
  s1000rr: make(FOUR, [[170, 70, 0.6], [360, 100, 0.8], [760, 170, 0.8], [1550, 320, 0.7], [3100, 650, 0.5], [5200, 1000, 0.25]], { drive: 2.2, level: 0.3, thump: 0.3, scream: [0.9, 0.6], intake: 1.3, intakeHz: 820, gear: 0.25, shift: 0.5, pops: [5, 0.5], pipe: [1.7, 0.5] , rec: { file: 'i4', mix: 0.55, tone: [0.6,1.1,1.4] }, source: 'oxshash' }),
};

/** Tyuning (glushitel, quvvat) ovozni o'zgartiradi */
export function voiceOf(spec: VehicleSpec, sound: Pick<Tuning, 'power' | 'exhaust'>): Voice {
  const v = VOICES[spec.id] ?? make(spec.cylinders >= 10 ? TEN : spec.cylinders === 8 ? CROSS : spec.cylinders === 6 ? SIX : FOUR, M.smooth6, {});
  const open = sound.exhaust === 'open' ? 1 : sound.exhaust === 'sport' ? 0.5 : 0;
  const race = Math.min(1, Math.max(0, sound.power - 1));
  return {
    ...v,
    drive: v.drive + open * 0.9 + race * 0.5,
    level: v.level * (1 + open * 0.18),
    modes: v.modes.map(([f, w, g], i) => [f, w, g * (1 + open * 0.16 * i)]),
    pops: [v.pops[0] + open * 9 + race * 4, Math.min(1.1, v.pops[1] + open * 0.3)],
    turbo: v.turbo && { ...v.turbo, whistle: v.turbo.whistle * (1 + race * 0.7) },
  };
}
