/** Mashina materiallari: bo'yoq turlari, oyna, chiroqlar, disk, shina. Har bir mashinaga alohida to'plam yaratiladi. */
import { Color, DoubleSide, Material, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import type { Paint } from '../vehicles/specs';
import { patch } from './patch';

export interface CarMaterials {
  paint: MeshPhysicalMaterial;
  /** Oddiy rangli qismlar: rang va yaltirash har nuqtada (COLOR_0, _MR) */
  plain: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  lens: MeshStandardMaterial;
  head: MeshStandardMaterial;
  tail: MeshStandardMaterial;
  /** Orqa chiroqning yarim shaffof qizil oynasi: ichidagi detal ko'rinib turadi */
  redglass: MeshStandardMaterial;
  amber: MeshStandardMaterial;
  rim: MeshStandardMaterial;
  tire: MeshStandardMaterial;
  disc: MeshStandardMaterial;
  caliper: MeshStandardMaterial;
  /** Karbon qismlar (tyuning lablari, qanot) */
  carbon: MeshPhysicalMaterial;
}

export type MaterialKind = keyof CarMaterials;

export function createMaterials(): CarMaterials {
  const carbon = patch(new MeshPhysicalMaterial({ side: DoubleSide }), { paint: true });
  applyPaint(carbon, '#3a3c40', 'carbon');
  Object.assign(carbon, { roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.18, envMapIntensity: 0.8 });
  return {
    carbon,
    paint: patch(new MeshPhysicalMaterial({ side: DoubleSide, envMapIntensity: 1.15 }), { paint: true }),
    plain: patch(new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, side: DoubleSide }), { mr: true }),
    glass: patch(
      new MeshStandardMaterial({ color: '#0c1215', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.6, envMapIntensity: 1.3, depthWrite: false, side: DoubleSide, forceSinglePass: true }),
      { glass: true },
    ),
    lens: patch(new MeshStandardMaterial({ color: '#f4f8fb', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.12, envMapIntensity: 1.4, depthWrite: false, side: DoubleSide, forceSinglePass: true }), { clear: true }),
    head: patch(new MeshStandardMaterial({ color: '#f4f7fa', roughness: 0.12, metalness: 0.1, emissive: '#e9f0ff', emissiveIntensity: 0.9, side: DoubleSide }), { light: 'head' }),
    tail: patch(new MeshStandardMaterial({ color: '#8c0f0a', roughness: 0.16, metalness: 0.05, emissive: '#ff1a0d', emissiveIntensity: 0.35, side: DoubleSide }), { light: 'tail' }),
    redglass: patch(
      new MeshStandardMaterial({ color: '#5a0706', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.62, emissive: '#ff1a0d', emissiveIntensity: 0.12, envMapIntensity: 1.3, depthWrite: false, side: DoubleSide, forceSinglePass: true }),
      { light: 'tail', clear: true },
    ),
    amber: patch(new MeshStandardMaterial({ color: '#d97a12', roughness: 0.2, metalness: 0.1, emissive: '#7a3d00', emissiveIntensity: 0.4, side: DoubleSide })),
    rim: new MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.24, metalness: 0.95, side: DoubleSide }),
    tire: new MeshStandardMaterial({ color: '#121314', roughness: 0.92, metalness: 0, side: DoubleSide }),
    disc: new MeshStandardMaterial({ color: '#8b8f95', roughness: 0.34, metalness: 0.95, side: DoubleSide }),
    caliper: new MeshStandardMaterial({ color: '#7b7f86', roughness: 0.38, metalness: 0.35, side: DoubleSide }),
  };
}

const shift = new Color();

/** Bo'yoq turi: metallik, yaltiroq, matoviy, atlas, xrom, xameleon, karbon. */
export function applyPaint(m: MeshPhysicalMaterial, color: string, finish: Paint, color2 = '#7a3fd0') {
  m.color.set(color);
  m.iridescence = 0;
  m.envMapIntensity = 1.15;
  const u = m.userData.paint as { uFinish: { value: number }; uShift: { value: Color } };
  u.uFinish.value = finish === 'chameleon' ? 1 : finish === 'carbon' ? 2 : finish === 'metallic' ? 3 : 0;
  u.uShift.value.copy(shift.set(color2));
  switch (finish) {
    case 'gloss':
      Object.assign(m, { metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 });
      break;
    case 'matte':
      Object.assign(m, { metalness: 0.12, roughness: 0.66, clearcoat: 0, clearcoatRoughness: 0.6, envMapIntensity: 0.85 });
      break;
    case 'satin':
      Object.assign(m, { metalness: 0.45, roughness: 0.4, clearcoat: 0.12, clearcoatRoughness: 0.45, envMapIntensity: 1 });
      break;
    case 'chrome':
      Object.assign(m, { metalness: 1, roughness: 0.045, clearcoat: 0.3, clearcoatRoughness: 0.02, envMapIntensity: 1.35 });
      break;
    case 'chameleon':
      Object.assign(m, { metalness: 0.72, roughness: 0.27, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 1, iridescenceIOR: 1.75, envMapIntensity: 1.25 });
      Object.assign(m, { iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520 });
      break;
    case 'carbon':
      Object.assign(m, { metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04 });
      break;
    default:
      Object.assign(m, { metalness: 0.5, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.03 });
  }
  m.needsUpdate = true;
}

/** Oyna qoraligi 0 (zavod) .. 1 (butunlay qora). */
export function applyTint(m: MeshStandardMaterial, tint: number) {
  m.opacity = 0.5 + 0.47 * tint;
  m.color.set('#141c20').lerp(shift.set('#030405'), tint);
}

export function disposeMaterials(set: CarMaterials, extra: Iterable<Material> = []) {
  for (const m of Object.values(set)) m.dispose();
  for (const m of extra) m.dispose();
}
