/** Protsedura modellari uchun umumiy materiallar, loft-sirt va g'ildirak. */
import {
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { patch } from './patch';

export const mat = {
  glass: new MeshPhysicalMaterial({ color: '#1b252c', roughness: 0.03, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.66, envMapIntensity: 1.6, side: DoubleSide }),
  trim: new MeshStandardMaterial({ color: '#0e0f11', roughness: 0.55, metalness: 0.25, side: DoubleSide }),
  seat: new MeshStandardMaterial({ color: '#232427', roughness: 0.8 }),
  rubber: new MeshStandardMaterial({ color: '#0f1011', roughness: 0.93 }),
  rim: new MeshStandardMaterial({ color: '#d4d7dc', roughness: 0.18, metalness: 1 }),
  darkRim: new MeshStandardMaterial({ color: '#45474c', roughness: 0.22, metalness: 1 }),
  steel: new MeshStandardMaterial({ color: '#777b82', roughness: 0.38, metalness: 0.95 }),
  chrome: new MeshStandardMaterial({ color: '#eef0f2', roughness: 0.08, metalness: 1 }),
  gold: new MeshStandardMaterial({ color: '#a8823a', roughness: 0.3, metalness: 1 }),
  caliper: new MeshStandardMaterial({ color: '#c58a12', roughness: 0.35, metalness: 0.5 }),
  head: new MeshStandardMaterial({ color: '#f2f6fa', roughness: 0.05, metalness: 0.55, emissive: '#e6eeff', emissiveIntensity: 0.7, side: DoubleSide }),
  amber: new MeshStandardMaterial({ color: '#d9820f', roughness: 0.15, metalness: 0.4, emissive: '#7a3f00', emissiveIntensity: 0.5 }),
  plate: new MeshStandardMaterial({ color: '#e6e6e0', roughness: 0.5 }),
  suit: new MeshStandardMaterial({ color: '#1a1c21', roughness: 0.62, metalness: 0.1 }),
  stripe: new MeshStandardMaterial({ color: '#d8d8d4', roughness: 0.5 }),
};

/** G'ildirak materiallari alohida: ular aylanadi, ezilish shaderi ta'sir qilmasligi kerak. */
export const wmat = {
  rubber: new MeshStandardMaterial({ color: '#0f1011', roughness: 0.93 }),
  darkRim: new MeshStandardMaterial({ color: '#45474c', roughness: 0.22, metalness: 1 }),
  steel: new MeshStandardMaterial({ color: '#777b82', roughness: 0.38, metalness: 0.95 }),
  chrome: new MeshStandardMaterial({ color: '#eef0f2', roughness: 0.08, metalness: 1 }),
};

for (const [key, m] of Object.entries(mat)) {
  if (key === 'rim' || key === 'darkRim' || key === 'rubber') continue;
  patch(m, key === 'glass' ? { glass: true } : key === 'head' ? { light: 'head' } : {});
}

export function add(parent: Object3D, geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Birinchi ustuni (z) o'sib boruvchi jadvaldan silliq (Hermit) qiymat. */
export function sample(keys: number[][], z: number): number[] {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && z > keys[i + 1][0]) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const h = b[0] - a[0];
  const t = Math.min(1, Math.max(0, (z - a[0]) / h));
  const t2 = t * t;
  const t3 = t2 * t;
  return a.map((_, k) => {
    const linear = (b[k] - a[k]) / h;
    // Ortiqcha chayqalmasligi uchun qiyaliklar cheklanadi
    const slope = (j: number) => {
      const p = keys[Math.max(0, j - 1)];
      const q = keys[Math.min(n - 1, j + 1)];
      const m = (q[k] - p[k]) / (q[0] - p[0]);
      return linear === 0 || m * linear < 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(linear));
    };
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * slope(i + 1);
  });
}

export interface Loft {
  /** z0..z1 oralig'i (metr). */
  from: number;
  to: number;
  stations: number;
  /** Berilgan z dagi yarim kesim: pastki markazdan yuqori markazgacha [x, y] nuqtalar. */
  section: (z: number) => [number, number][];
  /** Yuz materiali: u — kesim bo'ylab nuqta indeksi (kasr bilan). */
  region: (z: number, u: number) => number;
  cap?: number;
}

const SUB = 5;

