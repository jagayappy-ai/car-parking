/**
 * Uzun qirrali uchburchaklarni (tekis panellar: kapot, eshik, tom) bo'ladi — ezilish chuqurchasi
 * ko'pburchak bo'lib qolmasin. Qirralar umumiy o'rta nuqta bilan bo'linadi (yoriqsiz, T-tutashuvsiz).
 */
import { BufferAttribute, BufferGeometry, type Matrix4 } from 'three';

const K = 2 ** 26;
const cache = new WeakMap<BufferGeometry, Map<number, BufferGeometry>>();

type Attr = BufferAttribute & { isInterleavedBufferAttribute?: boolean };

/** GLB (meshopt) atributlari ko'pincha "interleaved" bo'ladi — oddiy massivga o'tkazamiz. */
function plain(attr: Attr): BufferAttribute {
  if (!attr.isInterleavedBufferAttribute) return attr;
  const ia = attr as unknown as { data: { array: ArrayLike<number>; stride: number }; offset: number; itemSize: number; count: number; normalized: boolean };
  const Arr = (ia.data.array as unknown as { constructor: new (n: number) => Float32Array }).constructor;
  const out = new Arr(ia.count * ia.itemSize);
  for (let i = 0; i < ia.count; i++) for (let c = 0; c < ia.itemSize; c++) out[i * ia.itemSize + c] = ia.data.array[i * ia.data.stride + ia.offset + c];
  return new BufferAttribute(out, ia.itemSize, ia.normalized);
}

function pass(geo: BufferGeometry, limit2: number): BufferGeometry | null {
  const rawPos = geo.getAttribute('position') as Attr | undefined;
  if (!rawPos) return null;
  const pos = plain(rawPos);
  const count = pos.count;
  const source = geo.index ? geo.index.array : null;
  const total = source ? source.length : count;
  const at = (i: number) => (source ? source[i] : i);

  const len2 = (a: number, b: number) => {
    const dx = pos.getX(a) - pos.getX(b);
    const dy = pos.getY(a) - pos.getY(b);
    const dz = pos.getZ(a) - pos.getZ(b);
    return dx * dx + dy * dy + dz * dz;
  };
  const key = (a: number, b: number) => (a < b ? a * K + b : b * K + a);

  const marks = new Map<number, number>();
  for (let t = 0; t < total; t += 3) {
    const a = at(t);
    const b = at(t + 1);
    const c = at(t + 2);
    if (len2(a, b) > limit2) marks.set(key(a, b), -1);
    if (len2(b, c) > limit2) marks.set(key(b, c), -1);
    if (len2(c, a) > limit2) marks.set(key(c, a), -1);
  }
  if (!marks.size) return null;

  let next = count;
  const pairs: number[] = [];
  for (const k of marks.keys()) {
    marks.set(k, next++);
    pairs.push(Math.floor(k / K), k % K);
  }

  const out = new BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const src = name === 'position' ? pos : plain(attr as Attr);
    const size = src.itemSize;
    const arr = new (src.array.constructor as new (n: number) => ArrayLike<number> & { set(a: ArrayLike<number>): void })(next * size);
    arr.set(src.array);
    const dst = new BufferAttribute(arr as unknown as Float32Array, size, src.normalized);
    for (let m = 0; m < pairs.length; m += 2) {
      const a = pairs[m];
      const b = pairs[m + 1];
      const id = count + m / 2;
      if (name === 'normal' && size === 3) {
        let x = src.getX(a) + src.getX(b);
        let y = src.getY(a) + src.getY(b);
        let z = src.getZ(a) + src.getZ(b);
        const l = Math.hypot(x, y, z) || 1;
        x /= l;
        y /= l;
        z /= l;
        dst.setXYZ(id, x, y, z);
      } else {
        for (let c = 0; c < size; c++) {
          const v = name === 'tangent' && c === 3 ? src.getComponent(a, c) : (src.getComponent(a, c) + src.getComponent(b, c)) / 2;
          dst.setComponent(id, c, v);
        }
      }
    }
    out.setAttribute(name, dst);
  }

  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: total, materialIndex: 0 }];
  const index = new Uint32Array(total * 4);
  let n = 0;
  const mid = (a: number, b: number) => marks.get(key(a, b)) ?? -1;
  const tri = (a: number, b: number, c: number) => {
    index[n++] = a;
    index[n++] = b;
    index[n++] = c;
  };
  for (const g of groups) {
    const start = n;
    for (let t = g.start; t < g.start + g.count; t += 3) {
      const a = at(t);
      const b = at(t + 1);
      const c = at(t + 2);
      const e0 = mid(a, b);
      const e1 = mid(b, c);
      const e2 = mid(c, a);
      const cut = (e0 >= 0 ? 1 : 0) + (e1 >= 0 ? 1 : 0) + (e2 >= 0 ? 1 : 0);
      if (cut === 0) tri(a, b, c);
      else if (cut === 3) {
        tri(a, e0, e2);
        tri(e0, b, e1);
        tri(e2, e1, c);
        tri(e0, e1, e2);
      } else if (cut === 1) {
        if (e0 >= 0) {
          tri(a, e0, c);
          tri(e0, b, c);
        } else if (e1 >= 0) {
          tri(b, e1, a);
          tri(e1, c, a);
        } else {
          tri(c, e2, b);
          tri(e2, a, b);
        }
      } else if (e0 >= 0 && e1 >= 0) {
        tri(e0, b, e1);
        tri(a, e0, e1);
        tri(a, e1, c);
      } else if (e1 >= 0 && e2 >= 0) {
        tri(e1, c, e2);
        tri(b, e1, e2);
        tri(b, e2, a);
      } else {
        tri(e2, a, e0);
        tri(c, e2, e0);
        tri(c, e0, b);
      }
    }
    if (geo.groups.length) out.addGroup(start, n - start, g.materialIndex ?? 0);
  }
  out.setIndex(new BufferAttribute(index.slice(0, n), 1));
  return out;
}

