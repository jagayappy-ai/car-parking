/** Har kadrda o'zgaradigan holat. React holatiga kirmaydi — qayta render bo'lmasin. */
import { Vector3 } from 'three';
import { SPAWN } from '../world/terrain';

export const telemetry = {
  position: new Vector3(SPAWN.x, 0, SPAWN.z),
  speed: 0,
  rpm: 0,
  redline: 8000,
  gear: '1',
  throttle: 0,
  screech: 0,
  drifting: false,
  angle: 0, // daraja
  scrapeUntil: 0,
  /** Kamera va kuzov silkinishi (0..1), o'zi so'nadi. */
  shake: 0,
  /** Telefonga yuboriladigan holat */
  slip: 0,
  grounded: true,
  abs: false,
  hit: 0,
  hitId: 0,
  bump: 0,
  bumpId: 0,
  score: { total: 0, current: 0, mult: 1 },
};
