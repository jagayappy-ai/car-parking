/**
 * npm run optimize
 * public/models/*.glb (yangi qo'shilganlar) original/ ga ko'chiriladi va o'yin uchun tayyorlanadi:
 * real o'lcham, oldi -Z, yerda; g'ildiraklar alohida (wheel_FL...); materiallar belgilanadi;
 * ~300k uchburchak, 2048px WebP, meshopt.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, meshopt, prune, simplifyPrimitive, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const DIR = 'public/models';
const ORIGINAL = `${DIR}/original`;
const BUDGET = 300_000;
const LENGTHS = { bmw_m5_e60: 4.86, bmw_m5_f10: 4.98, ferrari: 4.61, lamborghini: 4.46, nexia: 4.48, cobalt: 4.48, s1000rr: 2.07, bmw_m3_e92: 4.58, toyota_mark2: 4.735, toyota_chaser: 4.69, nissan_280sx: 4.52 };
const WHEEL = /pneu|tyre|tire|wheel|roue|jante|(^|[^a-z])rim/i;
const NOT_WHEEL = /steer|volant|brembo|calip|arch|spare/i;

const slug = (name) => {
  const n = name.toLowerCase();
  const known = [['e92', 'bmw_m3_e92'], ['m3', 'bmw_m3_e92'], ['mark', 'toyota_mark2'], ['chaser', 'toyota_chaser'], ['280sx', 'nissan_280sx'], ['180sx', 'nissan_280sx'], ['s13', 'nissan_280sx'], ['silvia', 'nissan_280sx'], ['f10', 'bmw_m5_f10'], ['e60', 'bmw_m5_e60'], ['m5', 'bmw_m5_e60'], ['ferrari', 'ferrari'], ['lambo', 'lamborghini'], ['huracan', 'lamborghini'], ['nexia', 'nexia'], ['cobalt', 'cobalt'], ['s1000', 's1000rr']];
  return known.find(([k]) => n.includes(k))?.[1] ?? n.replace(/\.glb$/, '').trim().replace(/\W+/g, '_');
};

const isOptimized = (file) => {
  const b = readFileSync(file);
  return b.subarray(20, 20 + b.readUInt32LE(12)).includes('"driftOptimized"');
};

mkdirSync(ORIGINAL, { recursive: true });
const added = new Set();
for (const f of readdirSync(DIR)) {
  if (!f.toLowerCase().endsWith('.glb') || isOptimized(`${DIR}/${f}`)) continue;
  const name = `${slug(f)}.glb`;
  // Oldingi asl fayl ustidan yozilmaydi.
  if (existsSync(`${ORIGINAL}/${name}`)) renameSync(`${ORIGINAL}/${name}`, `${ORIGINAL}/${name}.${Date.now()}.old`);
  renameSync(`${DIR}/${f}`, `${ORIGINAL}/${name}`);
  added.add(name);
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
  'draco3d.decoder': await draco3d.createDecoderModule(),
});

/** Barcha primitivlarni dunyo koordinatasiga o'tkazib, ro'yxat qiladi. */
function bake(doc) {
  const parts = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || /shadow|ground|floor|backdrop/i.test(node.getName())) continue;
    const m = node.getWorldMatrix();
    const flip = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
    // Normal matritsasi: 3x3 kofaktorlar
    const c = [
      m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8],
      m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9],
      m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4],
    ];
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const P = prim.getAttribute('POSITION');
      const N = prim.getAttribute('NORMAL');
      const T = prim.getAttribute('TEXCOORD_0');
      const count = P.getCount();
      const pos = new Float32Array(count * 3);
      const nor = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const v = [];
      for (let i = 0; i < count; i++) {
        P.getElement(i, v);
        for (let k = 0; k < 3; k++) pos[i * 3 + k] = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k];
        if (N) {
          N.getElement(i, v);
          const x = c[0] * v[0] + c[1] * v[1] + c[2] * v[2];
          const y = c[3] * v[0] + c[4] * v[1] + c[5] * v[2];
          const z = c[6] * v[0] + c[7] * v[1] + c[8] * v[2];
          const l = (Math.hypot(x, y, z) || 1) * (flip ? -1 : 1);
          nor.set([x / l, y / l, z / l], i * 3);
        } else nor[i * 3 + 1] = 1;
        if (T) {
          T.getElement(i, v);
          uv.set([v[0], v[1]], i * 2);
        }
      }
      const I = prim.getIndices();
      const index = I ? Uint32Array.from(I.getArray()) : Uint32Array.from({ length: count }, (_, i) => i);
      if (flip) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
      // Uchburchak aylanishi normalga teskari bo'lsa sirt "xromdek" ko'rinadi — to'g'rilanadi.
      if (N) {
        for (let i = 0; i < index.length; i += 3) {
          const [p, q, r] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
          const ux = pos[q] - pos[p], uy = pos[q + 1] - pos[p + 1], uz = pos[q + 2] - pos[p + 2];
          const vx = pos[r] - pos[p], vy = pos[r + 1] - pos[p + 1], vz = pos[r + 2] - pos[p + 2];
          const dot = (uy * vz - uz * vy) * (nor[p] + nor[q] + nor[r]) + (uz * vx - ux * vz) * (nor[p + 1] + nor[q + 1] + nor[r + 1]) + (ux * vy - uy * vx) * (nor[p + 2] + nor[q + 2] + nor[r + 2]);
          if (dot < 0) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
        }
      }
      prim.getMaterial()?.setDoubleSided(true);
      parts.push({ name: node.getName(), material: prim.getMaterial(), pos, nor, uv, index });
    }
  }
  return parts;
}

