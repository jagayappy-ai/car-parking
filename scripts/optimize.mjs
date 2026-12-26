/**
 * npm run optimize            — public/models/ ga yangi tashlangan GLB fayllarni o'yinga tayyorlaydi
 * npm run optimize -- m5 cobalt   — faqat shu mashinalarni qaytadan tayyorlaydi
 * npm run optimize -- --force     — hammasini qaytadan
 *
 * Asl fayl public/models/original/ da saqlanadi, natija public/models/<id>.glb (mashina id'si bilan).
 *
 * Nima qilinadi:
 *  1. Real o'lcham, oldi -Z, g'ildiraklar yerda (models.config.mjs jadvali bo'yicha).
 *  2. G'ildiraklar alohida tugun: wheel_FL... aylanadi, hub_FL... (kaliper) faqat buriladi, door_FL... eshik.
 *  3. Materiallar turlarga ajraladi ("paint::", "glass::", "head::"...), oddiy ranglar bitta materialga yig'iladi.
 *  4. Model 60 dan ortiq tomondan "ko'rib chiqiladi": hech qayerdan ko'rinmaydigan qism (dvigatel ichi) tashlanadi,
 *     ko'rinadigan mayda detallar (panjara, fara ichi, emblema) esa xatolik chegarasi bilan soddalashtiriladi va yo'qolmaydi.
 *  5. Uzoq ko'rinish (far_*) qo'shiladi, teksturalar WebP, geometriya Meshopt bilan siqiladi.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import { BUDGET, CARS, FAR_BUDGET } from './models.config.mjs';
import { visibility } from './visibility.mjs';
import { cutSoup } from '../src/model/build/cut.ts';

const DIR = 'public/models';
const ORIGINAL = `${DIR}/original`;
const CORNERS = ['FL', 'FR', 'RL', 'RR'];

// ---------------------------------------------------------------- yordamchi

const isOptimized = (file) => {
  const b = readFileSync(file);
  return b.subarray(20, 20 + b.readUInt32LE(12)).includes('"driftOptimized"');
};

const det3 = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);

const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};

const cofactor = (m) => [
  m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8],
  m[2] * m[9] - m[1] * m[10], m[0] * m[10] - m[2] * m[8], m[1] * m[8] - m[0] * m[9],
  m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4],
];

// ---------------------------------------------------------------- 1) dunyo koordinatasi

/** Har bir primitivni dunyo koordinatasiga o'tkazadi (skelet bo'lsa boshlang'ich holati bilan). */
function bake(doc) {
  const parts = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const skin = node.getSkin();
    let palette;
    if (skin) {
      const inv = skin.getInverseBindMatrices();
      const tmp = [];
      palette = skin.listJoints().map((j, i) => mul(j.getWorldMatrix(), inv ? [...inv.getElement(i, tmp)] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    }
    const world = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      if (prim.getMode() !== 4) continue;
      const P = prim.getAttribute('POSITION');
      const N = prim.getAttribute('NORMAL');
      const T = prim.getAttribute('TEXCOORD_0');
      const J = palette && prim.getAttribute('JOINTS_0');
      const W = palette && prim.getAttribute('WEIGHTS_0');
      const count = P.getCount();
      const pos = new Float32Array(count * 3);
      const nor = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const v = [];
      const j = [];
      const w = [];
      let m = world;
      let c = cofactor(m);
      const flip = !palette && det3(m) < 0;
      for (let i = 0; i < count; i++) {
        if (J && W) {
          J.getElement(i, j);
          W.getElement(i, w);
          const sum = w[0] + w[1] + w[2] + w[3] || 1;
          m = new Array(16).fill(0);
          for (let q = 0; q < 4; q++) if (w[q] > 0) { const p = palette[j[q]]; for (let e = 0; e < 16; e++) m[e] += (p[e] * w[q]) / sum; }
          c = cofactor(m);
        }
        P.getElement(i, v);
        for (let k = 0; k < 3; k++) pos[i * 3 + k] = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k];
        if (N) {
          N.getElement(i, v);
          const x = c[0] * v[0] + c[1] * v[1] + c[2] * v[2];
          const y = c[3] * v[0] + c[4] * v[1] + c[5] * v[2];
          const z = c[6] * v[0] + c[7] * v[1] + c[8] * v[2];
          const l = (Math.hypot(x, y, z) || 1) * (flip ? -1 : 1);
          nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
        }
        if (T) { T.getElement(i, v); uv[i * 2] = v[0]; uv[i * 2 + 1] = v[1]; }
      }
      const I = prim.getIndices();
      const index = I ? Uint32Array.from(I.getArray()) : Uint32Array.from({ length: count }, (_, i) => i);
      if (!N) flatNormals(pos, nor, index);
      // Aylanish yo'nalishi normalga teskari bo'lsa sirt noto'g'ri yoritiladi — to'g'rilanadi.
      for (let i = 0; i + 2 < index.length; i += 3) {
        const a = index[i] * 3, b = index[i + 1] * 3, d = index[i + 2] * 3;
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
        const vx = pos[d] - pos[a], vy = pos[d + 1] - pos[a + 1], vz = pos[d + 2] - pos[a + 2];
        const dot = (uy * vz - uz * vy) * (nor[a] + nor[b] + nor[d]) + (uz * vx - ux * vz) * (nor[a + 1] + nor[b + 1] + nor[d + 1]) + (ux * vy - uy * vx) * (nor[a + 2] + nor[b + 2] + nor[d + 2]);
        if (dot < 0) { const t = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = t; }
      }
      const material = prim.getMaterial();
      parts.push({ name: node.getName(), mat: material?.getName() ?? '', material, pos, nor, uv, index });
    }
  }
  return parts;
}

