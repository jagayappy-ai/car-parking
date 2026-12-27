/**
 * To'rni ko'pburchak bo'yicha aniq kesish ("pechenye qolipi"): uchburchaklar tekislikka proyeksiya qilinib,
 * chegara chizig'ida bo'linadi. Oyna, fara, panjara teshigi, arka kabi qismlar shu bilan ajratiladi.
 * three.js'ga bog'liq emas: brauzerda ham, scripts/optimize.mjs da ham ishlaydi.
 */
export interface Soup {
  pos: Float32Array;
  nor: Float32Array;
  uv?: Float32Array;
  index: Uint32Array;
}

export type Pt = [number, number];
/** u, v — uchning yoyilgan koordinatasi (soup.uv berilgan bo'lsa) */
export type Project = (x: number, y: number, z: number, u: number, v: number) => Pt;

const cross = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

export const polygonArea = (p: Pt[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

export function inPolygon(p: Pt, poly: Pt[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Ko'pburchakni qavariq bo'laklarga (uchburchaklarga) ajratadi: quloq kesish usuli. */
export function earcut(source: Pt[]): [Pt, Pt, Pt][] {
  const poly = polygonArea(source) < 0 ? [...source].reverse() : [...source];
  const out: [Pt, Pt, Pt][] = [];
  let guard = poly.length * poly.length + 10;
  while (poly.length > 3 && guard-- > 0) {
    let cut = false;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[(i + poly.length - 1) % poly.length];
      const b = poly[i];
      const c = poly[(i + 1) % poly.length];
      if (cross(a, b, c) <= 1e-12) continue;
      if (poly.some((q) => q !== a && q !== b && q !== c && cross(a, b, q) >= -1e-12 && cross(b, c, q) >= -1e-12 && cross(c, a, q) >= -1e-12)) continue;
      out.push([a, b, c]);
      poly.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) {
      // Bir chiziqda yotgan nuqta qolgan bo'lsa olib tashlanadi
      const k = poly.findIndex((b, i) => Math.abs(cross(poly[(i + poly.length - 1) % poly.length], b, poly[(i + 1) % poly.length])) <= 1e-12);
      poly.splice(k < 0 ? 0 : k, 1);
    }
  }
  if (poly.length === 3 && Math.abs(polygonArea(poly)) > 1e-12) out.push([poly[0], poly[1], poly[2]]);
  return out;
}

/** Uchburchak ichidagi nuqta: 2D o'rni va baritsentrik og'irliklari */
interface Corner {
  q: Pt;
  w: [number, number, number];
}

const mix = (a: Corner, b: Corner, t: number): Corner => ({
  q: [a.q[0] + (b.q[0] - a.q[0]) * t, a.q[1] + (b.q[1] - a.q[1]) * t],
  w: [a.w[0] + (b.w[0] - a.w[0]) * t, a.w[1] + (b.w[1] - a.w[1]) * t, a.w[2] + (b.w[2] - a.w[2]) * t],
});

/** Qavariq ko'pburchakni (a→b) chizig'i bo'yicha ikkiga: [chap tomoni, o'ng tomoni]. */
function split(list: Corner[], a: Pt, b: Pt): [Corner[], Corner[]] {
  const left: Corner[] = [];
  const right: Corner[] = [];
  const d = list.map((c) => cross(a, b, c.q));
  const eps = 1e-9;
  for (let i = 0; i < list.length; i++) {
    const j = (i + 1) % list.length;
    if (d[i] >= -eps) left.push(list[i]);
    if (d[i] <= eps) right.push(list[i]);
    if ((d[i] > eps && d[j] < -eps) || (d[i] < -eps && d[j] > eps)) {
      const m = mix(list[i], list[j], d[i] / (d[i] - d[j]));
      left.push(m);
      right.push(m);
    }
  }
  return [left, right];
}

const areaOf = (list: Corner[]) => {
  let s = 0;
  for (let i = 0; i < list.length; i++) {
    const a = list[i].q;
    const b = list[(i + 1) % list.length].q;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
};

const segmentsCross = (a: Pt, b: Pt, c: Pt, d: Pt) => {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
};

class Writer {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private index: number[] = [];
  private map: Int32Array;
  private src: Soup;
  constructor(src: Soup) {
    this.src = src;
    this.map = new Int32Array(src.pos.length / 3).fill(-1);
  }
  private old(v: number) {
    if (this.map[v] < 0) {
      this.map[v] = this.pos.length / 3;
      const { pos, nor, uv } = this.src;
      this.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      this.nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
      if (uv) this.uv.push(uv[v * 2], uv[v * 2 + 1]);
    }
    return this.map[v];
  }
  tri(a: number, b: number, c: number) {
    this.index.push(this.old(a), this.old(b), this.old(c));
  }
  polygon(t: [number, number, number], list: Corner[]) {
    const { pos, nor, uv } = this.src;
    const ids = list.map(({ w }) => {
      for (let k = 0; k < 3; k++) if (w[k] > 1 - 1e-7) return this.old(t[k]);
      const id = this.pos.length / 3;
      const at = (arr: Float32Array, size: number, c: number) => arr[t[0] * size + c] * w[0] + arr[t[1] * size + c] * w[1] + arr[t[2] * size + c] * w[2];
      this.pos.push(at(pos, 3, 0), at(pos, 3, 1), at(pos, 3, 2));
      const n = [at(nor, 3, 0), at(nor, 3, 1), at(nor, 3, 2)];
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      this.nor.push(n[0] / l, n[1] / l, n[2] / l);
      if (uv) this.uv.push(at(uv, 2, 0), at(uv, 2, 1));
      return id;
    });
    for (let i = 1; i + 1 < ids.length; i++) if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) this.index.push(ids[0], ids[i], ids[i + 1]);
  }
  done(): Soup {
    return { ...this.src, pos: Float32Array.from(this.pos), nor: Float32Array.from(this.nor), uv: this.src.uv ? Float32Array.from(this.uv) : undefined, index: Uint32Array.from(this.index) };
  }
}

/**
 * To'rni ko'pburchak ichidagi va tashqaridagi qismga ajratadi.
 * pick — faqat shu shartga mos uchburchaklar kesiladi (masalan, faqat o'ng tomon), qolgani tashqarida qoladi.
 */
export function cutSoup(soup: Soup, project: Project, polygon: Pt[], pick?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => boolean): [inside: Soup, outside: Soup] {
  const inside = new Writer(soup);
  const outside = new Writer(soup);
  const ears = earcut(polygon);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [u, v] of polygon) {
    u0 = Math.min(u0, u);
    u1 = Math.max(u1, u);
    v0 = Math.min(v0, v);
    v1 = Math.max(v1, v);
  }
  const { pos, nor, index } = soup;
  const flat = new Float64Array((pos.length / 3) * 2);
  for (let i = 0, k = 0; i < pos.length; i += 3, k += 2) {
    const q = project(pos[i], pos[i + 1], pos[i + 2], soup.uv ? soup.uv[k] : 0, soup.uv ? soup.uv[k + 1] : 0);
    flat[k] = q[0];
    flat[k + 1] = q[1];
  }
  for (let i = 0; i + 2 < index.length; i += 3) {
    const t: [number, number, number] = [index[i], index[i + 1], index[i + 2]];
    const q = t.map((v) => [flat[v * 2], flat[v * 2 + 1]] as Pt);
    const lo = Math.min(q[0][0], q[1][0], q[2][0]);
    const hi = Math.max(q[0][0], q[1][0], q[2][0]);
    const bo = Math.min(q[0][1], q[1][1], q[2][1]);
    const to = Math.max(q[0][1], q[1][1], q[2][1]);
    if (hi < u0 || lo > u1 || to < v0 || bo > v1) {
      outside.tri(...t);
      continue;
    }
    if (pick) {
      const m = (arr: Float32Array, c: number) => (arr[t[0] * 3 + c] + arr[t[1] * 3 + c] + arr[t[2] * 3 + c]) / 3;
      if (!pick(m(pos, 0), m(pos, 1), m(pos, 2), m(nor, 0), m(nor, 1), m(nor, 2))) {
        outside.tri(...t);
        continue;
      }
    }
    const hits = q.map((p) => inPolygon(p, polygon));
    let crossed = false;
    for (let a = 0; a < polygon.length && !crossed; a++) {
      const c = polygon[a];
      const d = polygon[(a + 1) % polygon.length];
      if (c[0] >= lo && c[0] <= hi && c[1] >= bo && c[1] <= to) crossed = true;
      else for (let e = 0; e < 3; e++) if (segmentsCross(q[e], q[(e + 1) % 3], c, d)) { crossed = true; break; }
    }
    if (!crossed && hits[0] === hits[1] && hits[1] === hits[2]) {
      (hits[0] ? inside : outside).tri(...t);
      continue;
    }
    // Proyeksiyada yon tomoni bilan turgan uchburchak (yuzasi deyarli nol) bo'linmaydi
    if (Math.abs(cross(q[0], q[1], q[2])) < 1e-10) {
      (hits.filter(Boolean).length > 1 ? inside : outside).tri(...t);
      continue;
    }
    let rest: Corner[][] = [[{ q: q[0], w: [1, 0, 0] }, { q: q[1], w: [0, 1, 0] }, { q: q[2], w: [0, 0, 1] }]];
    for (const [a, b, c] of ears) {
      const next: Corner[][] = [];
      for (const piece of rest) {
        let core = piece;
        const pieces: Corner[][] = [];
        for (const [s, e] of [[a, b], [b, c], [c, a]] as const) {
          const [keep, off] = split(core, s, e);
          if (off.length > 2 && areaOf(off) > 1e-11) pieces.push(off);
          core = keep;
          if (core.length < 3) break;
        }
        if (core.length > 2 && areaOf(core) > 1e-11) {
          inside.polygon(t, core);
          next.push(...pieces);
        } else next.push(piece);
      }
      rest = next;
    }
    for (const piece of rest) outside.polygon(t, piece);
  }
  return [inside.done(), outside.done()];
}

/** Burchaklarini yumaloqlab, ko'pburchak chegarasini zichlashtiradi. r — radius (metr), steps — har burchakdagi bo'laklar. */
export function rounded(points: Pt[], r: number | number[], steps = 5): Pt[] {
  const out: Pt[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p = points[(i + n - 1) % n];
    const c = points[i];
    const q = points[(i + 1) % n];
    const rr = Array.isArray(r) ? (r[i] ?? 0) : r;
    const a: Pt = [p[0] - c[0], p[1] - c[1]];
    const b: Pt = [q[0] - c[0], q[1] - c[1]];
    const la = Math.hypot(...a);
    const lb = Math.hypot(...b);
    if (rr <= 0 || la < 1e-6 || lb < 1e-6) {
      out.push(c);
      continue;
    }
    const cut = Math.min(rr, la * 0.48, lb * 0.48);
    const s: Pt = [c[0] + (a[0] / la) * cut, c[1] + (a[1] / la) * cut];
    const e: Pt = [c[0] + (b[0] / lb) * cut, c[1] + (b[1] / lb) * cut];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const m = 1 - t;
      out.push([m * m * s[0] + 2 * m * t * c[0] + t * t * e[0], m * m * s[1] + 2 * m * t * c[1] + t * t * e[1]]);
    }
  }
  return out;
}

/** Doira (yoki ellips) ko'pburchagi. */
export const circle = (u: number, v: number, r: number, steps = 40, ry = r): Pt[] => Array.from({ length: steps }, (_, i) => [u + Math.cos((i / steps) * Math.PI * 2) * r, v + Math.sin((i / steps) * Math.PI * 2) * ry]);
