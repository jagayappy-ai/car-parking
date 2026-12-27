/** Katalog o'yinlari: telefon (pult) va noutbuk orasidagi xabarlar. */
export type PadKind = 'bozor' | 'laylak' | 'futbol' | 'drift';

export interface PanelRow {
  id: string;
  label: string;
  value: string;
}
/** Telefonda ko'rinadigan menyu: qatorlar chapga-o'ngga almashadi, tugmalar bosiladi */
export interface Panel {
  title: string;
  text?: string;
  rows: PanelRow[];
  buttons: { id: string; label: string; main?: boolean }[];
}

export type ToPhone =
  | {
      t: 'st';
      to: string;
      slot: number; // -1: joy yo'q
      game: string;
      title: string;
      phase: 'katalog' | 'sahifa' | 'oyin';
      players: 1 | 2;
      joined: [boolean, boolean];
      pad: PadKind | '';
      labels: string[];
      paused: boolean;
      panel: Panel | null;
      /** pauzadagi qo'shimcha tugma yozuvi */
      extra: string;
      drift?: { code: string; p: 1 | 2 };
    }
  | { t: 'bz'; to: string; p: number[] };

/** i — telefon raqami (shu oyna uchun doimiy), k — buyruq tartibi: bir buyruq bir necha marta yuborilsa ham bir marta bajariladi */
/** o — QR kodda yozilgan o'rin (1 yoki 2), bo'lmasa 0 */
export type ToHost =
  | { t: 'pad'; i: string; o?: number; n: number; b: number; x: number; y: number; c: number[] }
  | { t: 'cmd'; i: string; o?: number; k: number; c: 'pause' | 'exit' | 'start' }
  | { t: 'set'; i: string; o?: number; k: number; id: string; d: number };

export const COLORS = ['#d9694a', '#5b9aa0'] as const;
