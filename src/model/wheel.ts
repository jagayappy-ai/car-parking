/**
 * Disk va shina: 17 xil disk, 5 xil shina. O'lchami, kengligi, chuqurligi va yozuvi tyuningdan keladi.
 * O'q — x bo'ylab, tashqi tomoni `side` ga qaraydi. Har material uchun bitta mesh (kam chizish buyrug'i).
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, type Material } from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RimId, Tires } from '../vehicles/specs';

export interface WheelShape {
  /** shina tashqi radiusi va kengligi, disk radiusi (metr) */
  radius: number;
  width: number;
  rimR: number;
  style: Exclude<RimId, 'stock'>;
  /** 0 — tekis, 1 — juda chuqur */
  depth: number;
  tire: Tires;
  text: string;
  textColor: string;
  side: 1 | -1;
  /** Disk o'rniga faqat shina kerak bo'lsa (GLB'ning o'z diski qoladi) */
  tireOnly?: boolean;
  /** Markaziy bitta gayka (poyga) */
  centerLock?: boolean;
}

export interface WheelMaterials {
  rim: Material;
  tire: Material;
  disc: Material;
}

const bright = new MeshStandardMaterial({ color: '#d5d8dc', roughness: 0.16, metalness: 1, side: DoubleSide });
const dark = new MeshStandardMaterial({ color: '#17181a', roughness: 0.6, metalness: 0.4, side: DoubleSide });

type V3 = [number, number, number];

/** Uchburchaklar yig'uvchi */
class Soup {
  readonly p: number[] = [];
  readonly uv: number[] = [];
  tri(a: V3, b: V3, c: V3) {
    this.p.push(...a, ...b, ...c);
  }
  quad(a: V3, b: V3, c: V3, d: V3) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  /** rows — nuqtalar qatorlari; ketma-ket qatorlar orasiga sirt tortiladi */
  skin(rows: V3[][], closed = false) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const a = rows[i];
      const b = rows[i + 1];
      const n = a.length - (closed ? 0 : 1);
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % a.length;
        this.quad(a[j], a[k], b[k], b[j]);
      }
    }
  }
  geometry(crease = 0.6) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(this.p), 3));
    return toCreasedNormals(g, crease);
  }
}

/** (x, r) profilni o'q atrofida aylantiradi. */
function lathe(profile: [x: number, r: number][], steps: number, from = 0, to = Math.PI * 2): Soup {
  const s = new Soup();
  const rows: V3[][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    const c = Math.cos(a);
    const n = Math.sin(a);
    rows.push(profile.map(([x, r]) => [x, r * c, r * n]));
  }
  s.skin(rows);
  return s;
}

interface Spoke {
  /** markazdan chetgacha: [radius ulushi, burchak (rad), kenglik ulushi (rimR ga nisbatan), qalinlik (m)] */
  path: [r: number, a: number, w: number, t: number][];
}

/** Diskning tashqi yuzasi chuqurligi: markazda ichkarida, chetda tashqarida (metr). */
const dish = (shape: WheelShape, r: number) => {
  const w = shape.width / 2;
  const face = w * 0.9;
  const deep = 0.02 + shape.depth * w * 1.15;
  const lip = shape.style === 'dish' ? 0.72 : 0.95;
  const k = Math.min(1, Math.max(0, (r - 0.16) / (lip - 0.16)));
  // Botiq egri: markazga yaqin tekisroq, chetga yaqin tez ko'tariladi
  return face - deep * (1 - k ** 1.7) - (shape.style === 'dish' ? deep * 0.55 : 0);
};

