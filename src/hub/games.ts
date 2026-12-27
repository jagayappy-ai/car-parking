/** O'yinlar ro'yxati. Yangi o'yin shu yerga qo'shiladi, o'zi faqat tanlanganda yuklanadi. */
import type { Pad } from './pads';
import type { PadKind, Panel } from './protocol';
import type { Sound } from './sound';

export type Category = 'Jang' | 'Sarguzasht' | 'Sport' | 'Poyga';
export const CATEGORIES: Category[] = ['Jang', 'Sarguzasht', 'Sport', 'Poyga'];

export interface GameCtx {
  root: HTMLElement;
  players: 1 | 2;
  pads: Pad[];
  sound: Sound;
  /** telefon tugmalarining yozuvi */
  labels: (slot: number, list: string[]) => void;
  buzz: (slot: number, pattern: number[]) => void;
  /** telefondagi menyu */
  panel: (p: Panel | null) => void;
  exit: () => void;
}
export interface GameHandle {
  setPaused: (on: boolean) => void;
  dispose: () => void;
  onPanel?: (id: string, d: number, slot: number) => void;
  /** pauza oynasidagi qo'shimcha tugma (masalan, almashtirish) */
  extra?: { label: string; open: () => void };
}
export type GameFactory = (ctx: GameCtx) => GameHandle;

export interface Game {
  id: string;
  name: string;
  category: Category;
  about: string;
  /** public/oyinlar/<image>.webp — kadr, <image>-kadr.webp — 12 ta kadrli tasma */
  image: string;
  players: 1 | 2;
  pad: PadKind;
  /** [klaviatura 1, klaviatura 2, nima qiladi] */
  controls: [string, string, string][];
  /** alohida sahifasi bor o'yin (Drift) */
  route?: string;
  load?: () => Promise<{ default: GameFactory }>;
  soon?: boolean;
}

export const GAMES: Game[] = [
  {
    id: 'bozor-jangi', name: 'Bozor jangi', category: 'Jang', image: 'bozor-jangi', players: 2, pad: 'bozor',
    about: 'Bo‘ri aka to‘dasi bozor omboridagi hosilni olib ketdi. Palvon va Nilufar uni qaytarib keladi.',
    controls: [['F', 'J', 'Musht'], ['G', 'K', 'Tepish'], ['H', 'L', 'Sakrash'], ['R', 'I', 'Ushlash, sherikni turg‘azish']],
    load: () => import('../oyinlar/bozor'),
  },
  {
    id: 'laylak-uyi', name: 'Laylak uyi', category: 'Sarguzasht', image: 'laylak-uyi', players: 2, pad: 'laylak',
    about: 'Bahor yaqin. Yosh laylak cho‘p, latta va ip yig‘ib, minora tepasiga uya quradi.',
    controls: [['F', 'J', 'Sakrash, havoda ushlab tursa suzadi'], ['G', 'K', 'Cho‘qish, arqon tortish']],
    load: () => import('../oyinlar/laylak'),
  },
  {
    id: 'vodiy-futbol', name: 'Vodiy Futbol', category: 'Sport', image: 'vodiy-futbol', players: 2, pad: 'futbol',
    about: 'Sakkiz jamoa, 11 ga 11. Do‘stona o‘yin, kubok va mashg‘ulot.',
    controls: [['F', 'J', 'Pas / to‘p olish'], ['G', 'K', 'Bo‘sh joyga pas / sirpanish'], ['H', 'L', 'Uzun pas / o‘yinchi almashtirish'], ['R', 'I', 'Zarba / bosim'], ['T', 'O', 'Tezlik']],
    load: () => import('../oyinlar/futbol'),
  },
  {
    id: 'drift', name: 'Drift', category: 'Poyga', image: 'drift', players: 2, pad: 'drift', route: '/drift',
    about: '38 mashina, o‘z garaji va tyuningi. Telefon rul bo‘ladi: burasiz, mashina buriladi.',
    controls: [['Telefon', 'Telefon', 'Rul, gaz va tormoz faqat telefonda']],
  },
];
export const gameById = (id: string) => GAMES.find((g) => g.id === id);

const RECENT = 'oxirgi-oyinlar';
export const recentGames = (): Game[] => {
  try {
    return (JSON.parse(localStorage.getItem(RECENT) ?? '[]') as string[]).map(gameById).filter((g): g is Game => !!g);
  } catch {
    return [];
  }
};
export const remember = (id: string) => localStorage.setItem(RECENT, JSON.stringify([id, ...recentGames().map((g) => g.id).filter((x) => x !== id)].slice(0, 4)));
