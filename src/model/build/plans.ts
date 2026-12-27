/** Kod bilan yasalgan mashinalar ro'yxati: id -> reja */
import type { CarPlan } from './assemble';
import { s13 } from './s13';
import { m5g90, mhybrid, x6 } from './bmw/big';
import { csl_hommage, i8, m1procar, z4gt3 } from './bmw/special';
import { csl_e9, e38, m3e30, m5e34 } from './bmw/classic';
import { m3e92, m4f82, m6f13 } from './bmw/f82';
import { m2f87, m2g87, m2turbo } from './bmw/f87';
import { m8comp, m8gte, m8gteblack, m8wb } from './bmw/f92';
import { m3g80, m4g82, m4g82chrome, m4gt3 } from './bmw/g82';
import { m3e46, m3gtr } from './bmw/e46';

export const PLANS: Partial<Record<string, CarPlan>> = { m3gtr, m3e46, m4gt3, m4g82chrome, m4g82, m3g80, m8wb, m8comp, m8gte, m8gteblack, m2f87, m2turbo, m2g87, m4f82, m6f13, m3: m3e92, m3e30, m5e34, e38, csl_e9, csl_hommage, i8, m1procar, z4gt3, m5g90, mhybrid, x6, s13 };