function addSpoke(s: Soup, shape: WheelShape, spoke: Spoke, turn: number) {
  const R = shape.rimR;
  const rows: V3[][] = [];
  const steps = 5;
  for (let i = 0; i + 1 < spoke.path.length; i++) {
    const from = spoke.path[i];
    const to = spoke.path[i + 1];
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const t = k / steps;
      const [r, a, w, th] = from.map((v, q) => v + (to[q] - v) * t) as [number, number, number, number];
      const x = dish(shape, r) * shape.side;
      const back = x - th * shape.side;
      const half = (w * R) / 2;
      const c = Math.cos(a + turn);
      const n = Math.sin(a + turn);
      // Kesim: old yuzi biroz qavariq, yon tomonlari orqaga kengayadi
      const at = (u: number, xx: number): V3 => [xx, r * R * c - u * n, r * R * n + u * c];
      const e = half * 0.8;
      const soft = th * 0.22 * shape.side;
      rows.push([at(-half * 1.12, back), at(-half, x - soft * 1.6), at(-e, x - soft * 0.2), at(0, x), at(e, x - soft * 0.2), at(half, x - soft * 1.6), at(half * 1.12, back)]);
    }
  }
  s.skin(rows);
}

const TAU = Math.PI * 2;
const around = (n: number, make: (turn: number, i: number) => void) => {
  for (let i = 0; i < n; i++) make((i / n) * TAU, i);
};

function face(shape: WheelShape): Soup {
  const s = new Soup();
  const T = 0.03;
  const add = (turn: number, path: Spoke['path']) => addSpoke(s, shape, { path }, turn);
  const E = 0.955;
  switch (shape.style) {
    case 'five':
      around(5, (t) => add(t, [[0.12, 0, 0.3, T * 1.3], [0.5, 0, 0.2, T], [E, 0, 0.26, T]]));
      break;
    case 'six':
      around(6, (t) => add(t, [[0.12, 0, 0.24, T * 1.4], [0.45, 0, 0.17, T * 1.2], [E, 0, 0.23, T]]));
      break;
    case 'seven':
      around(7, (t) => add(t, [[0.12, 0, 0.17, T * 1.2], [0.6, 0, 0.105, T], [E, 0, 0.15, T]]));
      break;
    case 'ten':
      around(10, (t) => add(t, [[0.13, 0, 0.09, T * 1.2], [0.6, 0, 0.065, T], [E, 0, 0.1, T]]));
      break;
    case 'y':
      around(5, (t) => {
        add(t, [[0.12, 0, 0.22, T * 1.3], [0.52, 0, 0.17, T]]);
        for (const k of [-1, 1]) add(t, [[0.48, k * 0.05, 0.09, T], [E, k * 0.3, 0.085, T]]);
      });
      break;
    case 'twin':
      around(5, (t) => {
        for (const k of [-1, 1]) add(t, [[0.12, k * 0.36, 0.1, T * 1.2], [0.55, k * 0.13, 0.085, T], [E, k * 0.12, 0.11, T]]);
      });
      break;
    case 'multi':
      around(10, (t) => {
        for (const k of [-1, 1]) add(t, [[0.14, k * 0.17, 0.05, T], [0.6, k * 0.065, 0.045, T], [E, k * 0.075, 0.055, T]]);
      });
      break;
    case 'mesh':
      around(16, (t) => {
        for (const k of [-1, 1]) add(t, [[0.16, k * -0.06, 0.05, T], [0.56, k * 0.03, 0.042, T * 0.9], [E, k * 0.17, 0.05, T]]);
      });
      break;
    case 'cross':
      around(20, (t) => {
        for (const k of [-1, 1]) add(t, [[0.3, k * -0.14, 0.032, T * 0.7], [0.62, k * 0.02, 0.03, T * 0.7], [E, k * 0.16, 0.034, T * 0.7]]);
      });
      break;
    case 'star':
      around(5, (t) => {
        for (const k of [-1, 1]) add(t, [[0.12, k * 0.45, 0.13, T * 1.2], [0.5, k * 0.2, 0.1, T], [E, k * 0.05, 0.1, T]]);
        for (const k of [-1, 1]) add(t, [[0.42, k * 0.26, 0.05, T * 0.8], [E, k * 0.42, 0.05, T * 0.8]]);
      });
      break;
    case 'blade':
      around(9, (t) => add(t, [[0.12, -0.12, 0.12, T], [0.5, 0.02, 0.17, T * 0.8], [E, 0.18, 0.25, T * 0.7]]));
      break;
    case 'turbine':
      around(22, (t) => add(t, [[0.2, -0.12, 0.045, T * 0.8], [0.6, 0.03, 0.055, T * 0.9], [E, 0.2, 0.075, T]]));
      break;
    case 'dish':
      around(5, (t) => add(t, [[0.12, 0, 0.26, T * 1.2], [0.45, 0, 0.22, T], [0.73, 0, 0.3, T]]));
      break;
    case 'tri':
      around(3, (t) => add(t, [[0.12, 0, 0.42, T * 1.6], [0.5, 0, 0.34, T * 1.4], [E, 0, 0.46, T * 1.2]]));
      break;
    case 'race':
      around(10, (t) => {
        for (const k of [-1, 1]) add(t, [[0.16, k * 0.1, 0.05, T * 1.3], [0.55, k * 0.02, 0.05, T], [E, k * 0.1, 0.045, T]]);
      });
      break;
    case 'aero': {
      const prof: [number, number][] = [0.12, 0.3, 0.5, 0.7, 0.86, 0.96].map((r) => [dish(shape, r) * shape.side, r * shape.rimR]);
      s.p.push(...lathe(prof, 48).p);
      around(10, (t) => add(t, [[0.42, 0, 0.05, 0.004], [0.88, 0.05, 0.09, 0.004]]));
      break;
    }
    case 'steel': {
      const prof: [number, number][] = [[0.1, 0.02], [0.24, 0.012], [0.4, 0.0], [0.62, 0.02], [0.8, 0.0], [0.93, -0.02]].map(([r, up]) => [(dish(shape, r) + up) * shape.side, r * shape.rimR]);
      s.p.push(...lathe(prof, 40).p);
      break;
    }
  }
  return s;
}

