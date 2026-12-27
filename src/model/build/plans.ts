/** Kod bilan yasalgan mashinalar ro'yxati: id -> reja */
import type { CarPlan } from './assemble';
import { m8comp, m8gte, m8gteblack, m8wb } from './bmw/f92';
import { m3g80, m4g82, m4g82chrome, m4gt3 } from './bmw/g82';
import { m3e46, m3gtr } from './bmw/e46';

export const PLANS: Partial<Record<string, CarPlan>> = { m3gtr, m3e46, m4gt3, m4g82chrome, m4g82, m3g80, m8wb, m8comp, m8gte, m8gteblack };
