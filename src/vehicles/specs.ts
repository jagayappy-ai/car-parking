export type CarId = 'm5' | 'm5f10' | 'm3' | 'mark2' | 'chaser' | 's13' | 'ferrari' | 'lambo' | 'nexia' | 'cobalt' | 's1000rr' | 'skyline';
export type Engine = 'stock' | 'sport' | 'race';
export type Tires = 'normal' | 'sport' | 'drift';
export type Brakes = 'stock' | 'sport' | 'ceramic';
export type Paint = 'metallic' | 'gloss' | 'matte' | 'satin' | 'chrome' | 'chameleon' | 'carbon';
export type Gearbox = 'auto' | 'manual';
export type Turbo = 'none' | 's1' | 's2';
export type Exhaust = 'stock' | 'sport' | 'open';
export type Diff = 'open' | 'lsd' | 'locked';
export type Gearing = 'long' | 'stock' | 'short';
export type RimId = 'stock' | 'y' | 'multi' | 'twin' | 'mesh' | 'deep';

export interface Tuning {
  color: string;
  paint: Paint;
  /** ECU dasturi (chip) */
  engine: Engine;
  tires: Tires;
  brakes: Brakes;
  topSpeed: number; // km/soat, cheklagich
  gearbox: Gearbox;
  rideHeight: number; // sm
  turbo: Turbo;
  exhaust: Exhaust;
  diff: Diff;
  gearing: Gearing;
  /** 0 kichik, 1 standart, 2 katta */
  disc: number;
  caliper: string;
  brakeForce: number; // 0.7..1.3
  brakeBias: number; // old o'qdagi ulush 0.4..0.8
  abs: boolean;
  stiffness: number; // 0.7..1.5
  camber: number; // daraja, 0 dan -6 gacha
  angleKit: number; // 0..1
  tireWidth: number; // mm, standartdan farq
  pressure: number; // bar
  rims: RimId;
  rimSize: number; // dyuym, 0 = standart
  rimColor: string; // '' = standart
}