/** Shina kesimi: yarim kenglik bo'yicha (x, r). */
function tireProfile(shape: WheelShape): [number, number][] {
  const { radius: R, rimR, tire } = shape;
  const w = shape.width / 2;
  const h = R - rimR;
  const bulge = tire === 'offroad' ? 1.06 : 1.035;
  const crown = tire === 'slick' ? 0.012 : tire === 'offroad' ? 0.03 : 0.016;
  const right: [number, number][] = [
    [w * 0.86, rimR - 0.004],
    [w * 0.93, rimR + h * 0.08],
    [w * bulge * 0.985, rimR + h * 0.3],
    [w * bulge, rimR + h * 0.52],
    [w * bulge * 0.975, rimR + h * 0.76],
    [w * 0.94, R - crown * 1.1],
    [w * 0.84, R - crown * 0.45],
  ];
  const grooves: [number, number][] =
    tire === 'slick' ? [] : tire === 'drift' ? [[0.36, 0.05]] : tire === 'sport' ? [[0.5, 0.035], [0.12, 0.035]] : tire === 'offroad' ? [] : [[0.55, 0.03], [0.18, 0.03]];
  const tread: [number, number][] = [];
  const g = Math.min(0.009, h * 0.12);
  for (const [at, half] of grooves) tread.push([w * (at + half), R], [w * (at + half * 0.8), R - g], [w * (at - half * 0.8), R - g], [w * (at - half), R]);
  const top = [...right, [w * 0.72, R - crown * 0.1] as [number, number], ...tread];
  const mirrored = top.map(([x, r]) => [-x, r] as [number, number]).reverse();
  return [...mirrored, ...top.reverse()].reverse();
}

