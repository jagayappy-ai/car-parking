/** GLB yoki vaqtinchalik modelni o'yinga moslaydi: o'lcham, bo'yoq, g'ildiraklar. */
import {
  Box3,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type Material,
} from 'three';
import type { Paint, VehicleSpec } from '../vehicles/specs';
import { buildPlaceholder } from './placeholder';

export interface VisualWheel {
  pivot: Object3D;
  front: boolean;
  left: boolean;
  baseY: number;
  radius: number;
}

export interface Visual {
  root: Group;
  wheels: VisualWheel[];
  setBrake: (on: boolean) => void;
  setPaint: (color: string, finish: Paint) => void;
}

const WHEEL = /wheel|tyre|tire|(^|[^a-z])rim|koleso|whl/i;
const NOT_WHEEL = /steer|arch|well|house|guard|base|caliper|spare|fender|interior/i;
const PAINT = /car.?paint|paint|body|exterior|carros|kuzov|coat|livery/i;
const NOT_PAINT = /glass|window|light|lamp|chrome|tire|tyre|wheel|interior|seat|black|plastic|rubber|mirror|logo|badge|carbon|grill|leather|brake|caliper|exhaust|engine|under/i;

function meshesOf(root: Object3D) {
  const list: Mesh[] = [];
  root.traverse((o) => {
    if ((o as Mesh).isMesh && o.visible) list.push(o as Mesh);
  });
  return list;
}

const materialsOf = (mesh: Mesh) => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);

/** Uzunligi spec'ga teng, -Z ga qaragan, g'ildiraklari yerda turadigan holatga keltiradi. */
function fit(source: Group, spec: VehicleSpec) {
  const model = source.clone(true);
  const root = new Group();
  const turn = new Group();
  turn.add(model);
  root.add(turn);

  // Sketchfab modellaridagi soya tekisliklari o'lchamni buzadi.
  model.traverse((o) => {
    if (/shadow|ground|floor|backdrop|plane_?bg/i.test(o.name)) o.visible = false;
  });

  const bounds = () => {
    root.updateMatrixWorld(true);
    const box = new Box3();
    for (const m of meshesOf(root)) box.expandByObject(m);
    return box;
  };
  let size = bounds().getSize(new Vector3());
  if (size.x > size.z) turn.rotation.y = Math.PI / 2;
  turn.rotation.y += spec.modelYaw;

  // Nomlarida old/orqa ko'rsatilgan bo'lsa yo'nalishni o'zi aniqlaydi.
  root.updateMatrixWorld(true);
  let frontZ = 0;
  let rearZ = 0;
  model.traverse((o) => {
    if (!WHEEL.test(o.name) || NOT_WHEEL.test(o.name)) return;
    const center = new Box3().setFromObject(o).getCenter(new Vector3());
    if (/front|_f[lr]\b|\bf[lr]_|fore/i.test(o.name)) frontZ += center.z;
    if (/rear|back|_r[lr]\b|\br[lr]_/i.test(o.name)) rearZ += center.z;
  });
  if (spec.modelYaw === 0 && frontZ > rearZ) turn.rotation.y += Math.PI;

  size = bounds().getSize(new Vector3());
  const scale = spec.length / Math.max(0.001, size.z);
  turn.scale.setScalar(scale);
  const box = bounds();
  const center = box.getCenter(new Vector3());
  turn.position.set(-center.x, -box.min.y, -center.z);
  root.updateMatrixWorld(true);
  return root;
}