export interface VehicleSpec {
  id: CarId;
  name: string;
  note: string;
  kind: 'car' | 'bike';
  style: 'sedan' | 'coupe' | 'super' | 'compact' | 'bike';
  /** public/models/<id>.glb bo'lmasa qidiriladigan eski nom */
  file?: string;
  /** GLB teskari qarab tursa: Math.PI, yonlama bo'lsa: ±Math.PI / 2 */
  modelYaw?: number;
  mass: number;
  power: number; // ot kuchi, faqat ko'rsatish uchun
  torque: [rpm: number, nm: number][];
  idle: number;
  redline: number;
  gears: number[];
  reverse: number;
  final: number;
  shiftTime: number;
  drive: 'RWD' | 'FWD' | 'AWD';
  topSpeed: number;
  zeroTo100: number;
  cylinders: number;
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  /** Old o'qning kuzov markazidan joyi (manfiy); berilmasa o'qlar markazga nisbatan simmetrik */
  axleZ?: number;
  track: number;
  wheelRadius: number;
  wheelWidth: number;
  frontWeight: number;
  comHeight: number;
  cdA: number;
  downforce: number;
  grip: number;
  springHz: number;
  color: string;
  /** Zavod bo'yog'i turi (berilmasa metallik) */
  paint?: Paint;
  /** Eshik chegaralari (uzunlikka nisbatan z): har ikki chegara orasida bitta eshik */
  doors: number[];
  /** Haydovchi ko'zi va rul markazi [x, y, z] — GLB uchun qo'lda aniqlanishi mumkin */
  cab?: { eye: [number, number, number]; wheel: [number, number, number] };
  /** Turbo bilan ishlab chiqarilgan (qo'shimcha turbo kam samara beradi) */
  turbo?: boolean;
  /** CC litsenziyali modellar uchun muallif ko'rsatkichi */
  credit?: { title: string; author: string; license: string };
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'm5', name: 'BMW M5 E60', note: 'V10 5.0 · orqa yuritma', kind: 'car', style: 'sedan',
    file: 'bmw_m5_e60.glb', mass: 1830, power: 507,
    torque: [[1000, 300], [2000, 400], [3000, 450], [4000, 470], [5000, 490], [6100, 520], [7000, 500], [7750, 465], [8250, 420]],
    idle: 850, redline: 8250, gears: [3.99, 2.65, 1.81, 1.39, 1.16, 1.0, 0.83], reverse: 3.99, final: 3.62, shiftTime: 0.18,
    drive: 'RWD', topSpeed: 305, zeroTo100: 4.7, cylinders: 10,
    length: 4.855, width: 1.846, height: 1.46, wheelbase: 2.898, axleZ: -1.572, track: 1.55, wheelRadius: 0.343, wheelWidth: 0.27,
    frontWeight: 0.52, comHeight: 0.5, cdA: 0.68, downforce: 0.25, grip: 1.12, springHz: 1.9, color: '#1f3a5f',
    doors: [-0.165, 0.03, 0.215],
  },
  {
    id: 'm5f10', name: 'BMW M5 F10', note: 'V8 4.4 biturbo · orqa yuritma', kind: 'car', style: 'sedan',
    file: 'bmw_m5_f10.glb', mass: 1870, power: 560, turbo: true,
    torque: [[1000, 380], [1500, 640], [2500, 690], [5000, 690], [5750, 670], [6500, 600], [7000, 540], [7200, 500]],
    idle: 700, redline: 7200, gears: [4.81, 2.59, 1.7, 1.27, 1.0, 0.81, 0.64], reverse: 3.95, final: 3.15, shiftTime: 0.1,
    drive: 'RWD', topSpeed: 305, zeroTo100: 4.4, cylinders: 8,
    length: 4.91, width: 1.891, height: 1.456, wheelbase: 2.974, axleZ: -1.623, track: 1.61, wheelRadius: 0.337, wheelWidth: 0.265,
    frontWeight: 0.52, comHeight: 0.52, cdA: 0.7, downforce: 0.3, grip: 1.14, springHz: 1.9, color: '#3a3d42',
    doors: [-0.165, 0.025, 0.215],
    credit: { title: '2012 BMW M5 (F10)', author: 'OUTPISTON', license: 'CC BY-NC-SA' },
  },
  {
    id: 'm3', name: 'BMW M3 E92', note: 'V8 4.0 · orqa yuritma', kind: 'car', style: 'coupe',
    file: 'bmw_m3_e92.glb', mass: 1580, power: 420,
    torque: [[1000, 260], [2000, 310], [3000, 350], [3900, 400], [5000, 380], [6000, 370], [7000, 370], [8000, 360], [8300, 355], [8400, 330]],
    idle: 900, redline: 8400, gears: [4.06, 2.4, 1.58, 1.19, 1.0, 0.87], reverse: 3.73, final: 3.15, shiftTime: 0.12,
    drive: 'RWD', topSpeed: 250, zeroTo100: 4.8, cylinders: 8,
    length: 4.58, width: 1.82, height: 1.42, wheelbase: 2.76, track: 1.54, wheelRadius: 0.334, wheelWidth: 0.265,
    frontWeight: 0.505, comHeight: 0.5, cdA: 0.66, downforce: 0.22, grip: 1.14, springHz: 1.95, color: '#6b7078',
    doors: [-0.175, 0.085],
  },
  {
    id: 'mark2', name: 'Toyota Mark II', note: '1JZ-GTE · orqa yuritma · JZX100', kind: 'car', style: 'sedan',
    file: 'toyota_mark2.glb', mass: 1470, power: 280, turbo: true,
    torque: [[1000, 150], [2000, 290], [2400, 378], [4800, 378], [5500, 350], [6200, 317], [7000, 270]],
    idle: 800, redline: 7000, gears: [3.83, 2.36, 1.69, 1.31, 0.8], reverse: 3.58, final: 3.91, shiftTime: 0.16,
    drive: 'RWD', topSpeed: 250, zeroTo100: 6.1, cylinders: 6,
    length: 4.76, width: 1.82, height: 1.35, wheelbase: 2.73, axleZ: -1.512, track: 1.63, wheelRadius: 0.31, wheelWidth: 0.235,
    frontWeight: 0.54, comHeight: 0.48, cdA: 0.66, downforce: 0.05, grip: 1.04, springHz: 1.75, color: '#d9d9d4', paint: 'matte',
    doors: [-0.185, 0.02, 0.2],
  },
  {
    id: 'chaser', name: 'Toyota Chaser', note: '1JZ-GTE · orqa yuritma · JZX100', kind: 'car', style: 'sedan',
    file: 'toyota_chaser.glb', mass: 1480, power: 280, turbo: true,
    torque: [[1000, 150], [2000, 290], [2400, 378], [4800, 378], [5500, 350], [6200, 317], [7000, 270]],
    idle: 800, redline: 7000, gears: [3.83, 2.36, 1.69, 1.31, 0.8], reverse: 3.58, final: 3.91, shiftTime: 0.16,
    drive: 'RWD', topSpeed: 250, zeroTo100: 6.2, cylinders: 6,
    length: 4.69, width: 1.76, height: 1.32, wheelbase: 2.655, axleZ: -1.428, track: 1.48, wheelRadius: 0.313, wheelWidth: 0.26,
    frontWeight: 0.54, comHeight: 0.5, cdA: 0.66, downforce: 0.08, grip: 1.04, springHz: 1.75, color: '#1d2024',
    doors: [-0.185, 0.02, 0.2],
  },
  {
    id: 's13', name: 'Nissan 280SX', note: '205 o.k. · orqa yuritma · S13', kind: 'car', style: 'coupe',
    file: 'nissan_280sx.glb', mass: 1220, power: 205, turbo: true,
    torque: [[1000, 120], [2000, 190], [3000, 250], [4000, 275], [5000, 270], [6000, 240], [7000, 200], [7200, 180]],
    idle: 850, redline: 7200, gears: [3.32, 1.9, 1.31, 1.0, 0.76], reverse: 3.38, final: 4.36, shiftTime: 0.14,
    drive: 'RWD', topSpeed: 235, zeroTo100: 6.4, cylinders: 4,
    length: 4.52, width: 1.69, height: 1.29, wheelbase: 2.43, track: 1.46, wheelRadius: 0.303, wheelWidth: 0.205,
    frontWeight: 0.55, comHeight: 0.46, cdA: 0.62, downforce: 0.04, grip: 1.04, springHz: 1.85, color: '#c9c8c2',
    doors: [-0.18, 0.1],
  },
  {
    id: 'ferrari', name: 'Ferrari F8', note: 'V8 3.9 biturbo · orqa yuritma', kind: 'car', style: 'super',
    file: 'ferrari.glb', mass: 1435, power: 720, turbo: true,
    torque: [[1000, 420], [2000, 620], [3250, 770], [5000, 750], [6000, 730], [7000, 720], [8000, 620]],
    idle: 1000, redline: 8000, gears: [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.66], reverse: 2.9, final: 4.44, shiftTime: 0.08,
    drive: 'RWD', topSpeed: 340, zeroTo100: 2.9, cylinders: 8,
    length: 4.611, width: 1.979, height: 1.2, wheelbase: 2.657, axleZ: -1.157, track: 1.664, wheelRadius: 0.345, wheelWidth: 0.29,
    frontWeight: 0.42, comHeight: 0.42, cdA: 0.66, downforce: 0.9, grip: 1.36, springHz: 2.3, color: '#a3120f',
    doors: [-0.19, 0.06],
  },
  {
    id: 'lambo', name: 'Lamborghini Huracán', note: 'V10 5.2 · to‘liq yuritma', kind: 'car', style: 'super',
    file: 'lamborghini.glb', mass: 1553, power: 610,
    torque: [[1000, 300], [2000, 400], [3000, 440], [4000, 480], [5000, 520], [6500, 560], [7500, 545], [8250, 518], [8500, 490]],
    idle: 950, redline: 8500, gears: [3.13, 2.15, 1.65, 1.31, 1.08, 0.9, 0.76], reverse: 2.9, final: 4.3, shiftTime: 0.08,
    drive: 'AWD', topSpeed: 325, zeroTo100: 3.2, cylinders: 10,
    length: 4.549, width: 2.07, height: 1.1, wheelbase: 2.612, axleZ: -1.183, track: 1.81, wheelRadius: 0.33, wheelWidth: 0.325,
    frontWeight: 0.43, comHeight: 0.41, cdA: 0.68, downforce: 0.85, grip: 1.25, springHz: 2.3, color: '#c7a11b',
    doors: [-0.16, 0.13],
  },
  {
    id: 'nexia', name: 'Daewoo Nexia', note: '1.5 16V · old yuritma', kind: 'car', style: 'compact',
    file: 'nexia.glb', mass: 1070, power: 85,
    torque: [[1000, 95], [2000, 115], [3200, 130], [4000, 126], [5000, 118], [5700, 106], [6200, 90]],
    idle: 800, redline: 6200, gears: [3.55, 1.95, 1.28, 0.97, 0.76], reverse: 3.33, final: 3.94, shiftTime: 0.3,
    drive: 'FWD', topSpeed: 175, zeroTo100: 12.5, cylinders: 4,
    length: 4.48, width: 1.662, height: 1.41, wheelbase: 2.478, axleZ: -1.31, track: 1.42, wheelRadius: 0.301, wheelWidth: 0.185,
    frontWeight: 0.61, comHeight: 0.52, cdA: 0.66, downforce: 0, grip: 0.95, springHz: 1.6, color: '#d9d9d6',
    doors: [-0.17, 0.035, 0.2],
  },
  {
    id: 'cobalt', name: 'Chevrolet Cobalt', note: '1.5 16V · old yuritma', kind: 'car', style: 'compact',
    file: 'cobalt.glb', mass: 1150, power: 106,
    torque: [[1000, 100], [2000, 126], [3000, 137], [4000, 141], [5000, 138], [5800, 128], [6500, 105]],
    idle: 750, redline: 6500, gears: [3.73, 2.14, 1.41, 1.12, 0.89], reverse: 3.31, final: 3.94, shiftTime: 0.28,
    drive: 'FWD', topSpeed: 170, zeroTo100: 11.7, cylinders: 4,
    length: 4.479, width: 1.735, height: 1.514, wheelbase: 2.716, axleZ: -1.376, track: 1.5, wheelRadius: 0.323, wheelWidth: 0.21,
    frontWeight: 0.62, comHeight: 0.55, cdA: 0.68, downforce: 0, grip: 1.0, springHz: 1.6, color: '#8f9498',
    doors: [-0.18, 0.04, 0.22],
  },
  {
    id: 's1000rr', name: 'BMW S1000RR', note: '999 sm³ · mototsikl', kind: 'bike', style: 'bike',
    file: 's1000rr.glb', mass: 272, power: 207,
    torque: [[2000, 65], [4000, 82], [6000, 90], [8000, 94], [9000, 101], [11000, 113], [12500, 111], [13500, 108], [14600, 95]],
    idle: 1300, redline: 14600, gears: [2.65, 2.09, 1.73, 1.5, 1.36, 1.26], reverse: 2.65, final: 4.37, shiftTime: 0.06,
    drive: 'RWD', topSpeed: 299, zeroTo100: 3.1, cylinders: 4,
    length: 2.073, width: 0.74, height: 1.15, wheelbase: 1.439, axleZ: -0.737, track: 0, wheelRadius: 0.317, wheelWidth: 0.19,
    frontWeight: 0.5, comHeight: 0.62, cdA: 0.36, downforce: 0.05, grip: 1.42, springHz: 2.2, color: '#e8e8e4',
    doors: [],
  },
  {
    id: 'skyline', name: 'Nissan Skyline GT500', note: 'V6 3.0 biturbo · orqa yuritma · poyga', kind: 'car', style: 'coupe',
    file: 'nissan_skyline.glb', mass: 1100, power: 480, turbo: true,
    torque: [[1000, 260], [2000, 420], [3200, 640], [4400, 706], [5600, 640], [6400, 520], [7200, 400]],
    idle: 1100, redline: 7200, gears: [2.9, 2.05, 1.58, 1.27, 1.06, 0.92], reverse: 2.8, final: 3.9, shiftTime: 0.07,
    drive: 'RWD', topSpeed: 300, zeroTo100: 3.3, cylinders: 6,
    length: 4.6, width: 1.9, height: 1.2, wheelbase: 2.631, axleZ: -1.356, track: 1.57, wheelRadius: 0.349, wheelWidth: 0.36,
    frontWeight: 0.5, comHeight: 0.4, cdA: 0.78, downforce: 1.6, grip: 1.42, springHz: 2.6, color: '#1c2f8f',
    doors: [-0.13, 0.1],
  },
];

