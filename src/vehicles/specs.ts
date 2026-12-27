/** Mashinalar jadvali va tyuning sxemasi. Hisob-kitob (kuch, tezlanish, klass) — setup.ts da. */
import { BMW } from './bmw';

export type CarId = BmwId | 'm5' | 'm5f10' | 'm3' | 'mark2' | 'chaser' | 's13' | 'ferrari' | 'lambo' | 'nexia' | 'cobalt' | 's1000rr' | 'skyline';
export type BmwId =
  | 'm3gtr' | 'm4gt3' | 'm2g87' | 'm8gte' | 'csl_hommage' | 'm3e30' | 'm8wb' | 'i8' | 'm6f13' | 'm2f87' | 'm1procar' | 'z4gt3' | 'e38' | 'm4f82' | 'm3g80' | 'm4g82chrome'
  | 'm8comp' | 'm2turbo' | 'm4g82' | 'm3e46' | 'm8gteblack' | 'm5g90' | 'm5e34' | 'csl_e9' | 'mhybrid' | 'x6';
export type Tires = 'normal' | 'sport' | 'slick' | 'drift' | 'offroad';
export type Paint = 'metallic' | 'gloss' | 'matte' | 'satin' | 'chrome' | 'chameleon' | 'carbon';
export type Gearbox = 'auto' | 'manual';
export type Exhaust = 'stock' | 'sport' | 'open';
export type Drive = 'RWD' | 'FWD' | 'AWD';
export type RimId =
  | 'stock' | 'five' | 'six' | 'seven' | 'ten' | 'y' | 'twin' | 'multi' | 'mesh' | 'cross' | 'star' | 'blade' | 'turbine' | 'dish' | 'tri' | 'race' | 'aero' | 'steel';
/** Kuzov qismi varianti: zavodniki va uchta tyuning */
export type KitId = 'stock' | 'a' | 'b' | 'c';
export type SpoilerId = 'stock' | 'none' | 'lip' | 'duck' | 'gt' | 'swan' | 'big';
export type TipsId = 'stock' | 'dual' | 'quad' | 'oval' | 'side' | 'big';

export type DecalKind = 'stripe' | 'number' | 'text' | 'image' | 'set';
export type DecalSide = 'both' | 'left' | 'right' | 'top' | 'front' | 'rear';

/** Nakleyka: joyi va o'lchami kuzov tomonining ulushida (0..1), shuning uchun har mashinada ishlaydi. */
export interface Decal {
  id: number;
  kind: DecalKind;
  side: DecalSide;
  /** markaz: x — uzunlik bo'ylab (0 old, 1 orqa), y — pastdan yuqoriga */
  x: number;
  y: number;
  /** balandligi, tomon balandligiga nisbatan */
  size: number;
  angle: number;
  color: string;
  color2: string;
  /** matn/raqam; to'plam yoki chiziq uchun — variant nomi */
  text: string;
  /** kichraytirilgan rasm (data URL) */
  image?: string;
}

export interface Tuning {
  // Ko'rinish
  color: string;
  paint: Paint;
  /** Xameleonning ikkinchi rangi */
  color2: string;
  /** Oyna qoraligi 0..1 */
  tint: number;
  headColor: string;
  rideHeight: number; // sm
  camber: number; // daraja, 0 dan -10 gacha
  rims: RimId;
  rimSize: number; // dyuym, 0 = zavod
  rimWidth: number; // mm, zavoddan farq
  rimDepth: number; // 0..1
  rimColor: string; // '' = zavod
  tires: Tires;
  profile: number; // shina devori balandligi, zavodga nisbatan %, 100 = zavod
  tireText: string;
  tireTextColor: string;
  caliper: string;
  front: KitId;
  rear: KitId;
  sills: KitId;
  hood: KitId;
  arches: KitId;
  spoiler: SpoilerId;
  diffuser: KitId;
  tips: TipsId;
  decals: Decal[];
  // Texnik
  topSpeed: number; // km/soat
  power: number; // zavod quvvatiga ko'paytuvchi
  accel: number; // past uzatmalarning qisqaligi: tezlanish
  brakeForce: number;
  brakeBias: number; // old o'qdagi ulush
  handbrake: number;
  abs: boolean;
  steerSens: number;
  steerAngle: number; // g'ildirakning eng katta burilishi, daraja
  gripF: number;
  gripR: number;
  stiffness: number;
  damping: number;
  gearbox: Gearbox;
  gearing: number; // bosh uzatma ko'paytuvchisi
  drive: Drive;
  diff: number; // qulflanish 0..1
  assist: number; // drift yordami 0..1
  exhaust: Exhaust; // glushitel ovozi
  // Drift tutuni
  smokeColor: string;
  smokeDensity: number;
  smokeSize: number;
}

