import { create } from 'zustand';
import { audios } from '../game/audio';

export type Phase = 'garage' | 'lobby' | 'drive';
export type CameraMode = 'chase' | 'hood' | 'cockpit' | 'free';

export const CAMERA_LABEL: Record<CameraMode, string> = { chase: 'Orqadan', hood: 'Kapotdan', cockpit: 'Salon', free: 'Erkin' };
const ORDER: CameraMode[] = ['chase', 'hood', 'cockpit', 'free'];

interface Game {
  phase: Phase;
  paused: boolean;
  /** O'yin sahnasi va mashina chizilishga tayyor */
  ready: boolean;
  camera: CameraMode;
  resets: number;
  /** 2-o'yinchi: kamera, qayta qo'yish, eshiklar */
  camera2: CameraMode;
  resets2: number;
  doors2: boolean;
  /** Eshiklar ochiqmi */
  doors: boolean;
  /** Garajda salon ko'rinishi */
  inside: boolean;
  setPhase: (phase: Phase) => void;
  setPaused: (paused: boolean) => void;
  nextCamera: (p?: number) => void;
  requestReset: (p?: number) => void;
  toggleDoors: (open?: boolean, p?: number) => void;
  setInside: (inside: boolean) => void;
}

export const useGame = create<Game>()((set, get) => ({
  phase: 'garage',
  paused: false,
  ready: false,
  camera: 'chase',
  resets: 0,
  camera2: 'chase',
  resets2: 0,
  doors2: false,
  doors: false,
  inside: false,
  setPhase: (phase) => set({ phase, paused: false, doors: false, doors2: false, inside: false }),
  setPaused: (paused) => set({ paused }),
  nextCamera: (p = 0) =>
    set((s) => (p ? { camera2: ORDER[(ORDER.indexOf(s.camera2) + 1) % ORDER.length] } : { camera: ORDER[(ORDER.indexOf(s.camera) + 1) % ORDER.length] })),
  requestReset: (p = 0) => set((s) => (p ? { resets2: s.resets2 + 1, paused: false } : { resets: s.resets + 1, paused: false })),
  toggleDoors: (open, p = 0) => {
    const cur = p ? get().doors2 : get().doors;
    const next = open ?? !cur;
    if (next === cur) return;
    audios[p].door(next);
    set(p ? { doors2: next } : { doors: next });
  },
  setInside: (inside) => set({ inside }),
}));
