import { create } from 'zustand';

export type Phase = 'garage' | 'lobby' | 'drive';
export type CameraMode = 'chase' | 'hood' | 'free';

export const CAMERA_LABEL: Record<CameraMode, string> = { chase: 'Orqadan', hood: 'Kapotdan', free: 'Erkin' };

interface Game {
  phase: Phase;
  paused: boolean;
  camera: CameraMode;
  resets: number;
  setPhase: (phase: Phase) => void;
  setPaused: (paused: boolean) => void;
  nextCamera: () => void;
  requestReset: () => void;
}

export const useGame = create<Game>()((set) => ({
  phase: 'garage',
  paused: false,
  camera: 'chase',
  resets: 0,
  setPhase: (phase) => set({ phase, paused: false }),
  setPaused: (paused) => set({ paused }),
  nextCamera: () => set((s) => ({ camera: s.camera === 'chase' ? 'hood' : s.camera === 'hood' ? 'free' : 'chase' })),
  requestReset: () => set((s) => ({ resets: s.resets + 1, paused: false })),
}));