function bounds(parts) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (const i of p.index) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], p.pos[i * 3 + k]);
    max[k] = Math.max(max[k], p.pos[i * 3 + k]);
  }
  return { min, max, size: max.map((v, k) => v - min[k]), center: max.map((v, k) => (v + min[k]) / 2) };
}

const turn = (parts, angle) => {
  const cos = Math.round(Math.cos(angle));
  const sin = Math.round(Math.sin(angle));
  for (const p of parts) for (const a of [p.pos, p.nor]) for (let i = 0; i < a.length; i += 3) {
    const x = a[i];
    const z = a[i + 2];
    a[i] = x * cos + z * sin;
    a[i + 2] = -x * sin + z * cos;
  }
};

/** Oldi -Z, uzunligi real, markazda va yerda. */
function normalize(parts, length) {
  let b = bounds(parts);
  if (b.size[0] > b.size[2]) turn(parts, Math.PI / 2);
  b = bounds(parts);
  const along = (re) => {
    const list = parts.filter((p) => re.test(p.material?.getName() ?? ''));
    return list.length ? (bounds(list).center[2] - b.center[2]) / b.size[2] : 0;
  };
  const tail = along(/rouge|red_?glass|tail|stop_?light|rear_?light/i);
  const mirror = along(/retro|mirror|miroir/i);
  if (tail < -0.15 || (Math.abs(tail) <= 0.15 && mirror > 0.05)) turn(parts, Math.PI);
  b = bounds(parts);
  const s = length / b.size[2];
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) {
    p.pos[i] = (p.pos[i] - b.center[0]) * s;
    p.pos[i + 1] = (p.pos[i + 1] - b.min[1]) * s;
    p.pos[i + 2] = (p.pos[i + 2] - b.center[2]) * s;
  }
}

/** Faqat ishlatilgan nuqtalarni qoldirib, berilgan uchburchaklardan bo'lak yasaydi. */
function extract(part, triangles) {
  const map = new Map();
  const index = [];
  for (const t of triangles) for (let k = 0; k < 3; k++) {
    const v = part.index[t * 3 + k];
    if (!map.has(v)) map.set(v, map.size);
    index.push(map.get(v));
  }
  const take = (a, n) => {
    const out = new Float32Array(map.size * n);
    for (const [from, to] of map) for (let k = 0; k < n; k++) out[to * n + k] = a[from * n + k];
    return out;
  };
  return { ...part, pos: take(part.pos, 3), nor: take(part.nor, 3), uv: take(part.uv, 2), index: Uint32Array.from(index) };
}

function splitWheels(parts, bike) {
  const groups = { body: [] };
  for (const part of parts) {
    const label = `${part.name} ${part.material?.getName() ?? ''}`;
    if (!WHEEL.test(label) || NOT_WHEEL.test(label)) {
      groups.body.push(part);
      continue;
    }
    const by = {};
    for (let t = 0; t < part.index.length / 3; t++) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) {
        const v = part.index[t * 3 + k] * 3;
        x += part.pos[v] / 3;
        y += part.pos[v + 1] / 3;
        z += part.pos[v + 2] / 3;
      }
      const spare = y > 1 || (!bike && Math.abs(x) < 0.35);
      const key = spare ? 'body' : `wheel_${z < 0 ? 'F' : 'R'}${bike || x < 0 ? 'L' : 'R'}`;
      (by[key] ??= []).push(t);
    }
    for (const [key, tris] of Object.entries(by)) (groups[key] ??= []).push(extract(part, tris));
  }
  return groups;
}

/** Rang va chiroqlar uchun materiallarga old qo'shimcha qo'yadi. */
function tag(doc, parts) {
  const length = bounds(parts).size[2];
  for (const material of doc.getRoot().listMaterials()) {
    const name = material.getName();
    const list = parts.filter((p) => p.material === material);
    if (!list.length || /^\w+::/.test(name)) continue;
    let kind = '';
    if (/rouge|red_?glass|tail_?light|stop_?light/i.test(name)) kind = 'tail';
    else if (/verre|glass|window|windshield|vitre/i.test(name)) kind = 'glass';
    else if (/lumiere_?blanc|head_?light|drl/i.test(name) || (/^material(\.\d+)?$/i.test(name) && bounds(list).max[2] < -0.3 * length)) kind = 'head';
    else if (/carosserie|paint|body|kuzov|coat/i.test(name)) kind = 'paint';
    if (kind) material.setName(`${kind}::${name}`);
  }
}

