export type CarId = 'm5' | 'ferrari' | 'lambo' | 'nexia' | 'cobalt' | 's1000rr';
export type Engine = 'stock' | 'sport' | 'race';
export type Tires = 'normal' | 'sport' | 'drift';
export type Brakes = 'stock' | 'sport' | 'ceramic';
export type Paint = 'metallic' | 'matte';
export type Gearbox = 'auto' | 'manual';

export interface Tuning {
  color: string;
  paint: Paint;
  engine: Engine;
  tires: Tires;
  brakes: Brakes;
  topSpeed: number; // km/soat, cheklagich
  gearbox: Gearbox;
  rideHeight: number; // sm
}

export interface VehicleSpec {
  id: CarId;
  name: string;
  note: string;
  kind: 'car' | 'bike';
  style: 'sedan' | 'super' | 'compact' | 'bike';
  file: string;
  /** GLB teskari qarab tursa: Math.PI, yonlama bo'lsa: ±Math.PI / 2 */
  modelYaw: number;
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
}

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'm5', name: 'BMW M5 E60', note: 'V10 5.0 · orqa yuritma', kind: 'car', style: 'sedan',
    file: 'bmw_m5_e60.glb', modelYaw: 0, mass: 1830, power: 507,
    torque: [[1000, 300], [2000, 400], [3000, 450], [4000, 470], [5000, 490], [6100, 520], [7000, 500], [7750, 465], [8250, 420]],
    idle: 850, redline: 8250, gears: [3.99, 2.65, 1.81, 1.39, 1.16, 1.0, 0.83], reverse: 3.99, final: 3.62, shiftTime: 0.18,
    drive: 'RWD', topSpeed: 305, zeroTo100: 4.7, cylinders: 10,
    length: 4.86, width: 1.85, height: 1.47, wheelbase: 2.89, track: 1.58, wheelRadius: 0.345, wheelWidth: 0.27,
    frontWeight: 0.52, comHeight: 0.5, cdA: 0.68, downforce: 0.25, grip: 1.12, springHz: 1.9, color: '#1f3a5f',
  },
  {
    id: 'ferrari', name: 'Ferrari F8', note: 'V8 3.9 biturbo · orqa yuritma', kind: 'car', style: 'super',
    file: 'ferrari.glb', modelYaw: 0, mass: 1435, power: 720,
    torque: [[1000, 420], [2000, 620], [3250, 770], [5000, 750], [6000, 730], [7000, 720], [8000, 620]],
    idle: 1000, redline: 8000, gears: [3.08, 2.19, 1.63, 1.29, 1.03, 0.84, 0.66], reverse: 2.9, final: 4.44, shiftTime: 0.08,
    drive: 'RWD', topSpeed: 340, zeroTo100: 2.9, cylinders: 8,
    length: 4.61, width: 1.98, height: 1.21, wheelbase: 2.65, track: 1.66, wheelRadius: 0.35, wheelWidth: 0.31,
    frontWeight: 0.42, comHeight: 0.42, cdA: 0.66, downforce: 0.9, grip: 1.36, springHz: 2.3, color: '#a3120f',
  },
  {
    id: 'lambo', name: 'Lamborghini Huracán', note: 'V10 5.2 · to‘liq yuritma', kind: 'car', style: 'super',
    file: 'lamborghini.glb', modelYaw: 0, mass: 1553, power: 610,
    torque: [[1000, 300], [2000, 400], [3000, 440], [4000, 480], [5000, 520], [6500, 560], [7500, 545], [8250, 518], [8500, 490]],
    idle: 950, redline: 8500, gears: [3.13, 2.15, 1.65, 1.31, 1.08, 0.9, 0.76], reverse: 2.9, final: 4.3, shiftTime: 0.08,
    drive: 'AWD', topSpeed: 325, zeroTo100: 3.2, cylinders: 10,
    length: 4.46, width: 1.93, height: 1.17, wheelbase: 2.62, track: 1.65, wheelRadius: 0.35, wheelWidth: 0.31,
    frontWeight: 0.43, comHeight: 0.41, cdA: 0.68, downforce: 0.85, grip: 1.25, springHz: 2.3, color: '#c7a11b',
  },
  {
    id: 'nexia', name: 'Daewoo Nexia', note: '1.5 16V · old yuritma', kind: 'car', style: 'compact',
    file: 'nexia.glb', modelYaw: 0, mass: 1070, power: 85,
    torque: [[1000, 95], [2000, 115], [3200, 130], [4000, 126], [5000, 118], [5700, 106], [6200, 90]],
    idle: 800, redline: 6200, gears: [3.55, 1.95, 1.28, 0.97, 0.76], reverse: 3.33, final: 3.94, shiftTime: 0.3,
    drive: 'FWD', topSpeed: 175, zeroTo100: 12.5, cylinders: 4,
    length: 4.48, width: 1.66, height: 1.39, wheelbase: 2.52, track: 1.42, wheelRadius: 0.29, wheelWidth: 0.19,
    frontWeight: 0.61, comHeight: 0.52, cdA: 0.66, downforce: 0, grip: 0.95, springHz: 1.6, color: '#d9d9d6',
  },
  {
    id: 'cobalt', name: 'Chevrolet Cobalt', note: '1.5 16V · old yuritma', kind: 'car', style: 'compact',
    file: 'cobalt.glb', modelYaw: 0, mass: 1150, power: 106,
    torque: [[1000, 100], [2000, 126], [3000, 137], [4000, 141], [5000, 138], [5800, 128], [6500, 105]],
    idle: 750, redline: 6500, gears: [3.73, 2.14, 1.41, 1.12, 0.89], reverse: 3.31, final: 3.94, shiftTime: 0.28,
    drive: 'FWD', topSpeed: 170, zeroTo100: 11.7, cylinders: 4,
    length: 4.48, width: 1.74, height: 1.51, wheelbase: 2.62, track: 1.5, wheelRadius: 0.31, wheelWidth: 0.2,
    frontWeight: 0.62, comHeight: 0.55, cdA: 0.68, downforce: 0, grip: 1.0, springHz: 1.6, color: '#8f9498',
  },
  {
    id: 's1000rr', name: 'BMW S1000RR', note: '999 sm³ · mototsikl', kind: 'bike', style: 'bike',
    file: 's1000rr.glb', modelYaw: 0, mass: 272, power: 207,
    torque: [[2000, 65], [4000, 82], [6000, 90], [8000, 94], [9000, 101], [11000, 113], [12500, 111], [13500, 108], [14600, 95]],
    idle: 1300, redline: 14600, gears: [2.65, 2.09, 1.73, 1.5, 1.36, 1.26], reverse: 2.65, final: 4.37, shiftTime: 0.06,
    drive: 'RWD', topSpeed: 299, zeroTo100: 3.1, cylinders: 4,
    length: 2.07, width: 0.74, height: 1.15, wheelbase: 1.44, track: 0, wheelRadius: 0.31, wheelWidth: 0.17,
    frontWeight: 0.5, comHeight: 0.62, cdA: 0.36, downforce: 0.05, grip: 1.42, springHz: 2.2, color: '#e8e8e4',
  },
];