export function spline(points: [number, number][]) {
  const out: [number, number][] = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n - 1, i + 2)];
    for (let s = 0; s < SUB; s++) {
      const t = s / SUB;
      const at = (k: 0 | 1) =>
        0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
      out.push([Math.max(0, at(0)), at(1)]);
    }
  }
  out.push(points[n - 1]);
  return out;
}

/** Kesimlar ketma-ketligidan silliq yopiq sirt. Material guruhlari region() orqali. */
export function addLoft(parent: Object3D, def: Loft, materials: Material[]) {
  const positions: number[] = [];
  const zs: number[] = [];
  let half = 0;
  for (let i = 0; i <= def.stations; i++) {
    const z = def.from + ((def.to - def.from) * i) / def.stations;
    const side = spline(def.section(z));
    half = side.length;
    zs.push(z);
    for (const [x, y] of side) positions.push(x, y, z);
    for (const [x, y] of side.slice(1, -1).reverse()) positions.push(-x, y, z);
  }
  const ring = half * 2 - 2;
  const groups: number[][] = materials.map(() => []);
  for (let i = 0; i < def.stations; i++) {
    const zm = (zs[i] + zs[i + 1]) / 2;
    for (let j = 0; j < ring; j++) {
      const hj = j < half - 1 ? j + 0.5 : ring - j - 0.5;
      const a = i * ring + j;
      const b = i * ring + ((j + 1) % ring);
      groups[def.region(zm, hj / SUB)].push(a, b, b + ring, a, b + ring, a + ring);
    }
  }
  // Uchlarini yopish (alohida nuqtalar bilan, qirrasi aniq chiqadi)
  for (const [row, sign] of [[0, -1], [def.stations, 1]] as const) {
    const base = positions.length / 3;
    let cy = 0;
    for (let j = 0; j < ring; j++) {
      const k = (row * ring + j) * 3;
      positions.push(positions[k], positions[k + 1], positions[k + 2]);
      cy += positions[k + 1] / ring;
    }
    const center = positions.length / 3;
    positions.push(0, cy, zs[row]);
    for (let j = 0; j < ring; j++) {
      const a = base + j;
      const b = base + ((j + 1) % ring);
      groups[def.cap ?? 0].push(...(sign > 0 ? [center, a, b] : [center, b, a]));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  let start = 0;
  groups.forEach((list, i) => {
    g.addGroup(start, list.length, i);
    start += list.length;
  });
  g.setIndex(groups.flat());
  g.computeVertexNormals();
  return add(parent, g, materials);
}

export const tube = (points: number[][], radius: number, segments = 32) =>
  new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3().fromArray(p))), segments, radius, 8, false);