function findWheels(root: Group, spec: VehicleSpec): VisualWheel[] {
  const size = new Vector3();
  const limit = spec.length * (spec.kind === 'bike' ? 0.55 : 0.32);
  const found: { node: Object3D; center: Vector3; size: Vector3 }[] = [];
  const isWheel = (o: Object3D) => {
    const names = [o.name, ...((o as Mesh).isMesh ? materialsOf(o as Mesh).map((m) => m.name) : [])];
    return names.some((n) => WHEEL.test(n) && !NOT_WHEEL.test(n));
  };
  const walk = (o: Object3D) => {
    if (isWheel(o)) {
      const box = new Box3().setFromObject(o);
      box.getSize(size);
      // Bir nechta g'ildirakni o'z ichiga olgan guruh bo'lsa, ichiga kiramiz.
      if (!box.isEmpty() && Math.max(size.x, size.y, size.z) < limit) {
        found.push({ node: o, center: box.getCenter(new Vector3()), size: size.clone() });
        return;
      }
    }
    [...o.children].forEach(walk);
  };
  walk(root);

  const groups = new Map<string, typeof found>();
  for (const f of found) {
    if (f.center.y > spec.wheelRadius * 2.4) continue; // zaxira g'ildirak yoki rul
    if (spec.kind === 'car' && Math.abs(f.center.x) < spec.width * 0.2) continue;
    const front = f.center.z < 0;
    const left = spec.kind === 'car' && f.center.x < 0;
    const key = `${front}:${left}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }

  return [...groups.entries()].map(([key, parts]) => {
    const box = new Box3();
    parts.forEach((p) => box.expandByObject(p.node));
    const pivot = new Group();
    box.getCenter(pivot.position);
    root.add(pivot);
    pivot.updateMatrixWorld(true);
    parts.forEach((p) => pivot.attach(p.node));
    const [front, left] = key.split(':').map((v) => v === 'true');
    return { pivot, front, left, baseY: pivot.position.y, radius: box.getSize(size).y / 2 };
  });
}

/** npm run optimize natijasi: tayyor o'lcham, wheel_* tugunlari, "tur::" materiallar. */
function prepared(glb: Group, paint: MeshPhysicalMaterial, brakes: MeshStandardMaterial[]) {
  const root = new Group();
  root.add(glb.clone(true));
  root.updateMatrixWorld(true);
  const wheels: VisualWheel[] = [];
  for (const key of ['FL', 'FR', 'RL', 'RR']) {
    const node = root.getObjectByName(`wheel_${key}`);
    if (!node) continue;
    const box = new Box3().setFromObject(node);
    const pivot = new Group();
    box.getCenter(pivot.position);
    root.add(pivot);
    pivot.updateMatrixWorld(true);
    pivot.attach(node);
    wheels.push({ pivot, front: key[0] === 'F', left: key[1] === 'L', baseY: pivot.position.y, radius: (box.max.y - box.min.y) / 2 });
  }
  const swapped = new Map<Material, Material>();
  const swap = (m: Material): Material => {
    const kind = m.name.split('::')[0];
    if (kind === 'paint') return paint;
    const done = swapped.get(m);
    if (done) return done;
    let next: Material = m;
    if (kind === 'glass') {
      next = new MeshPhysicalMaterial({ color: '#10181d', roughness: 0.03, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.66, envMapIntensity: 1.6, depthWrite: false, side: DoubleSide });
    } else if (kind === 'tail' || kind === 'head') {
      const light = (m as MeshStandardMaterial).clone();
      if (kind === 'tail') {
        light.color.set('#7d0f0a');
        light.emissive.set('#ff1d0f');
        brakes.push(light);
      } else {
        light.emissive.set('#e6eeff');
        light.emissiveIntensity = 0.6;
      }
      next = light;
    } else {
      const std = m as MeshStandardMaterial;
      if (/pneu|tyre|tire|rubber/i.test(m.name) && !/jante|rim/i.test(m.name)) std.roughness = Math.max(std.roughness, 0.85);
      if (/chrome|alumin|(^|_)rim/i.test(m.name) && !std.map) {
        std.metalness = 0.95;
        std.roughness = Math.min(std.roughness, 0.25);
      }
    }
    swapped.set(m, next);
    return next;
  };
  const rolling = new Set<Object3D>();
  wheels.forEach((w) => w.pivot.traverse((o) => rolling.add(o)));
  for (const mesh of meshesOf(root)) {
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    // Soya faqat tashqi siluetdan: salon va dvigatel soya xaritasida chizilmaydi.
    mesh.castShadow = rolling.has(mesh) || mesh.material === paint;
    mesh.receiveShadow = true;
  }
  return { root, wheels };
}

function applyPaint(root: Group, paint: MeshPhysicalMaterial, wheels: VisualWheel[]) {
  const inWheel = new Set<Object3D>();
  wheels.forEach((w) => w.pivot.traverse((o) => inWheel.add(o)));
  const meshes = meshesOf(root).filter((m) => !inWheel.has(m));
  const usable = (m: Material) => !NOT_PAINT.test(m.name) && !(m.transparent && m.opacity < 0.9);

  const chosen = new Set<Material>();
  for (const mesh of meshes) {
    for (const m of materialsOf(mesh)) if (usable(m) && PAINT.test(m.name)) chosen.add(m);
  }
  // Nom bo'yicha topilmasa: eng ko'p uchburchakli noshaffof material kuzov deb olinadi.
  if (!chosen.size) {
    const weight = new Map<Material, number>();
    for (const mesh of meshes) {
      if (NOT_PAINT.test(mesh.name)) continue;
      const tris = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
      for (const m of materialsOf(mesh)) if (usable(m)) weight.set(m, (weight.get(m) ?? 0) + tris);
    }
    const best = [...weight].sort((a, b) => b[1] - a[1])[0];
    if (best) chosen.add(best[0]);
  }

  for (const mesh of meshesOf(root)) {
    mesh.castShadow = mesh.receiveShadow = true;
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map((m) => (chosen.has(m) ? paint : m));
    else if (chosen.has(mesh.material)) mesh.material = paint;
  }
}

export function buildVisual(spec: VehicleSpec, glb: Group | null): Visual {
  const paint = new MeshPhysicalMaterial({ side: DoubleSide, envMapIntensity: 1.25 });
  const brake = new MeshStandardMaterial({ color: '#5d0a08', roughness: 0.2, emissive: new Color('#ff1d0f'), emissiveIntensity: 0.35, side: DoubleSide });
  const brakes = [brake];
  let root: Group;
  let wheels: VisualWheel[];
  if (glb?.userData.driftOptimized) {
    ({ root, wheels } = prepared(glb, paint, brakes));
  } else if (glb) {
    root = fit(glb, spec);
    wheels = findWheels(root, spec);
    applyPaint(root, paint, wheels);
  } else {
    ({ root, wheels } = buildPlaceholder(spec, paint, brake));
  }

  const setBrake = (on: boolean) => {
    for (const m of brakes) m.emissiveIntensity = on ? 3.2 : 0.35;
  };
  setBrake(false);

  return {
    root,
    wheels,
    setBrake,
    setPaint(color, finish) {
      const gloss = finish === 'metallic';
      paint.color.set(color);
      paint.metalness = gloss ? 0.65 : 0.15;
      paint.roughness = gloss ? 0.26 : 0.68;
      paint.clearcoat = gloss ? 1 : 0.05;
      paint.clearcoatRoughness = gloss ? 0.03 : 0.6;
    },
  };
}
