/** Kod bilan yasalgan mashinalar ro'yxati: id -> reja */
import type { CarPlan } from './assemble';
import { m3e46, m3gtr } from './bmw/e46';

export const PLANS: Partial<Record<string, CarPlan>> = { m3gtr, m3e46 };
