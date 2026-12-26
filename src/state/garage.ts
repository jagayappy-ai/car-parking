/** Garaj ekranining holati: qaysi bo'lim ochiq, kamera qayerga qaraydi. Saqlanmaydi. */
import { create } from 'zustand';
import type { ClassId } from '../vehicles/setup';

export type Screen = 'main' | 'cars' | 'looks' | 'tech' | 'settings';
/** Kamera qaraydigan joy */
export type Focus = 'car' | 'front' | 'rear' | 'side' | 'wheel' | 'hood' | 'wing';

interface GarageState {
  screen: Screen;
  focus: Focus;
  cls: ClassId | null;
  /** Hamma mashinalar ekranida 2-o'yinchi mashinasi tanlanyaptimi */
  second: boolean;
  /** Xona chizilishga tayyor */
  ready: boolean;
  /** Tutun sinovi tugash vaqti (performance.now) */
  smokeUntil: number;
  open: (screen: Screen, second?: boolean) => void;
  look: (focus: Focus) => void;
  setClass: (cls: ClassId | null) => void;
  testSmoke: () => void;
}

export const useGarage = create<GarageState>()((set) => ({
  screen: 'main',
  focus: 'car',
  cls: null,
  second: false,
  ready: false,
  smokeUntil: 0,
  open: (screen, second = false) => set({ screen, second, focus: 'car' }),
  look: (focus) => set({ focus }),
  setClass: (cls) => set({ cls }),
  testSmoke: () => set({ smokeUntil: performance.now() + 4200, focus: 'rear' }),
}));