export const vehicleById = (id: CarId) => VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];

export const ENGINE = {
  stock: { label: 'Standart', power: 1, rpm: 0 },
  sport: { label: 'Sport', power: 1.18, rpm: 200 },
  race: { label: 'Poyga', power: 1.4, rpm: 500 },
} as const;

/** front/rear — tutish koeffitsiyenti, peak — eng katta tutish burchagi (rad), slide — sirpanishdagi ulush */
export const TIRES = {
  normal: { label: 'Oddiy', front: 1.0, rear: 1.0, peak: 0.14, slide: 0.85, spin: 0.62 },
  sport: { label: 'Sport', front: 1.14, rear: 1.14, peak: 0.12, slide: 0.86, spin: 0.62 },
  drift: { label: 'Drift', front: 1.12, rear: 0.86, peak: 0.17, slide: 0.84, spin: 0.56 },
} as const;

export const BRAKES = {
  stock: { label: 'Standart', g: 0.9 },
  sport: { label: 'Sport', g: 1.1 },
  ceramic: { label: 'Keramik', g: 1.3 },
} as const;

export const maxTopSpeed = (spec: VehicleSpec, engine: Engine) =>
  Math.round((spec.topSpeed * (engine === 'race' ? 1.1 : engine === 'sport' ? 1.05 : 1)) / 5) * 5;

export const defaultTuning = (spec: VehicleSpec): Tuning => ({
  color: spec.color,
  paint: 'metallic',
  engine: 'stock',
  tires: 'normal',
  brakes: 'stock',
  topSpeed: spec.topSpeed,
  gearbox: 'auto',
  rideHeight: 0,
});