function lugs(shape: WheelShape): Soup {
  // Off-road protektori: uch qator to'qnashmaydigan bloklar va yon tishlar
  const s = new Soup();
  const { radius: R } = shape;
  const w = shape.width / 2;
  const n = 26;
  const block = (a: number, x0: number, x1: number, len: number, h: number, skew: number) => {
    const at = (x: number, da: number, r: number): V3 => [x, r * Math.cos(a + da), r * Math.sin(a + da)];
    const low = R - 0.02;
    const [p, q, u, v] = [at(x0, -len - skew, R + h), at(x1, -len + skew, R + h), at(x1, len + skew, R + h), at(x0, len - skew, R + h)];
    const [pp, qq, uu, vv] = [at(x0, -len * 1.15 - skew, low), at(x1, -len * 1.15 + skew, low), at(x1, len * 1.15 + skew, low), at(x0, len * 1.15 - skew, low)];
    s.quad(p, q, u, v);
    s.quad(pp, qq, q, p);
    s.quad(qq, uu, u, q);
    s.quad(uu, vv, v, u);
    s.quad(vv, pp, p, v);
  };
  around(n, (a) => {
    const L = (TAU / n) * 0.31;
    block(a, -w * 0.22, w * 0.22, L, 0.012, 0.03);
    block(a + TAU / n / 2, w * 0.3, w * 0.72, L, 0.012, 0.025);
    block(a + TAU / n / 2, -w * 0.72, -w * 0.3, L, 0.012, -0.025);
    block(a, w * 0.78, w * 1.04, L * 1.1, 0.004, 0);
    block(a, -w * 1.04, -w * 0.78, L * 1.1, 0.004, 0);
  });
  return s;
}

const texts = new Map<string, MeshStandardMaterial>();

/** Shina yon yozuvi: halqa bo'ylab ikki marta takrorlanadi. */
function textMaterial(text: string, color: string): MeshStandardMaterial {
  const key = `${text}|${color}`;
  let m = texts.get(key);
  if (m) return m;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 72;
  const g = canvas.getContext('2d')!;
  g.fillStyle = color;
  g.font = '800 62px "Saira Condensed", "Arial Narrow", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.letterSpacing = '6px';
  g.fillText(text, 512, 39, 960);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  m = new MeshStandardMaterial({ map, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: DoubleSide });
  texts.set(key, m);
  if (texts.size > 40) texts.delete(texts.keys().next().value!);
  return m;
}

function textRing(shape: WheelShape): BufferGeometry {
  const { radius: R, rimR } = shape;
  const h = R - rimR;
  const w = (shape.width / 2) * (shape.tire === 'offroad' ? 1.06 : 1.035);
  const r0 = rimR + h * 0.34;
  const r1 = rimR + h * 0.74;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const spanA = Math.min(1.35, 0.16 * Math.max(4, shape.text.length || 11) + 0.2);
  for (const base of [Math.PI / 2, -Math.PI / 2]) {
    const start = pos.length / 3;
    const n = 20;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Yuqorida turganda chapdan o'ngga o'qiladi (o'ng tomon uchun teskari)
      const a = base + (0.5 - t) * spanA * -shape.side;
      for (const [r, v] of [[r0, 0], [r1, 1]]) {
        pos.push((w + 0.0012) * shape.side, r * Math.sin(a), r * Math.cos(a));
        nor.push(shape.side, 0, 0);
        uv.push(t, v);
      }
      if (i) {
        const k = start + i * 2;
        index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3));
  g.setAttribute('normal', new BufferAttribute(Float32Array.from(nor), 3));
  g.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2));
  g.setIndex(index);
  return g;
}

/** Kichik ko'p qirrali gayka */
function nut(s: Soup, x: number, y: number, z: number, r: number, h: number, side: number, sides = 6) {
  const ring = (rr: number, xx: number): V3[] => Array.from({ length: sides }, (_, i) => [xx, y + Math.cos((i / sides) * TAU) * rr, z + Math.sin((i / sides) * TAU) * rr]);
  const a = ring(r, x);
  const b = ring(r * 0.9, x + h * side);
  s.skin([a, b], true);
  for (let i = 1; i + 1 < sides; i++) s.tri(b[0], b[i], b[i + 1]);
}

const cache = new Map<string, { rim: BufferGeometry | null; tire: BufferGeometry; bright: BufferGeometry | null; dark: BufferGeometry | null; disc: BufferGeometry | null; text: BufferGeometry }>();

