/** GLB yoki kod bilan yasalgan modelni o'yinga moslaydi: bo'yoq, g'ildiraklar, eshiklar, uzoq ko'rinish, zarba. */
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LinearSRGBColorSpace,
  LOD,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type Material,
} from 'three';
import { ARCH_TRACK } from '../vehicles/setup';
import type { RimId, Tuning, VehicleSpec } from '../vehicles/specs';
import { buildRider } from './bike';
import { buildPlaceholder } from './placeholder';
import { buildCockpit, type Cockpit } from './cockpit';
import { makeCaliper, makeFarWheel, makeRollingWheel, type WheelShape } from './wheel';
import { applyPaint, applyTint, createMaterials, type CarMaterials, type MaterialKind } from './materials';
import { Builder } from './build/mesh';
import { Hull } from './hull';
import { archKit, diffuserKit, frontKit, hoodKit, rearKit, sillKit, spoilerKit, tipsKit } from './kit';
import { assemble, planCab } from './build/assemble';
import { PLANS } from './build/plans';
import { jzx100 } from './build/jzx100';
import { Livery, fontReady, type FactoryLivery } from './livery';
import { baked, bakedCached, tessellated } from './tessellate';
import { bindDamage, createDamageUniforms, patch, setCrushLimits, type DamageUniforms, type PaintUniforms } from './patch';

export interface VisualWheel {
  /** Joyi, balandligi va burilishi */
  pivot: Group;
  /** Qiyaligi (camber) */
  tilt: Group;
  /** Aylanadigan qism (kaliper bunga kirmaydi) */
  spin: Group;
  baseX: number;
  /** Zavod diskining radiusi */
  rimR: number;
  front: boolean;
  left: boolean;
  baseY: number;
  radius: number;
  width: number;
}

export interface VisualDoor {
  pivot: Object3D;
  side: number;
}

/** Tanlangan disk o'lchami, shina kengligi va profili bilan g'ildirak o'lchamlari (metr). */
export function wheelSize(w: Pick<VisualWheel, 'radius' | 'width' | 'rimR'>, t: Tuning) {
  const wall = (w.radius - w.rimR) * (t.profile / 100);
  const rimR = t.rimSize > 0 ? Math.min(w.radius * 0.93, t.rimSize * 0.0127) : w.rimR;
  // Disk kattalashsa shina devori yupqalashadi: tashqi o'lcham o'zgarmaydi, uni faqat "profil" o'zgartiradi
  const radius = Math.max(rimR + 0.022, w.rimR + wall);
  return { rimR, radius, width: Math.max(0.12, w.width + t.rimWidth / 1000) };
}

/** Fizika g'ildiraklarni modeldagi joyida ishlatishi uchun aniqlangan o'lchamlar. */
export function fitSpec(spec: VehicleSpec, visual: Visual, tune: Tuning): VehicleSpec & { raise: number } {
  const front = visual.wheels.filter((w) => w.front);
  const rear = visual.wheels.filter((w) => !w.front);
  if (!front.length || !rear.length) return { ...spec, raise: 0 };
  const mean = (list: VisualWheel[], f: (w: VisualWheel) => number) => list.reduce((s, w) => s + f(w), 0) / list.length;
  const zf = mean(front, (w) => w.pivot.position.z);
  const wheelbase = mean(rear, (w) => w.pivot.position.z) - zf;
  // Model juda boshqacha (buzuq yoki teskari) bo'lsa jadvaldagi o'lcham ishonchliroq
  if (Math.abs(wheelbase - spec.wheelbase) > spec.wheelbase * 0.25) return { ...spec, raise: 0 };
  const track = spec.kind === 'bike' ? 0 : mean(visual.wheels, (w) => Math.abs(w.baseX)) * 2;
  const stock = mean(visual.wheels, (w) => w.radius);
  const wheelRadius = spec.kind === 'bike' ? stock : mean(visual.wheels, (w) => wheelSize(w, tune).radius);
  return { ...spec, axleZ: zf, wheelbase, track, wheelRadius, raise: wheelRadius - stock };
}

export interface Visual {
  root: Group;
  wheels: VisualWheel[];
  doors: VisualDoor[];
  cockpit: Cockpit | null;
  /** Ezilish shaderi ishlaydigan model */
  deformable: boolean;
  /** Shu modelning ezilish/yoriq uniformlari */
  u: DamageUniforms;
  mats: CarMaterials;
  /** Tyuningdan faqat o'zgargan qismini yangilaydi */
  apply: (tune: Tuning) => void;
  setBrake: (on: boolean) => void;
  setDoors: (open: boolean) => void;
  /** Rul burchagi -1..1 (salon ko'rinishi) */
  setSteer: (steer: number) => void;
  /** Eshik animatsiyasi; harakat bo'lsa true */
  tick: (dt: number) => boolean;
  /** Garajda turgan holat: balandlik va g'ildiraklar yerda (o'yinda buni fizika qiladi) */
  settle: (tune: Tuning) => void;
}

