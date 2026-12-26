import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { VEHICLES, defaultTuning, maxTopSpeed, vehicleById, type CarId, type Tuning } from '../vehicles/specs';
import { emptyDamage, type DamageState } from '../model/patch';
import type { TimeId } from '../world/sky';

export type Quality = 'low' | 'medium' | 'high';
export type Mode = 'free' | 'drift';
export type Rain = 'dry' | 'rain';

interface Settings {
  car: CarId;
  /** 2-o'yinchining mashinasi */
  car2: CarId;
  tunings: Record<CarId, Tuning>;
  damage: Record<CarId, DamageState>;
  quality: Quality;
  mode: Mode;
  weather: Rain;
  time: TimeId;
  best: number;
  setCar: (car: CarId) => void;
  setCar2: (car: CarId) => void;
  tune: (patch: Partial<Tuning>) => void;
  setQuality: (quality: Quality) => void;
  setMode: (mode: Mode) => void;
  setWeather: (weather: Rain) => void;
  setTime: (time: TimeId) => void;
  setDamage: (car: CarId, damage: DamageState) => void;
  setBest: (best: number) => void;
  repair: () => void;
}

const defaults = () => Object.fromEntries(VEHICLES.map((v) => [v.id, defaultTuning(v)])) as Record<CarId, Tuning>;
const noDamage = () => Object.fromEntries(VEHICLES.map((v) => [v.id, emptyDamage()])) as Record<CarId, DamageState>;

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      car: 'm5',
      car2: 'm3',
      tunings: defaults(),
      damage: noDamage(),
      quality: 'medium',
      mode: 'free',
      weather: 'dry',
      time: 'day',
      best: 0,
      setCar: (car) => set({ car }),
      setCar2: (car2) => set({ car2 }),
      tune: (patch) =>
        set((s) => {
          const next = { ...s.tunings[s.car], ...patch };
          next.topSpeed = Math.min(next.topSpeed, maxTopSpeed(vehicleById(s.car), next));
          return { tunings: { ...s.tunings, [s.car]: next } };
        }),
      setQuality: (quality) => set({ quality }),
      setMode: (mode) => set({ mode }),
      setWeather: (weather) => set({ weather }),
      setTime: (time) => set({ time }),
      setDamage: (car, damage) => set((s) => ({ damage: { ...s.damage, [car]: damage } })),
      setBest: (best) => set({ best }),
      repair: () => set((s) => ({ damage: { ...s.damage, [s.car]: emptyDamage() } })),
    }),
    {
      name: 'drift-sozlamalar',
      // Yangi maydon qo'shilsa ham eski saqlangan sozlamalar buzilmasin.
      merge: (saved, current) => {
        const s = { ...(saved as Partial<Settings>) };
        // Eski versiyadan qolgan, endi ishlatilmaydigan maydonlar
        for (const key of Object.keys(s)) if (!(key in current)) delete (s as Record<string, unknown>)[key];
        const tunings = defaults();
        for (const v of VEHICLES) Object.assign(tunings[v.id], s.tunings?.[v.id]);
        return { ...current, ...s, car: vehicleById(s.car ?? current.car).id, car2: vehicleById(s.car2 ?? current.car2).id, tunings, damage: { ...noDamage(), ...s.damage } };
      },
    },
  ),
);