function flatNormals(pos, nor, index) {
  for (let i = 0; i + 2 < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, d = index[i + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[d] - pos[a], vy = pos[d + 1] - pos[a + 1], vz = pos[d + 2] - pos[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const k of [a, b, d]) for (let c = 0; c < 3; c++) nor[k + c] += n[c];
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
  }
}

function boundsOf(list) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of list) for (let i = 0; i < p.index.length; i++) {
    const o = p.index[i] * 3;
    for (let k = 0; k < 3; k++) { const v = p.pos[o + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
  }
  return { min, max, size: max.map((v, k) => v - min[k]), center: max.map((v, k) => (v + min[k]) / 2) };
}

function rotateY(parts, degrees) {
  const a = (degrees * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  for (const p of parts) for (const arr of [p.pos, p.nor]) for (let i = 0; i < arr.length; i += 3) {
    const x = arr[i], z = arr[i + 2];
    arr[i] = x * cos + z * sin;
    arr[i + 2] = -x * sin + z * cos;
  }
}

/** Oldi -Z, uzunligi real, markazda va yerda. Jadvalda yo'q modelda yo'nalish chiroqlar va ko'zgudan topiladi. */
function normalize(parts, cfg) {
  if (cfg.yaw !== undefined) rotateY(parts, cfg.yaw);
  else {
    let b = boundsOf(parts);
    if (b.size[0] > b.size[2]) rotateY(parts, 90);
    b = boundsOf(parts);
    const along = (re) => {
      const list = parts.filter((p) => re.test(`${p.name} ${p.mat}`));
      return list.length ? (boundsOf(list).center[2] - b.center[2]) / b.size[2] : 0;
    };
    const tail = along(/rouge|red_?glass|tail|stop_?light|rear_?light/i);
    const mirror = along(/retro|mirror|miroir/i);
    if (tail < -0.15 || (Math.abs(tail) <= 0.15 && mirror > 0.05)) rotateY(parts, 180);
  }
  const b = boundsOf(parts.filter((p) => !cfg.sizeSkip || !cfg.sizeSkip.test(`${p.name}|${p.mat}`)));
  const s = cfg.scale ?? (cfg.length ?? 4.5) / b.size[2];
  const full = boundsOf(parts);
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) {
    p.pos[i] = (p.pos[i] - b.center[0]) * s;
    p.pos[i + 1] = (p.pos[i + 1] - full.min[1]) * s;
    p.pos[i + 2] = (p.pos[i + 2] - b.center[2]) * s;
  }
}

// ---------------------------------------------------------------- 2) bo'laklash

/** Oddiy qora quti (skaner qilingan modelning ichi bo'sh ko'rinmasin) */
function box(x0, x1, y0, y1, z0, z1) {
  const pos = [], nor = [], index = [];
  const face = (a, b, c, d, n) => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); nor.push(...n, ...n, ...n, ...n); index.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: new Float32Array((pos.length / 3) * 2), index: Uint32Array.from(index) };
}

/** G'ildirak arkasining ichki qobig'i: yarim silindr va ichki devor */
function arch(x0, x1, y, z, r, steps = 28) {
  const pos = [], nor = [], index = [];
  for (let i = 0; i <= steps; i++) {
    const a = -0.35 + (i / steps) * (Math.PI + 0.7);
    const c = Math.cos(a), s = Math.sin(a);
    for (const x of [x0, x1]) { pos.push(x, y + s * r, z + c * r); nor.push(0, -s, -c); }
    if (i) { const k = i * 2; index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
  }
  const mid = pos.length / 3;
  pos.push(x0, y, z); nor.push(Math.sign(x1 - x0), 0, 0);
  for (let i = 0; i <= steps; i++) {
    const a = -0.35 + (i / steps) * (Math.PI + 0.7);
    pos.push(x0, y + Math.sin(a) * r, z + Math.cos(a) * r); nor.push(Math.sign(x1 - x0), 0, 0);
    if (i) index.push(mid, mid + i, mid + i + 1);
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: new Float32Array((pos.length / 3) * 2), index: Uint32Array.from(index) };
}

/** Tanlangan uchburchaklardan yangi bo'lak (faqat ishlatilgan nuqtalar bilan). */
export function extract(part, tris) {
  const map = new Int32Array(part.pos.length / 3).fill(-1);
  const index = new Uint32Array(tris.length * 3);
  let n = 0;
  let k = 0;
  for (let i = 0; i < tris.length; i++) for (let c = 0; c < 3; c++) {
    const v = part.index[tris[i] * 3 + c];
    if (map[v] < 0) map[v] = n++;
    index[k++] = map[v];
  }
  const take = (a, size) => {
    if (!a) return undefined;
    const out = new Float32Array(n * size);
    for (let v = 0; v < map.length; v++) if (map[v] >= 0) for (let c = 0; c < size; c++) out[map[v] * size + c] = a[v * size + c];
    return out;
  };
  return { ...part, pos: take(part.pos, 3), nor: take(part.nor, 3), uv: take(part.uv, 2), colors: take(part.colors, 3), shine: take(part.shine, 2), index };
}

/** Bir-biriga tegib turgan uchburchaklar guruhlari (bir xil joydagi nuqtalar bitta hisoblanadi). */
function components(part) {
  const remap = MeshoptSimplifier.generatePositionRemap(part.pos, 3);
  const parent = new Int32Array(remap.length);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let i = 0; i + 2 < part.index.length; i += 3) {
    const a = find(remap[part.index[i]]);
    const b = find(remap[part.index[i + 1]]);
    const c = find(remap[part.index[i + 2]]);
    parent[b] = a;
    parent[find(c)] = a;
  }
  const groups = new Map();
  for (let t = 0; t < part.index.length / 3; t++) {
    const r = find(remap[part.index[t * 3]]);
    let g = groups.get(r);
    if (!g) groups.set(r, (g = []));
    g.push(t);
  }
  return [...groups.values()];
}

const cornerOf = (x, z, bike) => `${z < 0 ? 'F' : 'R'}${bike || x < 0 ? 'L' : 'R'}`;

