/**
 * Tayyor modelning tashqi sirtini chuqurlik xaritalariga aylantiradi: bamper konturi, porog chizig'i, arka va
 * bagaj qirrasi shulardan topiladi. Tyuning qismlari (kit.ts) har qanday mashinaga shu orqali moslashadi.
 */
import { Matrix4, Vector3, type BufferAttribute, type Mesh, type Object3D } from 'three';

const STEP = 0.015;

class DepthMap {
  readonly nu: number;
  readonly nv: number;
  readonly data: Float32Array;
  readonly u0: number;
  readonly v0: number;
  constructor(u0: number, u1: number, v0: number, v1: number) {
    this.u0 = u0;
    this.v0 = v0;
    this.nu = Math.ceil((u1 - u0) / STEP) + 1;
    this.nv = Math.ceil((v1 - v0) / STEP) + 1;
    this.data = new Float32Array(this.nu * this.nv).fill(-Infinity);
  }
  /** Uchburchakni chizadi; katakda eng katta chuqurlik qoladi */
  fill(a: number[], b: number[], c: number[]) {
    const { nu, nv, data, u0, v0 } = this;
    const px = (p: number[]) => [(p[0] - u0) / STEP, (p[1] - v0) / STEP, p[2]];
    const [A, B, C] = [px(a), px(b), px(c)];
    for (const p of [A, B, C]) {
      const i = Math.round(p[0]), j = Math.round(p[1]);
      if (i >= 0 && j >= 0 && i < nu && j < nv) data[j * nu + i] = Math.max(data[j * nu + i], p[2]);
    }
    const d = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    if (Math.abs(d) < 0.05) return;
    const i0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))), i1 = Math.min(nu - 1, Math.floor(Math.max(A[0], B[0], C[0])));
    const j0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))), j1 = Math.min(nv - 1, Math.floor(Math.max(A[1], B[1], C[1])));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const wb = ((i - A[0]) * (C[1] - A[1]) - (j - A[1]) * (C[0] - A[0])) / d;
        const wc = ((B[0] - A[0]) * (j - A[1]) - (B[1] - A[1]) * (i - A[0])) / d;
        if (wb < -0.001 || wc < -0.001 || wb + wc > 1.001) continue;
        const h = A[2] + (B[2] - A[2]) * wb + (C[2] - A[2]) * wc;
        if (h > data[j * nu + i]) data[j * nu + i] = h;
      }
    }
  }
  at(u: number, v: number) {
    const i = Math.round((u - this.u0) / STEP), j = Math.round((v - this.v0) / STEP);
    return i >= 0 && j >= 0 && i < this.nu && j < this.nv ? this.data[j * this.nu + i] : -Infinity;
  }
  /** Atrofdagi bo'sh bo'lmagan kataklar o'rtachasi */
  soft(u: number, v: number, r = 2) {
    let s = 0, n = 0;
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const h = this.at(u + a * STEP, v + b * STEP);
      if (h > -10) {
        s += h;
        n++;
      }
    }
    return n ? s / n : -Infinity;
  }
}

export interface Edge {
  /** konturdagi nuqta va tashqariga yo'nalish (gorizontal tekislikda) */
  x: number;
  z: number;
  nx: number;
  nz: number;
}

export interface HullInfo {
  length: number;
  width: number;
  height: number;
  axleF: number;
  axleR: number;
  radius: number;
}

const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];

export class Hull {
  side: DepthMap;
  top: DepthMap;
  nose: DepthMap;
  tail: DepthMap;
  readonly info: HullInfo;
  readonly half: number;
  readonly zf: number;
  readonly zr: number;

