import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { VEHICLES, defaultTuning, maxTopSpeed, vehicleById, type CarId, type Tuning } from '../vehicles/specs';

export type Quality = 'low' | 'medium' | 'high';

interface Settings {
  car: CarId;
  tunings: Record<CarId, Tuning>;
  quality: Quality;
  setCar: (car: CarId) => void;
  tune: (patch: Partial<Tuning>) => void;
  setQuality: (quality: Quality) => void;
}

const defaults = () => Object.fromEntries(VEHICLES.map((v) => [v.id, defaultTuning(v)])) as Record<CarId, Tuning>;

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      car: 'm5',
      tunings: defaults(),
      quality: 'medium',
      setCar: (car) => set({ car }),
      tune: (patch) =>
        set((s) => {
          const next = { ...s.tunings[s.car], ...patch };
          next.topSpeed = Math.min(next.topSpeed, maxTopSpeed(vehicleById(s.car), next.engine));
          return { tunings: { ...s.tunings, [s.car]: next } };
        }),
      setQuality: (quality) => set({ quality }),
    }),
    {
      name: 'drift-sozlamalar',
      // Yangi maydon qo'shilsa ham eski saqlangan sozlamalar buzilmasin.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<Settings>;
        const tunings = defaults();
        for (const v of VEHICLES) Object.assign(tunings[v.id], s.tunings?.[v.id]);
        return { ...current, ...s, car: vehicleById(s.car ?? current.car).id, tunings };
      },
    },
  ),
);
