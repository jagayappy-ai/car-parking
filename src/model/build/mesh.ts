/**
 * Uchburchaklarni yig'uvchi: har qo'shilgan qism o'z silliqlash guruhiga ega, normallar burchak bo'yicha
 * hisoblanadi (o'tkir qirra o'tkir qoladi). Oxirida har material uchun bitta mesh chiqadi.
 */
import type { Soup } from './cut';
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, type Material } from 'three';

export type V3 = [number, number, number];
export interface Look {
  color?: string;
  metal?: number;
  rough?: number;
}

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

interface Bucket {
  pos: number[];
  nor: number[];
  col: number[];
  mr: number[];
}

const paintColor = new Color();

/** Bir xil butun sonli qatorlarga bitta raqam beradi (matnli kalitlardan ancha tez) */
class Index {
  private table: Int32Array;
  private keys: Int32Array;
  private mask: number;
  private readonly width: number;
  count = 0;
  constructor(max: number, width: number) {
    let size = 16;
    while (size < max * 2) size *= 2;
    this.table = new Int32Array(size).fill(-1);
    this.keys = new Int32Array(max * width);
    this.mask = size - 1;
    this.width = width;
  }
  add(k: ArrayLike<number>): number {
    const w = this.width;
    let h = 17;
    for (let i = 0; i < w; i++) h = Math.imul(h ^ k[i], 0x5bd1e995) ^ (h >>> 13);
    let at = (h ^ (h >>> 15)) & this.mask;
    for (;;) {
      const id = this.table[at];
      if (id < 0) break;
      let same = true;
      for (let i = 0; i < w && same; i++) same = this.keys[id * w + i] === k[i];
      if (same) return id;
      at = (at + 1) & this.mask;
    }
    for (let i = 0; i < w; i++) this.keys[this.count * w + i] = k[i];
    this.table[at] = this.count;
    return this.count++;
  }
}

export class Builder {
  readonly buckets = new Map<string, Bucket>();

  /** Uchburchaklar (ketma-ket 9 tadan son). crease — shundan katta burchak qirra bo'lib qoladi (daraja) */
  tris(kind: string, p: number[], look: Look = {}, crease = 38) {
    if (!p.length) return;
    let b = this.buckets.get(kind);
    if (!b) this.buckets.set(kind, (b = { pos: [], nor: [], col: [], mr: [] }));
    const n = p.length / 9;
    const face = new Float64Array(n * 3);
    const ids = new Index(n * 3, 3);
    const at: number[][] = [];
    const keys = new Int32Array(n * 3);
    const cell = new Int32Array(3);
    const live: number[] = [];
    for (let t = 0; t < n; t++) {
      const o = t * 9;
      const ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2];
      const bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      face[t * 3] = x;
      face[t * 3 + 1] = y;
      face[t * 3 + 2] = z;
      if (Math.hypot(x, y, z) < 1e-11) continue;
      live.push(t);
      for (let c = 0; c < 3; c++) {
        for (let q = 0; q < 3; q++) cell[q] = Math.round(p[o + c * 3 + q] * 5000);
        const k = (keys[t * 3 + c] = ids.add(cell));
        (at[k] ??= []).push(t);
      }
    }
    const limit = Math.cos((crease * Math.PI) / 180);
    paintColor.set(look.color ?? '#17181a');
    for (const t of live) {
      const fx = face[t * 3], fy = face[t * 3 + 1], fz = face[t * 3 + 2];
      const fl = Math.hypot(fx, fy, fz);
      for (let c = 0; c < 3; c++) {
        let nx = 0, ny = 0, nz = 0;
        for (const u of at[keys[t * 3 + c]]) {
          const gx = face[u * 3], gy = face[u * 3 + 1], gz = face[u * 3 + 2];
          if ((gx * fx + gy * fy + gz * fz) / (fl * Math.hypot(gx, gy, gz)) >= limit) {
            nx += gx;
            ny += gy;
            nz += gz;
          }
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        const o = t * 9 + c * 3;
        b.pos.push(p[o], p[o + 1], p[o + 2]);
        b.nor.push(nx / l, ny / l, nz / l);
        b.col.push(paintColor.r, paintColor.g, paintColor.b);
        b.mr.push(look.metal ?? 0.1, look.rough ?? 0.5, 0, 0);
      }
    }
  }

