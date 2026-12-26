/** BMW S1000RR va haydovchi. Oldi -Z. */
import { BoxGeometry, CylinderGeometry, Group, Material, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three';
import type { VehicleSpec } from '../vehicles/specs';
import { add, addLoft, ball, limb, makeWheel, mat, plate, sample, tube } from './parts';
import type { MadeWheel } from './parts';

export function buildBike(spec: VehicleSpec, paint: MeshPhysicalMaterial, brake: MeshStandardMaterial) {
  const root = new Group();
  const r = spec.wheelRadius;
  const half = spec.wheelbase / 2;

  /** keys: [z, pastki y, ustki y, yarim kenglik] */
  const shell = (keys: number[][], material: Material = paint, belly = 0.9) =>
    addLoft(
      root,
      {
        from: keys[0][0],
        to: keys[keys.length - 1][0],
        stations: 40,
        section: (z) => {
          const [, lo, hi, w] = sample(keys, z);
          const h = hi - lo;
          return [[0, lo], [w * 0.6 * belly, lo + h * 0.08], [w, lo + h * 0.4], [w * 0.92, lo + h * 0.72], [w * 0.55, hi - h * 0.04], [0, hi]];
        },
        region: () => 0,
      },
      [material],
    );

  // Old obtekatel, bak, yon qoplama, quyruq, o'rindiq, shamol oynasi
  shell([[-0.8, 0.8, 0.86, 0.04], [-0.72, 0.72, 0.99, 0.15], [-0.56, 0.66, 1.05, 0.2], [-0.4, 0.72, 0.99, 0.17]]);
  shell([[-0.42, 0.82, 0.96, 0.14], [-0.24, 0.76, 1.08, 0.18], [-0.04, 0.72, 1.05, 0.16], [0.12, 0.68, 0.88, 0.09]]);
  shell([[-0.62, 0.62, 0.76, 0.1], [-0.46, 0.38, 0.82, 0.19], [-0.24, 0.3, 0.74, 0.19], [0, 0.3, 0.55, 0.15], [0.12, 0.34, 0.45, 0.08]]);
  shell([[-0.3, 0.2, 0.34, 0.08], [-0.1, 0.17, 0.36, 0.14], [0.14, 0.2, 0.32, 0.09]], mat.trim);
  shell([[0.14, 0.76, 0.86, 0.11], [0.42, 0.79, 0.93, 0.12], [0.68, 0.87, 0.99, 0.08], [0.9, 0.96, 1.0, 0.02]]);
  shell([[0.06, 0.82, 0.88, 0.1], [0.24, 0.83, 0.9, 0.11], [0.46, 0.9, 0.95, 0.07]], mat.seat);
  shell([[-0.66, 1.0, 1.04, 0.13], [-0.56, 1.02, 1.17, 0.12], [-0.45, 1.04, 1.16, 0.06]], mat.glass, 1.4);

  for (const side of [-1, 1]) {
    // Faralar (assimetrik ko'rinish), yon chiziqlar, havo tirqishlari
    add(root, plate([[-0.06, -0.02], [0.05, -0.035], [0.07, 0.03], [-0.04, 0.035]].map(([x, y]) => [x * side, y]), 0.03), mat.head, side * 0.075, 0.88, -0.785).rotation.y = -side * 0.5;
    add(root, tube([[side * 0.19, 0.93, -0.58], [side * 0.2, 0.78, -0.44], [side * 0.195, 0.62, -0.2]], 0.012), mat.stripe);
    for (let i = 0; i < 3; i++) {
      add(root, tube([[side * 0.188, 0.66 - i * 0.055, -0.46 + i * 0.02], [side * 0.185, 0.58 - i * 0.055, -0.26 + i * 0.02]], 0.008, 4), mat.trim);
    }
    // Old vilka, ruchkalar, ko'zgu
    limb(root, [side * 0.1, r, -half], [side * 0.1, 0.62, -0.57], 0.024, mat.chrome);
    limb(root, [side * 0.1, 0.62, -0.57], [side * 0.1, 0.96, -0.43], 0.034, mat.gold);
    limb(root, [side * 0.1, 0.95, -0.42], [side * 0.31, 0.93, -0.38], 0.018, mat.trim);
    add(root, tube([[side * 0.15, 0.98, -0.62], [side * 0.27, 1.02, -0.6]], 0.01, 4), mat.trim);
    add(root, new SphereGeometry(0.055, 16, 10).scale(1.3, 0.6, 0.5), mat.trim, side * 0.3, 1.03, -0.59);
    // Orqa mayatnik, rama, podnojka, dvigatel qopqog'i
    limb(root, [side * 0.11, r, half], [side * 0.11, 0.42, 0.05], 0.034, mat.steel);
    add(root, tube([[side * 0.11, 0.42, 0.02], [side * 0.12, 0.72, 0.16], [side * 0.09, 0.84, 0.42]], 0.018), mat.steel);
    limb(root, [side * 0.13, 0.4, 0.14], [side * 0.24, 0.4, 0.14], 0.016, mat.steel);
    add(root, new CylinderGeometry(0.11, 0.11, 0.07, 28).rotateZ(Math.PI / 2), mat.darkRim, side * 0.15, 0.42, -0.08);
    add(root, new TorusGeometry(0.075, 0.01, 8, 28).rotateY(Math.PI / 2), mat.chrome, side * 0.19, 0.42, -0.08);
  }
  add(root, new BoxGeometry(0.1, 0.035, 0.04), brake, 0, 0.965, 0.885);
  add(root, tube([[0, 0.9, 0.7], [0, 0.72, 0.9]], 0.015, 4), mat.trim);
  add(root, new BoxGeometry(0.19, 0.13, 0.012), mat.plate, 0, 0.7, 0.91).rotation.x = -0.3;
  // Dvigatel, egzoz, zanjir
  add(root, new BoxGeometry(0.22, 0.28, 0.34), mat.darkRim, 0, 0.44, -0.07).rotation.x = -0.25;
  for (let i = 0; i < 4; i++) add(root, tube([[-0.09 + i * 0.06, 0.52, -0.3], [-0.09 + i * 0.06, 0.3, -0.34], [-0.04 + i * 0.03, 0.22, -0.1], [0.08, 0.24, 0.1]], 0.017), mat.steel);
  limb(root, [0.1, 0.25, 0.1], [0.14, 0.42, 0.42], 0.028, mat.steel);
  limb(root, [0.15, 0.44, 0.45], [0.17, 0.56, 0.76], 0.058, mat.darkRim);
  add(root, tube([[-0.1, r + 0.1, half], [-0.1, 0.5, 0.05]], 0.008, 4), mat.trim);
  add(root, tube([[-0.1, r - 0.09, half], [-0.1, 0.36, 0.05]], 0.008, 4), mat.trim);
  // Orqa va old qanot
  const fender = (center: number, from: number, to: number, radius: number, material: Material) =>
    add(root, tube(Array.from({ length: 9 }, (_, i) => {
      const a = from + ((to - from) * i) / 8;
      return [0, r + Math.sin(a) * (r + 0.035), center - Math.cos(a) * (r + 0.035)];
    }), radius), material);
  fender(half, 1.0, 2.2, 0.045, mat.trim);
  fender(-half, 0.5, 2.2, 0.05, paint);

  buildRider(root, paint);

  const wheels: MadeWheel[] = [true, false].map((front) => {
    const pivot = makeWheel(r, front ? 0.12 : spec.wheelWidth, 'bike');
    pivot.position.set(0, r, front ? -half : half);
    root.add(pivot);
    return { pivot, front, left: false, baseY: r, radius: r };
  });
  return { root, wheels };
}

/** Haydovchi: sportcha engashgan holat. GLB mototsiklda ham shu haydovchi o'tiradi. */
export function buildRider(root: Group, paint: Material) {
  limb(root, [0, 0.99, 0.24], [0, 1.03, 0.14], 0.12, mat.suit);
  limb(root, [0, 1.04, 0.14], [0, 1.24, -0.07], 0.125, mat.suit);
  ball(root, [0, 1.23, -0.05], 0.15, mat.suit);
  add(root, tube([[0, 1.11, 0.29], [0, 1.27, 0.12], [0, 1.38, -0.06]], 0.016), mat.stripe);
  limb(root, [0, 1.3, -0.14], [0, 1.38, -0.2], 0.055, mat.suit);
  // Shlem va vizor
  add(root, new SphereGeometry(0.145, 32, 24).scale(0.95, 0.98, 1.1), paint, 0, 1.46, -0.25);
  add(root, new SphereGeometry(0.147, 32, 16, Math.PI * 1.17, Math.PI * 0.66, Math.PI * 0.34, Math.PI * 0.24).scale(0.96, 0.99, 1.11), mat.darkRim, 0, 1.46, -0.25);
  add(root, new TorusGeometry(0.1, 0.022, 8, 32).rotateX(Math.PI / 2), mat.trim, 0, 1.36, -0.24);
  for (const side of [-1, 1]) {
    const shoulder = [side * 0.18, 1.27, -0.08];
    const elbow = [side * 0.27, 1.07, -0.19];
    const hand = [side * 0.27, 0.95, -0.37];
    ball(root, shoulder, 0.075, mat.suit);
    limb(root, shoulder, elbow, 0.052, mat.suit);
    limb(root, elbow, hand, 0.041, mat.suit);
    ball(root, hand, 0.052, mat.trim);
    const hip = [side * 0.1, 0.94, 0.25];
    const knee = [side * 0.23, 0.72, -0.13];
    const ankle = [side * 0.2, 0.43, 0.15];
    limb(root, hip, knee, 0.075, mat.suit);
    limb(root, knee, ankle, 0.055, mat.suit);
    ball(root, knee, 0.07, mat.suit);
    ball(root, [side * 0.29, 0.72, -0.14], 0.035, mat.stripe);
    limb(root, ankle, [side * 0.22, 0.38, 0.03], 0.048, mat.trim);
  }
}
