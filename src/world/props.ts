/** Dunyodagi obyektlarning umumiy geometriya va materiallari (bir marta yaratiladi). */
import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  MeshStandardMaterial,
  Shape,
  TorusGeometry,
  Vector2,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from './terrain';
import { RAMP } from './layout';
import { corrugationNormal, grainNormal } from './textures';

const std = (color: string, roughness: number, metalness = 0, extra: Partial<MeshStandardMaterial> = {}) => {
  const m = new MeshStandardMaterial({ color, roughness, metalness });
  Object.assign(m, extra);
  return m;
};

function jersey() {
  const shape = new Shape(
    [
      [-0.3, 0],
      [0.3, 0],
      [0.3, 0.18],
      [0.14, 0.34],
      [0.09, 0.85],
      [-0.09, 0.85],
      [-0.14, 0.34],
      [-0.3, 0.18],
    ].map(([x, y]) => new Vector2(x, y)),
  );
  const g = new ExtrudeGeometry(shape, { depth: 2.38, bevelEnabled: false });
  g.translate(0, 0, -1.19);
  return g;
}

function lampPost() {
  const pole = new CylinderGeometry(0.08, 0.13, 7.4, 10).translate(0, 3.7, 0);
  const arm = new BoxGeometry(1.5, 0.09, 0.09).translate(0.72, 7.38, 0);
  const base = new CylinderGeometry(0.24, 0.26, 0.4, 10).translate(0, 0.2, 0);
  return mergeGeometries([pole, arm, base])!;
}

function tireStack() {
  const parts = [0, 1, 2, 3].map((i) =>
    new TorusGeometry(0.36, 0.14, 10, 20).rotateX(Math.PI / 2).translate(0, 0.14 + i * 0.27, 0),
  );
  return mergeGeometries(parts)!;
}

/** Tekis bo'lmagan "tosh/barg" shakli uchun nuqtalarni siljitadi. */
function lumpy(g: BufferGeometry, amount: number, seed: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + (hash(Math.round(x * 50), Math.round(y * 50) * 31 + Math.round(z * 50), seed) - 0.5) * amount;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

function foliage() {
  const blobs = [
    [0, 3.7, 0, 1.55],
    [0.8, 3.1, 0.3, 1.05],
    [-0.75, 3.25, -0.4, 1.1],
    [0.1, 4.8, -0.1, 1.0],
    [-0.2, 3.0, 0.85, 0.9],
  ].map(([x, y, z, r], i) => lumpy(new IcosahedronGeometry(r, 2), 0.42, 60 + i).translate(x, y, z));
  return mergeGeometries(blobs)!;
}

function wedge() {
  const { w, len, h } = RAMP;
  const v0 = [-w / 2, 0, len / 2];
  const v1 = [w / 2, 0, len / 2];
  const v2 = [-w / 2, 0, -len / 2];
  const v3 = [w / 2, 0, -len / 2];
  const v4 = [-w / 2, h, -len / 2];
  const v5 = [w / 2, h, -len / 2];
  const tris = [v0, v1, v5, v0, v5, v4, v3, v2, v4, v3, v4, v5, v2, v0, v4, v1, v3, v5, v0, v2, v3, v0, v3, v1];
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(tris.flat(), 3));
  g.setAttribute('uv', new Float32BufferAttribute(tris.flatMap(([x, , z]) => [x / 2, z / 2]), 2));
  g.computeVertexNormals();
  return { geometry: g, hull: new Float32Array([v0, v1, v2, v3, v4, v5].flat()) };
}

function build() {
  const ramp = wedge();
  return {
    concrete: std('#9d9a92', 0.86, 0, { normalMap: grainNormal() }),
    steel: std('#5d6267', 0.42, 0.85),
    lampGlow: std('#d9d4c4', 0.4, 0, { emissive: std('#ffe9b8', 1).color, emissiveIntensity: 0.55 }),
    container: std('#ffffff', 0.55, 0.45, { normalMap: corrugationNormal() }),
    rubber: std('#17181a', 0.9),
    bark: std('#4a3a2b', 0.95),
    leaves: std('#3d5427', 0.82, 0, { flatShading: true }),
    rock: std('#77736a', 0.92, 0, { flatShading: true }),
    cone: std('#d4561f', 0.55),
    coneStripe: std('#e8e6df', 0.45),
    ramp: std('#7d8288', 0.5, 0.75, { normalMap: grainNormal() }),
    rampEdge: std('#c8a227', 0.6),

    barrier: jersey(),
    lampPost: lampPost(),
    lampHead: new BoxGeometry(0.55, 0.12, 0.28).translate(1.5, 7.33, 0),
    containerBox: new BoxGeometry(6.06, 2.59, 2.44).translate(0, 1.3, 0),
    tireStack: tireStack(),
    trunk: new CylinderGeometry(0.17, 0.28, 3.4, 8).translate(0, 1.7, 0),
    foliage: foliage(),
    boulder: lumpy(new IcosahedronGeometry(1, 1), 0.55, 77),
    coneBody: new ConeGeometry(0.17, 0.66, 16).translate(0, 0.37, 0),
    coneBase: new BoxGeometry(0.42, 0.05, 0.42).translate(0, 0.025, 0),
    coneBand: new CylinderGeometry(0.083, 0.112, 0.13, 16).translate(0, 0.4, 0),
    rampMesh: ramp.geometry,
    rampHull: ramp.hull,
    rampLip: new BoxGeometry(RAMP.w, 0.08, 0.3).translate(0, RAMP.h, -RAMP.len / 2 + 0.15),
  };
}

let shared: ReturnType<typeof build> | undefined;
export const props = () => (shared ??= build());

export const CONTAINER_COLORS = ['#7d3b32', '#2f4a63', '#3f5a45', '#8a7a52', '#5b5e63'];