  private bucket(kind: string) {
    let b = this.buckets.get(kind);
    if (!b) this.buckets.set(kind, (b = { pos: [], nor: [], col: [], mr: [] }));
    return b;
  }

  /** Normali tayyor to'r */
  soup(kind: string, s: Soup, look: Look = {}) {
    const b = this.bucket(kind);
    paintColor.set(look.color ?? '#17181a');
    for (const v of s.index) {
      for (let c = 0; c < 3; c++) {
        b.pos.push(s.pos[v * 3 + c]);
        b.nor.push(s.nor[v * 3 + c]);
      }
      b.col.push(paintColor.r, paintColor.g, paintColor.b);
      b.mr.push(look.metal ?? 0.1, look.rough ?? 0.5, 0, 0);
    }
  }

  /** Hammasining chap tomondagi ko'zgu nusxasini qo'shadi; only — faqat nusxasi qoladi */
  mirrored(only = false): Builder {
    const out = new Builder();
    for (const [kind, s] of this.buckets) {
      const b = out.bucket(kind);
      const put = (flip: boolean) => {
        for (let i = 0; i < s.pos.length; i += 9) {
          for (const k of flip ? [0, 6, 3] : [0, 3, 6]) {
            const q = i + k, v = q / 3;
            b.pos.push(flip ? -s.pos[q] : s.pos[q], s.pos[q + 1], s.pos[q + 2]);
            b.nor.push(flip ? -s.nor[q] : s.nor[q], s.nor[q + 1], s.nor[q + 2]);
            b.col.push(s.col[v * 3], s.col[v * 3 + 1], s.col[v * 3 + 2]);
            b.mr.push(s.mr[v * 4], s.mr[v * 4 + 1], 0, 0);
          }
        }
      };
      if (!only) put(false);
      put(true);
    }
    return out;
  }
  merge(o: Builder) {
    for (const [kind, s] of o.buckets) {
      const b = this.bucket(kind);
      for (const k of ['pos', 'nor', 'col', 'mr'] as const) for (const v of s[k]) b[k].push(v);
    }
    return this;
  }

  /** Nuqtalar to'ri (qatorlar uzunligi teng) */
  grid(kind: string, rows: V3[][], look: Look = {}, o: { closeU?: boolean; closeV?: boolean; flip?: boolean; crease?: number } = {}) {
    const p: number[] = [];
    const R = rows.length, C = rows[0].length;
    for (let i = 0; i < (o.closeV ? R : R - 1); i++) {
      for (let j = 0; j < (o.closeU ? C : C - 1); j++) {
        const a = rows[i][j], b = rows[i][(j + 1) % C], c = rows[(i + 1) % R][(j + 1) % C], d = rows[(i + 1) % R][j];
        if (o.flip) p.push(...a, ...c, ...b, ...a, ...d, ...c);
        else p.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    this.tris(kind, p, look, o.crease);
  }

  /** Qavariq (yoki deyarli) halqani markazidan yopadi */
  cap(kind: string, ring: V3[], look: Look = {}, flip = false) {
    const c: V3 = [0, 0, 0];
    for (const q of ring) for (let k = 0; k < 3; k++) c[k] += q[k] / ring.length;
    const p: number[] = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (flip) p.push(...c, ...b, ...a);
      else p.push(...c, ...a, ...b);
    });
    this.tris(kind, p, look, 10);
  }

  /** Yopiq kesimlarni ulab, ikki uchini yopadi (qanot, taxta, ustun) */
  loft(kind: string, rings: V3[][], look: Look = {}, crease = 38) {
    this.grid(kind, rings, look, { closeU: true, crease });
    this.cap(kind, rings[0], look, true);
    this.cap(kind, rings[rings.length - 1], look);
  }