function build(shape: WheelShape) {
  const key = JSON.stringify({ ...shape, text: shape.text.length, textColor: '' });
  const hit = cache.get(key);
  if (hit) return hit;
  const w = shape.width / 2;
  const R = shape.rimR;
  const side = shape.side;
  const steps = 56;
  const tireParts = [lathe(tireProfile(shape), steps).geometry(0.75)];
  if (shape.tire === 'offroad') tireParts.push(lugs(shape).geometry(0.4));
  let rim: BufferGeometry | null = null;
  let shiny: BufferGeometry | null = null;
  let black: BufferGeometry | null = null;
  let disc: BufferGeometry | null = null;
  if (!shape.tireOnly) {
    const lipR = shape.style === 'dish' ? 0.74 : 0.94;
    const lipX = dish(shape, lipR);
    const parts = [face(shape).geometry(0.5)];
    // Tashqi halqa: zinapoyali chet
    const edge: [number, number][] = [[w * 0.95, R * 1.03], [w * 0.965, R * 1.0], [w * 0.9, R * 0.965], [Math.max(lipX, -w * 0.4), R * (lipR + 0.012)], [Math.max(lipX, -w * 0.4) - 0.028, R * lipR]];
    const lip = lathe(edge.map(([x, r]) => [x * side, r]), steps).geometry(0.5);
    if (shape.style === 'dish' || shape.style === 'cross') shiny = lip;
    else parts.push(lip);
    // Markaz
    const hubX = dish(shape, 0.16);
    parts.push(lathe([[hubX * side, 0.2 * R], [(hubX + 0.006) * side, 0.17 * R], [(hubX + 0.012) * side, 0.12 * R], [(hubX + 0.012) * side, 0.0001]], 28).geometry(0.5));
    parts.push(lathe([[(hubX - 0.05) * side, 0.24 * R], [hubX * side, 0.2 * R]], 28).geometry(0.5));
    rim = mergeGeometries(parts);
    const bolts = new Soup();
    if (shape.centerLock || shape.style === 'race') nut(bolts, (hubX + 0.008) * side, 0, 0, R * 0.115, 0.03, side);
    else around(5, (a) => nut(bolts, (hubX + 0.002) * side, Math.cos(a) * R * 0.165, Math.sin(a) * R * 0.165, 0.011, 0.012, side));
    if (shape.style === 'cross' || shape.style === 'dish') around(30, (a) => nut(bolts, (Math.max(lipX, -w * 0.4) + 0.001) * side, Math.cos(a) * R * (lipR + 0.02), Math.sin(a) * R * (lipR + 0.02), 0.0055, 0.006, side));
    const boltGeometry = bolts.geometry(0.4);
    shiny = shiny ? mergeGeometries([shiny, boltGeometry]) : boltGeometry;
    // Ichki bochka va orqa devor
    black = lathe([[(Math.max(lipX, -w * 0.4) - 0.026) * side, R * lipR], [w * 0.2 * side, R * 0.92], [-w * 0.86 * side, R * 0.95], [-w * 0.95 * side, R * 1.02]], 40).geometry(0.8);
    if (shape.style === 'steel') {
      const holes = new Soup();
      around(8, (a) => {
        const x = (dish(shape, 0.72) + 0.014) * side;
        const pts: V3[] = Array.from({ length: 10 }, (_, i) => {
          const q = (i / 10) * TAU;
          const rr = R * 0.72 + Math.cos(q) * R * 0.075;
          const aa = a + Math.sin(q) * 0.13;
          return [x, rr * Math.cos(aa), rr * Math.sin(aa)];
        });
        for (let i = 1; i + 1 < 10; i++) holes.tri(pts[0], pts[i], pts[i + 1]);
      });
      black = mergeGeometries([black, holes.geometry(0.4)]);
    }
    const discX = Math.min(dish(shape, 0.5) - 0.05, w * 0.35);
    const discR = R * 0.86;
    disc = lathe(
      [[discX, discR * 0.56], [discX, discR * 0.985], [discX - 0.003, discR], [discX - 0.027, discR], [discX - 0.03, discR * 0.56]].map(([x, r]) => [x * side, r] as [number, number]),
      40,
    ).geometry(0.5);
    const hat = lathe([[(discX - 0.006) * side, discR * 0.57], [(discX + 0.018) * side, discR * 0.5], [(discX + 0.02) * side, discR * 0.2]], 28).geometry(0.5);
    black = mergeGeometries([black, hat]);
  }
  const out = { rim, tire: mergeGeometries(tireParts), bright: shiny, dark: black, disc, text: textRing(shape) };
  cache.set(key, out);
  if (cache.size > 60) {
    const old = cache.keys().next().value!;
    const g = cache.get(old)!;
    for (const x of Object.values(g)) x?.dispose();
    cache.delete(old);
  }
  return out;
}

