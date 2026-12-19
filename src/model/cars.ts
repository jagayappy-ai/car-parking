/** Lamborghini Huracán, Daewoo Nexia, Chevrolet Cobalt (va zaxira sedan) kod bilan. Oldi -Z. */
import { BoxGeometry, CylinderGeometry, Group, Material, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three';
import type { VehicleSpec } from '../vehicles/specs';
import { add, addLoft, makeWheel, mat, plate, sample, tube, type RimStyle } from './parts';
import type { VisualWheel } from './visual';

interface Body {
  rim: RimStyle;
  /** [z ulushi, pastki y, yelka y, ustki y, kenglik ulushi] */
  body: number[][];
  /** [z ulushi, tom y, pastki yarim kenglik ulushi, yuqori yarim kenglik ulushi] */
  cabin: number[][];
  belt: number[][];
  roof: [number, number];
  bPillar?: number;
  cPillar: number;
  head: [number, number];
  tail: [number, number, number];
  doors: number[];
}

const NEXIA: Body = {
  rim: 'multi',
  body: [
    [-0.5, 0.3, 0.55, 0.65, 0.8], [-0.475, 0.24, 0.62, 0.72, 0.9], [-0.4, 0.21, 0.7, 0.79, 0.97], [-0.22, 0.2, 0.84, 0.93, 1],
    [0, 0.2, 0.87, 0.95, 1], [0.28, 0.2, 0.9, 0.99, 1], [0.4, 0.23, 0.92, 1.01, 0.98], [0.48, 0.3, 0.9, 0.99, 0.92], [0.5, 0.36, 0.84, 0.94, 0.86],
  ],
  cabin: [[-0.215, 0.94, 0.88, 0.8], [-0.14, 1.14, 0.86, 0.74], [-0.04, 1.34, 0.84, 0.68], [0.06, 1.39, 0.84, 0.69], [0.15, 1.36, 0.84, 0.68], [0.24, 1.21, 0.85, 0.7], [0.32, 1.0, 0.86, 0.76]],
  belt: [[-0.22, 0.9], [0, 0.93], [0.32, 0.97]],
  roof: [-0.035, 0.15],
  bPillar: 0.035,
  cPillar: 0.17,
  head: [0.27, 0.62],
  tail: [0.29, 0.78, 0.24],
  doors: [-0.17, 0.035, 0.2],
};

const COBALT: Body = {
  rim: 'twin',
  body: [
    [-0.5, 0.3, 0.62, 0.72, 0.78], [-0.475, 0.23, 0.7, 0.8, 0.9], [-0.39, 0.21, 0.8, 0.89, 0.97], [-0.23, 0.2, 0.94, 1.02, 1],
    [0, 0.2, 0.96, 1.04, 1], [0.3, 0.2, 1.02, 1.1, 1], [0.41, 0.23, 1.04, 1.12, 0.98], [0.485, 0.3, 1.0, 1.09, 0.91], [0.5, 0.37, 0.93, 1.02, 0.85],
  ],
  cabin: [[-0.235, 1.03, 0.88, 0.8], [-0.15, 1.25, 0.86, 0.74], [-0.05, 1.45, 0.85, 0.69], [0.06, 1.51, 0.85, 0.7], [0.17, 1.47, 0.85, 0.69], [0.26, 1.32, 0.86, 0.71], [0.34, 1.11, 0.87, 0.77]],
  belt: [[-0.24, 0.99], [0, 1.02], [0.34, 1.09]],
  roof: [-0.045, 0.17],
  bPillar: 0.04,
  cPillar: 0.2,
  head: [0.265, 0.7],
  tail: [0.29, 0.9, 0.2],
  doors: [-0.18, 0.04, 0.22],
};

const HURACAN: Body = {
  rim: 'y',
  body: [
    [-0.5, 0.17, 0.3, 0.37, 0.72], [-0.46, 0.13, 0.42, 0.46, 0.86], [-0.34, 0.12, 0.6, 0.6, 0.98], [-0.2, 0.12, 0.68, 0.76, 0.96],
    [0, 0.12, 0.64, 0.8, 0.94], [0.2, 0.13, 0.78, 0.86, 0.99], [0.34, 0.15, 0.88, 0.9, 1], [0.46, 0.24, 0.84, 0.88, 0.97], [0.5, 0.33, 0.78, 0.84, 0.91],
  ],
  cabin: [[-0.225, 0.76, 0.76, 0.66], [-0.12, 0.98, 0.76, 0.56], [-0.01, 1.14, 0.75, 0.51], [0.07, 1.17, 0.74, 0.52], [0.17, 1.11, 0.72, 0.5], [0.29, 0.99, 0.68, 0.46], [0.39, 0.86, 0.62, 0.42]],
  belt: [[-0.23, 0.74], [0.05, 0.78], [0.39, 0.84]],
  roof: [-0.02, 0.13],
  cPillar: 0.13,
  head: [0.32, 0.43],
  tail: [0.29, 0.74, 0.32],
  doors: [-0.16, 0.13],
};

export function buildCar(spec: VehicleSpec, paint: MeshPhysicalMaterial, brake: MeshStandardMaterial) {
  const shape = spec.style === 'super' ? HURACAN : spec.id === 'cobalt' ? COBALT : NEXIA;
  const sporty = shape === HURACAN;
  const { length: L, width: W, wheelbase: WB, wheelRadius: r } = spec;
  const half = W / 2;
  const root = new Group();
  const arch = r + 0.065;
  const axles = [-WB / 2, WB / 2];

  const body = shape.body.map(([z, ...rest]) => [z * L, ...rest]);
  const archY = (z: number) => Math.max(0, ...axles.map((a) => (Math.abs(z - a) < arch ? r + Math.sqrt(arch * arch - (z - a) ** 2) : 0)));
  const at = (z: number) => {
    const [, bottom, shoulder, top, wf] = sample(body, z);
    return { bottom, shoulder, top, w: wf * half };
  };
  const section = (z: number): [number, number][] => {
    const { bottom, shoulder, top, w } = at(z);
    const a = archY(z);
    const low = Math.max(bottom, a);
    const sh = Math.max(shoulder, a + 0.08);
    const side = low + (sh - low) * 0.55;
    return [
      [0, bottom], [w * 0.62, bottom], [w * 0.93, low], [w * 0.99, low + (side - low) * 0.45], [w, side],
      [w * 0.955, sh], [w * 0.74, sh + (top - sh) * 0.7 + 0.012], [w * 0.4, top], [0, top + 0.008],
    ];
  };
  addLoft(root, { from: -L / 2, to: L / 2, stations: 150, section, region: (_, u) => (u < 1.9 ? 1 : 0) }, [paint, mat.trim]);

  /** Kuzov yon sirtidagi nuqta: berilgan balandlikdagi x. */
  const surfaceX = (z: number, y: number) => {
    const s = section(z);
    for (let i = 2; i < s.length - 1; i++) {
      const [x1, y1] = s[i];
      const [x2, y2] = s[i + 1];
      if (y >= y1 && y <= y2) return x1 + ((x2 - x1) * (y - y1)) / Math.max(1e-4, y2 - y1);
    }
    return s[4][0];
  };

  /** Ustki sirtning berilgan x dagi balandligi. */
  const surfaceY = (z: number, x: number) => {
    const s = section(z);
    for (let i = s.length - 1; i > 4; i--) {
      const [x1, y1] = s[i];
      const [x2, y2] = s[i - 1];
      if (x >= x1 && x <= x2) return y1 + ((y2 - y1) * (x - x1)) / Math.max(1e-4, x2 - x1);
    }
    return s[5][1];
  };

  // Oyna qismi: tom, ustunlar va shaffof oynalar
  const cabin = shape.cabin.map(([z, ...rest]) => [z * L, ...rest]);
  const belt = shape.belt.map(([z, y]) => [z * L, y]);
  const glassSection = (z: number): [number, number][] => {
    const [, roofRaw, lo, hi] = sample(cabin, z);
    const base = sample(belt, z)[1];
    const roof = Math.max(base + 0.015, roofRaw);
    const wl = lo * half;
    const wh = hi * half;
    return [
      [wl, base - 0.06], [(wl * 1.01 + wh) / 2 + 0.012, (base + roof) / 2], [wh, roof - 0.065], [wh * 0.86, roof - 0.018], [wh * 0.5, roof - 0.002], [0, roof],
    ];
  };
  const z0 = cabin[0][0];
  const z1 = cabin[cabin.length - 1][0];
  const [roofA, roofB] = shape.roof.map((v) => v * L);
  addLoft(
    root,
    {
      from: z0,
      to: z1,
      stations: 90,
      section: glassSection,
      region: (z, u) => {
        if (u > 2.6) return z > roofA && z < roofB ? 0 : 2;
        if (u > 1.82) return 0;
        if (z > shape.cPillar * L) return 0;
        if (shape.bPillar !== undefined && Math.abs(z - shape.bPillar * L) < 0.055) return 1;
        return 2;
      },
      cap: 2,
    },
    [paint, mat.trim, mat.glass],
  );
  // A-ustunlar
  for (const side of [-1, 1]) {
    const rail = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const z = z0 + (roofA - z0) * t;
      const p = glassSection(z)[2];
      return [side * p[0], p[1] + 0.008, z];
    });
    add(root, tube(rail, 0.022), paint);
  }

  // Salon
  const seatY = sample(belt, 0)[1];
  for (const side of [-1, 1]) {
    add(root, plate([[-0.22, -0.2], [0.22, -0.2], [0.17, 0.2], [-0.17, 0.2]], 0.1, 0.035), mat.seat, side * half * 0.4, seatY - 0.02, 0.22).rotation.x = 0.18;
    add(root, new SphereGeometry(0.09, 16, 12).scale(1.2, 1, 0.7), mat.seat, side * half * 0.4, seatY + 0.22, 0.27);
  }
  add(root, new BoxGeometry(W * 0.72, 0.09, 0.28), mat.trim, 0, seatY - 0.01, z0 + 0.3);
  add(root, new TorusGeometry(0.16, 0.022, 10, 32), mat.trim, -half * 0.4, seatY + 0.03, z0 + 0.52).rotation.x = -0.35;

  // Eshik chiziqlari, tutqichlar, ko'zgular, g'ildirak ravoqlari
  for (const side of [-1, 1]) {
    const line = (pts: number[][]) => add(root, tube(pts.map(([z, y]) => [side * (surfaceX(z, y) + 0.002), y, z]), 0.0045, 48), mat.trim);
    shape.doors.forEach((d, i) => {
      const z = d * L;
      const bottom = Math.max(at(z).bottom + 0.1, archY(z) + 0.06);
      const top = at(z).shoulder - 0.03;
      line([0, 0.25, 0.5, 0.75, 1].map((t) => [z + (i === 0 ? -0.04 * Math.sin(t * Math.PI) : 0), bottom + (top - bottom) * t]));
      if (i > 0) {
        const hz = z - 0.17;
        const hy = at(hz).shoulder - 0.1;
        add(root, new BoxGeometry(0.025, 0.028, 0.14), sporty ? mat.trim : paint, side * (surfaceX(hz, hy) + 0.006), hy, hz);
      }
    });
    const first = shape.doors[0] * L;
    const last = shape.doors[shape.doors.length - 1] * L;
    line([0, 0.25, 0.5, 0.75, 1].map((t) => {
      const z = first + (last - first) * t;
      return [z, at(z).bottom + 0.11];
    }));
    // Belbog' chizig'i
    add(root, tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
      const z = z0 + 0.1 + (shape.cPillar * L - z0 - 0.1) * t;
      const p = glassSection(z)[0];
      return [side * (p[0] + 0.012), sample(belt, z)[1] + 0.012, z];
    }), 0.012), sporty ? mat.trim : mat.chrome);
    // Ko'zgular
    const mz = z0 + 0.2;
    const my = sample(belt, mz)[1] + 0.1;
    const base = glassSection(mz)[0][0];
    const mx = side * (base + 0.17);
    add(root, tube([[side * base, my - 0.08, mz], [mx, my - 0.04, mz]], 0.02, 6), mat.trim);
    add(root, new SphereGeometry(0.1, 24, 16).scale(1.15, 0.66, 0.7), paint, mx, my, mz);
    add(root, new SphereGeometry(0.085, 20, 12).scale(1.12, 0.62, 0.15), mat.chrome, mx, my, mz + 0.062);
    for (const axle of axles) {
      const rimPts = Array.from({ length: 17 }, (_, i) => {
        const a = (i / 16) * Math.PI * 0.94 + Math.PI * 0.03;
        const z = axle - Math.cos(a) * (arch + 0.006);
        const y = r + Math.sin(a) * (arch + 0.006);
        return [side * (surfaceX(z, y + 0.02) * 0.995), y, z];
      });
      add(root, tube(rimPts, sporty ? 0.022 : 0.016, 40), sporty ? mat.trim : paint);
      add(root, new BoxGeometry(0.04, r + arch * 0.4, arch * 1.6), mat.trim, side * (half - 0.45), r, axle);
    }
  }

  // Old va orqa yuz
  const nose = -L / 2;
  const tail = L / 2;
  const face = (points: number[][], material: Material, z: number, depth = 0.02) => add(root, plate(points, depth), material, 0, 0, z);
  const mirrored = (points: number[][], side: number) => points.map(([x, y]) => [x * side, y]);
  const n = at(nose);
  const t = at(tail);

  for (const side of [-1, 1]) {
    const [hx, hy] = shape.head;
    const x = side * hx * W;
    const [tx, ty, tw] = shape.tail;
    if (sporty) {
      const zh = nose + 0.2;
      // Kapot sirtiga yotqizilgan tor faralar (Y shaklidagi chiziq)
      const on = (dx: number, dz: number) => {
        const px = Math.abs(x) + dx;
        return [side * px, surfaceY(zh + dz, px) + 0.006, zh + dz];
      };
      add(root, tube([on(-0.15, -0.05), on(0, 0), on(0.13, 0.14)], 0.022), mat.head);
      add(root, tube([on(0, 0), on(0.02, 0.13)], 0.012), mat.head);
      add(root, tube([on(-0.16, -0.09), on(0.02, -0.04), on(0.17, 0.13)], 0.012), mat.trim);
      add(root, tube([[side * (tx * W - 0.17), ty, tail + 0.025], [side * (tx * W + 0.1), ty, tail + 0.025], [side * (tx * W + 0.19), ty + 0.06, tail]], 0.018), brake);
      add(root, tube([[side * (tx * W - 0.02), ty - 0.055, tail + 0.022], [side * (tx * W + 0.11), ty - 0.02, tail + 0.022]], 0.012), brake);
    } else {
      const w = shape === COBALT ? 0.13 : 0.12;
      const ly = hy - 0.09;
      const pts = shape === COBALT
        ? [[-w, -0.04], [w * 0.8, -0.07], [w, 0.085], [0.02, 0.06], [-w, 0.035]]
        : [[-w, -0.06], [w * 0.85, -0.06], [w, 0.03], [w * 0.7, 0.06], [-w, 0.05]];
      add(root, plate(mirrored(pts, side), 0.04, 0.012), mat.head, x, ly, nose + 0.012).rotation.y = -side * 0.12;
      add(root, new TorusGeometry(0.038, 0.009, 8, 24), mat.chrome, x - side * 0.02, ly, nose - 0.022);
      add(root, new SphereGeometry(0.03, 16, 10).scale(1, 1, 0.5), mat.glass, x - side * 0.02, ly, nose - 0.022);
      add(root, new BoxGeometry(0.035, 0.055, 0.02), mat.amber, x + side * w * 0.72, ly, nose - 0.006);
      add(root, new SphereGeometry(0.045, 16, 10).scale(1.3, 0.8, 0.4), mat.head, side * half * 0.62, n.bottom + 0.07, nose - 0.012);
      const lw = tw * W * 0.5;
      const lamp = add(root, plate(mirrored([[-lw * 0.7, -0.09], [lw * 0.75, -0.08], [lw * 0.8, 0.08], [-lw * 0.7, 0.07]], side), 0.07, 0.02), brake, side * tx * W, ty, tail - 0.015);
      lamp.rotation.y = side * 0.16;
      add(root, new BoxGeometry(lw * 0.9, 0.04, 0.02), mat.head, side * (tx * W - 0.02), ty - 0.04, tail + 0.045);
    }
    if (sporty || side > 0) {
      const er = sporty ? 0.075 : 0.042;
      add(root, new CylinderGeometry(er, er, 0.16, 24, 1, true).rotateX(Math.PI / 2), mat.chrome, side * half * (sporty ? 0.3 : 0.55), sporty ? 0.45 : t.bottom + 0.02, tail - 0.02);
    }
  }

  if (sporty) {
    for (const side of [-1, 1]) {
      face(mirrored([[0.14, 0.19], [half * 0.64, 0.19], [half * 0.55, 0.3], [0.26, 0.27]], side), mat.trim, nose - 0.004, 0.012);
      // Yon havo olgichlar
      const z = 0.17 * L;
      const scoop = add(root, plate(mirrored([[-0.3, 0.02], [0.14, -0.14], [0.18, 0.16], [-0.12, 0.13]], -side), 0.02), mat.trim, side * (surfaceX(z, 0.55) + 0.004), 0.55, z);
      scoop.rotation.y = (side * Math.PI) / 2;
    }
    face([[-0.12, 0.18], [0.12, 0.18], [0.09, 0.26], [-0.09, 0.26]], mat.trim, nose - 0.005);
    face([[-half * 0.68, 0.14], [half * 0.68, 0.14], [half * 0.66, 0.18], [-half * 0.66, 0.18]], mat.trim, nose + 0.02, 0.06);
    // Orqa panjara, diffuzor, dvigatel qopqog'i tirqishlari
    face([[-half * 0.72, 0.56], [half * 0.72, 0.56], [half * 0.82, 0.82], [-half * 0.82, 0.82]], mat.trim, tail + 0.002);
    face([[-half * 0.78, 0.24], [half * 0.78, 0.24], [half * 0.62, 0.38], [-half * 0.62, 0.38]], mat.trim, tail + 0.002, 0.08);
    for (let i = -2; i <= 2; i++) add(root, new BoxGeometry(0.018, 0.13, 0.14), mat.trim, i * 0.17, 0.27, tail);
    for (let i = 0; i < 5; i++) {
      const z = L * (0.2 + i * 0.038);
      const p = glassSection(Math.min(z, z1 - 0.02));
      add(root, new BoxGeometry(p[2][0] * 1.5, 0.012, 0.07), mat.trim, 0, p[5][1] + 0.008, z);
    }
  } else {
    const gy = shape === COBALT ? 0.61 : 0.55;
    if (shape === COBALT) {
      face([[-0.3, gy - 0.02], [0.3, gy - 0.02], [0.34, gy + 0.055], [-0.34, gy + 0.055]], mat.trim, nose - 0.004);
      face([[-0.34, gy - 0.25], [0.34, gy - 0.25], [0.3, gy - 0.07], [-0.3, gy - 0.07]], mat.trim, nose - 0.004);
      add(root, new BoxGeometry(0.66, 0.026, 0.02), mat.chrome, 0, gy - 0.043, nose - 0.018);
      face([[-0.075, gy - 0.068], [0.05, gy - 0.068], [0.05, gy - 0.082], [0.085, gy - 0.052], [0.05, gy - 0.022], [0.05, gy - 0.036], [-0.075, gy - 0.036]], mat.gold, nose - 0.032);
      for (let i = 0; i < 3; i++) add(root, new BoxGeometry(0.56, 0.01, 0.01), mat.steel, 0, gy - 0.12 - i * 0.04, nose - 0.02);
    } else {
      face([[-0.21, gy - 0.04], [0.21, gy - 0.04], [0.24, gy + 0.04], [-0.24, gy + 0.04]], mat.trim, nose - 0.004);
      for (let i = 0; i < 3; i++) add(root, new BoxGeometry(0.42, 0.008, 0.008), mat.chrome, 0, gy - 0.022 + i * 0.022, nose - 0.018);
      add(root, new TorusGeometry(0.033, 0.007, 8, 24), mat.chrome, 0, gy, nose - 0.028);
      face([[-n.w * 0.55, 0.34], [n.w * 0.55, 0.34], [n.w * 0.48, 0.44], [-n.w * 0.48, 0.44]], mat.trim, nose - 0.004);
      add(root, new BoxGeometry(n.w * 1.7, 0.035, 0.03), mat.trim, 0, 0.49, nose - 0.004);
    }
    add(root, new BoxGeometry(t.w * 1.7, 0.035, 0.03), mat.trim, 0, 0.52, tail + 0.004);
    add(root, new BoxGeometry(0.5, 0.022, 0.02), mat.chrome, 0, shape.tail[1] + 0.05, tail + 0.008);
    add(root, new BoxGeometry(0.52, 0.11, 0.012), mat.plate, 0, 0.4, nose - 0.022);
    // Antenna va artgichlar
    add(root, tube([[0.3, cabin[4][1] - 0.02, cabin[4][0]], [0.3, cabin[4][1] + 0.28, cabin[4][0] + 0.2]], 0.005, 6), mat.trim);
    const wy = sample(belt, z0)[1];
    for (const x of [-0.3, 0.25]) add(root, tube([[x, wy + 0.04, z0 + 0.06], [x + 0.32, wy + 0.09, z0 + 0.14]], 0.008, 6), mat.trim);
  }
  add(root, new BoxGeometry(0.52, 0.11, 0.012), mat.plate, 0, sporty ? 0.46 : shape.tail[1] - 0.08, tail + 0.012);

  const wheels: VisualWheel[] = [];
  for (const front of [true, false]) {
    for (const side of [-1, 1]) {
      const pivot = makeWheel(r, spec.wheelWidth, shape.rim);
      pivot.position.set((side * spec.track) / 2, r, ((front ? -1 : 1) * WB) / 2);
      root.add(pivot);
      wheels.push({ pivot, front, left: side < 0, baseY: r, radius: r });
      add(root, new BoxGeometry(0.05, r * 0.45, r * 0.26), sporty ? mat.caliper : mat.steel, (side * spec.track) / 2 - side * 0.02, r + 0.02, pivot.position.z + r * 0.45);
    }
  }
  return { root, wheels };
}
