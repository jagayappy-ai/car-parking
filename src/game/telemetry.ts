/** Har kadrda o'zgaradigan holat. React holatiga kirmaydi — qayta render bo'lmasin. */
import { Vector3 } from 'three';
import { SPAWN } from '../world/terrain';

/** 2-o'yinchi birinchisidan shu masofada yonma-yon paydo bo'ladi. */
export const SPAWN_GAP = 6;

export const makeTelemetry = (player = 0) => ({
  position: new Vector3(SPAWN.x + player * SPAWN_GAP, 0, SPAWN.z),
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
  /** Ballon yeyilishi (0..1) va yorilish tartib raqami */
  wear: [0, 0, 0, 0] as number[],
  blowId: 0,
  /** Drift rejimi: ochko hisoblanadimi, zona nomi, bonus matni */
  scoring: false,
  zone: '',
  note: '',
  best: 0,
});

/** [0] — 1-o'yinchi (telefon 1), [1] — 2-o'yinchi. */
export const telemetries = [makeTelemetry(0), makeTelemetry(1)];
export const telemetry = telemetries[0];
