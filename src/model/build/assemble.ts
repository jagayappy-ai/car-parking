/** Mashina rejasidan (shakl + detallar) tayyor modelni yig'adi. */
import { Group, type Material } from 'three';
import type { VehicleSpec } from '../../vehicles/specs';
import { Hull, type HullInfo } from '../hull';
import type { FactoryLivery } from '../livery';
import type { CarMaterials } from '../materials';
import type { WheelShape } from '../wheel';
import { CarBody, dashY, wheelD, type Shape } from './car';
import { Builder } from './mesh';

export interface CarPlan {
  shape: Shape;
  /** Kuzov detallari */
  detail: (c: CarBody) => void;
  /** Tayyor kuzov konturiga moslanadigan qismlar (splitter, porog, diffuzor...) */
  kit?: (b: Builder, h: Hull) => void;
  /** Zavod qanoti: tyuningda almashtiriladi */
  wing?: (b: Builder, h: Hull) => void;
  wheel: Partial<WheelShape>;
  rim?: { color: string; metalness?: number; roughness?: number };
  livery?: FactoryLivery;
  /** g'ildirak: izi (metr) va kengligi [old, orqa] */
  track: [number, number];
  tire: [number, number];
  camber?: number;
  /** disk radiusi, g'ildirak radiusiga nisbatan */
  rimScale?: number;
  /** Eshik yuqoriga ochiladi */
  doorsUp?: boolean;
}

/** Haydovchi ko'zi va rul joyi kabina shaklidan */
export function planCab(plan: CarPlan): { eye: [number, number, number]; wheel: [number, number, number] } {
  const { cab, length } = plan.shape;
  const half = Math.max(...plan.shape.half.map((h) => h[1]));
  const roof = Math.max(...cab.roof.map((r) => r[1]));
  const d = wheelD(plan.shape);
  const x = -half * 0.42;
  return { eye: [x, roof - 0.2, d + 0.56 - length / 2], wheel: [x, dashY(plan.shape) - 0.03, d - length / 2] };
}

export interface Built {
  near: Group;
  far: Group;
  spoiler: Group | null;
  doors: { group: Group; side: number }[];
}

export function assemble(spec: VehicleSpec, plan: CarPlan, mats: CarMaterials): Built {
  const set = mats as unknown as Record<string, Material>;
  const c = new CarBody(plan.shape);
  plan.detail(c);
  c.finish();
  const near = c.b.mirrored().merge(c.solo).build(set);
  const doors: Built['doors'] = [];
  for (const b of c.doors) {
    if (!b) continue;
    doors.push({ group: b.build(set), side: 1 }, { group: b.mirrored(true).build(set), side: -1 });
  }
  const s = plan.shape;
  const info: HullInfo = { length: s.length, width: spec.width, height: s.height, axleF: c.z0 + s.axles[0], axleR: c.z0 + s.axles[1], radius: s.radius };
  let spoiler: Group | null = null;
  let kit: Group | null = null;
  if (plan.kit || plan.wing) {
    const all = new Group();
    all.add(near, ...doors.map((d) => d.group));
    const hull = new Hull(all, new Set(), info);
    if (plan.kit) {
      const b = new Builder();
      plan.kit(b, hull);
      kit = b.build(set);
    }
    if (plan.wing) {
      const b = new Builder();
      plan.wing(b, hull);
      spoiler = b.build(set);
    }
    all.clear();
  }
  if (kit) near.add(...kit.children);
  // Uzoqdagi sodda ko'rinish: siyrak to'r, oynalar joyida
  const q = new CarBody(plan.shape, true);
  farCuts(q);
  q.finish();
  const far = q.b.mirrored().merge(q.solo).build(set);
  return { near, far, spoiler, doors };
}

function farCuts(c: CarBody) {
  const { s } = c;
  s.axles.forEach((a, i) => {
    const R = s.arch[i];
    c.cutShell([...Array.from({ length: 13 }, (_, k): [number, number] => [c.sd(a + Math.cos((Math.PI * k) / 12) * R), s.radius + Math.sin((Math.PI * k) / 12) * R]), [c.sd(a - R), -0.1], [c.sd(a + R), -0.1]]);
  });
  c.glass(c.cutCab([[-0.02, 0.04], [0.9, 0.04], [0.9, 0.95], [-0.02, 0.95]]));
  c.glass(c.cutCab([[1.12, 0.06], [1.85, 0.06], [1.8, 0.88], [1.2, 0.88]]));
  c.glass(c.cutCab([[2.12, 0.08], [3.02, 0.08], [3.02, 0.95], [2.12, 0.95]]));
  c.solo.box('plain', [0, 0.3, 0], [s.half[0][1] * 1.3, 0.1, s.length * 0.86], { color: '#050506', rough: 1 });
}
