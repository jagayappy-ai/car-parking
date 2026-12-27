/** Kod bilan yasalgan BMW'lar jadvali. O'lcham va quvvat taxminiy zavod ma'lumoti. */
import type { VehicleSpec } from './specs';

/** Quvvat va oborot chegarasidan moment egri chizig'i: past — shu ulushda boshlanadi */
const torque = (hp: number, red: number, turbo: boolean, peakAt = 0.86): [number, number][] => {
  const wp = (red * peakAt * Math.PI) / 30;
  const top = (hp * 735.5) / wp;
  const shape: [number, number][] = turbo ? [[0.12, 0.55], [0.22, 1.02], [0.32, 1.22], [0.62, 1.22], [peakAt, 1], [1, 0.8]] : [[0.12, 0.62], [0.28, 0.82], [0.45, 0.98], [0.62, 1.1], [0.75, 1.08], [peakAt, 1], [1, 0.84]];
  return shape.map(([r, k]) => [Math.round(red * r), Math.round(top * k)]);
};

type Base = Omit<VehicleSpec, 'brand' | 'name' | 'kind' | 'torque' | 'reverse' | 'comHeight' | 'wheelWidth'> & Partial<VehicleSpec>;
const car = (s: Base): VehicleSpec => ({
  brand: 'BMW',
  name: `BMW ${s.model}`,
  kind: 'car',
  torque: torque(s.power, s.redline, !!s.turbo),
  reverse: 3.5,
  comHeight: s.height * 0.34,
  wheelWidth: 0.28,
  ...s,
});

