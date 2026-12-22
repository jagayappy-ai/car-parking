/** Telefon (pult) va noutbuk orasidagi xabarlar. */
import type { CarId, Engine, Exhaust, Turbo } from '../vehicles/specs';

export type PultCommand = 'camera' | 'pause' | 'gearUp' | 'gearDown' | 'selR' | 'selN' | 'selD' | 'reset' | 'garage' | 'door';

export type PultMsg =
  /** s — rul (-1..1), g/b — gaz va tormoz (0..1), h — qo'l tormozi, k — signal */
  | { t: 'in'; n: number; s: number; g: number; b: number; h: 0 | 1; k: 0 | 1 }
  | { t: 'cmd'; c: PultCommand };

export interface Telemetry {
  t: 'tm';
  v: number;
  g: string;
  rpm: number;
  redline: number;
  /** drift ochkosi va umumiy ochko */
  d: number;
  total: number;
  /** sirpanish, shina chiyillashi (0..1) */
  sl: number;
  sc: number;
  /** g'ildirak yerda, ABS ishlayapti */
  gr: 0 | 1;
  abs: 0 | 1;
  /** urilish kuchi va tartib raqami; notekislik zarbasi */
  hit: number;
  hi: number;
  /** ballon yorilishi tartib raqami */
  bl: number;
  bm: number;
  bi: number;
}

export type HostMsg =
  | { t: 'st'; driving: boolean; paused: boolean; manual: boolean; name: string; camera: string; car: CarId; engine: Engine; exhaust: Exhaust; turbo: Turbo; top: number; doors: boolean }
  | Telemetry;

export const peerIdFor = (code: string) => `uzdrift-${code}`;