/** Shinalardan g'ildirak markazi, radiusi va kengligini topadi. */
function findWheels(parts, cfg) {
  const label = (p) => `${p.name}|${p.mat}`;
  const tires = parts.filter((p) => cfg.tire.test(label(p)));
  if (!tires.length) throw new Error('shina topilmadi (tire)');
  const boxes = {};
  for (const p of tires) for (let i = 0; i < p.index.length; i++) {
    const o = p.index[i] * 3;
    const [x, y, z] = [p.pos[o], p.pos[o + 1], p.pos[o + 2]];
    const b = (boxes[cornerOf(x, z, cfg.bike)] ??= { min: [9, 9, 9], max: [-9, -9, -9] });
    [x, y, z].forEach((v, k) => { b.min[k] = Math.min(b.min[k], v); b.max[k] = Math.max(b.max[k], v); });
  }
  const wheels = {};
  for (const [key, b] of Object.entries(boxes)) {
    const r = Math.max(b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2;
    wheels[key] = { x: (b.min[0] + b.max[0]) / 2, y: (b.min[1] + b.max[1]) / 2, z: (b.min[2] + b.max[2]) / 2, r, w: b.max[0] - b.min[0], x0: b.min[0], x1: b.max[0] };
  }
  return wheels;
}

/** Qismlarni guruhlarga ajratadi: body, wheel_*, hub_*, door_*. */
function group(parts, cfg) {
  const groups = { body: [] };
  const push = (key, part) => (groups[key] ??= []).push(part);
  const wheels = cfg.wheels ?? findWheels(parts, cfg);
  for (const part of parts) {
    const label = `${part.name}|${part.mat}`;
    const door = cfg.doors && Object.entries(cfg.doors).find(([, re]) => re.test(label));
    if (door) { push(`door_${door[0]}`, part); continue; }
    if (cfg.steering?.test(label)) { push('steering', part); continue; }
    if (cfg.body?.test(label)) { push('body', part); continue; }
    const spin = cfg.spin?.test(label);
    const hub = cfg.hub?.test(label);
    const by = {};
    for (const tris of components(part)) {
      const min = [9, 9, 9], max = [-9, -9, -9];
      for (const t of tris) for (let c = 0; c < 3; c++) {
        const o = part.index[t * 3 + c] * 3;
        for (let k = 0; k < 3; k++) { const v = part.pos[o + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
      }
      const key = cornerOf((min[0] + max[0]) / 2, (min[2] + max[2]) / 2, cfg.bike);
      const w = wheels[key];
      const m = 0.02;
      const inside = w && min[1] > w.y - w.r - m && max[1] < w.y + w.r + m && min[2] > w.z - w.r - m && max[2] < w.z + w.r + m && min[0] > w.x0 - 0.09 && max[0] < w.x1 + 0.05;
      const to = inside || spin || hub ? `${hub ? 'hub' : 'wheel'}_${key}` : 'body';
      (by[to] ??= []).push(tris);
    }
    for (const [to, lists] of Object.entries(by)) push(to, extract(part, lists.length === 1 ? lists[0] : lists.flat()));
  }
  return { groups, wheels };
}

// ---------------------------------------------------------------- 3) material turlari

const GUESS = [
  [/rouge|red_?glass|tail_?light|stop_?light/i, 'tail'],
  [/verre|glass|window|windshield|vitre/i, 'glass'],
  [/lumiere_?blanc|head_?light|drl/i, 'head'],
  [/calip|brembo/i, 'caliper'],
  [/tyre|tire|pneu/i, 'tire'],
  [/rotor|brake_?dis[ck]/i, 'disc'],
  [/jante|(^|[^a-z])rim|wheel/i, 'rim'],
  [/carosserie|paint|body|kuzov|coat/i, 'paint'],
];

const kindOf = (part, key, cfg) => {
  const rule = cfg.rules?.find(([re]) => re.test(`${part.name}|${part.mat}`))?.[1];
  if (rule !== undefined) return typeof rule === 'function' ? rule(part, key) ?? '' : rule;
  const named = cfg.kinds?.[part.mat];
  if (typeof named === 'function') return named(part, key) ?? '';
  if (named !== undefined) return named;
  if (cfg.kinds && !cfg.guess) return '';
  return GUESS.find(([re]) => re.test(part.mat))?.[1] ?? '';
};

/** Bir xil material ham shina, ham disk bo'lsa radius bo'yicha ajratadi. */
function splitRim(part, w, radius) {
  const rim = [];
  const tire = [];
  for (let t = 0; t < part.index.length / 3; t++) {
    let far = 0;
    for (let c = 0; c < 3; c++) {
      const o = part.index[t * 3 + c] * 3;
      far = Math.max(far, Math.hypot(part.pos[o + 1] - w.y, part.pos[o + 2] - w.z));
    }
    (far > radius ? tire : rim).push(t);
  }
  return [[rim, 'rim'], [tire, 'tire']].filter(([l]) => l.length).map(([l, kind]) => ({ ...extract(part, l), kind }));
}

// ---------------------------------------------------------------- 4) soddalashtirish

/** Bir xil nuqtalarni birlashtiradi (joy, normal, uv bo'yicha). */
function weld(part) {
  const n = part.pos.length / 3;
  const map = new Uint32Array(n);
  const seen = new Map();
  const keep = [];
  // Nuqtalar 0.05 mm to'rga tushiriladi: float farqi bir xil joyni ikki xil qilib, "yoriq" yasamasin
  for (let i = 0; i < part.pos.length; i++) part.pos[i] = Math.round(part.pos[i] * 2e4) / 2e4;
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(part.pos[i * 3] * 2e4)},${Math.round(part.pos[i * 3 + 1] * 2e4)},${Math.round(part.pos[i * 3 + 2] * 2e4)},${Math.round(part.nor[i * 3] * 60)},${Math.round(part.nor[i * 3 + 1] * 60)},${Math.round(part.nor[i * 3 + 2] * 60)}${part.textured ? `,${Math.round(part.uv[i * 2] * 8192)},${Math.round(part.uv[i * 2 + 1] * 8192)}` : ''}${part.colors ? `,${Math.round(part.colors[i * 3] * 24)},${Math.round(part.colors[i * 3 + 1] * 24)},${Math.round(part.colors[i * 3 + 2] * 24)}` : ''}`;
    let v = seen.get(key);
    if (v === undefined) { v = keep.length; seen.set(key, v); keep.push(i); }
    map[i] = v;
  }
  const take = (a, s) => { const o = new Float32Array(keep.length * s); keep.forEach((v, i) => { for (let c = 0; c < s; c++) o[i * s + c] = a[v * s + c]; }); return o; };
  const index = [];
  for (let i = 0; i + 2 < part.index.length; i += 3) {
    const a = map[part.index[i]], b = map[part.index[i + 1]], c = map[part.index[i + 2]];
    if (a !== b && b !== c && a !== c) index.push(a, b, c);
  }
  return { ...part, pos: take(part.pos, 3), nor: take(part.nor, 3), uv: take(part.uv, 2), ...(part.colors ? { colors: take(part.colors, 3), shine: take(part.shine, 2) } : {}), index: Uint32Array.from(index) };
}

/**
 * Normallarni haqiqiy qirralar bo'yicha guruhlaydi: silliq qirra orqali tutashgan yuzlar bitta normalga ega bo'ladi,
 * o'tkir qirrada ajraladi. Bo'linib ketgan to'rlar birlashadi (soddalashtirgich ishlaydi), yaltirashda "tishlar" chiqmaydi.
 */
function smooth(part, degrees = 40, keep = false) {
  const limit = Math.cos((degrees * Math.PI) / 180);
  const remap = MeshoptSimplifier.generatePositionRemap(part.pos, 3);
  const tris = part.index.length / 3;
  const face = new Float32Array(tris * 3);
  const area = new Float32Array(tris);
  for (let t = 0; t < tris; t++) {
    const a = part.index[t * 3] * 3, b = part.index[t * 3 + 1] * 3, d = part.index[t * 3 + 2] * 3;
    const ux = part.pos[b] - part.pos[a], uy = part.pos[b + 1] - part.pos[a + 1], uz = part.pos[b + 2] - part.pos[a + 2];
    const vx = part.pos[d] - part.pos[a], vy = part.pos[d + 1] - part.pos[a + 1], vz = part.pos[d + 2] - part.pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    area[t] = l;
    if (l > 0) { face[t * 3] = nx / l; face[t * 3 + 1] = ny / l; face[t * 3 + 2] = nz / l; }
  }
  // Har burchak (uchburchak x 3) — alohida element; silliq qirra ikki yuzning shu qirradagi burchaklarini birlashtiradi
  const parent = new Int32Array(tris * 3);
  for (let k = 0; k < parent.length; k++) parent[k] = k;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const edges = new Map();
  for (let t = 0; t < tris; t++) {
    if (area[t] === 0) continue;
    for (let c = 0; c < 3; c++) {
      const c2 = (c + 1) % 3;
      const p = remap[part.index[t * 3 + c]], q = remap[part.index[t * 3 + c2]];
      const key = p < q ? p * 67108864 + q : q * 67108864 + p;
      const list = edges.get(key);
      const me = [t, p < q ? t * 3 + c : t * 3 + c2, p < q ? t * 3 + c2 : t * 3 + c];
      if (!list) { edges.set(key, [me]); continue; }
      for (const [o2, lo, hi] of list) {
        const dot = face[t * 3] * face[o2 * 3] + face[t * 3 + 1] * face[o2 * 3 + 1] + face[t * 3 + 2] * face[o2 * 3 + 2];
        if (dot < limit) continue;
        parent[find(me[1])] = find(lo);
        parent[find(me[2])] = find(hi);
      }
      list.push(me);
    }
  }
  const sum = new Float32Array(tris * 9);
  for (let t = 0; t < tris; t++) for (let c = 0; c < 3; c++) {
    const r = find(t * 3 + c) * 3;
    const v = part.index[t * 3 + c] * 3;
    // keep: rassom bergan normallar o'rtachasi, aks holda yuz normallari
    const w = area[t] || 1e-12;
    for (let k = 0; k < 3; k++) sum[r + k] += (keep ? part.nor[v + k] : face[t * 3 + k]) * w;
  }
  const seen = new Map();
  const from = [];
  const root = [];
  const index = [];
  for (let t = 0; t < tris; t++) {
    if (area[t] === 0) continue;
    for (let c = 0; c < 3; c++) {
      const v = part.index[t * 3 + c];
      const r = find(t * 3 + c);
      let key = r;
      if (part.textured) key = `${r}|${Math.round(part.uv[v * 2] * 8192)}|${Math.round(part.uv[v * 2 + 1] * 8192)}`;
      else if (part.colors) key = `${r}|${Math.round(part.colors[v * 3] * 24)}|${Math.round(part.colors[v * 3 + 1] * 24)}|${Math.round(part.colors[v * 3 + 2] * 24)}`;
      let id = seen.get(key);
      if (id === undefined) { id = from.length; seen.set(key, id); from.push(v); root.push(r); }
      index.push(id);
    }
  }
  const n = from.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const colors = part.colors && new Float32Array(n * 3), shine = part.colors && new Float32Array(n * 2);
  for (let k = 0; k < n; k++) {
    const v = from[k], r = root[k] * 3;
    const l = Math.hypot(sum[r], sum[r + 1], sum[r + 2]) || 1;
    for (let q = 0; q < 3; q++) { pos[k * 3 + q] = part.pos[v * 3 + q]; nor[k * 3 + q] = sum[r + q] / l; if (colors) colors[k * 3 + q] = part.colors[v * 3 + q]; }
    uv[k * 2] = part.uv[v * 2]; uv[k * 2 + 1] = part.uv[v * 2 + 1];
    if (shine) { shine[k * 2] = part.shine[v * 2]; shine[k * 2 + 1] = part.shine[v * 2 + 1]; }
  }
  return { ...part, pos, nor, uv, ...(colors ? { colors, shine } : {}), index: Uint32Array.from(index) };
}

/** Nuqtalarni birlashtiradi va normallarni tartibga soladi. Kam uchburchakli modelda rassom normallari o'z holicha qoladi. */
function prepare(part, low) {
  const w = weld(part);
  return low || w.index.length / 3 < 12 ? w : smooth(w, 40, true);
}

/** Faqat joyi bo'yicha birlashtirish (uzoq ko'rinish uchun): normallar o'rtachalanadi. */
function weldPosition(part, grid = 2000) {
  const n = part.pos.length / 3;
  const seen = new Map();
  const keep = [];
  const map = new Uint32Array(n);
  const nor = [];
  const snapped = Float32Array.from(part.pos, (v) => Math.round(v * grid) / grid);
  part = { ...part, pos: snapped };
  for (let i = 0; i < n; i++) {
    const key = `${Math.round(part.pos[i * 3] * grid)},${Math.round(part.pos[i * 3 + 1] * grid)},${Math.round(part.pos[i * 3 + 2] * grid)}${part.textured ? `,${Math.round(part.uv[i * 2] * 256)},${Math.round(part.uv[i * 2 + 1] * 256)}` : ''}${part.colors ? `,${Math.round(part.colors[i * 3] * 24)},${Math.round(part.colors[i * 3 + 1] * 24)},${Math.round(part.colors[i * 3 + 2] * 24)}` : ''}`;
    let v = seen.get(key);
    if (v === undefined) { v = keep.length; seen.set(key, v); keep.push(i); nor.push(0, 0, 0); }
    map[i] = v;
    for (let k = 0; k < 3; k++) nor[v * 3 + k] += part.nor[i * 3 + k];
  }
  const normal = new Float32Array(nor);
  for (let i = 0; i < normal.length; i += 3) { const l = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1; normal[i] /= l; normal[i + 1] /= l; normal[i + 2] /= l; }
  const take = (a, s) => { const r = new Float32Array(keep.length * s); keep.forEach((v, i) => { for (let c = 0; c < s; c++) r[i * s + c] = a[v * s + c]; }); return r; };
  const index = [];
  for (let i = 0; i + 2 < part.index.length; i += 3) { const a = map[part.index[i]], b = map[part.index[i + 1]], c = map[part.index[i + 2]]; if (a !== b && b !== c && a !== c) index.push(a, b, c); }
  return { ...part, pos: take(part.pos, 3), nor: normal, uv: take(part.uv, 2), ...(part.colors ? { colors: take(part.colors, 3), shine: take(part.shine, 2) } : {}), index: Uint32Array.from(index) };
}

/**
 * Xatolik chegarasi (metr) bilan soddalashtirish: chegaradan katta detal o'chib ketmaydi.
 * Katta panellarda asl normallar saqlanadi, mayda detallarda shakl soddalashib, normallar qaytadan hisoblanadi.
 */
function simplify(part, error, { flags = [], target = 0, shell = /^(paint|glass|skin)$/.test(part.kind) } = {}) {
  if (part.index.length < 12 * 3) return part;
  const src = shell ? part : weldPosition(part, 10000);
  const n = src.pos.length / 3;
  const attrs = new Float32Array(n * 5);
  const tint = !src.textured && src.colors;
  for (let i = 0; i < n; i++) {
    attrs[i * 5] = src.nor[i * 3]; attrs[i * 5 + 1] = src.nor[i * 3 + 1]; attrs[i * 5 + 2] = src.nor[i * 3 + 2];
    attrs[i * 5 + 3] = tint ? src.colors[i * 3] : src.uv[i * 2]; attrs[i * 5 + 4] = tint ? src.colors[i * 3 + 2] : src.uv[i * 2 + 1];
  }
  // Silliq panellarda normal ~2 darajadan ko'p o'zgarmasin: aks holda yaltiroq bo'yoqda to'lqin ko'rinadi
  const nw = shell ? Math.max(0.012, error * 24) : 0;
  const uw = src.textured ? Math.min(1.2, error * 700) : tint ? error * 8 : 0;
  const [index] = MeshoptSimplifier.simplifyWithAttributes(src.index, src.pos, 3, attrs, 5, [nw, nw, nw, uw, uw], null, Math.min(target * 3, src.index.length), error, ['ErrorAbsolute', ...(shell ? [] : ['Permissive']), ...flags]);
  if (index.length === 0) return flags.includes('Prune') ? { ...part, index: new Uint32Array(0) } : part;
  const res = extract({ ...src, index }, Uint32Array.from({ length: index.length / 3 }, (_, k) => k));
  return shell ? res : smooth(res, 42);
}

// ---------------------------------------------------------------- teksturani nuqta rangiga o'tkazish

const toLinear = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const pictures = new Map();

/** Teksturani xom piksellarga ochadi (bir marta). */
async function picture(texture) {
  if (!texture) return null;
  let p = pictures.get(texture);
  if (!p) {
    const { data, info } = await sharp(Buffer.from(texture.getImage())).ensureAlpha().resize(1024, 1024, { fit: 'fill', withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
    pictures.set(texture, (p = { data, w: info.width, h: info.height }));
  }
  return p;
}

/** Mayda detallarda tekstura o'rniga har nuqtaga rang yoziladi: o'nlab material bittaga yig'iladi (kamroq chizish buyrug'i). */
async function bakeColors(part) {
  const m = part.material;
  const base = await picture(m.getBaseColorTexture());
  const mr = await picture(m.getMetallicRoughnessTexture());
  const n = part.pos.length / 3;
  const f = m.getBaseColorFactor();
  const colors = new Float32Array(n * 3);
  const shine = new Float32Array(n * 2);
  const wrap = (v, size) => Math.min(size - 1, Math.floor((v - Math.floor(v)) * size));
  for (let i = 0; i < n; i++) {
    const u = part.uv[i * 2], v = part.uv[i * 2 + 1];
    for (let k = 0; k < 3; k++) {
      let c = f[k];
      if (base) c *= toLinear[base.data[(wrap(v, base.h) * base.w + wrap(u, base.w)) * 4 + k]];
      colors[i * 3 + k] = c;
    }
    const q = mr ? (wrap(v, mr.h) * mr.w + wrap(u, mr.w)) * 4 : 0;
    shine[i * 2] = m.getMetallicFactor() * (mr ? mr.data[q + 2] / 255 : 1);
    shine[i * 2 + 1] = m.getRoughnessFactor() * (mr ? mr.data[q + 1] / 255 : 1);
  }
  return { ...part, textured: false, colors, shine };
}

const count = (list) => list.reduce((s, p) => s + p.index.length / 3, 0);

// ---------------------------------------------------------------- 5) yig'ish

const linear = (material) => {
  const c = material?.getBaseColorFactor() ?? [0.6, 0.6, 0.6, 1];
  return [c[0], c[1], c[2]];
};

function rebuild(doc, groups, meta) {
  const root = doc.getRoot();
  root.listNodes().forEach((n) => n.dispose());
  root.listMeshes().forEach((m) => m.dispose());
  root.listSkins().forEach((s) => s.dispose());
  root.listAnimations().forEach((a) => a.dispose());
  root.listScenes().forEach((s) => s.dispose());
  root.listCameras().forEach((s) => s.dispose());
  root.listAccessors().forEach((a) => a.dispose());
  const buffer = root.listBuffers()[0] ?? doc.createBuffer();
  const acc = (type, array, normalized = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(buffer);
  const scene = doc.createScene('scene').setExtras(meta);
  root.setDefaultScene(scene);
  const made = new Map();
  /** Oddiy rangli materiallar bitta "plain::" ga yig'iladi: rang va yaltirash nuqtalarda saqlanadi. */
  const materialFor = (kind, source, textured) => {
    const special = ['paint', 'glass', 'lens', 'redglass', 'tail', 'head', 'amber', 'rim', 'caliper'].includes(kind);
    const key = textured ? `${kind}|${source?.getName()}` : special ? kind : kind === 'tire' || kind === 'disc' ? kind : 'plain';
    let m = made.get(key);
    if (!m) {
      if (textured) {
        m = source.clone().setName(`${kind || 'tex'}::${source.getName()}`);
        m.setExtension('KHR_materials_unlit', null);
      }
      else {
        m = doc.createMaterial(`${key}::`).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(1).setRoughnessFactor(1);
        if (kind === 'tail' || kind === 'redglass' || kind === 'head' || kind === 'amber') m.setEmissiveFactor(linear(source).map((v) => Math.min(1, v)));
      }
      m.setDoubleSided(true).setAlphaMode(textured ? source.getAlphaMode() : 'OPAQUE');
      made.set(key, m);
    }
    return m;
  };
  for (const [name, list] of Object.entries(groups)) {
    if (!list.length) continue;
    const mesh = doc.createMesh(name);
    const byMaterial = new Map();
    for (const p of list) {
      const m = materialFor(p.kind, p.material, p.textured);
      if (!byMaterial.has(m)) byMaterial.set(m, []);
      byMaterial.get(m).push(p);
    }
    for (const [material, same] of byMaterial) {
      const verts = same.reduce((n, p) => n + p.pos.length / 3, 0);
      const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3);
      const textured = same[0].textured;
      const uv = textured ? new Float32Array(verts * 2) : null;
      const plain = !textured;
      const col = plain ? new Uint16Array(verts * 4) : null;
      const mr = plain ? new Uint8Array(verts * 4) : null;
      const index = new Uint32Array(same.reduce((n, p) => n + p.index.length, 0));
      let v = 0, i = 0;
      for (const p of same) {
        pos.set(p.pos, v * 3);
        nor.set(p.nor, v * 3);
        if (uv) uv.set(p.uv, v * 2);
        if (plain) {
          const c = p.color ?? linear(p.material);
          const m = p.mr ?? [p.material?.getMetallicFactor() ?? 0, p.material?.getRoughnessFactor() ?? 0.6];
          for (let i2 = 0; i2 < p.pos.length / 3; i2++) {
            const q = v + i2;
            for (let k = 0; k < 3; k++) col[q * 4 + k] = Math.round(Math.min(1, p.colors ? p.colors[i2 * 3 + k] : c[k]) * 65535);
            col[q * 4 + 3] = 65535;
            mr[q * 4] = Math.round((p.shine ? p.shine[i2 * 2] : m[0]) * 255); mr[q * 4 + 1] = Math.round((p.shine ? p.shine[i2 * 2 + 1] : m[1]) * 255); mr[q * 4 + 3] = 255;
          }
        }
        for (const x of p.index) index[i++] = x + v;
        v += p.pos.length / 3;
      }
      const prim = doc.createPrimitive().setMaterial(material).setIndices(acc('SCALAR', index)).setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', nor));
      if (uv) prim.setAttribute('TEXCOORD_0', acc('VEC2', uv));
      if (plain) prim.setAttribute('COLOR_0', acc('VEC4', col, true)).setAttribute('_MR', acc('VEC4', mr, true));
      mesh.addPrimitive(prim);
    }
    scene.addChild(doc.createNode(name).addChild(doc.createNode(`${name}_mesh`).setMesh(mesh)));
  }
}

// ---------------------------------------------------------------- ishga tushirish

const near0 = (out) => Object.entries(out).filter(([k]) => !k.startsWith('far_')).flatMap(([, l]) => l);

async function run(id, cfg, io) {
  const started = Date.now();
  const doc = await io.read(`${ORIGINAL}/${cfg.from}.glb`);
  const asset = { ...(doc.getRoot().getAsset().extras ?? {}) };
  let parts = bake(doc);
  if (cfg.drop) parts = parts.filter((p) => !cfg.drop.test(`${p.name}|${p.mat}`));
  parts = parts.filter((p) => !/(^|_)(shadow|ground|floor|backdrop)/i.test(p.name));
  normalize(parts, cfg);
  if (cfg.custom) parts = cfg.custom(parts, { extract, components, boundsOf, cut: cutSoup, box, arch });
  if (!cfg.tire) cfg.tire = /pneu|tyre|tire/i;
  const { groups, wheels } = group(parts, cfg);
  const shift = cfg.bike || cfg.wheels ? 0 : -Object.values(wheels).reduce((s, w) => s + w.x, 0) / Object.values(wheels).length;
  if (Math.abs(shift) > 1e-4) {
    for (const p of Object.values(groups).flat()) for (let i = 0; i < p.pos.length; i += 3) p.pos[i] += shift;
    for (const w of Object.values(wheels)) { w.x += shift; w.x0 += shift; w.x1 += shift; }
  }

  // Faqat yozuv/emblema, shina va teksturali kuzov teksturasini saqlaydi, qolganiga nuqta rangi beriladi
  const keepTexture = cfg.keep ?? /emblem|badge|logo|gauge|sign|plate|dial/i;
  for (const [key, list] of Object.entries(groups)) {
    const w = wheels[key.split('_')[1]];
    const next = [];
    for (const p of list) {
      p.box = boundsOf([p]);
      const kind = p.kind ?? kindOf(p, key, cfg);
      if (kind === 'drop') continue;
      const has = !p.bare && !!p.material?.getBaseColorTexture();
      const keep = has && (p.keep || kind === 'skin' || kind === 'wheel' || kind === 'tire' || keepTexture.test(`${p.name}|${p.mat}`));
      const special = ['paint', 'glass', 'lens', 'redglass', 'rim', 'caliper', 'disc'].includes(kind);
      let part = { ...p, kind, textured: keep, ...(cfg.look?.[p.mat] ?? {}) };
      if (has && !keep && !special) part = await bakeColors(part);
      else if (has && !keep && (kind === 'rim' || kind === 'disc')) {
        // Teksturadagi o'rtacha rang: disk bitta rangda, tyuningda o'zgartiriladi
        const b = await bakeColors(part);
        const mean = (a, s, k) => { let t = 0; for (let q = k; q < a.length; q += s) t += a[q]; return t / (a.length / s); };
        part = { ...part, color: [0, 1, 2].map((k) => mean(b.colors, 3, k)), mr: [mean(b.shine, 2, 0), mean(b.shine, 2, 1)] };
      }
      if (kind === 'wheel') next.push(...splitRim(part, w, cfg.rimRadius ?? w.r * 0.7));
      else next.push(part);
    }
    groups[key] = next;
  }

  // Ko'rinish: 2 — tashqaridan, 1 — faqat oyna yoki ochiq eshikdan, 0 — hech qayerdan
  const all = Object.entries(groups).flatMap(([key, list]) => list.map((part) => ({ key, part })));
  const before = count(all.map((a) => a.part));
  const seen = visibility(all.map(({ key, part }) => ({ pos: part.pos, index: part.index, clear: part.kind === 'lens' || part.kind === 'redglass' ? 2 : part.kind === 'glass' || part.material?.getAlphaMode() === 'BLEND' ? 1 : 0, door: key.startsWith('door_') })), { doors: cfg.doorZone });
  const work = [];
  all.forEach(({ key, part }, i) => {
    const levels = seen[i];
    for (const level of [2, 1]) {
      const tris = [];
      for (let t = 0; t < levels.length; t++) if (levels[t] === level) tris.push(t);
      if (tris.length) work.push({ key, level, part: prepare(extract(part, tris), before < 12000) });
    }
  });
  const visible = count(work.map((w) => w.part));
  // Juda mayda alohida bo'lakchalar (salonda 3 sm, tashqarida 4 mm dan kichik) ko'zga ko'rinmaydi
  for (const w of work) {
    const min = w.level === 2 ? 0.004 : 0.03;
    const keep = components(w.part).filter((tris) => Math.max(...boundsOf([{ pos: w.part.pos, index: Uint32Array.from(tris.flatMap((t) => [w.part.index[t * 3], w.part.index[t * 3 + 1], w.part.index[t * 3 + 2]])) }]).size) >= min);
    w.part = extract(w.part, keep.flat());
  }
  if (args.includes('--stats')) {
    const rows = work.map((w) => ({ n: `${w.key}|${w.part.kind || '-'}|${w.part.mat}|${w.level}`, raw: count([w.part]), mm1: count([simplify(w.part, 0.001)]), mm4: count([simplify(w.part, 0.004)]), comps: components(w.part).length }));
    const by = {};
    for (const r of rows) { const e = (by[r.n] ??= { raw: 0, mm1: 0, mm4: 0, comps: 0 }); for (const k in e) e[k] += r[k]; }
    for (const [n, e] of Object.entries(by).sort((a, b) => b[1].mm1 - a[1].mm1).slice(0, 26)) console.log('   ', n, JSON.stringify(e));
    return;
  }

  // Tashqi detallar 1 mm aniqlikda qoladi; byudjetga avval salon, keyin g'ildirak, oxirida tashqi sirt hisobidan sig'diriladi.
  const budget = cfg.budget ?? BUDGET;
  const share = { outer: cfg.error ?? 0.0004, wheel: 0.0012, tire: 0.003, inner: 0.005 };
  const classOf = (w) => (w.part.kind === 'tire' ? 'tire' : /^(wheel|hub)_/.test(w.key) ? 'wheel' : w.level === 2 ? 'outer' : 'inner');
  const shrink = (w) => {
    const c = classOf(w);
    return { ...w, part: simplify(w.part, share[c], { flags: c === 'inner' ? ['Prune'] : [] }) };
  };
  let result = work.map(shrink);
  // Protektor o'yiqlari: bitta shinaga 2200 uchburchakdan ortig'i ko'zga ko'rinmaydi
  while (share.tire < 0.012 && result.some((r, i) => classOf(work[i]) === 'tire' && r.part.index.length / 3 > 2200)) {
    share.tire *= 1.4;
    result = result.map((r, i) => {
      if (classOf(work[i]) !== 'tire' || r.part.index.length / 3 <= 2200) return r;
      return { ...work[i], part: simplify(work[i].part, share.tire, { flags: ['Prune'] }) };
    });
  }
  const plan = [['inner', 0.02], ['wheel', 0.003], ['outer', 0.0018]];
  for (const [c, max] of plan) {
    while (count(result.map((r) => r.part)) > budget && share[c] < max) {
      share[c] *= 1.45;
      result = result.map((r, i) => (classOf(work[i]) === c ? shrink(work[i]) : r));
    }
  }
  result = result.filter((r) => r.part.index.length);

  const out = {};
  for (const r of result) (out[r.key] ??= []).push(r.part);

  // Uzoq ko'rinish: faqat tashqi sirt, nuqtalar joyi bo'yicha birlashtirilib kuchli soddalashtiriladi
  const outer = result.filter((r) => r.level === 2 && !r.key.startsWith('hub_'));
  const farTotal = count(outer.map((r) => r.part));
  for (const r of outer) {
    const wheel = r.key.startsWith('wheel_');
    if (r.part.textured) {
      // Teksturali sirtda nuqtalarni to'r bo'yicha yig'ish suratni buzadi: chok saqlanadigan usul ishlatiladi
      const p = simplify(r.part, 0.02, { target: 400 });
      (out[wheel ? `far_${r.key}` : 'far_body'] ??= []).push(p);
      continue;
    }
    const src = weldPosition(r.part);
    const target = Math.min(src.index.length / 3, Math.max(8, Math.round((src.index.length / 3 / farTotal) * FAR_BUDGET)));
    if (!src.index.length) continue;
    let [index] = MeshoptSimplifier.simplify(src.index, src.pos, 3, target * 3, 0.03, ['ErrorAbsolute', 'Prune', 'Permissive']);
    if (index.length / 3 > target * 1.3) [index] = MeshoptSimplifier.simplifySloppy(src.index, src.pos, 3, null, target * 3, 0.5);
    if (index.length) (out[wheel ? `far_${r.key}` : 'far_body'] ??= []).push(smooth(extract({ ...src, index }, Uint32Array.from({ length: index.length / 3 }, (_, k) => k)), 50));
  }

  const round = (v) => +v.toFixed(4);
  // Rul: markazi va aylanish o'qi (halqa tekisligining normali)
  let steering;
  if (out.steering?.length) {
    const b = boundsOf(out.steering);
    const [sx, sy, sz] = b.size;
    const tilt = Math.atan2(sz, sy);
    steering = { c: b.center.map(round), axis: [0, round(Math.sin(tilt)), round(Math.cos(tilt))], r: round(sx / 2) };
  }
  // Zavod diskining rangi: tyuningda boshqa rang tanlanmaguncha shu qoladi
  const rims = near0(out).filter((p) => p.kind === 'rim' && !p.textured);
  const area = rims.reduce((s, p) => s + p.index.length, 0) || 1;
  const avg = (f) => rims.reduce((s, p) => s + (f(p) * p.index.length) / area, 0);
  const rim = rims.length ? { color: [0, 1, 2].map((k) => round(avg((p) => (p.color ?? linear(p.material))[k]))), mr: [round(avg((p) => p.mr?.[0] ?? p.material.getMetallicFactor())), round(avg((p) => p.mr?.[1] ?? p.material.getRoughnessFactor()))] } : undefined;
  const meta = {
    driftOptimized: 2,
    wheels: Object.fromEntries(Object.entries(wheels).map(([k, w]) => [k, { c: [w.x, w.y, w.z].map(round), r: round(w.r), w: round(w.w) }])),
    ...(cfg.doors ? { doorNodes: true } : {}),
    ...(steering ? { steering } : {}),
    ...(rim ? { rim } : {}),
    ...(cfg.keyColor ? { keyColor: cfg.keyColor } : {}),
  };
  rebuild(doc, out, meta);
  doc.getRoot().listExtensionsUsed().filter((e) => /draco|meshopt|quantization/.test(e.extensionName)).forEach((e) => e.dispose());
  doc.getRoot().getAsset().extras = asset;
  await doc.transform(prune({ keepExtras: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 84, resize: [cfg.texture ?? 1024, cfg.texture ?? 1024] }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const target = `${DIR}/${id}.glb`;
  await io.write(target, doc);
  const near = Object.entries(out).filter(([k]) => !k.startsWith('far_'));
  console.log(`${id}: ${Math.round(before)} -> ko'rinadigan ${Math.round(visible)} -> ${Math.round(count(near.flatMap(([, l]) => l)))} uchburchak (xato, mm: tashqi ${(share.outer * 1000).toFixed(1)}, g'ildirak ${(share.wheel * 1000).toFixed(1)}, salon ${(share.inner * 1000).toFixed(0)}), uzoq ${Math.round(count(Object.entries(out).filter(([k]) => k.startsWith('far_')).flatMap(([, l]) => l)))}, ${(statSync(target).size / 1e6).toFixed(1)} MB, ${((Date.now() - started) / 1000).toFixed(0)} s`);
  if (args.includes('--debug')) {
    const by = {};
    for (const [k, l] of near) for (const p of l) { const n = `${k.replace(/_.*/, '')}|${p.kind || '-'}|${p.mat}`; by[n] = (by[n] ?? 0) + p.index.length / 3; }
    console.log('  ' + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, n]) => `${k} ${Math.round(n)}`).join('; '));
  }
  console.log(`  g'ildirak: ${Object.entries(meta.wheels).map(([k, w]) => `${k} [${w.c}] r${w.r} w${w.w}`).join('  ')}`);
  const whole = boundsOf(near.flatMap(([, l]) => l));
  console.log(`  o'lcham: ${whole.size.map((v) => v.toFixed(3)).join(' x ')}`);
}

mkdirSync(ORIGINAL, { recursive: true });
const added = new Set();
for (const f of readdirSync(DIR)) {
  if (!f.toLowerCase().endsWith('.glb') || isOptimized(`${DIR}/${f}`)) continue;
  const base = f.slice(0, -4);
  const known = Object.entries(CARS).find(([id, c]) => id === base || c.from === base || c.match?.test(base));
  const id = known?.[0] ?? base.trim().toLowerCase().replace(/\W+/g, '_');
  const cfg = known?.[1] ?? {};
  const name = known && (known[1].from === base || !existsSync(`${ORIGINAL}/${base}.glb`)) ? base : base;
  // Oldingi asl fayl ustidan yozilmaydi.
  if (existsSync(`${ORIGINAL}/${name}.glb`)) renameSync(`${ORIGINAL}/${name}.glb`, `${ORIGINAL}/${name}.${Date.now()}.old`);
  renameSync(`${DIR}/${f}`, `${ORIGINAL}/${name}.glb`);
  CARS[id] = { ...cfg, from: name };
  added.add(id);
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
  'draco3d.decoder': await draco3d.createDecoderModule(),
});

const args = process.argv.slice(2);
const wanted = args.filter((a) => !a.startsWith('--'));
for (const [id, cfg] of Object.entries(CARS)) {
  const source = `${ORIGINAL}/${cfg.from}.glb`;
  if (!existsSync(source)) continue;
  const target = `${DIR}/${id}.glb`;
  if (wanted.length ? !wanted.includes(id) : !added.has(id) && existsSync(target) && !args.includes('--force')) continue;
  try {
    await run(id, cfg, io);
  } catch (error) {
    console.error(`${id}: tayyorlanmadi —`, error.message);
    if (args.includes('--debug')) console.error(error);
    process.exitCode = 1;
  }
}