export const vehicleById = (id: CarId) => VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];

export const ENGINE = {
  stock: { label: 'Standart', power: 1, rpm: 0 },
  sport: { label: 'Sport', power: 1.1, rpm: 200 },
  race: { label: 'Poyga', power: 1.22, rpm: 500 },
} as const;

/** Qo'shimcha turbo: kuch ko'paytuvchisi va kechikish (1/soniya) */
export const TURBO = {
  none: { label: 'Yo‘q', power: 1, lag: 0 },
  s1: { label: '1-bosqich', power: 1.16, lag: 2.6 },
  s2: { label: '2-bosqich', power: 1.34, lag: 1.7 },
} as const;

export const EXHAUST = {
  stock: { label: 'Standart' },
  sport: { label: 'Sport' },
  open: { label: 'To‘g‘ri' },
} as const;

export const DIFF = {
  open: { label: 'Ochiq' },
  lsd: { label: 'LSD' },
  locked: { label: 'Payvand' },
} as const;

export const GEARING = {
  long: { label: 'Uzun', final: 0.9 },
  stock: { label: 'Standart', final: 1 },
  short: { label: 'Qisqa', final: 1.13 },
} as const;

export const DISC = [
  { label: 'Kichik', mm: 296, k: 0.9 },
  { label: 'Standart', mm: 340, k: 1 },
  { label: 'Katta', mm: 380, k: 1.12 },
] as const;

