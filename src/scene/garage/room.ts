/** Garaj xonasi: g'isht devor, plitka pol, tokchalar, dastgoh, asboblar, shinalar, chiroqlar. Hammasi ikki-uch meshga yig'iladi. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  TorusGeometry,
  Vector2,
  Vector3,
  Euler,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { corrugationNormal } from '../../world/textures';

/** Xona o'lchami (metr): x ±W, z ±D, balandligi H */
export const ROOM = { W: 8, D: 7.6, H: 4.5 };

const loader = new TextureLoader();
const tex = (name: string, srgb: boolean, u: number, v: number) => {
  const t = loader.load(`/tex/garage/${name}.webp`);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(u, v);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
};

/** Takrorlanadigan tasodif: har safar bir xil garaj chiqadi. */
let seed = 7;
const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + ((seed % 10000) / 10000) * (b - a);
};
const pick = <T>(list: readonly T[]) => list[Math.floor(rnd(0, list.length))];

const tint = new Color();
const place = new Matrix4();

/** Rangli oddiy shakllarni bitta geometriyaga yig'adi. */
class Pile {
  private list: BufferGeometry[] = [];
  put(g: BufferGeometry, color: string, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0]) {
    place.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(1, 1, 1));
    g.applyMatrix4(place);
    const n = g.getAttribute('position').count;
    const c = new Float32Array(n * 3);
    tint.set(color);
    for (let i = 0; i < n; i++) c.set([tint.r, tint.g, tint.b], i * 3);
    g.setAttribute('color', new BufferAttribute(c, 3));
    this.list.push(g);
  }
  box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, ry = 0, rz = 0) {
    this.put(new BoxGeometry(w, h, d), color, x, y, z, [0, ry, rz]);
  }
  cyl(r: number, h: number, color: string, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0], r2 = r, seg = 18) {
    this.put(new CylinderGeometry(r2, r, h, seg), color, x, y, z, rot);
  }
  ring(r: number, t: number, color: string, x: number, y: number, z: number, rot: [number, number, number] = [0, 0, 0], seg = 28) {
    this.put(new TorusGeometry(r, t, 10, seg), color, x, y, z, rot);
  }
  mesh(material: MeshStandardMaterial) {
    const m = new Mesh(mergeGeometries(this.list)!, material);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }
}

/** Karton quti yuzi: lenta va belgi */
function cardboard() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#a27c4f';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${i % 2 ? '60,40,20' : '210,175,130'},0.07)`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 14, 1);
  }
  g.fillStyle = 'rgba(214,190,150,0.55)';
  g.fillRect(0, 56, 128, 16);
  g.fillStyle = 'rgba(60,40,22,0.7)';
  g.fillRect(12, 92, 34, 3);
  g.fillRect(12, 99, 24, 3);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Devor: burchak va pol yaqinida qorong'iroq (yumshoq soya). */
function wall(width: number, height: number, material: MeshStandardMaterial) {
  const g = new PlaneGeometry(width, height, 28, 12);
  const p = g.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = 1 - Math.abs(p.getX(i)) / (width / 2);
    const v = (p.getY(i) + height / 2) / height;
    const side = 0.5 + 0.5 * Math.min(1, (u * width) / 2 / 1.1);
    const low = 0.62 + 0.38 * Math.min(1, v / 0.16);
    const high = 0.6 + 0.4 * Math.min(1, (1 - v) / 0.2);
    const k = side * low * high;
    c.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  // Tekstura metrda takrorlanadi
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * height);
  const m = new Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

export interface Room {
  group: Group;
  /** Yorqin chiroq panellari */
  lamps: MeshBasicMaterial;
  textures: Texture[];
}