export interface VehicleSpec {
  id: CarId;
  brand: string;
  model: string;
  /** To'liq nomi: marka + model */
  name: string;
  /** Dvigatel tavsifi */
  engine: string;
  kind: 'car' | 'bike';
  style: 'sedan' | 'coupe' | 'super' | 'compact' | 'suv' | 'bike';
  /** public/models/<id>.glb bo'lmasa qidiriladigan eski nom */
  file?: string;
  /** GLB teskari qarab tursa: Math.PI, yonlama bo'lsa: ±Math.PI / 2 */
  modelYaw?: number;
  mass: number;
  power: number; // ot kuchi
  torque: [rpm: number, nm: number][];
  idle: number;
  redline: number;
  gears: number[];
  reverse: number;
  final: number;
  shiftTime: number;
  drive: Drive;
  topSpeed: number;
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
  /** Zavod sozlamasining standartdan farqi (disk, shina, qiyalik...) */
  factory?: Partial<Tuning>;
  /** Eshik chegaralari (uzunlikka nisbatan z): har ikki chegara orasida bitta eshik */
  doors: number[];
  /** Haydovchi ko'zi va rul markazi [x, y, z] — GLB uchun qo'lda aniqlanishi mumkin */
  cab?: { eye: [number, number, number]; wheel: [number, number, number] };
  turbo?: boolean;
  /** Zavod qanoti yechiladi: modeldagi hududi [z dan orqada, y dan yuqorida] yoki alohida tugun (true) */
  wing?: [z: number, y: number] | true;
  /** Elektromotor yordami (gibrid): ovozda g'uvillash, sekinda jim */
  electric?: boolean;
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'm5', brand: 'BMW', model: 'M5 E60', name: 'BMW M5 E60', engine: 'S85 V10 5.0 atmosfera', kind: 'car', style: 'sedan',
    file: 'bmw_m5_e60.glb', mass: 1830, power: 507,
    torque: [[1000, 300], [2000, 400], [3000, 450], [4000, 470], [5000, 490], [6100, 520], [7000, 500], [7750, 465], [8250, 420]],
    idle: 850, redline: 8250, gears: [3.99, 2.65, 1.81, 1.39, 1.16, 1.0, 0.83], reverse: 3.99, final: 3.62, shiftTime: 0.18,
    drive: 'RWD', topSpeed: 305, cylinders: 10,
    length: 4.855, width: 1.846, height: 1.46, wheelbase: 2.898, axleZ: -1.572, track: 1.55, wheelRadius: 0.343, wheelWidth: 0.27,
    frontWeight: 0.52, comHeight: 0.5, cdA: 0.68, downforce: 0.25, grip: 1.12, springHz: 1.9, color: '#1f3a5f',
    doors: [-0.165, 0.03, 0.215], cab: { eye: [-0.37, 1.12, 0.05], wheel: [-0.37, 0.87, -0.5] },
  },
  {
    id: 'm5f10', brand: 'BMW', model: 'M5 F10', name: 'BMW M5 F10', engine: 'S63 V8 4.4 biturbo', kind: 'car', style: 'sedan',
    file: 'bmw_m5_f10.glb', mass: 1870, power: 560, turbo: true,
    torque: [[1000, 380], [1500, 640], [2500, 690], [5000, 690], [5750, 670], [6500, 600], [7000, 540], [7200, 500]],
    idle: 700, redline: 7200, gears: [4.81, 2.59, 1.7, 1.27, 1.0, 0.81, 0.64], reverse: 3.95, final: 3.15, shiftTime: 0.1,
    drive: 'RWD', topSpeed: 305, cylinders: 8,
    length: 4.91, width: 1.891, height: 1.456, wheelbase: 2.974, axleZ: -1.623, track: 1.61, wheelRadius: 0.337, wheelWidth: 0.265,
    frontWeight: 0.52, comHeight: 0.52, cdA: 0.7, downforce: 0.3, grip: 1.14, springHz: 1.9, color: '#3a3d42',
    doors: [-0.165, 0.025, 0.215],
  },
  {
    id: 'm3', brand: 'BMW', model: 'M3 E92', name: 'BMW M3 E92', engine: 'S65 V8 4.0 atmosfera', kind: 'car', style: 'coupe',
    file: 'bmw_m3_e92.glb', mass: 1580, power: 420,
    torque: [[1000, 260], [2000, 310], [3000, 350], [3900, 400], [5000, 380], [6000, 370], [7000, 370], [8000, 360], [8300, 355], [8400, 330]],
    idle: 900, redline: 8400, gears: [4.06, 2.4, 1.58, 1.19, 1.0, 0.87], reverse: 3.73, final: 3.15, shiftTime: 0.12,
    drive: 'RWD', topSpeed: 250, cylinders: 8,
    length: 4.62, width: 1.82, height: 1.42, wheelbase: 2.76, axleZ: -1.48, track: 1.61, wheelRadius: 0.336, wheelWidth: 0.265, wing: true,
    frontWeight: 0.505, comHeight: 0.5, cdA: 0.66, downforce: 0.22, grip: 1.14, springHz: 1.95, color: '#1454b0',
    doors: [-0.175, 0.085],
  },
  {
    id: 'mark2', brand: 'Toyota', model: 'Mark II JZX100', name: 'Toyota Mark II JZX100', engine: '1JZ-GTE R6 2.5 turbo', kind: 'car', style: 'sedan',
    file: 'toyota_mark2.glb', mass: 1470, power: 280, turbo: true,
    torque: [[1000, 150], [2000, 290], [2400, 378], [4800, 378], [5500, 350], [6200, 317], [7000, 270]],
    idle: 800, redline: 7000, gears: [3.83, 2.36, 1.69, 1.31, 0.8], reverse: 3.58, final: 3.91, shiftTime: 0.16,
    drive: 'RWD', topSpeed: 250, cylinders: 6,
    length: 4.76, width: 1.82, height: 1.35, wheelbase: 2.73, axleZ: -1.512, track: 1.63, wheelRadius: 0.31, wheelWidth: 0.235,
    frontWeight: 0.54, comHeight: 0.48, cdA: 0.66, downforce: 0.05, grip: 1.04, springHz: 1.75, color: '#d9d9d4', paint: 'matte',
    doors: [-0.185, 0.02, 0.2],
  },
  {
    id: 'chaser', brand: 'Toyota', model: 'Chaser JZX100', name: 'Toyota Chaser JZX100', engine: '1JZ-GTE R6 2.5 turbo', kind: 'car', style: 'sedan',
    file: 'toyota_chaser.glb', mass: 1480, power: 280, turbo: true,
    torque: [[1000, 150], [2000, 290], [2400, 378], [4800, 378], [5500, 350], [6200, 317], [7000, 270]],
    idle: 800, redline: 7000, gears: [3.83, 2.36, 1.69, 1.31, 0.8], reverse: 3.58, final: 3.91, shiftTime: 0.16,
    drive: 'RWD', topSpeed: 250, cylinders: 6,
    length: 4.69, width: 1.76, height: 1.32, wheelbase: 2.655, axleZ: -1.428, track: 1.48, wheelRadius: 0.313, wheelWidth: 0.26,
    frontWeight: 0.54, comHeight: 0.5, cdA: 0.66, downforce: 0.08, grip: 1.04, springHz: 1.75, color: '#1d2024',
    doors: [-0.185, 0.02, 0.2], cab: { eye: [0.36, 1.05, -0.25], wheel: [0.36, 0.84, -0.6] }, wing: [1.95, 0.945],
  },
  {
    id: 's13', brand: 'Nissan', model: '180SX S13', name: 'Nissan 180SX S13', engine: 'SR20DET R4 2.0 turbo', kind: 'car', style: 'coupe',
    file: 'nissan_280sx.glb', mass: 1220, power: 205, turbo: true,
    torque: [[1000, 120], [2000, 190], [3000, 250], [4000, 275], [5000, 270], [6000, 240], [7000, 200], [7200, 180]],
    idle: 850, redline: 7200, gears: [3.32, 1.9, 1.31, 1.0, 0.76], reverse: 3.38, final: 4.36, shiftTime: 0.14,
    drive: 'RWD', topSpeed: 235, cylinders: 4,
    length: 4.52, width: 1.71, height: 1.29, wheelbase: 2.475, axleZ: -1.32, track: 1.5, wing: true, wheelRadius: 0.303, wheelWidth: 0.205,
    frontWeight: 0.55, comHeight: 0.46, cdA: 0.62, downforce: 0.04, grip: 1.04, springHz: 1.85, color: '#c9c8c2',
    doors: [-0.18, 0.1],
  },
  {
    id: 'ferrari', brand: 'Ferrari', model: 'F8 Tributo', name: 'Ferrari F8 Tributo', engine: 'F154 V8 3.9 biturbo', kind: 'car', style: 'super',
    file: 'ferrari.glb', mass: 1435, power: 720, turbo: true,
    torque: [[1000, 420], [2000, 620], [3250, 770], [5000, 750], [6000, 730], [7000, 720], [8000, 620]],
    idle: 1000, redline: 8000, gears: [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.66], reverse: 2.9, final: 4.44, shiftTime: 0.08,
    drive: 'RWD', topSpeed: 340, cylinders: 8,
    length: 4.611, width: 1.979, height: 1.2, wheelbase: 2.657, axleZ: -1.157, track: 1.664, wheelRadius: 0.345, wheelWidth: 0.29,
    frontWeight: 0.42, comHeight: 0.42, cdA: 0.66, downforce: 0.9, grip: 1.36, springHz: 2.3, color: '#a3120f',
    doors: [-0.19, 0.06],
  },
  {
    id: 'lambo', brand: 'Lamborghini', model: 'Huracán', name: 'Lamborghini Huracán', engine: 'V10 5.2 atmosfera', kind: 'car', style: 'super',
    file: 'lamborghini.glb', mass: 1553, power: 610,
    torque: [[1000, 300], [2000, 400], [3000, 440], [4000, 480], [5000, 520], [6500, 560], [7500, 545], [8250, 518], [8500, 490]],
    idle: 950, redline: 8500, gears: [3.13, 2.15, 1.65, 1.31, 1.08, 0.9, 0.76], reverse: 2.9, final: 4.3, shiftTime: 0.08,
    drive: 'AWD', topSpeed: 325, cylinders: 10,
    length: 4.549, width: 2.07, height: 1.1, wheelbase: 2.612, axleZ: -1.183, track: 1.81, wheelRadius: 0.33, wheelWidth: 0.325,
    frontWeight: 0.43, comHeight: 0.41, cdA: 0.68, downforce: 0.85, grip: 1.25, springHz: 2.3, color: '#c7a11b',
    doors: [-0.16, 0.13], cab: { eye: [-0.36, 0.86, -0.36], wheel: [-0.36, 0.65, -0.9] }, wing: [1.86, 0.86],
  },
  {
    id: 'nexia', brand: 'Daewoo', model: 'Nexia 2', name: 'Daewoo Nexia 2', engine: 'R4 1.5 16V', kind: 'car', style: 'compact',
    file: 'nexia.glb', mass: 1070, power: 85,
    torque: [[1000, 95], [2000, 115], [3200, 130], [4000, 126], [5000, 118], [5700, 106], [6200, 90]],
    idle: 800, redline: 6200, gears: [3.55, 1.95, 1.28, 0.97, 0.76], reverse: 3.33, final: 3.94, shiftTime: 0.3,
    drive: 'FWD', topSpeed: 175, cylinders: 4,
    length: 4.48, width: 1.662, height: 1.41, wheelbase: 2.478, axleZ: -1.31, track: 1.42, wheelRadius: 0.301, wheelWidth: 0.185,
    frontWeight: 0.61, comHeight: 0.52, cdA: 0.66, downforce: 0, grip: 0.95, springHz: 1.6, color: '#d9d9d6',
    doors: [-0.17, 0.035, 0.2],
  },
  {
    id: 'cobalt', brand: 'Chevrolet', model: 'Cobalt', name: 'Chevrolet Cobalt', engine: 'R4 1.5 16V', kind: 'car', style: 'compact',
    file: 'cobalt.glb', mass: 1150, power: 106,
    torque: [[1000, 100], [2000, 126], [3000, 137], [4000, 141], [5000, 138], [5800, 128], [6500, 105]],
    idle: 750, redline: 6500, gears: [3.73, 2.14, 1.41, 1.12, 0.89], reverse: 3.31, final: 3.94, shiftTime: 0.28,
    drive: 'FWD', topSpeed: 170, cylinders: 4,
    length: 4.479, width: 1.735, height: 1.514, wheelbase: 2.716, axleZ: -1.376, track: 1.5, wheelRadius: 0.323, wheelWidth: 0.21,
    frontWeight: 0.62, comHeight: 0.55, cdA: 0.68, downforce: 0, grip: 1.0, springHz: 1.6, color: '#8f9498',
    doors: [-0.18, 0.04, 0.22],
  },
  {
    id: 's1000rr', brand: 'BMW', model: 'S1000RR', name: 'BMW S1000RR', engine: 'R4 999 sm³', kind: 'bike', style: 'bike',
    file: 's1000rr.glb', mass: 272, power: 207,
    torque: [[2000, 65], [4000, 82], [6000, 90], [8000, 94], [9000, 101], [11000, 113], [12500, 111], [13500, 108], [14600, 95]],
    idle: 1300, redline: 14600, gears: [2.65, 2.09, 1.73, 1.5, 1.36, 1.26], reverse: 2.65, final: 4.37, shiftTime: 0.06,
    drive: 'RWD', topSpeed: 299, cylinders: 4,
    length: 2.073, width: 0.74, height: 1.15, wheelbase: 1.439, axleZ: -0.737, track: 0, wheelRadius: 0.317, wheelWidth: 0.19,
    frontWeight: 0.5, comHeight: 0.62, cdA: 0.36, downforce: 0.05, grip: 1.42, springHz: 2.2, color: '#e8e8e4',
    doors: [],
  },
  {
    id: 'skyline', brand: 'Nissan', model: 'Skyline GT500', name: 'Nissan Skyline GT500', engine: 'VQ30DETT V6 3.0 biturbo', kind: 'car', style: 'coupe',
    file: 'nissan_skyline.glb', mass: 1100, power: 480, turbo: true,
    torque: [[1000, 260], [2000, 420], [3200, 640], [4400, 706], [5600, 640], [6400, 520], [7200, 400]],
    idle: 1100, redline: 7200, gears: [2.9, 2.05, 1.58, 1.27, 1.06, 0.92], reverse: 2.8, final: 3.9, shiftTime: 0.07,
    drive: 'RWD', topSpeed: 300, cylinders: 6,
    length: 4.6, width: 1.9, height: 1.2, wheelbase: 2.631, axleZ: -1.356, track: 1.57, wheelRadius: 0.349, wheelWidth: 0.36,
    frontWeight: 0.5, comHeight: 0.4, cdA: 0.78, downforce: 1.6, grip: 1.42, springHz: 2.6, color: '#1c2f8f',
    doors: [-0.13, 0.1], cab: { eye: [0.36, 0.95, 0.1], wheel: [0.36, 0.7, -0.45] }, wing: [1.74, 0.855],
  },
];

