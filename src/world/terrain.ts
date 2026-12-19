/** Seed asosidagi cheksiz dunyo: balandlik, yo'llar va bloklar. */

export const CHUNK = 64;
export const BLOCK = 192; // yo'llar orasi
export const ROAD_HALF = 7;
export const PAD_HALF = 62;
const WOBBLE = 18;
const SEED = 4821;

export type BlockType = 'pad' | 'yard' | 'hills' | 'park';

export function hash(i: number, j: number, k = 0) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul((k + SEED) | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function noise(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(0, 1, x - ix);
  const fz = smoothstep(0, 1, z - iz);
  const a = hash(ix, iz, 9);
  const b = hash(ix + 1, iz, 9);
  const c = hash(ix, iz + 1, 9);
  const d = hash(ix + 1, iz + 1, 9);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/** i-raqamli shimol-janub yo'lining markazi. */
export const roadX = (i: number, z: number) => i * BLOCK + WOBBLE * Math.sin(z * 0.012 + hash(i, 0, 1) * 6.283);
/** j-raqamli g'arb-sharq yo'lining markazi. */
export const roadZ = (j: number, x: number) => j * BLOCK + WOBBLE * Math.sin(x * 0.012 + hash(j, 0, 2) * 6.283);

export function roadDistance(x: number, z: number) {
  const i = Math.round(x / BLOCK);
  const j = Math.round(z / BLOCK);
  return Math.min(Math.abs(x - roadX(i, z)), Math.abs(z - roadZ(j, x)));
}

export function blockOf(x: number, z: number): [number, number] {
  const i = Math.round(x / BLOCK);
  const j = Math.round(z / BLOCK);
  return [x < roadX(i, z) ? i - 1 : i, z < roadZ(j, x) ? j - 1 : j];
}

export function blockType(i: number, j: number): BlockType {
  if (i === 0 && j === 0) return 'pad';
  const r = hash(i, j, 3);
  return r < 0.3 ? 'pad' : r < 0.55 ? 'yard' : r < 0.8 ? 'hills' : 'park';
}

export const isPaved = (type: BlockType) => type === 'pad' || type === 'yard';

function boxDistance(dx: number, dz: number, hx: number, hz: number) {
  const qx = Math.abs(dx) - hx;
  const qz = Math.abs(dz) - hz;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}

/** Asfalt maydongacha masofa (manfiy = ichida). Yo'lga chiqadigan yo'lakchalar ham kiradi. */
export function apronDistance(x: number, z: number, i: number, j: number) {
  const dx = x - (i + 0.5) * BLOCK;
  const dz = z - (j + 0.5) * BLOCK;
  return Math.min(
    boxDistance(dx, dz, PAD_HALF, PAD_HALF),
    boxDistance(dx, dz, 9, BLOCK / 2 + WOBBLE),
    boxDistance(dx, dz, BLOCK / 2 + WOBBLE, 9),
  );
}

const baseHeight = (x: number, z: number) => (noise(x / 260, z / 260) - 0.5) * 9;

export function heightAt(x: number, z: number) {
  const base = baseHeight(x, z);
  const [i, j] = blockOf(x, z);
  const type = blockType(i, j);
  if (isPaved(type)) {
    const cx = (i + 0.5) * BLOCK;
    const cz = (j + 0.5) * BLOCK;
    const t = smoothstep(0, 14, boxDistance(x - cx, z - cz, PAD_HALF, PAD_HALF));
    const pad = baseHeight(cx, cz);
    return pad + (base - pad) * t;
  }
  const mask = smoothstep(ROAD_HALF + 3, ROAD_HALF + 34, roadDistance(x, z));
  if (mask === 0) return base;
  const hills =
    type === 'hills'
      ? Math.pow(noise(x / 55, z / 55), 1.6) * 11 + noise(x / 19, z / 19) * 0.9
      : noise(x / 45, z / 45) * 3;
  return base + mask * hills;
}

export function surfaceAt(x: number, z: number) {
  if (roadDistance(x, z) < ROAD_HALF) return { grip: 1, asphalt: true };
  const [i, j] = blockOf(x, z);
  const type = blockType(i, j);
  if (isPaved(type) && apronDistance(x, z, i, j) < 0) return { grip: 1, asphalt: true };
  return { grip: type === 'hills' ? 0.62 : 0.7, asphalt: false };
}

export const SPAWN = { x: BLOCK / 2, z: BLOCK / 2 };