export const BMW: VehicleSpec[] = [
  car({
    id: 'm3gtr', model: 'M3 GTR E46', engine: 'P60 V8 4.0 atmosfera, poyga', style: 'coupe', mass: 1120, power: 450, idle: 1200, redline: 8000,
    gears: [2.9, 2.1, 1.65, 1.35, 1.13, 0.96], final: 3.7, shiftTime: 0.06, drive: 'RWD', topSpeed: 296, cylinders: 8,
    length: 4.49, width: 1.88, height: 1.37, wheelbase: 2.73, axleZ: -1.445, track: 1.57, wheelRadius: 0.333,
    frontWeight: 0.5, cdA: 0.74, downforce: 1.2, grip: 1.36, springHz: 2.6, color: '#8a8e94', paint: 'metallic', wing: true, doors: [-0.17, 0.1],
    factory: { camber: -2, caliper: '#8e1a14' },
  }),
  car({
    id: 'm3e46', model: 'M3 E46', engine: 'S54 R6 3.2 atmosfera', style: 'coupe', mass: 1495, power: 343, idle: 850, redline: 8000,
    gears: [4.23, 2.53, 1.67, 1.23, 1.0, 0.83], final: 3.62, shiftTime: 0.13, drive: 'RWD', topSpeed: 270, cylinders: 6,
    length: 4.49, width: 1.87, height: 1.37, wheelbase: 2.73, axleZ: -1.445, track: 1.56, wheelRadius: 0.333,
    frontWeight: 0.51, cdA: 0.66, downforce: 0.2, grip: 1.14, springHz: 2.0, color: '#13265a', paint: 'metallic', wing: true, doors: [-0.17, 0.1],
  }),
  car({
    id: 'm4gt3', model: 'M4 GT3', engine: 'P58 R6 3.0 biturbo, poyga', style: 'coupe', mass: 1290, power: 590, turbo: true, idle: 1300, redline: 7200,
    gears: [2.8, 2.05, 1.6, 1.3, 1.09, 0.93], final: 3.6, shiftTime: 0.05, drive: 'RWD', topSpeed: 285, cylinders: 6,
    length: 5.02, width: 2.04, height: 1.25, wheelbase: 2.92, axleZ: -1.53, track: 1.77, wheelRadius: 0.345,
    frontWeight: 0.5, cdA: 0.86, downforce: 2.0, grip: 1.45, springHz: 2.9, color: '#26282b', paint: 'carbon', wing: true, doors: [-0.17, 0.1],
    factory: { headColor: '#e02a1c', camber: -2.5, caliper: '#17181a' },
  }),
  car({
    id: 'm4g82chrome', model: 'M4 G82 Chrome', engine: 'S58 R6 3.0 biturbo, tyuning', style: 'coupe', mass: 1690, power: 650, turbo: true, idle: 800, redline: 7200,
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, shiftTime: 0.09, drive: 'RWD', topSpeed: 310, cylinders: 6,
    length: 4.79, width: 1.95, height: 1.39, wheelbase: 2.86, axleZ: -1.535, track: 1.77, wheelRadius: 0.35,
    frontWeight: 0.53, cdA: 0.74, downforce: 0.8, grip: 1.24, springHz: 2.3, color: '#c9cdd1', paint: 'chrome', wing: true, doors: [-0.17, 0.1],
    factory: { hood: 'c', camber: -2, headColor: '#6d7684', rideHeight: -1 },
  }),
  car({
    id: 'm4g82', model: 'M4 G82', engine: 'S58 R6 3.0 biturbo', style: 'coupe', mass: 1700, power: 530, turbo: true, idle: 750, redline: 7200,
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, shiftTime: 0.1, drive: 'RWD', topSpeed: 290, cylinders: 6,
    length: 4.79, width: 1.93, height: 1.39, wheelbase: 2.86, axleZ: -1.535, track: 1.7, wheelRadius: 0.35,
    frontWeight: 0.53, cdA: 0.72, downforce: 0.5, grip: 1.2, springHz: 2.1, color: '#8fae8c', paint: 'satin', wing: true, doors: [-0.17, 0.1],
    factory: { caliper: '#c58a12' },
  }),
  car({
    id: 'm3g80', model: 'M3 G80', engine: 'S58 R6 3.0 biturbo', style: 'sedan', mass: 1730, power: 510, turbo: true, idle: 750, redline: 7200,
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, shiftTime: 0.1, drive: 'RWD', topSpeed: 290, cylinders: 6,
    length: 4.79, width: 1.94, height: 1.43, wheelbase: 2.86, axleZ: -1.535, track: 1.71, wheelRadius: 0.35,
    frontWeight: 0.53, cdA: 0.74, downforce: 0.45, grip: 1.2, springHz: 2.1, color: '#a7abb0', paint: 'metallic', wing: true, doors: [-0.17, 0.03, 0.2],
    factory: { headColor: '#ff8a2a', caliper: '#c23b2c' },
  }),
  car({
    id: 'm8gte', model: 'M8 GTE', engine: 'P63 V8 4.0 biturbo, poyga', style: 'coupe', mass: 1250, power: 600, turbo: true, idle: 1300, redline: 7000,
    gears: [2.75, 2.0, 1.58, 1.3, 1.1, 0.95], final: 3.5, shiftTime: 0.05, drive: 'RWD', topSpeed: 300, cylinders: 8,
    length: 4.98, width: 2.05, height: 1.21, wheelbase: 2.88, axleZ: -1.55, track: 1.77, wheelRadius: 0.345,
    frontWeight: 0.49, cdA: 0.82, downforce: 2.1, grip: 1.47, springHz: 2.9, color: '#7c0f17', paint: 'gloss', wing: true, doors: [-0.15, 0.1],
    factory: { camber: -2.5, caliper: '#17181a' },
  }),
  car({
    id: 'm8gteblack', model: 'M8 GTE Black', engine: 'P63 V8 4.0 biturbo, poyga', style: 'coupe', mass: 1250, power: 600, turbo: true, idle: 1300, redline: 7000,
    gears: [2.75, 2.0, 1.58, 1.3, 1.1, 0.95], final: 3.5, shiftTime: 0.05, drive: 'RWD', topSpeed: 300, cylinders: 8,
    length: 4.98, width: 2.05, height: 1.21, wheelbase: 2.88, axleZ: -1.55, track: 1.77, wheelRadius: 0.345,
    frontWeight: 0.49, cdA: 0.82, downforce: 2.1, grip: 1.47, springHz: 2.9, color: '#0c0d0f', paint: 'gloss', wing: true, doors: [-0.15, 0.1],
    factory: { camber: -2.5, caliper: '#17181a' },
  }),
  car({
    id: 'm8wb', model: 'M8 F92 Widebody', engine: 'S63 V8 4.4 biturbo', style: 'coupe', mass: 1885, power: 625, turbo: true, idle: 700, redline: 7200,
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, shiftTime: 0.1, drive: 'AWD', topSpeed: 305, cylinders: 8,
    length: 4.87, width: 1.93, height: 1.36, wheelbase: 2.83, axleZ: -1.545, track: 1.72, wheelRadius: 0.352,
    frontWeight: 0.54, cdA: 0.72, downforce: 0.4, grip: 1.2, springHz: 2.0, color: '#124a9c', paint: 'metallic', wing: true, doors: [-0.17, 0.11],
    factory: { camber: -1.5, rideHeight: -1 },
  }),
  car({
    id: 'm8comp', model: 'M8 Competition', engine: 'S63 V8 4.4 biturbo', style: 'coupe', mass: 1885, power: 625, turbo: true, idle: 700, redline: 7200,
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, shiftTime: 0.1, drive: 'AWD', topSpeed: 305, cylinders: 8,
    length: 4.87, width: 1.93, height: 1.36, wheelbase: 2.83, axleZ: -1.545, track: 1.72, wheelRadius: 0.352,
    frontWeight: 0.54, cdA: 0.72, downforce: 0.4, grip: 1.2, springHz: 2.0, color: '#8d9196', paint: 'metallic', wing: true, doors: [-0.17, 0.11],
    factory: { caliper: '#27608a' },
  }),
  car({
    id: 'm2f87', model: 'M2 F87 Widebody', engine: 'N55 R6 3.0 turbo', style: 'coupe', mass: 1495, power: 370, turbo: true, idle: 750, redline: 7000,
    gears: [4.11, 2.32, 1.54, 1.18, 1.0, 0.85], final: 3.46, shiftTime: 0.13, drive: 'RWD', topSpeed: 270, cylinders: 6,
    length: 4.47, width: 1.9, height: 1.41, wheelbase: 2.69, axleZ: -1.415, wheelRadius: 0.335, track: 1.72,
    frontWeight: 0.52, cdA: 0.7, downforce: 0.25, grip: 1.15, springHz: 2.1, color: '#e6e7e6', paint: 'gloss', wing: true, doors: [-0.17, 0.1],
    factory: { rideHeight: -1 },
  }),
  car({
    id: 'm2turbo', model: 'M2 F87 Turbo', engine: 'R6 3.0, bitta ulkan turbina', style: 'coupe', mass: 1480, power: 700, turbo: true, idle: 750, redline: 7600,
    gears: [4.11, 2.32, 1.54, 1.18, 1.0, 0.85], final: 3.46, shiftTime: 0.13, drive: 'RWD', topSpeed: 300, cylinders: 6,
    length: 4.47, width: 1.9, height: 1.41, wheelbase: 2.69, axleZ: -1.415, wheelRadius: 0.335, track: 1.72,
    frontWeight: 0.52, cdA: 0.7, downforce: 0.25, grip: 1.16, springHz: 2.1, color: '#6b6d58', paint: 'metallic', wing: true, doors: [-0.17, 0.1],
    factory: { camber: -6, rideHeight: -3 },
  }),
  car({
    id: 'm2g87', model: 'M2 G87 Widebody', engine: 'S58 R6 3.0 biturbo', style: 'coupe', mass: 1700, power: 480, turbo: true, idle: 750, redline: 7200,
    gears: [4.11, 2.32, 1.54, 1.18, 1.0, 0.85], final: 3.46, shiftTime: 0.13, drive: 'RWD', topSpeed: 285, cylinders: 6,
    length: 4.58, width: 1.96, height: 1.4, wheelbase: 2.75, axleZ: -1.46, wheelRadius: 0.345, track: 1.72,
    frontWeight: 0.52, cdA: 0.7, downforce: 0.25, grip: 1.18, springHz: 2.1, color: '#6a21a6', paint: 'metallic', wing: true, doors: [-0.17, 0.1],
    factory: { rideHeight: -1, camber: -1.5 },
  }),
  car({
    id: 'm4f82', model: 'M4 F82', engine: 'S55 R6 3.0 biturbo', style: 'coupe', mass: 1530, power: 431, turbo: true, idle: 750, redline: 7600,
    gears: [4.81, 2.59, 1.7, 1.28, 1.0, 0.84, 0.67], final: 3.46, shiftTime: 0.1, drive: 'RWD', topSpeed: 280, cylinders: 6,
    length: 4.67, width: 1.9, height: 1.38, wheelbase: 2.81, axleZ: -1.495, track: 1.68, wheelRadius: 0.342,
    frontWeight: 0.52, cdA: 0.7, downforce: 0.4, grip: 1.17, springHz: 2.1, color: '#5f9fc4', paint: 'satin', wing: true, doors: [-0.17, 0.1],
    factory: { headColor: '#ffc62e', caliper: '#27608a' },
  }),
  car({
    id: 'm6f13', model: 'M6 F13 Widebody', engine: 'S63 V8 4.4 biturbo', style: 'coupe', mass: 1850, power: 560, turbo: true, idle: 700, redline: 7200,
    gears: [4.81, 2.59, 1.7, 1.28, 1.0, 0.84, 0.67], final: 3.15, shiftTime: 0.1, drive: 'RWD', topSpeed: 305, cylinders: 8,
    length: 4.9, width: 1.98, height: 1.37, wheelbase: 2.85, axleZ: -1.53, track: 1.79, wheelRadius: 0.35,
    frontWeight: 0.53, cdA: 0.73, downforce: 0.3, grip: 1.17, springHz: 1.95, color: '#4fa3dd', paint: 'chameleon', wing: true, doors: [-0.16, 0.11],
    factory: { color2: '#7a3fd0', rideHeight: -2, camber: -2 },
  }),
  car({
    id: 'm3e30', model: 'M3 E30', engine: 'S14 R4 2.3 atmosfera', style: 'coupe', mass: 1200, power: 200, idle: 900, redline: 7250,
    gears: [3.72, 2.4, 1.77, 1.26, 1.0], final: 3.25, shiftTime: 0.18, drive: 'RWD', topSpeed: 235, cylinders: 4,
    length: 4.35, width: 1.75, height: 1.37, wheelbase: 2.56, axleZ: -1.435, track: 1.61, wheelRadius: 0.308,
    frontWeight: 0.52, cdA: 0.66, downforce: 0.2, grip: 1.08, springHz: 2.0, color: '#e9e8e3', paint: 'gloss', wing: true, doors: [-0.17, 0.1],
    factory: { camber: -2.5, rideHeight: -2 },
  }),
  car({
    id: 'm5e34', model: 'M5 E34', engine: 'S38 R6 3.6 atmosfera', style: 'sedan', mass: 1670, power: 315, idle: 850, redline: 7200,
    gears: [3.51, 2.08, 1.35, 1.0, 0.81], final: 3.91, shiftTime: 0.2, drive: 'RWD', topSpeed: 255, cylinders: 6,
    length: 4.72, width: 1.75, height: 1.39, wheelbase: 2.76, axleZ: -1.52, track: 1.55, wheelRadius: 0.325,
    frontWeight: 0.52, cdA: 0.68, downforce: 0.05, grip: 1.04, springHz: 1.8, color: '#123f9b', paint: 'gloss', doors: [-0.17, 0.03, 0.2],
    factory: { rideHeight: -5, camber: -2 },
  }),
  car({
    id: 'e38', model: '7-seriya E38', engine: 'M62 V8 4.4 atmosfera', style: 'sedan', mass: 1850, power: 286, idle: 650, redline: 6200,
    gears: [3.55, 2.24, 1.55, 1.0, 0.79], final: 3.46, shiftTime: 0.24, drive: 'RWD', topSpeed: 250, cylinders: 8,
    length: 4.98, width: 1.95, height: 1.44, wheelbase: 2.93, axleZ: -1.61, track: 1.77, wheelRadius: 0.348,
    frontWeight: 0.51, cdA: 0.72, downforce: 0.2, grip: 1.06, springHz: 1.7, color: '#123524', paint: 'metallic', wing: true, doors: [-0.17, 0.03, 0.2],
    factory: { rideHeight: -7, camber: -4 },
  }),
  car({
    id: 'csl_e9', model: '3.0 CSL E9', engine: 'M49 R6 3.5 atmosfera, poyga', style: 'coupe', mass: 1060, power: 400, idle: 1200, redline: 8000,
    gears: [2.6, 1.8, 1.4, 1.15, 1.0], final: 3.7, shiftTime: 0.16, drive: 'RWD', topSpeed: 275, cylinders: 6,
    length: 4.63, width: 1.85, height: 1.37, wheelbase: 2.63, axleZ: -1.435, track: 1.63, wheelRadius: 0.322,
    frontWeight: 0.51, cdA: 0.72, downforce: 0.8, grip: 1.24, springHz: 2.2, color: '#ecebe6', paint: 'gloss', wing: true, doors: [-0.14, 0.1],
    factory: { camber: -2 },
  }),
  car({
    id: 'csl_hommage', model: '3.0 CSL Hommage', engine: 'R6 3.0 turbo', style: 'coupe', mass: 1400, power: 400, turbo: true, idle: 750, redline: 7000,
    gears: [4.4, 2.6, 1.72, 1.3, 1.0, 0.82], final: 3.3, shiftTime: 0.11, drive: 'RWD', topSpeed: 280, cylinders: 6,
    length: 4.7, width: 1.95, height: 1.3, wheelbase: 2.75, axleZ: -1.45, track: 1.77, wheelRadius: 0.352,
    frontWeight: 0.51, cdA: 0.68, downforce: 0.4, grip: 1.19, springHz: 2.1, color: '#0f6b41', paint: 'metallic', wing: true, doors: [-0.13, 0.13],
    factory: { caliper: '#c58a12' },
  }),
  car({
    id: 'i8', model: 'i8 Widebody', engine: 'B38 R3 1.5 turbo + elektromotor', style: 'super', mass: 1560, power: 374, turbo: true, electric: true, idle: 800, redline: 6600,
    gears: [4.2, 2.5, 1.65, 1.25, 1.0, 0.8], final: 3.6, shiftTime: 0.12, drive: 'AWD', topSpeed: 255, cylinders: 3,
    length: 4.69, width: 1.94, height: 1.29, wheelbase: 2.8, axleZ: -1.365, track: 1.77, wheelRadius: 0.35,
    frontWeight: 0.49, cdA: 0.58, downforce: 0.4, grip: 1.16, springHz: 2.0, color: '#d8430f', paint: 'metallic', doors: [-0.18, 0.08],
    factory: { rideHeight: -2 },
  }),
  car({
    id: 'm1procar', model: 'M1 Procar', engine: 'M88/1 R6 3.5 atmosfera, poyga', style: 'super', mass: 1020, power: 470, idle: 1300, redline: 9000,
    gears: [2.6, 1.8, 1.38, 1.13, 0.97], final: 4.2, shiftTime: 0.15, drive: 'RWD', topSpeed: 305, cylinders: 6,
    length: 4.36, width: 1.95, height: 1.14, wheelbase: 2.56, axleZ: -1.2, track: 1.73, wheelRadius: 0.32,
    frontWeight: 0.44, cdA: 0.72, downforce: 1.4, grip: 1.36, springHz: 2.6, color: '#101d4e', paint: 'gloss', wing: true, doors: [-0.16, 0.1],
    factory: { camber: -2 },
  }),
  car({
    id: 'z4gt3', model: 'Z4 GT3 E89', engine: 'P65 V8 4.4 atmosfera, poyga', style: 'coupe', mass: 1200, power: 515, idle: 1200, redline: 9000,
    gears: [2.7, 1.95, 1.55, 1.27, 1.07, 0.92], final: 4.0, shiftTime: 0.05, drive: 'RWD', topSpeed: 290, cylinders: 8,
    length: 4.39, width: 2.01, height: 1.21, wheelbase: 2.51, axleZ: -1.275, track: 1.75, wheelRadius: 0.34,
    frontWeight: 0.49, cdA: 0.82, downforce: 1.8, grip: 1.42, springHz: 2.8, color: '#8c36a8', paint: 'chameleon', wing: true, doors: [-0.1, 0.14],
    factory: { color2: '#c4743c', camber: -2.5 },
  }),
  car({
    id: 'm5g90', model: 'M5 G90', engine: 'S68 V8 4.4 biturbo gibrid', style: 'sedan', mass: 2435, power: 727, turbo: true, electric: true, idle: 650, redline: 7200,
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, shiftTime: 0.1, drive: 'AWD', topSpeed: 305, cylinders: 8,
    length: 5.1, width: 1.97, height: 1.5, wheelbase: 3.01, axleZ: -1.66, track: 1.73, wheelRadius: 0.365,
    frontWeight: 0.51, cdA: 0.74, downforce: 0.3, grip: 1.2, springHz: 1.95, color: '#6b7076', paint: 'metallic', wing: true, doors: [-0.17, 0.03, 0.2],
    factory: { tint: 0.3 },
  }),
  car({
    id: 'mhybrid', model: 'M Hybrid V8', engine: 'P66/3 V8 4.0 biturbo gibrid, poyga', style: 'super', mass: 1040, power: 670, turbo: true, electric: true, idle: 1400, redline: 8000,
    gears: [2.6, 1.95, 1.58, 1.32, 1.13, 0.98, 0.87], final: 3.6, shiftTime: 0.035, drive: 'RWD', topSpeed: 340, cylinders: 8,
    length: 4.99, width: 1.99, height: 1.18, wheelbase: 3.15, axleZ: -1.475, track: 1.68, wheelRadius: 0.35,
    frontWeight: 0.47, cdA: 0.78, downforce: 3.0, grip: 1.55, springHz: 3.2, color: '#f0f0ee', paint: 'gloss', wing: true, doors: [-0.17, 0.05],
    factory: { camber: -2 },
  }),
  car({
    id: 'x6', model: 'X6 E71 Off-road', engine: 'S63 V8 4.4 biturbo', style: 'suv', mass: 2250, power: 555, turbo: true, idle: 700, redline: 7000,
    gears: [4.17, 2.34, 1.52, 1.14, 0.87, 0.69], final: 3.91, shiftTime: 0.15, drive: 'AWD', topSpeed: 230, cylinders: 8,
    length: 4.88, width: 1.98, height: 1.88, wheelbase: 2.93, axleZ: -1.58, track: 1.75, wheelRadius: 0.42, comHeight: 0.72,
    frontWeight: 0.51, cdA: 1.05, downforce: 0, grip: 1.12, springHz: 1.6, color: '#ecedeb', paint: 'gloss', doors: [-0.16, 0.03, 0.2],
    factory: { tires: 'offroad', caliper: '#4f8f4a' },
  }),
];