export function makeRollingWheel(shape: WheelShape, mats: WheelMaterials): Group {
  const g = build(shape);
  const group = new Group();
  const add = (geometry: BufferGeometry | null, material: Material, shadow = true) => {
    if (!geometry) return;
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  add(g.tire, mats.tire);
  add(g.rim, mats.rim, false);
  add(g.bright, bright, false);
  add(g.dark, dark, false);
  add(g.disc, mats.disc, false);
  const label = shape.text || `${Math.round((shape.width * 1000) / 5) * 5}/${Math.max(20, Math.round((((shape.radius - shape.rimR) / shape.width) * 100) / 5) * 5)} R${Math.round(shape.rimR / 0.0127)}`;
  add(g.text, textMaterial(label, shape.text ? shape.textColor : '#2b2c2e'), false);
  return group;
}

/** Kaliper: disk chetini qamrab turgan yoy shaklidagi blok (aylanmaydi, faqat g'ildirak bilan buriladi). */
export function makeCaliper(shape: Pick<WheelShape, 'rimR' | 'width' | 'depth' | 'side' | 'style'>, front: boolean, material: Material): Mesh {
  const full = shape as WheelShape;
  const w = shape.width / 2;
  const x = Math.min(dish(full, 0.5) - 0.05, w * 0.35);
  const R = shape.rimR * 0.86;
  const s = new Soup();
  const mid = front ? Math.PI * 0.86 : Math.PI * 0.14; // oldingi o'qda orqa tomonda, orqa o'qda old tomonda
  const span = front ? 0.62 : 0.46;
  const rows: V3[][] = [];
  const n = 8;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = mid + (t - 0.5) * span * 2;
    const edge = 1 - Math.abs(t - 0.5) ** 4 * 5;
    const c = Math.sin(a);
    const z = -Math.cos(a) * -1;
    const at = (r: number, xx: number): V3 => [xx * shape.side, r * c, r * z];
    rows.push([at(R * 0.66, x - 0.04), at(R * 0.66, x + 0.018 * edge), at(R * 0.74, x + 0.034 * edge), at(R * 0.98, x + 0.034 * edge), at(R * 1.055, x + 0.016), at(R * 1.055, x - 0.045), at(R * 0.8, x - 0.06)]);
  }
  s.skin(rows);
  for (const row of [rows[0], rows[n]]) for (let i = 1; i + 1 < row.length; i++) s.tri(row[0], row[i], row[i + 1]);
  const mesh = new Mesh(s.geometry(0.5), material);
  mesh.receiveShadow = true;
  return mesh;
}

/** Uzoq ko'rinish: 300 uchburchakli g'ildirak. */
export function makeFarWheel(radius: number, width: number, rimR: number, mats: WheelMaterials): Group {
  const w = width / 2;
  const group = new Group();
  const tire = lathe([[-w, rimR], [-w, radius * 0.95], [-w * 0.8, radius], [w * 0.8, radius], [w, radius * 0.95], [w, rimR]], 18).geometry(0.7);
  const rim = lathe([[w * 0.8, rimR], [w * 0.55, rimR * 0.5], [w * 0.6, 0.001]], 18).geometry(0.7);
  const back = rim.clone().scale(-1, 1, 1);
  group.add(new Mesh(tire, mats.tire), new Mesh(rim, mats.rim), new Mesh(back, dark));
  return group;
}
