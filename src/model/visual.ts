/** GLB yoki vaqtinchalik modelni o'yinga moslaydi: o'lcham, bo'yoq, g'ildiraklar. */
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type Material,
} from 'three';
import { DISC, type Paint, type Tuning, type VehicleSpec } from '../vehicles/specs';
import { buildPlaceholder } from './placeholder';
import { buildCockpit, type Cockpit } from './cockpit';
import { makeWheel, type RimStyle } from './parts';
import { bakedCached, tessellated } from './tessellate';
import { bindDamage, createDamageUniforms, patch, type DamageUniforms } from './patch';

export interface VisualWheel {
  pivot: Object3D;
  front: boolean;
  left: boolean;
  baseY: number;
  radius: number;
  width?: number;
}

export interface VisualDoor {
  pivot: Object3D;
  side: number;
}

export interface Visual {
  root: Group;
  wheels: VisualWheel[];
  doors: VisualDoor[];
  cockpit: Cockpit | null;
  /** Ezilish shaderi ishlaydigan model (GLB bo'lsa — faqat optimallashtirilgani) */
  deformable: boolean;
  /** Shu modelning ezilish/yoriq uniformlari */
  u: DamageUniforms;
  setBrake: (on: boolean) => void;
  setPaint: (color: string, finish: Paint) => void;
  setCaliper: (color: string) => void;
  setDoors: (open: boolean) => void;
  /** Eshik animatsiyasi */
  tick: (dt: number) => void;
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

const IDENTITY = new Matrix4();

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
function prepared(glb: Group, paint: MeshPhysicalMaterial, brakes: MeshStandardMaterial[], caliper: MeshStandardMaterial, tune: Tuning) {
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
    const size = box.getSize(new Vector3());
    wheels.push({ pivot, front: key[0] === 'F', left: key[1] === 'L', baseY: pivot.position.y, radius: size.y / 2, width: size.x });
  }
  const swapped = new Map<Material, Material>();
  const swap = (m: Material): Material => {
    const kind = m.name.split('::')[0];
    if (kind === 'paint') return paint;
    if (kind === 'caliper' || /calip|brembo/i.test(m.name)) return caliper;
    const done = swapped.get(m);
    if (done) return done;
    let next: Material = m;
    if (kind === 'glass') {
      next = new MeshPhysicalMaterial({ color: '#10181d', roughness: 0.03, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.66, envMapIntensity: 1.6, depthWrite: false, side: DoubleSide });
      patch(next, { glass: true });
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
      patch(light, { light: kind === 'tail' ? 'tail' : 'head' });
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
  const bodyUse = new Set<Material>();
  for (const mesh of meshesOf(root)) {
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    if (!rolling.has(mesh)) for (const m of materialsOf(mesh)) bodyUse.add(m);
  }
  // G'ildirak bilan kuzov bitta materialni ulashsa, g'ildirak nusxa oladi (ezilish shaderi unga tegmasin).
  for (const mesh of meshesOf(root)) {
    if (!rolling.has(mesh)) continue;
    const own = (m: Material) => (bodyUse.has(m) ? m.clone() : m);
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
  }
  // Kuzov materiallari har bir model uchun alohida nusxa: ikkita bir xil mashina ezilishni ulashmasin.
  const own2 = new Map<Material, Material>();
  const mine = (m: Material) => {
    if (m === paint || m.userData.patched || (m instanceof MeshPhysicalMaterial && m.transparent) || !bodyUse.has(m)) return m;
    let c = own2.get(m);
    if (!c) {
      c = m.clone();
      c.userData.patched = false;
      own2.set(m, c);
    }
    return c;
  };
  for (const mesh of meshesOf(root)) {
    if (rolling.has(mesh)) continue;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(mine) : mine(mesh.material);
  }
  bodyUse.clear();
  for (const mesh of meshesOf(root)) if (!rolling.has(mesh)) for (const m of materialsOf(mesh)) bodyUse.add(m);
  for (const m of bodyUse) if (!(m instanceof MeshPhysicalMaterial && m.transparent)) patch(m);
  for (const mesh of meshesOf(root)) {
    // Soya faqat tashqi siluetdan: salon va dvigatel soya xaritasida chizilmaydi.
    mesh.castShadow = rolling.has(mesh) || mesh.material === paint;
    mesh.receiveShadow = true;
  }
  customRims(wheels, tune);
  return { root, wheels, rolling };
}

/** Tanlangan disk bo'lsa GLB g'ildiragi yashirilib, o'rniga kod bilan yasalgan g'ildirak qo'yiladi. */
function customRims(wheels: VisualWheel[], tune: Tuning) {
  if (tune.rims === 'stock' && tune.rimSize === 0 && !tune.rimColor && tune.tireWidth === 0) return;
  for (const w of wheels) {
    w.pivot.children.forEach((c) => (c.visible = false));
    const style: RimStyle = tune.rims === 'stock' ? 'y' : tune.rims;
    const wheel = makeWheel(w.radius, (w.width ?? 0.25) + tune.tireWidth / 1000, style, {
      rimR: tune.rimSize > 0 ? Math.min(w.radius * 0.9, tune.rimSize * 0.0127) : undefined,
      color: tune.rimColor || undefined,
      disc: DISC[tune.disc].k,
    });
    wheel.traverse((o) => ((o as Mesh).isMesh && ((o as Mesh).castShadow = true)));
    w.pivot.add(wheel);
  }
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

/**
 * Eshiklarni geometrik ajratadi: eshik hududiga tushgan uchburchaklar alohida meshga ko'chadi
 * (uchlar umumiy, faqat indeks alohida) va vertikal o'q atrofida ochiladi.
 */
function splitDoors(root: Group, spec: VehicleSpec, skip: Set<Object3D>): VisualDoor[] {
  if (spec.kind === 'bike' || spec.doors.length < 2) return [];
  root.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const half = spec.width / 2;
  const zs = spec.doors.map((f) => f * spec.length);
  const yMin = 0.27;
  const yMax = spec.height - 0.07;
  const zone = (x: number, y: number, z: number) => {
    if (y < yMin || y > yMax) return -1;
    const t = Math.min(1, Math.max(0, (y - spec.height * 0.6) / (spec.height * 0.35)));
    if (Math.abs(x) < half * (0.8 - 0.3 * t)) return -1;
    for (let i = 0; i < zs.length - 1; i++) if (z >= zs[i] && z < zs[i + 1]) return i * 2 + (x < 0 ? 0 : 1);
    return -1;
  };

  const doors = new Map<number, Group>();
  const v = new Vector3();
  const m = new Matrix4();
  for (const mesh of meshesOf(root)) {
    if (skip.has(mesh) || !mesh.geometry.attributes.position) continue;
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    let index: ArrayLike<number>;
    if (geo.index) index = geo.index.array;
    else {
      const seq = new Uint32Array(pos.count);
      for (let k = 0; k < seq.length; k++) seq[k] = k;
      index = seq;
    }
    m.multiplyMatrices(inverse, mesh.matrixWorld);
    const flat = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(m);
      const o = k * 3;
      flat[o] = v.x;
      flat[o + 1] = v.y;
      flat[o + 2] = v.z;
    }
    const groups = geo.groups.length ? geo.groups : [{ start: 0, count: index.length, materialIndex: 0 }];
    const keep: number[][] = groups.map(() => []);
    const take = new Map<number, number[][]>();
    groups.forEach((g, gi) => {
      for (let t = g.start; t < g.start + g.count; t += 3) {
        const a = index[t] * 3;
        const b = index[t + 1] * 3;
        const c = index[t + 2] * 3;
        const id = zone((flat[a] + flat[b] + flat[c]) / 3, (flat[a + 1] + flat[b + 1] + flat[c + 1]) / 3, (flat[a + 2] + flat[b + 2] + flat[c + 2]) / 3);
        if (id < 0) keep[gi].push(index[t], index[t + 1], index[t + 2]);
        else {
          if (!take.has(id)) take.set(id, groups.map(() => []));
          take.get(id)![gi].push(index[t], index[t + 1], index[t + 2]);
        }
      }
    });
    if (!take.size) continue;
    const build = (lists: number[][]) => {
      const g = new BufferGeometry();
      for (const [name, attr] of Object.entries(geo.attributes)) g.setAttribute(name, attr);
      // Katta massivni push(...) bilan yoyish call stack'ni to'ldirib yuboradi (yuz minglab indeks) — TypedArray.set ishlatiladi.
      let total = 0;
      for (const l of lists) total += l.length;
      const merged = new Uint32Array(total);
      let offset = 0;
      lists.forEach((l, gi) => {
        g.addGroup(offset, l.length, groups[gi].materialIndex ?? 0);
        merged.set(l, offset);
        offset += l.length;
      });
      g.setIndex(new BufferAttribute(merged, 1));
      return g;
    };
    mesh.geometry = build(keep);
    for (const [id, lists] of take) {
      let pivot = doors.get(id);
      if (!pivot) {
        const side = id % 2 === 0 ? -1 : 1;
        pivot = new Group();
        pivot.position.set(side * half * 0.97, 0, zs[Math.floor(id / 2)]);
        pivot.userData.side = side;
        root.add(pivot);
        pivot.updateMatrixWorld(true);
        doors.set(id, pivot);
      }
      const part = new Mesh(build(lists), mesh.material);
      part.castShadow = mesh.castShadow;
      part.receiveShadow = mesh.receiveShadow;
      part.position.copy(mesh.position);
      part.quaternion.copy(mesh.quaternion);
      part.scale.copy(mesh.scale);
      (mesh.parent ?? root).add(part);
      part.updateMatrixWorld(true);
      pivot.attach(part);
    }
  }
  return [...doors.values()].map((pivot) => ({ pivot, side: pivot.userData.side as number }));
}

/** Katta tekis panellar ezilganda silliq chiqishi uchun to'rni (10 sm gacha) zichlashtiradi. */
function refineBody(root: Group, skip: Set<Object3D>, paint: Material) {
  root.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const rel = new Matrix4();
  const hidden = (o: Object3D | null) => {
    for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return true;
    return false;
  };
  for (const mesh of meshesOf(root)) {
    if (skip.has(mesh) || !mesh.geometry.attributes.position || hidden(mesh)) continue;
    if ((mesh as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh || (mesh as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) continue;
    rel.multiplyMatrices(inverse, mesh.matrixWorld);
    const moved = !rel.elements.every((v, i) => Math.abs(v - IDENTITY.elements[i]) < 1e-5);
    const pa = mesh.geometry.attributes.position as BufferAttribute & { isInterleavedBufferAttribute?: boolean };
    const exact = !pa.isInterleavedBufferAttribute && pa.array instanceof Float32Array;
    // Ezilish shaderi uchlarning kuzov koordinatasida (metrda) turishini talab qiladi.
    if (moved || !exact) {
      mesh.geometry = bakedCached(mesh.geometry, rel);
      mesh.position.set(0, 0, 0);
      mesh.quaternion.identity();
      mesh.scale.set(1, 1, 1);
      if (mesh.parent !== root) root.add(mesh);
      mesh.updateMatrixWorld(true);
    }
    // Faqat tashqi kuzov (bo'yoq) va oynalar zichlashtiriladi: salon va tagi emas.
    if (materialsOf(mesh).some((m) => m === paint || (m instanceof MeshPhysicalMaterial && m.transparent))) mesh.geometry = tessellated(mesh.geometry, 0.12);
  }
}

/** GLB bilan qurish biror sabab bilan yiqilsa, sahifa qorayib qolmasligi uchun kod bilan yasalgan modelga qaytadi. */
export function buildVisual(spec: VehicleSpec, glb: Group | null, tune: Tuning): Visual {
  if (!glb) return createVisual(spec, null, tune);
  try {
    return createVisual(spec, glb, tune);
  } catch (error) {
    console.error('Model qurilmadi, vaqtinchalik model ishlatiladi:', error);
    return createVisual(spec, null, tune);
  }
}

function createVisual(spec: VehicleSpec, glb: Group | null, tune: Tuning): Visual {
  const paint = patch(new MeshPhysicalMaterial({ side: DoubleSide, envMapIntensity: 1.25 }));
  const brake = patch(new MeshStandardMaterial({ color: '#5d0a08', roughness: 0.2, emissive: new Color('#ff1d0f'), emissiveIntensity: 0.35, side: DoubleSide }), { light: 'tail' });
  const caliper = patch(new MeshStandardMaterial({ color: tune.caliper, roughness: 0.35, metalness: 0.5 }));
  const brakes = [brake];
  let root: Group;
  let wheels: VisualWheel[];
  let skip = new Set<Object3D>();
  let deformable = true;
  if (glb?.userData.driftOptimized) {
    const p = prepared(glb, paint, brakes, caliper, tune);
    ({ root, wheels } = p);
    skip = p.rolling;
  } else if (glb) {
    root = fit(glb, spec);
    wheels = findWheels(root, spec);
    applyPaint(root, paint, wheels);
    wheels.forEach((w) => w.pivot.traverse((o) => skip.add(o)));
    deformable = false;
  } else {
    ({ root, wheels } = buildPlaceholder(spec, paint, brake, {
      rims: tune.rims,
      rimSize: tune.rimSize,
      rimColor: tune.rimColor,
      disc: DISC[tune.disc].k,
      tireWidth: tune.tireWidth,
      caliper,
    }));
    wheels.forEach((w) => w.pivot.traverse((o) => skip.add(o)));
  }

  if (deformable) refineBody(root, skip, paint);
  const doors = splitDoors(root, spec, skip);
  const cockpit = buildCockpit(spec, !glb);
  if (cockpit) root.add(cockpit.group);

  const setBrake = (on: boolean) => {
    for (const m of brakes) m.emissiveIntensity = on ? 3.2 : 0.35;
  };
  setBrake(false);

  const swing = spec.style === 'super' ? 1.0 : spec.style === 'coupe' ? 0.95 : 1.08;
  const door = { target: 0, t: 0 };
  const apply = () => {
    const e = door.t * door.t * (3 - 2 * door.t);
    for (const d of doors) d.pivot.rotation.y = d.side * swing * e;
  };

  const u = createDamageUniforms();
  bindDamage(root, u);

  return {
    root,
    wheels,
    doors,
    cockpit,
    deformable,
    u,
    setBrake,
    setCaliper: (color) => caliper.color.set(color),
    setDoors: (open) => (door.target = open ? 1 : 0),
    tick(dt) {
      if (door.t === door.target) return;
      const step = dt * 1.9;
      door.t += Math.max(-step, Math.min(step, door.target - door.t));
      apply();
    },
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