  constructor(root: Object3D, skip: Set<Object3D>, info: HullInfo) {
    this.info = info;
    const L = info.length / 2 + 0.3, W = info.width / 2 + 0.2, H = info.height + 0.4;
    this.side = new DepthMap(-L, L, 0, H);
    this.top = new DepthMap(-W, W, -L, L);
    this.nose = new DepthMap(-W, W, 0, H);
    this.tail = new DepthMap(-W, W, 0, H);
    root.updateMatrixWorld(true);
    const inverse = new Matrix4().copy(root.matrixWorld).invert();
    const m = new Matrix4();
    const v = new Vector3();
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || !mesh.visible || skip.has(mesh) || mesh.userData.kit) return;
      m.multiplyMatrices(inverse, mesh.matrixWorld);
      const p = mesh.geometry.getAttribute('position') as BufferAttribute;
      const flat = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(flat, i * 3);
      const index = mesh.geometry.index;
      const n = index ? index.count : p.count;
      for (let t = 0; t + 2 < n; t += 3) {
        const q = [0, 1, 2].map((k) => (index ? index.getX(t + k) : t + k) * 3);
        const tri = (f: (x: number, y: number, z: number) => number[]) => q.map((i) => f(flat[i], flat[i + 1], flat[i + 2])) as [number[], number[], number[]];
        this.side.fill(...tri((x, y, z) => [z, y, Math.abs(x)]));
        this.top.fill(...tri((x, y, z) => [x, z, y]));
        this.nose.fill(...tri((x, y, z) => [x, y, -z]));
        this.tail.fill(...tri((x, y, z) => [x, y, z]));
      }
    });
    const max = (d: Float32Array) => d.reduce((a, b) => Math.max(a, b), -Infinity);
    this.half = max(this.side.data);
    this.zf = -max(this.nose.data);
    this.zr = max(this.tail.data);
  }

  /** Bamperning pastki qirrasi balandligi */
  bottom(front: boolean) {
    const map = front ? this.nose : this.tail;
    const end = front ? -this.zf : this.zr;
    const list: number[] = [];
    for (let x = -this.half * 0.45; x <= this.half * 0.45; x += 0.03) {
      for (let y = 0.03; y < this.info.height * 0.6; y += STEP) {
        if (map.at(x, y) > end - (front ? 0.2 : 0.28)) {
          list.push(y);
          break;
        }
      }
    }
    return list.length ? median(list) : 0.2;
  }

  /** Bamper konturi (tepadan ko'rinishi) shu balandlik oralig'ida: chap arkadan o'ng arkagacha */
  contour(front: boolean, y0: number, y1: number, count = 72): Edge[] {
    const s = front ? -1 : 1;
    const { axleF, axleR } = this.info;
    const arch = this.arch(front);
    // Burchaklar arka oldidan o'lchanadi
    const z0 = (front ? axleF : axleR) + s * (median(arch.r) + 0.02);
    const end = front ? this.zf : this.zr;
    const K = 80;
    const far = new Float32Array(K + 1).fill(0);
    const put = (x: number, z: number) => {
      const dz = (z - z0) * s;
      if (dz < 0) return;
      const r = Math.hypot(x, dz);
      const k = Math.round((Math.atan2(dz, Math.abs(x)) / (Math.PI / 2)) * K);
      if (r > far[k]) far[k] = r;
    };
    const map = front ? this.nose : this.tail;
    for (let y = y0; y <= y1; y += STEP) {
      for (let x = -this.half; x <= this.half; x += STEP / 2) {
        const d = map.at(x, y);
        if (d > -10) put(x, front ? -d : d);
      }
      for (let z = z0; (end - z) * s > 0; z += (s * STEP) / 2) {
        const d = this.side.at(z, y);
        if (d > this.half * 0.5) put(d, z);
      }
    }
    for (let k = 1; k <= K; k++) if (!far[k]) far[k] = far[k - 1];
    for (let k = K - 1; k >= 0; k--) if (!far[k]) far[k] = far[k + 1];
    // Kontur bo'ylab uzilishlar (havo teshigi) to'ldiriladi, keyin silliqlanadi
    const open = Float32Array.from(far, (_, k) => Math.max(...far.slice(Math.max(0, k - 2), k + 3)));
    const soft = Float32Array.from(open, (_, k) => {
      let t = 0, n = 0;
      for (let j = -3; j <= 3; j++) if (open[k + j] !== undefined) { t += open[k + j]; n++; }
      return t / n;
    });
    const half: [number, number][] = [];
    for (let k = 0; k <= K; k++) {
      const a = (k / K) * (Math.PI / 2);
      half.push([Math.cos(a) * soft[k], z0 + s * Math.sin(a) * soft[k]]);
    }
    const line = [...half.map(([x, z]): [number, number] => [-x, z]), ...half.slice(0, -1).reverse()];
    const acc = [0];
    for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const out: Edge[] = [];
    let j = 0;
    for (let i = 0; i <= count; i++) {
      const d = (acc[acc.length - 1] * i) / count;
      while (j < line.length - 2 && acc[j + 1] < d) j++;
      const t = (d - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j]);
      out.push({ x: line[j][0] + (line[j + 1][0] - line[j][0]) * t, z: line[j][1] + (line[j + 1][1] - line[j][1]) * t, nx: 0, nz: 0 });
    }
    out.forEach((e, i) => {
      const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
      const tx = b.x - a.x, tz = b.z - a.z;
      const l = Math.hypot(tx, tz) || 1;
      e.nx = (tz / l) * (front ? 1 : -1);
      e.nz = (-tx / l) * (front ? 1 : -1);
    });
    return out;
  }

  private archCache = new Map<boolean, { a: number[]; r: number[] }>();
  /** Arka o'yig'ining radiusi har burchakda: a = 0 orqaga, 90° yuqoriga, 180° oldinga */
  arch(front: boolean) {
    const had = this.archCache.get(front);
    if (had) return had;
    const z = front ? this.info.axleF : this.info.axleR;
    const y = this.info.radius;
    const a: number[] = [], raw: number[] = [];
    for (let deg = -14; deg <= 194; deg += 4) {
      const t = (deg * Math.PI) / 180;
      let hit = NaN;
      for (let r = this.info.radius * 0.8; r < this.info.radius * 1.6; r += STEP / 2) {
        const Y = y + Math.sin(t) * r;
        if (Y > 0.02 && this.side.at(z + Math.cos(t) * r, Y) > this.half * 0.8) {
          hit = r;
          break;
        }
      }
      a.push(t);
      raw.push(hit);
    }
    const good = raw.filter((v) => v === v);
    const mid = good.length ? median(good) : this.info.radius * 1.12;
    const fixed = raw.map((v) => (v === v && Math.abs(v - mid) < 0.09 ? v : mid));
    const r = fixed.map((_, i) => {
      const w = fixed.slice(Math.max(0, i - 3), i + 4);
      return w.reduce((s, v) => s + v, 0) / w.length;
    });
    const out = { a, r };
    this.archCache.set(front, out);
    return out;
  }

  /** Porog: arkalar orasidagi yon chiziq (o'ng tomon) */
  sill(count = 36): { y: number; line: { x: number; z: number }[] } {
    const z0 = this.info.axleF + median(this.arch(true).r) + 0.03;
    const z1 = this.info.axleR - median(this.arch(false).r) - 0.03;
    const low: number[] = [];
    for (let z = z0; z < z1; z += 0.05) for (let y = 0.03; y < 0.6; y += STEP) if (this.side.at(z, y) > this.half * 0.72) { low.push(y); break; }
    const y = low.length ? median(low) : 0.2;
    const raw: number[] = [];
    for (let i = 0; i <= count; i++) {
      const z = z0 + ((z1 - z0) * i) / count;
      let m = 0;
      for (let k = 0; k < 6; k++) m = Math.max(m, this.side.at(z, y + k * STEP));
      raw.push(m);
    }
    const mid = median(raw);
    const ok = raw.map((v) => (Math.abs(v - mid) < 0.12 ? v : mid));
    return { y, line: ok.map((_, i) => { const w = ok.slice(Math.max(0, i - 3), i + 4); return { x: w.reduce((s, v) => s + v, 0) / w.length, z: z0 + ((z1 - z0) * i) / count }; }) };
  }

  /** Bagaj (yoki orqa tom) qirrasi: orqaga-yuqoriga yo'nalishda eng chetki nuqtalar */
  deck(count = 24, reach = 0.76): { x: number; y: number; z: number }[] {
    const raw: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i <= count; i++) {
      const x = this.half * reach * ((2 * i) / count - 1);
      let best = { x, y: 0, z: this.zr, s: -Infinity };
      for (let z = this.zr - 0.55; z <= this.zr; z += STEP) {
        const y = this.top.soft(x, z, 1);
        const s = y + (z - this.zr) * 0.62;
        if (s > best.s) best = { x, y, z, s };
      }
      raw.push(best);
    }
    // Chiqib ketgan nuqtalar (fara burchagi, antenna) o'rtadagi qirraga tortiladi
    const zm = median(raw.map((p) => p.z)), ym = median(raw.map((p) => p.y));
    for (const p of raw) {
      if (Math.abs(p.y - ym) > 0.07) p.y = ym;
      p.z = Math.min(zm + 0.08, Math.max(zm - 0.16, p.z));
    }
    return raw.map((p, i) => {
      let y = 0, z = 0, n = 0;
      for (let j = -2; j <= 2; j++) for (const q of [raw[i + j], raw[count - i - j]]) if (q && q.y > 0.2) { y += q.y; z += q.z; n++; }
      return n ? { x: p.x, y: y / n, z: z / n } : p;
    });
  }

  /** Kapot: boshlanishi, oxiri (oyna tagi) va yarim kengligi */
  hood() {
    const yAt = (z: number) => this.top.soft(0, z, 1);
    let start = this.zf + 0.12;
    for (; start < this.zf + 0.7; start += STEP) if ((yAt(start + 0.12) - yAt(start)) / 0.12 < 0.42 && yAt(start) > this.info.height * 0.38) break;
    let end = start + 0.3;
    for (; end < this.info.axleF + 1.3; end += STEP) if ((yAt(end + 0.12) - yAt(end)) / 0.12 > 0.36) break;
    return { start: start + 0.03, end: end - 0.05, half: this.half * 0.72 };
  }
}
