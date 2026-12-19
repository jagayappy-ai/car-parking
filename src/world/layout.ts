/** To'siqlar, ustunlar, daraxtlar va rampalarning seed bo'yicha joylashuvi. */
import {
  BLOCK,
  CHUNK,
  PAD_HALF,
  ROAD_HALF,
  SPAWN,
  blockType,
  hash,
  heightAt,
  roadDistance,
  roadX,
  roadZ,
} from './terrain';

export interface Item {
  x: number;
  y: number;
  z: number;
  rot: number;
  s: number;
  tint: number;
}

const KINDS = ['poles', 'barriers', 'containers', 'tires', 'trees', 'rocks', 'ramps', 'cones'] as const;
export type Layout = Record<(typeof KINDS)[number], Item[]>;

const empty = () => Object.fromEntries(KINDS.map((k) => [k, [] as Item[]])) as unknown as Layout;

export const RAMP = { w: 5, len: 8, h: 1.5 };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const item = (x: number, z: number, rot = 0, s = 1, tint = 0, lift = 0): Item => ({
  x,
  y: heightAt(x, z) + lift,
  z,
  rot,
  s,
  tint,
});

const cache = new Map<string, Layout>();

function blockLayout(bi: number, bj: number): Layout {
  const key = `${bi},${bj}`;
  let out = cache.get(key);
  if (out) return out;
  out = empty();
  const rand = rng(Math.floor(hash(bi, bj, 11) * 4294967296));
  const cx = (bi + 0.5) * BLOCK;
  const cz = (bj + 0.5) * BLOCK;
  const spawn = bi === 0 && bj === 0;
  const type = blockType(bi, bj);
  const range = (a: number, b: number) => a + rand() * (b - a);
  /** Kirish yo'lakchalari va start joyini bo'sh qoldiradi. */
  const free = (x: number, z: number, margin: number) =>
    Math.abs(x - cx) > margin && Math.abs(z - cz) > margin && !(spawn && Math.hypot(x - SPAWN.x, z - SPAWN.z) < 26);

  if (type === 'pad') {
    for (let side = 0; side < 4; side++) {
      if (!(spawn ? side === 0 || side === 3 : rand() < 0.35)) continue;
      const along = side % 2 === 0;
      const offset = (side < 2 ? -1 : 1) * (PAD_HALF - 1.5);
      for (let d = -44; d <= 44; d += 2.5) {
        if (Math.abs(d) < 13) continue;
        out.barriers.push(along ? item(cx + d, cz + offset, Math.PI / 2) : item(cx + offset, cz + d, 0));
      }
    }
    // Drift doirasi va "ilon izi"
    const ox = cx + 29;
    const oz = cz - 29;
    out.tires.push(item(ox, oz));
    for (let a = 0; a < 8; a++) out.cones.push(item(ox + Math.cos((a / 8) * Math.PI * 2) * 15, oz + Math.sin((a / 8) * Math.PI * 2) * 15));
    for (let n = 0; n < 6; n++) out.cones.push(item(cx - 30, cz - 44 + n * 7));
    if (spawn || rand() < 0.5) out.ramps.push(item(cx - 28, cz + 26, 0));
  } else if (type === 'yard') {
    const containers = 4 + Math.floor(rand() * 4);
    for (let i = 0; i < containers; i++) {
      const x = cx + range(-50, 50);
      const z = cz + range(-50, 50);
      if (!free(x, z, 14)) continue;
      const rot = rand() < 0.5 ? 0 : Math.PI / 2;
      out.containers.push(item(x, z, rot, 1, Math.floor(rand() * 5)));
      if (rand() < 0.3) out.containers.push(item(x, z, rot, 1, Math.floor(rand() * 5), 2.6));
    }
    for (const sx of [-1, 1]) {
      const z = cz + sx * range(18, 40);
      for (let d = 14; d < 34; d += 2.5) out.barriers.push(item(cx + sx * d, z, Math.PI / 2));
    }
    for (let i = 0; i < 6; i++) {
      const x = cx + range(-55, 55);
      const z = cz + range(-55, 55);
      if (free(x, z, 12)) out.tires.push(item(x, z));
    }
    out.ramps.push(item(cx - 32, cz + 32, rand() < 0.5 ? 0 : Math.PI));
    if (rand() < 0.5) out.ramps.push(item(cx + 32, cz - 32, Math.PI / 2));
    for (let i = 0; i < 6; i++) out.cones.push(item(cx + 16 + i * 5, cz + 12));
  } else {
    const trees = type === 'park' ? 70 : 22;
    const rocks = type === 'park' ? 6 : 18;
    for (let i = 0; i < trees + rocks; i++) {
      const x = cx + range(-BLOCK / 2, BLOCK / 2);
      const z = cz + range(-BLOCK / 2, BLOCK / 2);
      if (roadDistance(x, z) < ROAD_HALF + 6) continue;
      const list = i < trees ? out.trees : out.rocks;
      list.push(item(x, z, range(0, Math.PI * 2), range(0.7, 1.35)));
    }
  }
  cache.set(key, out);
  if (cache.size > 80) cache.delete(cache.keys().next().value!);
  return out;
}

export function chunkLayout(cx: number, cz: number): Layout {
  const out = empty();
  const x0 = cx * CHUNK;
  const z0 = cz * CHUNK;
  const inside = (p: { x: number; z: number }) => p.x >= x0 && p.x < x0 + CHUNK && p.z >= z0 && p.z < z0 + CHUNK;

  for (let bi = Math.floor((x0 - 20) / BLOCK); bi <= Math.floor((x0 + CHUNK + 20) / BLOCK); bi++) {
    for (let bj = Math.floor((z0 - 20) / BLOCK); bj <= Math.floor((z0 + CHUNK + 20) / BLOCK); bj++) {
      const block = blockLayout(bi, bj);
      for (const k of KINDS) out[k].push(...block[k].filter(inside));
    }
  }

  // Yo'l chetidagi chiroq ustunlari
  const i = Math.round((x0 + CHUNK / 2) / BLOCK);
  const j = Math.round((z0 + CHUNK / 2) / BLOCK);
  for (let t = 16; t < CHUNK; t += 32) {
    const z = z0 + t;
    const sideA = Math.floor(z / 32) % 2 === 0 ? 1 : -1;
    const x = roadX(i, z) + sideA * (ROAD_HALF + 2);
    const a = { x, z };
    if (inside(a) && Math.abs(z - roadZ(Math.round(z / BLOCK), x)) > ROAD_HALF + 4) {
      out.poles.push(item(x, z, sideA > 0 ? Math.PI : 0));
    }
    const xb = x0 + t;
    const sideB = Math.floor(xb / 32) % 2 === 0 ? 1 : -1;
    const zb = roadZ(j, xb) + sideB * (ROAD_HALF + 2);
    if (inside({ x: xb, z: zb }) && Math.abs(xb - roadX(Math.round(xb / BLOCK), zb)) > ROAD_HALF + 4) {
      out.poles.push(item(xb, zb, sideB > 0 ? Math.PI / 2 : -Math.PI / 2));
    }
  }
  return out;
}