/**
 * Geometriyani kuzov (root) koordinatalariga o'tkazib nusxalaydi. Ezilish shaderi uchlarning kuzovdagi o'rni bilan
 * ishlaydi; qismlar o'z koordinatasida (position/scale bilan joylashtirilgan) bo'lsa chuqurcha noto'g'ri joyda chiqadi.
 */
export function baked(source: BufferGeometry, m: Matrix4): BufferGeometry {
  const geo = source.clone();
  // GLB'dagi kvantlangan (Int16, normalized) atributlar matritsa bilan to'g'ridan-to'g'ri ko'paytirilsa [-1..1] ga qisilib qoladi.
  for (const name of ['position', 'normal', 'tangent']) {
    const a = geo.getAttribute(name) as BufferAttribute | undefined;
    if (a && !(a.array instanceof Float32Array)) {
      const out = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
      geo.setAttribute(name, new BufferAttribute(out, a.itemSize, false));
    }
  }
  geo.applyMatrix4(m);
  if (m.determinant() < 0) {
    // Ko'zgusimon qism: uchburchaklar yo'nalishi teskari bo'ladi — tuzatamiz.
    if (!geo.index) {
      const seq = new Uint32Array(geo.getAttribute('position').count);
      for (let i = 0; i < seq.length; i++) seq[i] = i;
      geo.setIndex(new BufferAttribute(seq, 1));
    }
    const index = geo.index!;
    for (let i = 0; i + 2 < index.count; i += 3) {
      const b = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, b);
    }
  }
  return geo;
}

const bakedCache = new WeakMap<BufferGeometry, Map<string, BufferGeometry>>();

/** baked() natijasini saqlaydi: bir xil GLB qayta qurilganda qayta hisoblanmaydi. */
export function bakedCached(source: BufferGeometry, m: Matrix4): BufferGeometry {
  const key = m.elements.map((v) => v.toFixed(5)).join(',');
  let byMatrix = bakedCache.get(source);
  const hit = byMatrix?.get(key);
  if (hit) return hit;
  const geo = baked(source, m);
  if (!byMatrix) bakedCache.set(source, (byMatrix = new Map()));
  byMatrix.set(key, geo);
  return geo;
}

/** maxEdge — geometriya birliklarida eng uzun ruxsat etilgan qirra. Asl geometriya o'zgarmaydi. */
export function tessellated(source: BufferGeometry, maxEdge: number): BufferGeometry {
  const key = Math.round(maxEdge * 10000);
  let byEdge = cache.get(source);
  const hit = byEdge?.get(key);
  if (hit) return hit;
  let geo = source;
  const limit2 = maxEdge * maxEdge;
  for (let i = 0; i < 3; i++) {
    const next = pass(geo, limit2);
    if (!next) break;
    geo = next;
    if (geo.index && geo.index.count > 2_400_000) break;
  }
  if (!byEdge) cache.set(source, (byEdge = new Map()));
  byEdge.set(key, geo);
  return geo;
}
