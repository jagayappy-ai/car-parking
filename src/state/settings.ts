import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { VEHICLES, defaultTuning, topSpeedLimit, vehicleById, type CarId, type Tuning } from '../vehicles/specs';
import { emptyDamage, type DamageState } from '../model/patch';
import type { TimeId } from '../world/sky';

export type Quality = 'low' | 'medium' | 'high';
/** friend — ikki o'yinchi, drift ochkosi bilan */
export type Mode = 'free' | 'drift' | 'friend';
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
  /** Ovoz balandligi 0..1 */
  volume: number;
  best: number;
  setCar: (car: CarId) => void;
  setCar2: (car: CarId) => void;
  tune: (patch: Partial<Tuning>) => void;
  /** Tanlangan mashinani zavod holatiga qaytaradi */
  resetTuning: () => void;
  setQuality: (quality: Quality) => void;
  setMode: (mode: Mode) => void;
  setWeather: (weather: Rain) => void;
  setTime: (time: TimeId) => void;
  setVolume: (volume: number) => void;
  setDamage: (car: CarId, damage: DamageState) => void;
  setBest: (best: number) => void;
  /** Pachoq, yoriq va singan chiroqlarni tuzatadi (berilmasa — tanlangan mashina) */
  repair: (car?: CarId) => void;
}

const defaults = () => Object.fromEntries(VEHICLES.map((v) => [v.id, defaultTuning(v)])) as Record<CarId, Tuning>;
const noDamage = () => Object.fromEntries(VEHICLES.map((v) => [v.id, emptyDamage()])) as Record<CarId, DamageState>;

const same = (a: unknown, b: unknown) => a === b || (Array.isArray(a) && Array.isArray(b) && !a.length && !b.length);

/** Faqat zavoddan farq qilgan sozlamalar saqlanadi: keyingi versiyalarda standart qiymat yangilansa ham to'g'ri qoladi. */
const changes = (tunings: Record<CarId, Tuning>) => {
  const out: Partial<Record<CarId, Partial<Tuning>>> = {};
  for (const v of VEHICLES) {
    const base = defaultTuning(v);
    const now = tunings[v.id];
    const diff = Object.fromEntries((Object.keys(base) as (keyof Tuning)[]).filter((k) => !same(now[k], base[k])).map((k) => [k, now[k]]));
    if (Object.keys(diff).length) out[v.id] = diff as Partial<Tuning>;
  }
  return out;
};

/** Eski saqlangan qiymatdan faqat hozirgi sxemadagi, turi mos maydonlar olinadi. */
const restore = (saved: Partial<Record<CarId, Partial<Tuning>>> | undefined) => {
  const tunings = defaults();
  for (const v of VEHICLES) {
    const base = tunings[v.id] as unknown as Record<string, unknown>;
    for (const [k, value] of Object.entries(saved?.[v.id] ?? {})) {
      if (k in base && typeof value === typeof base[k] && Array.isArray(value) === Array.isArray(base[k])) base[k] = value;
    }
  }
  return tunings;
};

/** 1-versiyadagi zavod ranglari: foydalanuvchi rangni o'zgartirmagan bo'lsa ko'chirilmaydi */
const OLD_COLORS: Record<string, string> = {
  m5: '#1f3a5f', m5f10: '#3a3d42', m3: '#6b7078', mark2: '#d9d9d4', chaser: '#1d2024', s13: '#c9c8c2', ferrari: '#a3120f', lambo: '#c7a11b', nexia: '#d9d9d6', cobalt: '#8f9498', s1000rr: '#e8e8e4',
};

const SAVED = ['car', 'car2', 'damage', 'quality', 'mode', 'weather', 'time', 'volume', 'best'] as const;

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      car: 'm5',
      car2: 'm3',
      tunings: defaults(),
      damage: noDamage(),
      quality: 'medium',
      mode: 'drift',
      weather: 'dry',
      time: 'day',
      volume: 0.8,
      best: 0,
      setCar: (car) => set({ car }),
      setCar2: (car2) => set({ car2 }),
      tune: (patch) =>
        set((s) => {
          const next = { ...s.tunings[s.car], ...patch };
          next.topSpeed = Math.min(next.topSpeed, topSpeedLimit(vehicleById(s.car)));
          return { tunings: { ...s.tunings, [s.car]: next } };
        }),
      resetTuning: () => set((s) => ({ tunings: { ...s.tunings, [s.car]: defaultTuning(vehicleById(s.car)) } })),
      setQuality: (quality) => set({ quality }),
      setMode: (mode) => set({ mode }),
      setWeather: (weather) => set({ weather }),
      setTime: (time) => set({ time }),
      setVolume: (volume) => set({ volume }),
      setDamage: (car, damage) => set((s) => ({ damage: { ...s.damage, [car]: damage } })),
      setBest: (best) => set({ best }),
      repair: (car) => set((s) => ({ damage: { ...s.damage, [car ?? s.car]: emptyDamage() } })),
    }),
    {
      name: 'drift-sozlamalar',
      version: 2,
      partialize: (s) => ({ ...Object.fromEntries(SAVED.map((k) => [k, s[k]])), tunings: changes(s.tunings) }) as unknown as Settings,
      migrate: (saved, version) => {
        const s = (saved ?? {}) as Partial<Settings>;
        if (version >= 2) return s as Settings;
        const tunings: Partial<Record<CarId, Partial<Tuning>>> = {};
        for (const [id, t] of Object.entries(s.tunings ?? {}) as [CarId, Partial<Tuning>][]) {
          const keep: Partial<Tuning> = {};
          if (t.color && t.color !== OLD_COLORS[id]) keep.color = t.color;
          if (t.paint === 'matte') keep.paint = 'matte';
          if (t.rimColor) keep.rimColor = t.rimColor;
          if (t.gearbox === 'manual') keep.gearbox = 'manual';
          tunings[id] = keep;
        }
        return { ...s, tunings } as Settings;
      },
      // Yangi maydon qo'shilsa ham eski saqlangan sozlamalar buzilmasin, keraksiz eski maydonlar esa tushib qolsin.
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<Settings>;
        const picked = Object.fromEntries(SAVED.filter((k) => s[k] !== undefined).map((k) => [k, s[k]]));
        return {
          ...current,
          ...picked,
          car: vehicleById(s.car ?? current.car).id,
          car2: vehicleById(s.car2 ?? current.car2).id,
          tunings: restore(s.tunings),
          damage: { ...noDamage(), ...s.damage },
        };
      },
    },
  ),
);