/** Shundan uzoqda sodda model chiziladi (metr) */
const FAR_AT = 30;

const WHEEL = /wheel|tyre|tire|(^|[^a-z])rim|koleso|whl/i;
const NOT_WHEEL = /steer|arch|well|house|guard|base|caliper|spare|fender|interior/i;
const PAINT = /car.?paint|paint|body|exterior|carros|kuzov|coat|livery/i;
const NOT_PAINT = /glass|window|light|lamp|chrome|tire|tyre|wheel|interior|seat|black|plastic|rubber|mirror|logo|badge|carbon|grill|leather|brake|caliper|exhaust|engine|under/i;

const IDENTITY = new Matrix4();
const materialsOf = (mesh: Mesh) => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);

function meshesOf(root: Object3D) {
  const list: Mesh[] = [];
  root.traverse((o) => {
    if ((o as Mesh).isMesh && o.visible) list.push(o as Mesh);
  });
  return list;
}

/** Faqat soya xaritasida chiziladigan material: ekranda ko'rinmaydi. */
const shadowOnly = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const shrunk = new WeakMap<BufferGeometry, BufferGeometry>();

/**
 * Soya tashlovchi sodda model: aniq model sirtidan ichkariroqqa siqiladi, aks holda u aniq kuzovning o'ziga
 * tishli soya tashlaydi.
 */
function shadowProxy(source: Object3D, inset: number) {
  const proxy = source.clone(true);
  for (const mesh of meshesOf(proxy)) {
    let g = shrunk.get(mesh.geometry);
    if (!g) {
      g = baked(mesh.geometry, IDENTITY);
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      // Tugunda masshtab bo'lsa (siqilgan GLB) siljish metrda qolishi uchun unga bo'linadi
      const k = inset / Math.max(1e-6, mesh.getWorldScale(new Vector3()).x);
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * k, p.getY(i) - n.getY(i) * k, p.getZ(i) - n.getZ(i) * k);
      shrunk.set(mesh.geometry, g);
    }
    mesh.geometry = g;
    mesh.material = shadowOnly;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
  }
  return proxy;
}

const RIM = { color: new Color('#c9ccd1'), metalness: 0.95, roughness: 0.24 };

/** Modelning umumiy ko'rinishi: qaysi manbadan kelganidan qat'i nazar shu shaklga keltiriladi. */
interface Base {
  near: Group;
  far: Group | null;
  wheels: VisualWheel[];
  /** Zavod g'ildiragi: disk va shina alohida almashtirilishi uchun. body — masshtablanadigan guruhlar */
  stock: Map<VisualWheel, { body: Object3D[]; tires: Object3D[]; caliper: Object3D | null }>;
  /** Diskning teksturali materiallari (rang ko'paytiriladi) */
  rimMats: MeshStandardMaterial[];
  /** Zavod qanoti alohida tugun bo'lsa */
  spoiler: Object3D | null;
  /** Zavod naqshi (poyga chiziqlari va h.k.) */
  livery: FactoryLivery | null;
  /** Kod bilan yasalgan mashinaning zavod diski */
  design: Partial<WheelShape> | null;
  doors: VisualDoor[] | null;
  /** Aylanadigan qismlar: ezilish va eshik ajratishga kirmaydi */
  rolling: Set<Object3D>;
  steering: { pivot: Group; axis: Vector3 } | null;
  /** Zavod diskining rangi (tyuningda rang tanlanmagan bo'lsa) */
  rim: { color: Color; metalness: number; roughness: number };
  tails: MeshStandardMaterial[];
  skins: MeshPhysicalMaterial[];
  deformable: boolean;
}

const wheelNode = (front: boolean, left: boolean, at: Vector3, radius: number, width: number): VisualWheel => {
  const pivot = new Group();
  pivot.position.copy(at);
  const tilt = new Group();
  const spin = new Group();
  tilt.add(spin);
  pivot.add(tilt);
  return { pivot, tilt, spin, front, left, baseX: at.x, baseY: at.y, radius, width, rimR: radius * 0.7 };
};

// ------------------------------------------------------------------ 1) npm run optimize natijasi

interface OptimizedMeta {
  driftOptimized: number;
  wheels: Record<string, { c: [number, number, number]; r: number; w: number }>;
  doorNodes?: boolean;
  steering?: { c: [number, number, number]; axis: [number, number, number]; r: number };
  keyColor?: [number, number, number];
  /** Zavod diskining chiziqli rangi va yaltirashi */
  rim?: { color: [number, number, number]; mr: [number, number] };
}