export const RIMS: Record<RimId, string> = {
  stock: 'Standart',
  y: 'Y-spitsa',
  multi: 'Ko‘p spitsa',
  twin: 'Juft spitsa',
  mesh: 'Setka',
  deep: 'Chuqur',
};

/** front/rear — tutish koeffitsiyenti, peak — eng katta tutish burchagi (rad), slide — sirpanishdagi ulush, wear — yeyilish tezligi */
export const TIRES = {
  normal: { label: 'Oddiy', front: 1.0, rear: 1.0, peak: 0.14, slide: 0.85, spin: 0.62, wear: 1 },
  sport: { label: 'Sport', front: 1.14, rear: 1.14, peak: 0.12, slide: 0.86, spin: 0.62, wear: 1.3 },
  drift: { label: 'Drift', front: 1.12, rear: 0.86, peak: 0.17, slide: 0.84, spin: 0.56, wear: 1.7 },
} as const;

export const BRAKES = {
  stock: { label: 'Standart', g: 1.02 },
  sport: { label: 'Sport', g: 1.18 },
  ceramic: { label: 'Keramik', g: 1.3 },
} as const;

export const turboFactor = (spec: VehicleSpec, t: Tuning) => TURBO[t.turbo].power * (spec.turbo && t.turbo !== 'none' ? 0.9 : 1);