  /** 8 burchakli quti: markaz, o'lcham, burilish (x, y, z o'qlari yo'nalishi berilishi mumkin) */
  box(kind: string, c: V3, s: V3, look: Look = {}, axes: [V3, V3, V3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    const q = (x: number, y: number, z: number): V3 => add(add(add(c, axes[0], (x * s[0]) / 2), axes[1], (y * s[1]) / 2), axes[2], (z * s[2]) / 2);
    const ring = (z: number) => [q(-1, -1, z), q(1, -1, z), q(1, 1, z), q(-1, 1, z)];
    this.loft(kind, [ring(-1), ring(1)], look, 20);
  }

  /** Yo'l bo'ylab quvur. r — radius yoki har nuqtadagi radius; ry — yassilik */
  tube(kind: string, path: V3[], r: number | number[], look: Look = {}, sides = 10, o: { open?: boolean; closed?: boolean } = {}) {
    let up: V3 = [0, 1, 0];
    const rings = path.map((c, i) => {
      const a = o.closed ? path[(i + path.length - 1) % path.length] : path[Math.max(0, i - 1)];
      const b = o.closed ? path[(i + 1) % path.length] : path[Math.min(path.length - 1, i + 1)];
      const d = unit(sub(b, a));
      if (Math.abs(dot(up, d)) > 0.95) up = Math.abs(d[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1];
      const u = unit(cross(up, d));
      const v = cross(d, u);
      up = v;
      const rr = Array.isArray(r) ? r[i] : r;
      return Array.from({ length: sides }, (_, k): V3 => {
        const t = (k / sides) * Math.PI * 2;
        return add(add(c, u, Math.cos(t) * rr), v, Math.sin(t) * rr);
      });
    });
    if (o.open || o.closed) this.grid(kind, rings, look, { closeU: true, closeV: o.closed, crease: 50 });
    else this.loft(kind, rings, look, 50);
  }

  /** O'q atrofida aylantirilgan profil: [radius, o'q bo'ylab] */
  lathe(kind: string, c: V3, axis: V3, profile: [number, number][], look: Look = {}, sides = 24, crease = 32) {
    const d = unit(axis);
    const u = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d));
    const v = cross(d, u);
    this.grid(
      kind,
      profile.map(([r, h]) => Array.from({ length: sides }, (_, k): V3 => {
        const t = (k / sides) * Math.PI * 2;
        return add(add(add(c, d, h), u, Math.cos(t) * r), v, Math.sin(t) * r);
      })),
      look,
      { closeU: true, crease },
    );
  }

  /** Har material uchun bitta mesh */
  build(mats: Record<string, Material>, shadow = true): Group {
    const g = new Group();
    for (const [kind, b] of this.buckets) {
      if (!b.pos.length) continue;
      const geo = new BufferGeometry();
      // Umumiy uchlar birlashtiriladi: videokarta har uchni bir marta hisoblaydi
      const plain = kind === 'plain';
      const n = b.pos.length / 3;
      const ids = new Index(n, plain ? 10 : 6);
      const row = new Int32Array(plain ? 10 : 6);
      const index = new Uint32Array(n);
      const first: number[] = [];
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) {
          row[c] = Math.round(b.pos[i * 3 + c] * 50000);
          row[c + 3] = Math.round(b.nor[i * 3 + c] * 400);
          if (plain) row[c + 6] = Math.round(b.col[i * 3 + c] * 1000);
        }
        if (plain) row[9] = Math.round(b.mr[i * 4] * 100) * 1000 + Math.round(b.mr[i * 4 + 1] * 100);
        const id = ids.add(row);
        if (id === first.length) first.push(i);
        index[i] = id;
      }
      const pick = (src: number[], size: number) => { const a = new Float32Array(first.length * size); first.forEach((v, i) => { for (let c = 0; c < size; c++) a[i * size + c] = src[v * size + c]; }); return new BufferAttribute(a, size); };
      geo.setAttribute('position', pick(b.pos, 3));
      geo.setAttribute('normal', pick(b.nor, 3));
      if (plain) {
        geo.setAttribute('color', pick(b.col, 3));
        geo.setAttribute('_mr', pick(b.mr, 4));
      }
      geo.setIndex(new BufferAttribute(first.length < 65536 ? Uint16Array.from(index) : index, 1));
      // 'paint:side' va 'paint:top': bo'yoq bitta, nakleyka qaysi tomondan tushishi aniq belgilanadi
      const [name, face] = kind.split(':');
      if (face) geo.setAttribute('_face', new BufferAttribute(new Float32Array(first.length).fill(face === 'top' ? 2 : face === 'off' ? 3 : 1), 1));
      const mesh = new Mesh(geo, mats[name] ?? mats.plain);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }
}
