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
];