export const totalPower = (spec: VehicleSpec, t: Tuning) => Math.round(spec.power * ENGINE[t.engine].power * (1 + (turboFactor(spec, t) - 1) * 0.85));

export const maxTopSpeed = (spec: VehicleSpec, t: Pick<Tuning, 'engine' | 'turbo'>) =>
  Math.round((spec.topSpeed * (t.engine === 'race' ? 1.1 : t.engine === 'sport' ? 1.05 : 1) * (t.turbo === 's2' ? 1.04 : 1)) / 5) * 5;

export const defaultTuning = (spec: VehicleSpec): Tuning => ({
  color: spec.color,
  paint: spec.paint ?? 'metallic',
  engine: 'stock',
  tires: 'normal',
  brakes: 'stock',
  topSpeed: spec.topSpeed,
  gearbox: 'auto',
  rideHeight: 0,
  turbo: 'none',
  exhaust: 'stock',
  diff: spec.drive === 'AWD' ? 'lsd' : 'open',
  gearing: 'stock',
  disc: 1,
  caliper: spec.style === 'super' ? '#c58a12' : '#7b7f86',
  brakeForce: 1,
  brakeBias: spec.kind === 'bike' ? 0.6 : 0.62,
  abs: true,
  stiffness: 1,
  camber: 0,
  angleKit: 0,
  tireWidth: 0,
  pressure: 2.2,
  rims: 'stock',
  rimSize: 0,
  rimColor: '',
});