VEHICLES.unshift(...BMW);

export const vehicleById = (id: CarId) => VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];

export const EXHAUST = { stock: 'Standart', sport: 'Sport', open: 'Ochiq' } as const;
export const DRIVES = { RWD: 'Orqa', FWD: 'Old', AWD: 'To‘liq' } as const;

/**
 * front/rear — tutish, peak — eng katta tutish burchagi (rad), slide — sirpanishda qoladigan ulush, spin — g'ildirak
 * aylanib ketganda yon tutish, wet — ho'l yo'lda yo'qotish, dirt — tuproqdagi tutish ko'paytuvchisi
 */
export const TIRES = {
  normal: { label: 'Oddiy', front: 1.0, rear: 1.0, peak: 0.14, slide: 0.85, spin: 0.62, wet: 0.34, dirt: 1 },
  sport: { label: 'Sport', front: 1.12, rear: 1.12, peak: 0.12, slide: 0.86, spin: 0.62, wet: 0.36, dirt: 0.94 },
  slick: { label: 'Slik', front: 1.28, rear: 1.28, peak: 0.1, slide: 0.84, spin: 0.6, wet: 0.6, dirt: 0.75 },
  drift: { label: 'Drift', front: 1.12, rear: 0.86, peak: 0.17, slide: 0.84, spin: 0.56, wet: 0.36, dirt: 0.94 },
  offroad: { label: 'Off-road', front: 0.88, rear: 0.88, peak: 0.18, slide: 0.9, spin: 0.68, wet: 0.24, dirt: 1.36 },
} as const satisfies Record<Tires, object>;