/** (x, y) ko'pburchakdan yupqa, qirrasi silliqlangan plastina. */
export function plate(points: number[][], depth: number, bevel = 0.008) {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  const g = new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Ikki nuqta orasidagi kapsula. */
export function limb(parent: Object3D, a: number[], b: number[], radius: number, material: Material) {
  const from = new Vector3().fromArray(a);
  const to = new Vector3().fromArray(b);
  const dir = to.clone().sub(from);
  const mesh = add(parent, new CapsuleGeometry(radius, dir.length(), 6, 16), material);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export const ball = (parent: Object3D, p: number[], radius: number, material: Material) =>
  add(parent, new SphereGeometry(radius, 24, 18), material, p[0], p[1], p[2]);

export type RimStyle = 'y' | 'multi' | 'twin' | 'bike' | 'mesh' | 'deep';

/** Kod bilan yasalgan modelning g'ildiragi */
export interface MadeWheel {
  pivot: Group;
  front: boolean;
  left: boolean;
  baseY: number;
  radius: number;
}

export interface WheelOptions {
  /** disk radiusi (metr); berilmasa uslubga qarab */
  rimR?: number;
  color?: string;
  /** tormoz diski o'lchami ko'paytuvchisi */
  disc?: number;
}

export function makeWheel(radius: number, width: number, style: RimStyle = 'twin', opts: WheelOptions = {}) {
  const wheel = new Group();
  const w = width / 2;
  const rimR = Math.min(radius * 0.9, opts.rimR ?? radius * (style === 'multi' ? 0.64 : 0.71));
  const lathe = (profile: number[][], material: Material) =>
    add(wheel, new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 48).rotateZ(-Math.PI / 2), material);
  lathe(
    [
      [rimR, -w * 0.86], [rimR + (radius - rimR) * 0.35, -w], [radius * 0.93, -w * 0.98], [radius * 0.985, -w * 0.8], [radius, -w * 0.55],
      [radius, -w * 0.3], [radius * 0.975, -w * 0.27], [radius * 0.975, -w * 0.2], [radius, -w * 0.17],
      [radius, w * 0.17], [radius * 0.975, w * 0.2], [radius * 0.975, w * 0.27], [radius, w * 0.3],
      [radius, w * 0.55], [radius * 0.985, w * 0.8], [radius * 0.93, w * 0.98], [rimR + (radius - rimR) * 0.35, w], [rimR, w * 0.86],
    ],
    wmat.rubber,
  );
  const alloy = opts.color
    ? new MeshStandardMaterial({ color: opts.color, roughness: 0.2, metalness: 1 })
    : style === 'y' || style === 'bike' || style === 'deep'
      ? wmat.darkRim
      : mat.rim;
  lathe([[rimR, w * 0.86], [rimR * 1.02, w * 0.93], [rimR * 0.94, w * 0.9], [rimR * 0.9, 0], [rimR * 0.94, -w * 0.9], [rimR * 1.02, -w * 0.93], [rimR, -w * 0.86]], alloy);
  // Tormoz diski
  const disc = Math.min(0.92, 0.76 * (opts.disc ?? 1));
  add(wheel, new CylinderGeometry(rimR * disc, rimR * disc, 0.025, 32).rotateZ(Math.PI / 2), wmat.steel);
  for (const side of [-1, 1]) {
    const face = new Group();
    face.position.x = side * w * (style === 'deep' ? 0.42 : 0.7);
    face.rotation.y = (side * Math.PI) / 2;
    wheel.add(face);
    const spoke = (angle: number, pts: number[][]) => {
      add(face, plate(pts.map(([x, y]) => [x * rimR, y * rimR]), 0.022), alloy).rotation.z = angle;
    };
    const count = style === 'multi' ? 10 : style === 'bike' ? 7 : style === 'mesh' ? 18 : style === 'deep' ? 6 : 5;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      if (style === 'y') {
        spoke(a, [[-0.1, 0.12], [0.1, 0.12], [0.07, 0.52], [-0.07, 0.52]]);
        spoke(a, [[-0.07, 0.48], [0.02, 0.5], [-0.24, 0.94], [-0.34, 0.9]]);
        spoke(a, [[-0.02, 0.5], [0.07, 0.48], [0.34, 0.9], [0.24, 0.94]]);
      } else if (style === 'twin') {
        spoke(a, [[-0.13, 0.14], [-0.04, 0.14], [-0.1, 0.94], [-0.2, 0.92]]);
        spoke(a, [[0.04, 0.14], [0.13, 0.14], [0.2, 0.92], [0.1, 0.94]]);
      } else if (style === 'mesh') {
        spoke(a, [[-0.03, 0.14], [0.03, 0.14], [0.11, 0.93], [0.05, 0.95]]);
        spoke(a, [[-0.03, 0.14], [0.03, 0.14], [-0.05, 0.95], [-0.11, 0.93]]);
      } else if (style === 'deep') {
        spoke(a, [[-0.17, 0.14], [0.17, 0.14], [0.14, 0.94], [-0.14, 0.94]]);
      } else {
        spoke(a, [[-0.09, 0.15], [0.09, 0.15], [0.11, 0.93], [-0.11, 0.93]]);
      }
    }
    add(face, new CylinderGeometry(rimR * 0.2, rimR * 0.24, 0.05, 24).rotateX(Math.PI / 2), alloy);
    add(face, new SphereGeometry(rimR * 0.09, 16, 10).scale(1, 1, 0.5), wmat.chrome, 0, 0, 0.028);
    if (style !== 'bike') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.3;
        add(face, new SphereGeometry(0.012, 8, 6), wmat.steel, Math.cos(a) * rimR * 0.15, Math.sin(a) * rimR * 0.15, 0.028);
      }
    }
    add(face, new TorusGeometry(rimR * 0.95, rimR * 0.045, 10, 48), alloy, 0, 0, 0.005);
  }
  return wheel;
}
