/** O'yinlar ro'yxati. Yangi o'yin shu yerga qo'shiladi, o'zi faqat tanlanganda yuklanadi. */
import { CLUBS } from '../oyinlar/futbol/jamoalar';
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

/** O'yin sahifasidagi sozlama. Qiymat raqam bo'lib `Game.save` kalitida saqlanadi, o'yin uni o'zi o'qiydi. */
export interface Option {
  id: string;
  label: string;
  values: string[];
  start: number;
  /** qaysi o'yinchining kartasida turadi; bo'lmasa umumiy */
  slot?: 0 | 1;
  show?: (players: number, v: Record<string, number>) => boolean;
  /** ikkinchi o'yinchida bir xil qiymat bo'lmasligi kerak bo'lgan juft sozlama */
  unlike?: string;
}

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
  save?: string;
  options?: Option[];
}

const teams = CLUBS.map((c) => c.name);
const LEVELS = ['Oson', 'O‘rta', 'Qiyin'];

export const GAMES: Game[] = [
  {
    id: 'bozor-jangi', name: 'Bozor jangi', category: 'Jang', image: 'bozor-jangi', players: 2, pad: 'bozor',
    about: 'Bo‘ri aka to‘dasi bozor omboridagi hosilni olib ketdi. Palvon va Nilufar uni qaytarib keladi.',
    controls: [['F', 'J', 'Musht'], ['G', 'K', 'Tepish'], ['H', 'L', 'Sakrash'], ['R', 'I', 'Ushlash, sherikni turg‘azish']],
    load: () => import('../oyinlar/bozor'), save: 'bozor-sozlama',
    options: [
      { id: 'q0', label: 'Qahramon', values: ['Palvon', 'Nilufar'], start: 0, slot: 0, unlike: 'q1' },
      { id: 'q1', label: 'Qahramon', values: ['Palvon', 'Nilufar'], start: 1, slot: 1, unlike: 'q0' },
      { id: 'skill', label: 'Qiyinlik', values: LEVELS, start: 1 },
    ],
  },
  {
    id: 'laylak-uyi', name: 'Laylak uyi', category: 'Sarguzasht', image: 'laylak-uyi', players: 2, pad: 'laylak',
    about: 'Bahor yaqin. Yosh laylak cho‘p, latta va ip yig‘ib, minora tepasiga uya quradi.',
    controls: [['F', 'J', 'Sakrash, havoda ushlab tursa suzadi'], ['G', 'K', 'Cho‘qish, arqon tortish']],
    load: () => import('../oyinlar/laylak'), save: 'laylak-sozlama',
    options: [
      { id: 'r0', label: 'Pati', values: ['Oq', 'Pushti', 'Zafaron', 'Kulrang'], start: 0, slot: 0, unlike: 'r1' },
      { id: 'r1', label: 'Pati', values: ['Oq', 'Pushti', 'Zafaron', 'Kulrang'], start: 1, slot: 1, unlike: 'r0' },
    ],
  },
  {
    id: 'vodiy-futbol', name: 'Vodiy Futbol', category: 'Sport', image: 'vodiy-futbol', players: 2, pad: 'futbol',
    about: 'Sakkiz jamoa, 11 ga 11. Do‘stona o‘yin, kubok va mashg‘ulot.',
    controls: [['F', 'J', 'Pas / to‘p olish'], ['G', 'K', 'Bo‘sh joyga pas / sirpanish'], ['H', 'L', 'Uzun pas / o‘yinchi almashtirish'], ['R', 'I', 'Zarba / bosim'], ['T', 'O', 'Tezlik']],
    load: () => import('../oyinlar/futbol'), save: 'vodiy-futbol',
    options: [
      { id: 'a', label: 'Jamoa', values: teams, start: 0, slot: 0, unlike: 'b' },
      { id: 'b', label: 'Jamoa', values: teams, start: 1, slot: 1, unlike: 'a', show: (n, v) => n === 2 && !v.side },
      { id: 'side', label: 'Ikki o‘yinchi', values: ['Bir-biriga qarshi', 'Bir jamoada'], start: 0, show: (n) => n === 2 },
      { id: 'b', label: 'Raqib', values: teams, start: 1, unlike: 'a', show: (n, v) => n === 1 || !!v.side },
      { id: 'skill', label: 'Qiyinlik', values: LEVELS, start: 1, show: (n, v) => n === 1 || !!v.side },
      { id: 'len', label: 'Davomiylik', values: ['4 daqiqa', '6 daqiqa', '10 daqiqa'], start: 1 },
    ],
  },
  {
    id: 'drift', name: 'Drift', category: 'Poyga', image: 'drift', players: 2, pad: 'drift', route: '/drift',
    about: '38 mashina, o‘z garaji va tyuningi. Telefon rul bo‘ladi: burasiz, mashina buriladi.',
    controls: [['Telefon', 'Telefon', 'Rul, gaz va tormoz faqat telefonda']],
  },
];
/** Saqlangan sozlamalar; yo'q bo'lsa boshlang'ich qiymatlar */
export function loadOptions(g: Game): Record<string, number> {
  const v: Record<string, number> = {};
  g.options?.forEach((o) => (v[o.id] = o.start));
  try {
    return { ...v, ...(JSON.parse(localStorage.getItem(g.save ?? '') ?? '{}') as Record<string, number>) };
  } catch {
    return v;
  }
}
export function turn(g: Game, v: Record<string, number>, o: Option, d: number) {
  const n = o.values.length, step = (x: number) => (x + d + n) % n;
  const next = { ...v, [o.id]: step(v[o.id]) };
  if (o.unlike && next[o.id] === next[o.unlike]) {
    if (n === 2) next[o.unlike] = v[o.id];
    else next[o.id] = step(next[o.id]);
  }
  localStorage.setItem(g.save!, JSON.stringify(next));
  return next;
}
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