export function buildRoom(): Room {
  seed = 7;
  const { W, D, H } = ROOM;
  const group = new Group();
  const textures: Texture[] = [];
  const track = <T extends Texture>(t: T) => {
    textures.push(t);
    return t;
  };

  // ---- g'isht devorlar
  const s = 1 / 2.3;
  const brick = new MeshStandardMaterial({
    map: track(tex('brick_d', true, s, s)),
    normalMap: track(tex('brick_n', false, s, s)),
    normalScale: new Vector2(1.1, 1.1),
    aoMap: null,
    roughness: 0.94,
    color: '#b9ada4',
    vertexColors: true,
    envMapIntensity: 0.55,
  });
  const back = wall(W * 2, H, brick);
  back.position.set(0, H / 2, D);
  back.rotation.y = Math.PI;
  const left = wall(D * 2, H, brick);
  left.position.set(-W, H / 2, 0);
  left.rotation.y = Math.PI / 2;
  const right = wall(D * 2, H, brick);
  right.position.set(W, H / 2, 0);
  right.rotation.y = -Math.PI / 2;
  const front = wall(W * 2, H, brick);
  front.position.set(0, H / 2, -D);
  group.add(back, left, right, front);

  // ---- shift
  const ceiling = new Mesh(new PlaneGeometry(W * 2, D * 2), new MeshStandardMaterial({ color: '#2b2a29', roughness: 0.95, envMapIntensity: 0.3 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  group.add(ceiling);

  const matte = new Pile();
  const metal = new Pile();
  const boxes = new Pile();
  const wood = '#6d5238';
  const steel = '#6a6e72';
  const darkSteel = '#34373a';
  const grey = '#8b8a85';

  // Poydevor va to'sinlar
  for (const z of [-D + 0.04, D - 0.04]) matte.box(W * 2, 0.24, 0.08, '#6e6b66', 0, 0.12, z);
  for (const x of [-W + 0.04, W - 0.04]) matte.box(0.08, 0.24, D * 2, '#6e6b66', x, 0.12, 0);
  for (const z of [-4.6, 0.2, 5]) {
    metal.box(W * 2, 0.05, 0.22, darkSteel, 0, H - 0.05, z);
    metal.box(W * 2, 0.3, 0.05, darkSteel, 0, H - 0.2, z);
    metal.box(W * 2, 0.05, 0.22, darkSteel, 0, H - 0.36, z);
  }
  // Quvurlar va kabel yo'laklari
  metal.cyl(0.045, W * 2, '#7a4a33', 0, H - 0.62, D - 0.14, [0, 0, Math.PI / 2]);
  metal.cyl(0.03, W * 2, steel, 0, H - 0.78, D - 0.12, [0, 0, Math.PI / 2]);
  metal.cyl(0.03, D * 2, steel, -W + 0.12, H - 0.7, 0, [Math.PI / 2, 0, 0]);
  for (const x of [-6.9, 1.4]) metal.cyl(0.03, H, steel, x, H / 2, D - 0.1);
  metal.box(0.34, 0.46, 0.14, '#77796f', 1.4, 1.75, D - 0.09);

  // ---- tokchalar (orqa devor, chapda)
  const shelf = (x0: number, z: number, width: number, levels: number[]) => {
    for (const x of [x0, x0 + width]) for (const dz of [-0.24, 0.24]) metal.box(0.045, 2.35, 0.045, '#4b5358', x, 1.175, z + dz);
    for (const y of levels) {
      metal.box(width + 0.05, 0.04, 0.54, '#5b6266', x0 + width / 2, y, z);
      let x = x0 + 0.12;
      while (x < x0 + width - 0.2) {
        const kind = rnd();
        if (kind < 0.55) {
          const w = rnd(0.28, 0.52);
          const h = rnd(0.2, 0.42);
          if (x + w > x0 + width - 0.05) break;
          boxes.box(w, h, rnd(0.3, 0.44), pick(['#ffffff', '#e8ddcb', '#d9c9b0', '#c9b697']), x + w / 2, y + 0.02 + h / 2, z + rnd(-0.03, 0.05), rnd(-0.12, 0.12));
          if (h < 0.26 && rnd() < 0.5) boxes.box(w * 0.7, 0.16, 0.28, '#efe3cf', x + w / 2, y + 0.1 + h, z, rnd(-0.3, 0.3));
          x += w + rnd(0.04, 0.1);
        } else if (kind < 0.8) {
          // moy va suyuqlik idishlari
          const c = pick(['#26424f', '#7a2a22', '#3a3c3e', '#b08a2e', '#d8d5cc']);
          for (let k = 0; k < 2 + Math.floor(rnd(0, 2)); k++) {
            matte.box(0.13, 0.24, 0.09, c, x + 0.08, y + 0.14, z + 0.06, rnd(-0.1, 0.1));
            matte.cyl(0.022, 0.04, '#1b1c1d', x + 0.05, y + 0.28, z + 0.06);
            x += 0.17;
          }
          x += 0.05;
        } else {
          for (let k = 0; k < 4; k++) {
            metal.cyl(0.034, 0.2, pick(['#9a9c9e', '#5f2620', '#2d4c3c', '#30507a', '#c9c6bd']), x + 0.05, y + 0.12, z + rnd(-0.05, 0.12), [0, 0, 0], 0.034, 12);
            x += 0.09;
          }
          x += 0.06;
        }
      }
    }
  };
  shelf(-6.4, D - 0.34, 2.5, [0.28, 0.92, 1.56, 2.2]);
  shelf(-3.6, D - 0.34, 1.9, [0.28, 0.92, 1.56, 2.2]);

  // ---- shina tokchasi (orqa devor, o'ngda)
  const tyre = (x: number, y: number, z: number, r: number, axis: 'x' | 'y') => {
    const rot: [number, number, number] = axis === 'x' ? [0, Math.PI / 2, 0] : [Math.PI / 2, 0, 0];
    matte.ring(r * 0.78, r * 0.24, '#161718', x, y, z, rot);
    matte.ring(r * 0.78, r * 0.205, '#1d1e1f', x + (axis === 'x' ? 0.05 : 0), y + (axis === 'y' ? 0.05 : 0), z, rot);
    matte.ring(r * 0.78, r * 0.205, '#1d1e1f', x - (axis === 'x' ? 0.05 : 0), y - (axis === 'y' ? 0.05 : 0), z, rot);
  };
  for (const x of [2.5, 6.4]) for (const dz of [-0.2, 0.2]) metal.box(0.05, 2.2, 0.05, '#4b5358', x, 1.1, D - 0.42 + dz);
  for (const y of [0.42, 1.24, 2.06]) for (const dz of [-0.2, 0.2]) metal.cyl(0.024, 3.95, steel, 4.45, y - 0.16, D - 0.42 + dz, [0, 0, Math.PI / 2]);
  for (const [row, y] of [0.72, 1.54].entries()) for (let i = 0; i < 12; i++) if (rnd() > 0.1) tyre(2.72 + i * 0.31, y, D - 0.42, 0.33 - (row ? 0.012 : 0), 'x');

  // ---- dastgoh va asboblar (chap devor)
  const bx = -W + 0.42;
  matte.box(0.72, 0.07, 3.3, wood, bx, 0.92, 0.9);
  matte.box(0.06, 0.12, 3.3, '#574029', bx + 0.35, 0.86, 0.9);
  for (const z of [-0.68, 0.9, 2.48]) for (const dx of [-0.3, 0.3]) metal.box(0.06, 0.9, 0.06, darkSteel, bx + dx, 0.45, z);
  matte.box(0.62, 0.03, 3.1, '#4d3b28', bx, 0.24, 0.9);
  metal.box(0.6, 0.55, 0.62, '#3d4a44', bx, 0.6, 0.02);
  for (const y of [0.42, 0.6, 0.78]) metal.box(0.02, 0.025, 0.3, '#a9acae', bx + 0.31, y, 0.02);
  boxes.box(0.4, 0.3, 0.5, '#e2d3ba', bx, 0.41, 1.5, 0.1);
  boxes.box(0.36, 0.24, 0.4, '#cdb897', bx + 0.03, 0.38, 2.1, -0.15);
  // tiski
  metal.box(0.2, 0.12, 0.16, '#2f4a5c', bx + 0.16, 1.02, 2.1);
  metal.box(0.06, 0.14, 0.18, '#2f4a5c', bx + 0.34, 1.06, 2.1);
  metal.cyl(0.012, 0.3, '#b0b3b5', bx + 0.42, 1.0, 2.1, [Math.PI / 2, 0, 0]);
  // asbob qutisi, chiroq, idishlar
  metal.box(0.26, 0.2, 0.5, '#6d231c', bx + 0.02, 1.06, 0.5, 0.08);
  metal.box(0.03, 0.03, 0.3, '#a9acae', bx + 0.02, 1.19, 0.5, 0.08);
  for (let i = 0; i < 4; i++) matte.cyl(0.04, 0.14, pick(['#c9c6bd', '#26424f', '#b08a2e']), bx - 0.18, 1.03, -0.3 + i * 0.12, [0, 0, 0], 0.036, 12);
  metal.cyl(0.018, 0.5, darkSteel, bx - 0.2, 1.2, 1.35);
  metal.cyl(0.1, 0.12, '#5e6a3a', bx - 0.08, 1.45, 1.35, [0, 0, 0.7], 0.04);
  // teshikli taxta va kalitlar
  matte.box(0.03, 1.05, 2.9, '#5a5348', -W + 0.05, 1.88, 0.9);
  for (let i = 0; i < 11; i++) {
    const z = -0.38 + i * 0.12;
    const len = 0.34 - i * 0.018;
    metal.box(0.012, len, 0.022, '#b6b9bb', -W + 0.085, 2.24 - len / 2, z);
    metal.ring(0.022, 0.008, '#b6b9bb', -W + 0.085, 2.25, z, [0, Math.PI / 2, 0], 14);
    metal.box(0.012, 0.03, 0.05, '#b6b9bb', -W + 0.085, 2.24 - len, z);
  }
  for (let i = 0; i < 5; i++) {
    const z = 1.12 + i * 0.13;
    matte.cyl(0.016, 0.12, pick(['#8f2a20', '#b08a2e', '#23272a']), -W + 0.09, 2.2, z, [0, 0, 0], 0.013, 10);
    metal.cyl(0.006, 0.18, '#b6b9bb', -W + 0.09, 2.05, z, [0, 0, 0], 0.006, 8);
  }
  for (const [i, z] of [1.9, 2.1].entries()) {
    matte.cyl(0.015, 0.34, wood, -W + 0.1, 2.05, z, [0, 0, 0], 0.013, 10);
    metal.box(0.05, 0.06, i ? 0.12 : 0.15, i ? '#3b3e41' : '#8e9193', -W + 0.1, 2.24, z);
  }
  matte.ring(0.13, 0.02, '#1c1d1e', -W + 0.1, 1.62, 1.95, [0, Math.PI / 2, 0]);
  metal.box(0.012, 0.09, 0.5, '#b9bcbe', -W + 0.085, 1.62, 1.15);

  // ---- asbob aravachasi
  const tz = 3.7;
  metal.box(0.5, 0.86, 0.78, '#7b2219', -W + 0.42, 0.56, tz);
  for (let i = 0; i < 5; i++) {
    metal.box(0.015, 0.11, 0.7, '#8a2a20', -W + 0.675, 0.23 + i * 0.155, tz);
    metal.box(0.02, 0.018, 0.42, '#c2c5c7', -W + 0.688, 0.26 + i * 0.155, tz);
  }
  metal.box(0.54, 0.03, 0.82, '#2a2c2e', -W + 0.42, 1.0, tz);
  for (const dz of [-0.32, 0.32]) for (const dx of [-0.18, 0.18]) matte.cyl(0.05, 0.03, '#141516', -W + 0.42 + dx, 0.05, tz + dz, [Math.PI / 2, 0, 0]);

  // ---- eshik va o't o'chirgich (chap devor)
  const dz = -3.9;
  metal.box(0.09, 2.2, 1.1, '#3c4347', -W + 0.05, 1.1, dz);
  metal.box(0.07, 2.08, 0.96, '#59636a', -W + 0.09, 1.05, dz);
  metal.box(0.02, 0.7, 0.7, '#4d565c', -W + 0.13, 1.5, dz);
  metal.box(0.02, 0.6, 0.7, '#4d565c', -W + 0.13, 0.55, dz);
  metal.cyl(0.018, 0.14, '#c4c7c9', -W + 0.16, 1.02, dz + 0.38, [Math.PI / 2, 0, 0], 0.018, 10);
  metal.cyl(0.085, 0.46, '#9b1f17', -W + 0.18, 0.72, -2.75);
  metal.cyl(0.085, 0.06, '#9b1f17', -W + 0.18, 0.98, -2.75, [0, 0, 0], 0.03);
  matte.box(0.05, 0.05, 0.13, '#16181a', -W + 0.18, 1.04, -2.75);
  matte.box(0.015, 0.24, 0.24, '#c9c5b8', -W + 0.02, 1.55, -2.75);

  // ---- o'ng devor: shkaflar, kompressor, shina uyumi, domkrat, bochkalar
  for (let i = 0; i < 4; i++) {
    const z = 3.2 + i * 0.62;
    metal.box(0.5, 1.9, 0.6, i % 2 ? '#4a565c' : '#505d63', W - 0.3, 0.98, z);
    metal.box(0.015, 1.8, 0.54, '#5b6970', W - 0.555, 0.98, z);
    for (const y of [1.62, 1.68, 1.74]) metal.box(0.02, 0.014, 0.3, '#262b2e', W - 0.565, y, z);
    metal.box(0.025, 0.1, 0.03, '#b6b9bb', W - 0.57, 1.05, z + 0.2);
  }
  metal.cyl(0.26, 1.15, '#a8741f', W - 0.55, 0.52, 1.5, [Math.PI / 2, 0, 0], 0.26, 24);
  metal.box(0.3, 0.24, 0.36, darkSteel, W - 0.55, 0.9, 1.34);
  metal.cyl(0.13, 0.05, '#17191a', W - 0.36, 0.92, 1.72, [0, 0, Math.PI / 2]);
  for (const z of [1.05, 1.95]) matte.cyl(0.09, 0.05, '#131415', W - 0.32, 0.1, z, [0, 0, Math.PI / 2]);
  for (let i = 0; i < 4; i++) tyre(W - 0.6 + rnd(-0.02, 0.02), 0.12 + i * 0.235, -1.2 + rnd(-0.02, 0.02), 0.34, 'y');
  for (let i = 0; i < 3; i++) tyre(W - 0.62, 0.12 + i * 0.235, -2.05, 0.33, 'y');
  metal.cyl(0.29, 0.86, '#2d4a57', W - 0.55, 0.43, -3.5, [0, 0, 0], 0.29, 26);
  metal.cyl(0.29, 0.86, '#6b5a2b', W - 0.62, 0.43, -4.2, [0, 0, 0], 0.29, 26);
  for (const [z, y] of [[-3.5, 0.3], [-3.5, 0.58], [-4.2, 0.3], [-4.2, 0.58]]) metal.ring(0.292, 0.012, '#22282b', z < -4 ? W - 0.62 : W - 0.55, y, z, [Math.PI / 2, 0, 0]);
  // Domkrat va tagliklar
  metal.box(0.3, 0.12, 0.62, '#7b2219', W - 1.5, 0.11, 4.4, 0.5);
  metal.cyl(0.018, 1.0, '#8f9294', W - 1.18, 0.52, 4.86, [0.75, 0.5, 0]);
  for (const [x, z] of [[-6.6, 5.2], [-6.15, 5.5]]) {
    metal.cyl(0.13, 0.34, '#8a6a1d', x, 0.17, z, [0, 0, 0], 0.045, 4);
    metal.cyl(0.024, 0.16, '#b6b9bb', x, 0.4, z);
  }

  // ---- darvoza (old devor)
  const gate = new Mesh(new PlaneGeometry(5.6, 3.3), new MeshStandardMaterial({ color: '#6c7072', roughness: 0.55, metalness: 0.55, normalMap: corrugationNormal().clone(), normalScale: new Vector2(0.9, 0.9), envMapIntensity: 0.6 }));
  const gn = (gate.material as MeshStandardMaterial).normalMap!;
  gn.wrapS = gn.wrapT = RepeatWrapping;
  gn.rotation = Math.PI / 2;
  gn.repeat.set(2.1, 1);
  gn.needsUpdate = true;
  gate.position.set(0, 1.65, -D + 0.1);
  gate.receiveShadow = true;
  group.add(gate);
  for (const x of [-2.88, 2.88]) metal.box(0.16, 3.4, 0.2, darkSteel, x, 1.7, -D + 0.1);
  metal.box(6, 0.36, 0.34, darkSteel, 0, 3.46, -D + 0.17);
  metal.box(5.6, 0.1, 0.08, '#2b2d2f', 0, 0.06, -D + 0.14);
  metal.box(0.5, 0.05, 0.05, '#c4c7c9', 0, 0.8, -D + 0.15);

  // ---- oynalar (o'ng devor tepasida) va shift chirog'i
  const lamps = new MeshBasicMaterial({ color: new Color(4.6, 4.5, 4.2), toneMapped: true });
  const day = new MeshBasicMaterial({ color: new Color(1.7, 1.95, 2.2) });
  const panel = (w: number, h: number, mat: MeshBasicMaterial, x: number, y: number, z: number, rx: number, ry: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    group.add(m);
  };
  for (const z of [-3.6, 0, 3.6]) {
    panel(1.9, 0.95, day, W - 0.03, 3.25, z, 0, -Math.PI / 2);
    for (const dy of [-0.5, 0, 0.5]) metal.box(0.07, 0.045, 2.0, '#23282b', W - 0.05, 3.25 + dy, z);
    for (const d of [-0.98, -0.32, 0.32, 0.98]) metal.box(0.07, 1.04, 0.045, '#23282b', W - 0.05, 3.25, z + d);
  }
  for (const x of [-2.3, 2.3]) {
    for (const z of [-3.1, 0.4, 3.9]) {
      metal.box(0.36, 0.09, 1.7, '#54585b', x, H - 0.58, z);
      for (const dx of [-0.08, 0.08]) panel(0.07, 1.56, lamps, x + dx, H - 0.63, z, Math.PI / 2, 0);
      for (const d of [-0.6, 0.6]) metal.cyl(0.008, 0.5, '#8f9294', x, H - 0.3, z + d, [0, 0, 0], 0.008, 6);
    }
  }
  // Tomdagi yorug'lik oynasi
  panel(2.6, 1.7, day, 0, H - 0.02, -2.1, Math.PI / 2, 0);
  for (const x of [-1.3, -0.43, 0.43, 1.3]) metal.box(0.05, 0.07, 1.75, '#23282b', x, H - 0.03, -2.1);
  for (const z of [-2.95, -2.1, -1.25]) metal.box(2.65, 0.07, 0.05, '#23282b', 0, H - 0.03, z);

  // ---- poldagi belgilar (yeyilgan bo'yoq)
  const line = new MeshStandardMaterial({ color: '#b98f22', roughness: 0.8, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const strip = (w: number, d: number, x: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), line);
    m.position.set(x, 0.002, z);
    m.receiveShadow = true;
    group.add(m);
  };
  for (const x of [-1.75, 1.75]) strip(0.09, 6.4, x, 0);
  strip(3.6, 0.09, 0, 3.2);

  matte.box(0.5, 0.02, 0.5, grey, -4.9, 0.01, 4.2);
  group.add(
    matte.mesh(new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.6 })),
    metal.mesh(new MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.5, envMapIntensity: 0.8 })),
    boxes.mesh(new MeshStandardMaterial({ vertexColors: true, map: track(cardboard()), roughness: 0.9, envMapIntensity: 0.6 })),
  );
  return { group, lamps, textures };
}