function rebuild(doc, groups) {
  const root = doc.getRoot();
  root.listNodes().forEach((n) => n.dispose());
  root.listMeshes().forEach((m) => m.dispose());
  root.listAnimations().forEach((a) => a.dispose());
  root.listScenes().forEach((s) => s.dispose());
  const buffer = root.listBuffers()[0] ?? doc.createBuffer();
  const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const scene = doc.createScene('scene').setExtras({ driftOptimized: true });
  root.setDefaultScene(scene);
  for (const [key, list] of Object.entries(groups)) {
    if (!list.length) continue;
    const mesh = doc.createMesh(key);
    for (const material of new Set(list.map((p) => p.material))) {
      const same = list.filter((p) => p.material === material);
      const verts = same.reduce((n, p) => n + p.pos.length / 3, 0);
      const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), uv = new Float32Array(verts * 2);
      const index = new Uint32Array(same.reduce((n, p) => n + p.index.length, 0));
      let v = 0, i = 0;
      for (const p of same) {
        pos.set(p.pos, v * 3);
        nor.set(p.nor, v * 3);
        uv.set(p.uv, v * 2);
        for (const x of p.index) index[i++] = x + v;
        v += p.pos.length / 3;
      }
      mesh.addPrimitive(doc.createPrimitive().setMaterial(material).setIndices(acc('SCALAR', index)).setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', nor)).setAttribute('TEXCOORD_0', acc('VEC2', uv)));
    }
    scene.addChild(doc.createNode(key).addChild(doc.createNode(`${key}_mesh`).setMesh(mesh)));
  }
}

const triangles = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);

/** Ko'rinadigan qismlar (kuzov, oyna, g'ildirak) saqlanadi, ichki detallar kuchliroq soddalashtiriladi. */
function reduce(doc) {
  if (triangles(doc) <= BUDGET * 1.05) return;
  const items = doc.getRoot().listMeshes().flatMap((mesh) =>
    mesh.listPrimitives().map((prim) => {
      const name = prim.getMaterial()?.getName() ?? '';
      const cap = mesh.getName().startsWith('wheel_') ? 12_000 : name.startsWith('paint::') ? 95_000 : /^noir/i.test(name) ? 45_000 : /^(glass|tail)::|feux|retro|miroir|mirror/.test(name) ? 12_000 : 0;
      return { prim, cap, tris: prim.getIndices().getCount() / 3 };
    }),
  );
  const kept = items.reduce((n, i) => n + Math.min(i.tris, i.cap), 0);
  const rest = items.reduce((n, i) => n + (i.cap ? 0 : i.tris), 0);
  const ratio = Math.min(1, Math.max(0.01, (BUDGET - kept) / rest));
  for (const { prim, cap, tris } of items) {
    const goal = cap ? Math.min(1, cap / tris) : ratio;
    if (goal >= 1) continue;
    simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: goal, error: cap ? 0.006 : 0.08, lockBorder: false });
    if (!cap) pruneDetails(doc, prim, Math.round(tris * goal) * 3);
  }
}

/** Alohida mayda bo'laklardan iborat ichki detallar: eng kichiklari olib tashlanadi. */
function pruneDetails(doc, prim, target) {
  const accessor = prim.getIndices();
  if (accessor.getCount() <= target * 1.3) return;
  const P = prim.getAttribute('POSITION');
  const positions = new Float32Array(P.getCount() * 3);
  const v = [];
  for (let i = 0; i < P.getCount(); i++) positions.set(P.getElement(i, v), i * 3);
  const [index] = MeshoptSimplifier.simplify(Uint32Array.from(accessor.getArray()), positions, 3, target - (target % 3), 0.35, ['Prune']);
  if (!index.length) return prim.dispose();
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(index).setBuffer(accessor.getBuffer()));
  compactPrimitive(prim);
}

for (const f of readdirSync(ORIGINAL)) {
  if (!f.endsWith('.glb')) continue;
  const name = f.slice(0, -4);
  const source = `${ORIGINAL}/${f}`;
  const target = `${DIR}/${f}`;
  if (!added.has(f) && existsSync(target) && statSync(target).mtimeMs > statSync(source).mtimeMs && !process.argv.includes('--force')) continue;
  console.log('optimallashtirilmoqda:', f);
  const doc = await io.read(source);
  const parts = bake(doc);
  normalize(parts, LENGTHS[name] ?? 4.5);
  tag(doc, parts);
  rebuild(doc, splitWheels(parts, name === 's1000rr'));
  doc.getRoot().listExtensionsUsed().filter((e) => /draco|meshopt|quantization/.test(e.extensionName)).forEach((e) => e.dispose());
  await doc.transform(prune({ keepExtras: true }), weld());
  reduce(doc);
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048] }), prune({ keepExtras: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(target, doc);
  console.log(`  ${triangles(doc)} uchburchak, ${(statSync(target).size / 1e6).toFixed(1)} MB`);
}
