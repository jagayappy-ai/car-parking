/** Drift maydoni: boshlang'ich asfalt maydonchasidagi belgilangan zonalar (ichida ochko ×2). */
import { SPAWN, heightAt } from './terrain';

export interface Zone {
  x: number;
  z: number;
  r: number;
  name: string;
}

export const ZONES: Zone[] = [
  { x: SPAWN.x + 29, z: SPAWN.z - 29, r: 23, name: 'Doira' },
  { x: SPAWN.x - 10, z: SPAWN.z + 38, r: 17, name: 'Sakkizlik' },
  { x: SPAWN.x - 40, z: SPAWN.z - 14, r: 15, name: 'Burchak' },
];

export function zoneAt(x: number, z: number) {
  return ZONES.find((c) => Math.hypot(x - c.x, z - c.z) < c.r);
}

export const zoneHeight = (z: Zone) => heightAt(z.x, z.z);
