/** Tashqi fayllarsiz, protsedura bilan yasaladigan takrorlanuvchi teksturalar. */
import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  type Texture,
} from 'three';
import { hash, smoothstep } from './terrain';

const SIZE = 256;

function tileNoise(period: number, seed: number) {
  const out = new Float32Array(SIZE * SIZE);
  const cell = SIZE / period;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const gx = x / cell;
      const gy = y / cell;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = smoothstep(0, 1, gx - ix);
      const fy = smoothstep(0, 1, gy - iy);
      const at = (i: number, j: number) => hash(i % period, j % period, seed);
      const a = at(ix, iy);
      const b = at(ix + 1, iy);
      const c = at(ix, iy + 1);
      const d = at(ix + 1, iy + 1);
      out[y * SIZE + x] = a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }
  }
  return out;
}

function dataTexture(data: Uint8Array) {
  const t = new DataTexture(data, SIZE, SIZE, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const once = <T>(make: () => T) => {
  let value: T | undefined;
  return () => (value ??= make());
};

/** R — mayda don, G — o'rtacha dog'lar, B — katta dog'lar. */
export const noiseTexture = once(() => {
  const fine = tileNoise(128, 21);
  const fine2 = tileNoise(64, 22);
  const mid = tileNoise(16, 23);
  const mid2 = tileNoise(48, 24);
  const big = tileNoise(5, 25);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = (fine[i] * 0.65 + fine2[i] * 0.35) * 255;
    data[i * 4 + 1] = (mid[i] * 0.7 + mid2[i] * 0.3) * 255;
    data[i * 4 + 2] = big[i] * 255;
    data[i * 4 + 3] = 255;
  }
  return dataTexture(data);
});

export const grainNormal = once<Texture>(() => {
  const a = tileNoise(128, 31);
  const b = tileNoise(48, 32);
  const h = (x: number, y: number) => {
    const i = ((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE);
    return a[i] * 0.7 + b[i] * 0.6;
  };
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const nx = (h(x - 1, y) - h(x + 1, y)) * 1.6;
      const ny = (h(x, y - 1) - h(x, y + 1)) * 1.6;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * SIZE + x) * 4;
      data[i] = (nx / len) * 127 + 128;
      data[i + 1] = (ny / len) * 127 + 128;
      data[i + 2] = (1 / len) * 127 + 128;
      data[i + 3] = 255;
    }
  }
  return dataTexture(data);
});

/** Konteyner devorining to'lqinsimon yuzasi. */
export const corrugationNormal = once<Texture>(() => {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const nx = Math.max(-0.7, Math.min(0.7, Math.cos((x / SIZE) * Math.PI * 32) * 1.6));
      const len = Math.hypot(nx, 1);
      const i = (y * SIZE + x) * 4;
      data[i] = (nx / len) * 127 + 128;
      data[i + 1] = 128;
      data[i + 2] = (1 / len) * 127 + 128;
      data[i + 3] = 255;
    }
  }
  return dataTexture(data);
});

/** Tutun uchun yumshoq dog'. */
export const puffTexture = once(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  for (let i = 0; i < 26; i++) {
    const x = 64 + (hash(i, 1, 41) - 0.5) * 56;
    const y = 64 + (hash(i, 2, 41) - 0.5) * 56;
    const r = 18 + hash(i, 3, 41) * 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(canvas);
});