export const RIMS: Record<RimId, string> = {
  stock: 'Zavodniki', five: '5 kegay', six: '6 kegay', seven: '7 kegay', ten: '10 kegay', y: 'Y kegay', twin: 'Juft kegay', multi: 'Ko‘p kegay',
  mesh: 'To‘r', cross: 'X to‘r', star: 'Yulduz', blade: 'Qilich', turbine: 'Turbina', dish: 'Chuqur', tri: '3 kegay', race: 'Poyga', aero: 'Aero', steel: 'Temir',
};

export const SPOILERS: Record<SpoilerId, string> = { stock: 'Zavodniki', none: 'Yo‘q', lip: 'Lab', duck: 'Ducktail', gt: 'GT qanot', swan: 'Bo‘yin ustunli', big: 'Ulkan qanot' };
export const TIPS: Record<TipsId, string> = { stock: 'Zavodniki', dual: 'Ikkita', quad: 'To‘rtta', oval: 'Oval', side: 'Yondan', big: 'Bitta katta' };
export const KITS = {
  front: { label: 'Old bamper', a: 'Lab', b: 'Sport', c: 'Poyga' },
  rear: { label: 'Orqa bamper', a: 'Etak', b: 'Sport', c: 'Poyga' },
  sills: { label: 'Porog', a: 'Yupqa', b: 'Sport', c: 'Poyga' },
  hood: { label: 'Kapot', a: 'Tirqishli', b: 'Havo olgichli', c: 'Karbon' },
  arches: { label: 'Arka', a: 'Silliq keng', b: 'Boltli', c: 'Qutisimon' },
  diffuser: { label: 'Diffuzor', a: 'Kichik', b: 'Sport', c: 'Poyga' },
} as const;