function optimizedBase(glb: Group, mats: CarMaterials): Base {
  const meta = glb.userData as unknown as OptimizedMeta;
  const source = glb.clone(true);
  source.updateMatrixWorld(true);
  const tails: MeshStandardMaterial[] = [mats.tail, mats.redglass];
  const rimMats: MeshStandardMaterial[] = [];
  const skins: MeshPhysicalMaterial[] = [];
  const swapped = new Map<Material, Material>();
  const swap = (m: Material): Material => {
    const done = swapped.get(m);
    if (done) return done;
    const [kind, name] = m.name.split('::');
    const std = m as MeshStandardMaterial;
    let next: Material;
    if (kind === 'skin' || (kind === 'paint' && std.map)) {
      // Teksturali kuzov: nakleyka va zarba shu materialda ham ishlaydi
      const skin = patch(new MeshPhysicalMaterial({ map: std.map, side: 2, envMapIntensity: 1.1 }), { paint: true });
      if (meta.keyColor) (skin.userData.paint as PaintUniforms).uKey.value.set(...meta.keyColor, 0);
      skins.push(skin);
      next = skin;
    } else if (kind === 'caliper') next = mats.caliper;
    else if (name && std.map) {
      const own = std.clone();
      own.userData = {};
      if (kind === 'tail' || kind === 'redglass') tails.push(own);
      if (kind === 'tail') {
        // Surati teksturada: tormoz bosilganda shu surat yonadi
        own.emissive.set('#ff2a14');
        own.emissiveMap = own.map;
      }
      if (kind === 'tire') own.roughness = Math.max(0.85, own.roughness);
      if (kind === 'rim') rimMats.push(own);
      next = kind === 'rim' || kind === 'tire' || kind === 'disc' ? own : patch(own, kind === 'tail' || kind === 'head' ? { light: kind } : {});
    } else next = mats[(kind || 'plain') as MaterialKind] ?? mats.plain;
    swapped.set(m, next);
    return next;
  };
  for (const mesh of meshesOf(source)) {
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    mesh.receiveShadow = true;
  }

  const near = new Group();
  const far = new Group();
  const wheels: VisualWheel[] = [];
  const stock: Base['stock'] = new Map();
  const rolling = new Set<Object3D>();
  const take = (name: string) => source.getObjectByName(name);
  for (const [key, w] of Object.entries(meta.wheels)) {
    const wheel = wheelNode(key[0] === 'F', key[1] === 'L', new Vector3(...w.c), w.r, w.w);
    wheel.pivot.updateMatrixWorld(true);
    const tires: Object3D[] = [];
    const lod = new LOD();
    const close = new Group();
    const spinNode = take(`wheel_${key}`);
    const hub = take(`hub_${key}`);
    const shift = new Group();
    shift.position.set(-w.c[0], -w.c[1], -w.c[2]);
    if (spinNode) {
      shift.add(spinNode);
      const rims = new Box3();
      for (const mesh of meshesOf(spinNode)) {
        const m = materialsOf(mesh)[0];
        if (m === mats.tire || m.name.startsWith('tire::')) tires.push(mesh);
        else if (m === mats.rim || m.name.startsWith('rim::')) rims.expandByObject(mesh);
      }
      if (!rims.isEmpty()) wheel.rimR = Math.min(w.r * 0.92, rims.getSize(new Vector3()).y / 2);
    }
    close.add(shift);
    lod.addLevel(close, 0);
    const scaled: Object3D[] = spinNode ? [close] : [];
    const farNode = take(`far_wheel_${key}`);
    if (farNode) {
      const away = new Group();
      const s2 = shift.clone(false);
      s2.add(farNode);
      away.add(s2);
      lod.addLevel(away, FAR_AT);
      if (spinNode) scaled.push(away);
      const s3 = shift.clone(false);
      s3.add(shadowProxy(farNode, 0.012));
      wheel.spin.add(s3);
    } else for (const mesh of meshesOf(close)) mesh.castShadow = true;
    wheel.spin.add(lod);
    if (hub) {
      const s4 = shift.clone(false);
      s4.add(hub);
      wheel.tilt.add(s4);
    }
    wheel.pivot.traverse((o) => rolling.add(o));
    stock.set(wheel, { body: scaled, tires, caliper: hub ?? null });
    wheels.push(wheel);
  }

  const body = take('body');
  if (body) near.add(body);
  let doors: VisualDoor[] | null = null;
  if (meta.doorNodes) {
    doors = [];
    for (const key of ['FL', 'FR', 'RL', 'RR']) {
      const node = take(`door_${key}`);
      if (!node) continue;
      const box = new Box3().setFromObject(node);
      const side = key[1] === 'L' ? -1 : 1;
      const pivot = new Group();
      // Oshiq-moshiq eshikning old chetida
      pivot.position.set((side < 0 ? box.min.x : box.max.x) * 0.93, 0, box.min.z + 0.02);
      const shift = new Group();
      shift.position.copy(pivot.position).negate();
      shift.add(node);
      pivot.add(shift);
      near.add(pivot);
      doors.push({ pivot, side });
    }
  }
  let steering: Base['steering'] = null;
  const wheelNodeS = take('steering');
  if (wheelNodeS && meta.steering) {
    const pivot = new Group();
    pivot.position.set(...meta.steering.c);
    const shift = new Group();
    shift.position.copy(pivot.position).negate();
    shift.add(wheelNodeS);
    pivot.add(shift);
    near.add(pivot);
    pivot.traverse((o) => rolling.add(o));
    steering = { pivot, axis: new Vector3(...meta.steering.axis).normalize() };
  }
  const spoiler = take('spoiler') ?? null;
  if (spoiler) near.add(spoiler);
  const farBody = take('far_body');
  if (farBody) far.add(farBody);
  const rim = meta.rim
    ? { color: new Color().setRGB(...meta.rim.color, LinearSRGBColorSpace), metalness: Math.max(0.5, meta.rim.mr[0]), roughness: Math.min(0.5, Math.max(0.12, meta.rim.mr[1])) }
    : RIM;
  return { near, far: farBody ? far : null, wheels, stock, doors, rolling, steering, rim, rimMats, spoiler, livery: null, design: null, tails, skins, deformable: true };
}