export const PAINTS: Record<Paint, string> = { metallic: 'Metallik', gloss: 'Yaltiroq', satin: 'Atlas', matte: 'Matoviy', chrome: 'Xrom', chameleon: 'Xameleon', carbon: 'Karbon' };

/** Maksimal tezlik slayderining yuqori chegarasi */
export const topSpeedLimit = (spec: VehicleSpec) => Math.min(450, Math.ceil(Math.max(spec.topSpeed * 1.35, 240) / 5) * 5);

export const defaultTuning = (spec: VehicleSpec): Tuning => ({
  color: spec.color,
  paint: spec.paint ?? 'metallic',
  color2: '#7a3fd0',
  tint: 0,
  headColor: '#f1f5ff',
  rideHeight: 0,
  camber: 0,
  rims: 'stock',
  rimSize: 0,
  rimWidth: 0,
  rimDepth: 0.5,
  rimColor: '',
  tires: 'normal',
  profile: 100,
  tireText: '',
  tireTextColor: '#e8e6df',
  caliper: spec.style === 'super' ? '#c58a12' : '#7b7f86',
  front: 'stock',
  rear: 'stock',
  sills: 'stock',
  hood: 'stock',
  arches: 'stock',
  spoiler: 'stock',
  diffuser: 'stock',
  tips: 'stock',
  decals: [],
  topSpeed: spec.topSpeed,
  power: 1,
  accel: 1,
  brakeForce: 1,
  brakeBias: spec.kind === 'bike' ? 0.6 : 0.62,
  handbrake: 1,
  abs: true,
  steerSens: 1,
  steerAngle: 36,
  gripF: 1,
  gripR: 1,
  stiffness: 1,
  damping: 1,
  gearbox: 'auto',
  gearing: 1,
  drive: spec.drive,
  diff: 0.15,
  assist: 0.6,
  exhaust: 'stock',
  smokeColor: '#d9dadb',
  smokeDensity: 1,
  smokeSize: 1,
  ...spec.factory,
});