// ------------------------------------------------------------------ 2) ishlovsiz GLB (public/models/<id>.glb ga tashlangan)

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
  turn.rotation.y += spec.modelYaw ?? 0;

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
  if (!spec.modelYaw && frontZ > rearZ) turn.rotation.y += Math.PI;

  size = bounds().getSize(new Vector3());
  turn.scale.setScalar(spec.length / Math.max(0.001, size.z));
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
    const key = `${f.center.z < 0}:${spec.kind === 'car' && f.center.x < 0}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }

  return [...groups.entries()].map(([key, parts]) => {
    const box = new Box3();
    parts.forEach((p) => box.expandByObject(p.node));
    box.getSize(size);
    const [front, left] = key.split(':').map((v) => v === 'true');
    const wheel = wheelNode(front, left, box.getCenter(new Vector3()), size.y / 2, size.x);
    root.add(wheel.pivot);
    wheel.pivot.updateMatrixWorld(true);
    parts.forEach((p) => wheel.spin.attach(p.node));
    return wheel;
  });
}

function rawBase(glb: Group, spec: VehicleSpec, mats: CarMaterials): Base {
  const near = fit(glb, spec);
  const wheels = findWheels(near, spec);
  const rolling = new Set<Object3D>();
  wheels.forEach((w) => w.pivot.traverse((o) => rolling.add(o)));
  const meshes = meshesOf(near).filter((m) => !rolling.has(m));
  const usable = (m: Material) => !NOT_PAINT.test(m.name) && !(m.transparent && m.opacity < 0.9);
  const chosen = new Set<Material>();
  for (const mesh of meshes) for (const m of materialsOf(mesh)) if (usable(m) && PAINT.test(m.name)) chosen.add(m);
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
  const swap = (m: Material) => (chosen.has(m) && !(m as MeshStandardMaterial).map ? mats.paint : m);
  for (const mesh of meshesOf(near)) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  }
  return { near, far: null, wheels, stock: new Map(wheels.map((w) => [w, { body: [w.spin.children[0]].filter(Boolean), tires: [], caliper: null }])), doors: null, rolling, steering: null, rim: RIM, rimMats: [], spoiler: null, livery: null, design: null, tails: [mats.tail, mats.redglass], skins: [], deformable: false };
}

// ------------------------------------------------------------------ 3) kod bilan yasalgan model

function builtBase(spec: VehicleSpec, mats: CarMaterials): Base {
  const plan = PLANS[spec.id];
  if (plan) {
    const { near, far, spoiler, doors: made } = assemble(spec, plan, mats);
    const s = plan.shape;
    const wheels: VisualWheel[] = [];
    s.axles.forEach((d, i) => {
      for (const left of [true, false]) {
        const w = wheelNode(i === 0, left, new Vector3(((left ? -1 : 1) * plan.track[i]) / 2, s.radius, d - s.length / 2), s.radius, plan.tire[i]);
        w.rimR = s.radius * (plan.rimScale ?? 0.72);
        wheels.push(w);
      }
    });
    const rolling = new Set<Object3D>();
    wheels.forEach((w) => w.pivot.traverse((o) => rolling.add(o)));
    const doors = made.map(({ group, side }) => {
      const box = new Box3().setFromObject(group);
      const pivot = new Group();
      pivot.position.set((side < 0 ? box.min.x : box.max.x) * 0.95, plan.doorsUp ? box.max.y * 0.8 : 0, box.min.z + 0.02);
      const shift = new Group();
      shift.position.copy(pivot.position).negate();
      shift.add(group);
      pivot.add(shift);
      near.add(pivot);
      pivot.userData.up = plan.doorsUp;
      return { pivot, side };
    });
    if (spoiler) near.add(spoiler);
    const rim = plan.rim ? { color: new Color(plan.rim.color), metalness: plan.rim.metalness ?? 0.9, roughness: plan.rim.roughness ?? 0.25 } : RIM;
    return { near, far, wheels, stock: new Map(), doors, rolling, steering: null, rim, rimMats: [], spoiler, livery: plan.livery ?? null, design: plan.wheel, tails: [mats.tail, mats.redglass], skins: [], deformable: true };
  }
  const { root, wheels: made } = buildPlaceholder(spec, mats.paint, mats.tail, { caliper: mats.caliper });
  const rolling = new Set<Object3D>();
  const wheels = made.map((w) => {
    const wheel = wheelNode(w.front, w.left, w.pivot.position, w.radius, spec.wheelWidth);
    w.pivot.removeFromParent();
    root.add(wheel.pivot);
    if (spec.kind === 'bike') {
      w.pivot.position.set(0, 0, 0);
      wheel.spin.add(w.pivot);
    }
    wheel.pivot.traverse((o) => rolling.add(o));
    return wheel;
  });
  const stock: Base['stock'] = new Map(wheels.map((w) => [w, { body: spec.kind === 'bike' ? [...w.spin.children] : [], tires: [], caliper: null }]));
  return { near: root, far: null, wheels, stock, doors: null, rolling, steering: null, rim: RIM, rimMats: [], spoiler: null, livery: null, design: { style: 'twin', depth: 0.3 }, tails: [mats.tail, mats.redglass], skins: [], deformable: true };
}

// ------------------------------------------------------------------ eshiklar va zarba uchun tayyorlash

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
    const single = !Array.isArray(mesh.material);
    if (single) mesh.geometry.clearGroups();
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
      const geometry = build(lists);
      if (single) geometry.clearGroups();
      const part = new Mesh(geometry, mesh.material);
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

/** Zavod qanotini kuzovdan ajratadi (uchlar umumiy, faqat indeks alohida): boshqa spoyler tanlansa yashiriladi. */
function splitWing(root: Object3D, [zMin, yMin]: [number, number], skip: Set<Object3D>) {
  const parts: Mesh[] = [];
  root.updateMatrixWorld(true);
  const rel = new Matrix4();
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const v = new Vector3();
  for (const mesh of meshesOf(root)) {
    const index = mesh.geometry.index;
    if (skip.has(mesh) || !index || Array.isArray(mesh.material)) continue;
    rel.multiplyMatrices(inverse, mesh.matrixWorld);
    const p = mesh.geometry.attributes.position;
    const inside = new Uint8Array(p.count), behind = new Uint8Array(p.count);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(rel);
      // 1 — qanot hududida, 4 — aniq kuzovdan baland; 0 — boshqa joyda
      inside[i] = v.z <= zMin ? 0 : v.y > yMin + 0.05 ? 4 : v.y > yMin ? 1 : 0;
      behind[i] = v.z > zMin ? 1 : 0;
    }
    const keep = new Uint32Array(index.count), take = new Uint32Array(index.count);
    let a = 0, b = 0;
    for (let i = 0; i < index.count; i += 3) {
      const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (behind[t[0]] && behind[t[1]] && behind[t[2]] && (inside[t[0]] + inside[t[1]] + inside[t[2]] >= 4 || (inside[t[0]] && inside[t[1]] && inside[t[2]]))) for (const q of t) take[b++] = q;
      else for (const q of t) keep[a++] = q;
    }
    if (!b) continue;
    const with_ = (list: Uint32Array) => {
      const g = new BufferGeometry();
      for (const [name, attr] of Object.entries(mesh.geometry.attributes)) g.setAttribute(name, attr);
      g.setIndex(new BufferAttribute(list, 1));
      return g;
    };
    const part = new Mesh(with_(take.slice(0, b)), mesh.material);
    part.castShadow = mesh.castShadow;
    part.receiveShadow = mesh.receiveShadow;
    part.position.copy(mesh.position);
    part.quaternion.copy(mesh.quaternion);
    part.scale.copy(mesh.scale);
    mesh.geometry = with_(keep.slice(0, a));
    mesh.parent!.add(part);
    parts.push(part);
  }
  return parts;
}

/**
 * Ezilish shaderi uchlarning kuzov koordinatasida (metrda) turishini talab qiladi: siqilgan (Int16) va siljitilgan
 * qismlar shu koordinataga o'tkaziladi. Katta tekis panellar silliq ezilishi uchun to'ri zichlashtiriladi.
 */
function refineBody(root: Group, skip: Set<Object3D>, dense: (m: Material) => boolean) {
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
    if (moved || !exact) {
      mesh.geometry = bakedCached(mesh.geometry, rel);
      mesh.position.set(0, 0, 0);
      mesh.quaternion.identity();
      mesh.scale.set(1, 1, 1);
      if (mesh.parent !== root) root.add(mesh);
      mesh.updateMatrixWorld(true);
    }
    // Faqat tashqi kuzov (bo'yoq) va oynalar zichlashtiriladi: salon va tagi emas.
    if (materialsOf(mesh).some(dense)) mesh.geometry = tessellated(mesh.geometry, 0.13);
  }
}

// ------------------------------------------------------------------ yig'ish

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
  const mats = createMaterials();
  const optimized = ((glb?.userData.driftOptimized as number | undefined) ?? 0) >= 2;
  const base = glb && optimized ? optimizedBase(glb, mats) : glb ? rawBase(glb, spec, mats) : builtBase(spec, mats);
  const { near, far, wheels, rolling } = base;
  const plan = glb ? undefined : PLANS[spec.id];

  const root = new Group();
  const lod = new LOD();
  root.add(lod);
  near.traverse((o) => (o.matrixAutoUpdate = true));
  const dense = (m: Material) => m === mats.paint || base.skins.includes(m as MeshPhysicalMaterial) || m === mats.glass;
  if (base.deformable) {
    if (base.doors) {
      // Alohida eshik tugunlari: geometriya kuzov koordinatasida qoladi, faqat zichlashtiriladi
      const doorMeshes = new Set<Object3D>(rolling);
      base.doors.forEach((d) => d.pivot.traverse((o) => doorMeshes.add(o)));
      refineBody(near, doorMeshes, dense);
      for (const d of base.doors) {
        const shift = d.pivot.children[0] as Group;
        const at = d.pivot.position.clone();
        d.pivot.position.set(0, 0, 0);
        shift.position.set(0, 0, 0);
        near.remove(d.pivot);
        refineBody(shift, new Set(), dense);
        d.pivot.position.copy(at);
        shift.position.copy(at).negate();
        near.add(d.pivot);
      }
    } else refineBody(near, rolling, dense);
  }
  const wingParts: Object3D[] = base.spoiler ? [base.spoiler] : [];
  if (Array.isArray(spec.wing) && glb && optimized) {
    wingParts.push(...splitWing(near, spec.wing, rolling));
    if (far) wingParts.push(...splitWing(far, spec.wing, new Set()));
  }
  const doors = base.doors ?? splitDoors(near, spec, rolling);
  lod.addLevel(near, 0);
  if (far) {
    refineBody(far, new Set(), () => false);
    lod.addLevel(far, FAR_AT);
  }
  // Soya faqat tashqi sirtdan (bo'yoq va oyna): salon va mayda detallar soya xaritasida chizilmaydi
  const solid = (m: Material) => m === mats.paint || m === mats.glass || base.skins.includes(m as MeshPhysicalMaterial);
  for (const mesh of meshesOf(near)) if (!rolling.has(mesh)) mesh.castShadow = materialsOf(mesh).some(solid);
  for (const w of wheels) root.add(w.pivot);

  if (spec.kind === 'bike' && glb) {
    const rider = new Group();
    buildRider(rider, mats.paint);
    near.add(rider);
    for (const mesh of meshesOf(rider)) mesh.castShadow = true;
  }
  // Skaner modelning salonini kod bilan yasalgani almashtiradi (faqat salon kamerasida)
  const hollow = glb && spec.id === 'mark2' ? jzx100 : null;
  const cabin = plan ?? hollow;
  // Bu modellarning salonida rul va asboblar yo'q
  const noWheel = !!glb && (spec.id === 'm5' || spec.id === 'lambo');
  const cockpit = buildCockpit(cabin && !spec.cab ? { ...spec, cab: planCab(cabin) } : spec, !glb || !!hollow || noWheel, !cabin);
  if (cockpit && noWheel) {
    cockpit.group.visible = false;
    cockpit.setInside = (on) => void (cockpit.group.visible = on);
  }
  if (cockpit) (hollow ? root : near).add(cockpit.group);
  if (cockpit && hollow) {
    let made: Group | null = null;
    cockpit.group.visible = false;
    cockpit.setInside = (on) => {
      if (!made && on) {
        const b = assemble(spec, hollow, mats);
        made = new Group();
        made.add(b.near, ...b.doors.map((d) => d.group));
        for (const m of meshesOf(made)) m.castShadow = false;
        root.add(made);
        bindDamage(made, u, Object.values(mats));
      }
      if (made) made.visible = on;
      cockpit.group.visible = on;
      lod.visible = !on;
    };
  }

  const u = createDamageUniforms();
  bindDamage(root, u, Object.values(mats));
  const axle = (front: boolean) => {
    const list = wheels.filter((w) => w.front === front);
    return list.length ? list.reduce((s, w) => s + w.pivot.position.z, 0) / list.length : ((front ? -1 : 1) * spec.wheelbase) / 2;
  };
  setCrushLimits(u, { front: -spec.length / 2, rear: spec.length / 2, width: spec.width, height: spec.height, axleF: axle(true), axleR: axle(false), radius: spec.wheelRadius });

  const swing = spec.style === 'super' ? 1.0 : spec.style === 'coupe' ? 0.95 : 1.08;
  const door = { target: 0, t: 0 };
  const openDoors = () => {
    const e = door.t * door.t * (3 - 2 * door.t);
    for (const d of doors) {
      if (d.pivot.userData.up) d.pivot.rotation.set(0.95 * e, d.side * 0.25 * e, d.side * 0.35 * e);
      else d.pivot.rotation.y = d.side * swing * e;
    }
  };

  // Nakleyka qatlami faqat kerak bo'lganda yaratiladi
  const coats = [mats.paint, ...base.skins].map((m) => m.userData.paint as PaintUniforms);
  for (const c of coats) c.uBox.value.set(spec.length / 2, spec.width / 2, spec.height, 0);
  let livery: Livery | null = null;
  const dress = (t: Tuning) => {
    const need = t.decals.length > 0 || !!base.livery;
    if (need && !livery) {
      livery = new Livery(spec, base.livery);
      const now = livery;
      void fontReady.then(() => now.set(last?.decals ?? t.decals));
    }
    for (const c of coats) {
      c.uLiveryOn.value = need ? 1 : 0;
      if (livery) c.uLivery.value = livery.texture;
    }
    livery?.set(t.decals);
  };

  // Tyuning qismlari: kuzov konturi faqat birinchi marta kerak bo'lganda o'lchanadi
  let hull: Hull | null = null;
  const body = () => (hull ??= new Hull(near, new Set([...rolling, ...(cockpit ? [cockpit.group, ...meshesOf(cockpit.group)] : []), ...wingParts.flatMap((o) => meshesOf(o))]), { length: spec.length, width: spec.width, height: spec.height, axleF: axle(true), axleR: axle(false), radius: wheels[0]?.radius ?? spec.wheelRadius }));
  const kits = new Map<string, Group>();
  const kit = (key: string, on: boolean, make: (b: Builder, h: Hull) => void) => {
    const old = kits.get(key);
    if (old) {
      old.removeFromParent();
      for (const m of meshesOf(old)) m.geometry.dispose();
      kits.delete(key);
    }
    if (!on || spec.kind === 'bike') return;
    const b = new Builder();
    make(b, body());
    const g = b.build(mats as unknown as Record<string, Material>);
    g.traverse((o) => (o.userData.kit = true));
    root.add(g);
    kits.set(key, g);
  };
  const fitKits = (t: Tuning) => {
    for (const [key, make] of [['front', frontKit], ['rear', rearKit], ['sills', sillKit], ['hood', hoodKit], ['arches', archKit], ['diffuser', diffuserKit]] as const) {
      if (changed(t, key)) kit(key, t[key] !== 'stock', (b, h) => make(b, h, t[key]));
    }
    if (changed(t, 'spoiler')) kit('spoiler', t.spoiler !== 'stock' && t.spoiler !== 'none', (b, h) => spoilerKit(b, h, t.spoiler));
    if (changed(t, 'tips')) kit('tips', t.tips !== 'stock', (b, h) => tipsKit(b, h, t.tips));
    if (changed(t, 'arches') && spec.kind === 'car') u.uFlare.value.set(t.arches === 'a' ? 0.05 : 0, t.arches === 'a' ? 0.055 : 0, spec.width / 2, 0);
    if (changed(t, 'hood') && spec.kind === 'car') {
      const zone = t.hood === 'c' ? body().hood() : null;
      for (const c of coats) c.uHood.value.set(zone?.start ?? 0, zone?.end ?? 0, zone?.half ?? 0, zone ? 1 : 0);
    }
  };

  let last: Tuning | null = null;
  const changed = (tuneNow: Tuning, ...keys: (keyof Tuning)[]) => !last || keys.some((k) => last![k] !== tuneNow[k]);

  const visual: Visual = {
    root,
    wheels,
    doors,
    cockpit,
    deformable: base.deformable,
    u,
    mats,
    apply(t) {
      if (changed(t, 'color', 'paint')) {
        applyPaint(mats.paint, t.color, t.paint);
        for (const skin of base.skins) {
          const factory = t.color === spec.color;
          applyPaint(skin, '#ffffff', t.paint);
          const p = skin.userData.paint as PaintUniforms;
          p.uKey.value.w = factory ? 0 : 1;
          p.uKeyTo.value.set(t.color);
        }
      }
      if (changed(t, 'color2')) (mats.paint.userData.paint as PaintUniforms).uShift.value.set(t.color2);
      if (changed(t, 'tint')) applyTint(mats.glass, t.tint);
      if (changed(t, 'headColor')) {
        mats.head.emissive.set(t.headColor);
        mats.head.color.set('#ffffff').lerp(mats.head.emissive, t.headColor === '#f1f5ff' ? 0.35 : 0.92);
        mats.head.emissiveIntensity = t.headColor === '#f1f5ff' ? 0.9 : 1.5;
      }
      if (changed(t, 'caliper')) mats.caliper.color.set(t.caliper);
      if (changed(t, 'rimColor')) {
        if (t.rimColor) mats.rim.color.set(t.rimColor);
        else mats.rim.color.copy(base.rim.color);
        mats.rim.metalness = t.rimColor ? 0.85 : base.rim.metalness;
        mats.rim.roughness = t.rimColor ? 0.26 : base.rim.roughness;
        for (const m of base.rimMats) m.color.set(t.rimColor || '#ffffff');
      }
      if (changed(t, 'rims', 'rimSize', 'rimWidth', 'rimDepth', 'tires', 'profile', 'tireText', 'tireTextColor', 'arches', 'camber')) fitWheels(t);
      if (changed(t, 'decals')) dress(t);
      fitKits(t);
      if (changed(t, 'spoiler')) for (const o of wingParts) o.visible = t.spoiler === 'stock';
      last = t;
    },
    setBrake(on) {
      for (const m of base.tails) m.emissiveIntensity = on ? (m === mats.redglass ? 1.6 : 3.2) : m === mats.redglass ? 0.12 : 0.35;
    },
    setDoors: (open) => (door.target = open ? 1 : 0),
    setSteer(steer) {
      if (base.steering) base.steering.pivot.quaternion.setFromAxisAngle(base.steering.axis, -steer * 2.2);
    },
    tick(dt) {
      if (door.t === door.target) return false;
      const step = dt * 1.9;
      door.t += Math.max(-step, Math.min(step, door.target - door.t));
      openDoors();
      return true;
    },
    settle(t) {
      let raise = 0;
      for (const w of wheels) raise += (wheelSize(w, t).radius - w.radius) / wheels.length;
      const ride = t.rideHeight / 100 + (spec.kind === 'bike' ? 0 : raise);
      root.position.y = ride;
      for (const w of wheels) w.pivot.position.y = (spec.kind === 'bike' ? w.radius : wheelSize(w, t).radius) - ride;
    },
  };

  const custom = new Map<VisualWheel, Object3D[]>();
  /**
   * Disk va shina. Zavod diski (GLB) qolsa: o'lchami masshtablanadi, shinasi esa kerak bo'lsa yangisiga almashadi.
   * Boshqa disk tanlansa yoki modelda alohida disk bo'lmasa — wheel.ts yasaydi.
   */
  function fitWheels(t: Tuning) {
    for (const w of wheels) {
      const { rimR, width, radius } = wheelSize(w, t);
      const side = w.left ? -1 : 1;
      if (spec.kind === 'car') {
        w.pivot.position.x = w.baseX + side * (ARCH_TRACK[t.arches] / 2);
        w.tilt.rotation.z = (-side * t.camber * Math.PI) / 180;
      }
      for (const old of custom.get(w) ?? []) old.removeFromParent();
      custom.delete(w);
      const own = base.stock.get(w) ?? { body: [], tires: [], caliper: null };
      const factoryRim = t.rims === 'stock' && own.body.length > 0;
      for (const o of own.body) {
        o.visible = factoryRim;
        o.scale.set(width / w.width, rimR / w.rimR, rimR / w.rimR);
      }
      if (spec.kind === 'bike') {
        for (const o of own.body) o.scale.setScalar(1);
        continue;
      }
      const sameTire = factoryRim && t.tires === 'normal' && t.profile === 100 && t.rimSize === 0 && t.rimWidth === 0 && !t.tireText;
      for (const o of own.tires) o.visible = sameTire;
      if (sameTire) continue;
      const design = base.design ?? { style: 'five' as const, depth: 0.4 };
      const shape: WheelShape = {
        radius,
        width,
        rimR,
        depth: t.rims === 'stock' && t.rimDepth === 0.5 ? (design.depth ?? 0.4) : t.rimDepth,
        style: t.rims === 'stock' ? ((design.style ?? 'five') as Exclude<RimId, 'stock'>) : t.rims,
        centerLock: design.centerLock,
        tire: t.tires,
        text: t.tireText || (t.rims === 'stock' ? (design.text ?? '') : ''),
        textColor: t.tireText ? t.tireTextColor : (design.textColor ?? t.tireTextColor),
        side,
        tireOnly: factoryRim,
      };
      const lod = new LOD();
      lod.addLevel(makeRollingWheel(shape, mats), 0);
      if (!factoryRim) lod.addLevel(makeFarWheel(radius, width, rimR, mats), FAR_AT);
      w.spin.add(lod);
      const made: Object3D[] = [lod];
      if (!factoryRim && !own.caliper) {
        const caliper = makeCaliper(shape, w.front, mats.caliper);
        w.tilt.add(caliper);
        made.push(caliper);
      }
      custom.set(w, made);
    }
  }

  visual.setBrake(false);
  visual.apply(tune);
  return visual;
}
