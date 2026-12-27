/**
 * Materiallarga qo'shiladigan shader: urilishdan ezilish (vertex siljishi), oyna yoriqlari, singan chiroqlar,
 * yomg'ir tomchilari, nakleyka qatlami va bo'yoq effektlari (xameleon, karbon).
 */
import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Material, RepeatWrapping, Vector4, type Mesh, type Object3D, type Texture } from 'three';
import { wetUniform } from '../world/weather';

export const MAX_DENTS = 8;

export interface Dent {
  /** kuzov koordinatasidagi markaz, radius */
  p: [number, number, number];
  r: number;
  /** siljish vektori (metr) */
  d: [number, number, number];
}

export interface DamageState {
  dents: Dent[];
  crack: number;
  crackAt: [number, number, number];
  /** old chap/o'ng, orqa chap/o'ng chiroq singan */
  broken: [boolean, boolean, boolean, boolean];
}

export const emptyDamage = (): DamageState => ({ dents: [], crack: 0, crackAt: [0, 0.9, 0], broken: [false, false, false, false] });

let grit: DataTexture | undefined;

export const createDamageUniforms = () => ({
  uGrit: { value: (grit ??= gritTexture()) as Texture },
  uDentP: { value: Array.from({ length: MAX_DENTS }, () => new Vector4()) },
  uDentD: { value: Array.from({ length: MAX_DENTS }, () => new Vector4()) },
  uCrack: { value: new Vector4() },
  uBroken: { value: new Vector4() },
  /** Ezilish chegarasi (metr): old, orqa, yon, yuqoriga — nos g'ildirak orqasiga o'tib "yo'qolib" qolmaydi */
  uLimit: { value: new Vector4(0.2, 0.2, 0.16, 0.09) },
  /** old o'q z, orqa o'q z, g'ildirak radiusi, kuzov balandligi */
  uAxle: { value: new Vector4(-1.4, 1.4, 0.34, 1.4) },
  /** Silliq arka kengaytmasi: old, orqa (metr), yarim kenglik */
  uFlare: { value: new Vector4(0, 0, 0.9, 0) },
  uRain: wetUniform,
  uTime: { value: 0 },
});
export type DamageUniforms = ReturnType<typeof createDamageUniforms>;

/** Kuzov o'lchamiga qarab ezilish chegaralari. */
export function setCrushLimits(u: DamageUniforms, c: { front: number; rear: number; width: number; height: number; axleF: number; axleR: number; radius: number }) {
  // Old/orqa osilma (g'ildirak chetidan bampergacha) ning ko'pi bilan yarmi eziladi
  const room = (overhang: number) => Math.min(0.24, Math.max(0.06, (overhang - c.radius) * 0.5));
  u.uLimit.value.set(room(c.axleF - c.front), room(c.rear - c.axleR), Math.min(0.17, c.width * 0.09), 0.09);
  u.uAxle.value.set(c.axleF, c.axleR, c.radius, c.height);
}

let common: DamageUniforms | undefined;
const fallback = () => (common ??= createDamageUniforms());

const bound = new WeakMap<Material, DamageUniforms>();
/** Modelning barcha materiallari ezilish ma'lumotini faqat shu modelning o'zidan oladi (ikki mashina bir-biriga ta'sir qilmasin). */
export function bindDamage(root: Object3D, u: DamageUniforms, extra: Material[] = []) {
  for (const m of extra) bound.set(m, u);
  root.traverse((o) => {
    const mat = (o as Mesh).material as Material | Material[] | undefined;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) bound.set(m, u);
  });
}

/** Shaderdagi qiymatlarni holatga moslaydi. */
export function syncDamage(state: DamageState | undefined, u: DamageUniforms) {
  const s = state ?? emptyDamage();
  for (let i = 0; i < MAX_DENTS; i++) {
    const d = s.dents[i];
    // Eski (kattaroq) saqlangan chuqurchalar ham yangi chegaralarga sig'adi.
    const len = d ? Math.hypot(d.d[0], d.d[1], d.d[2]) : 0;
    const k = len > 0.24 ? 0.24 / len : 1;
    u.uDentP.value[i].set(d ? d.p[0] : 0, d ? d.p[1] : 0, d ? d.p[2] : 0, d ? Math.min(d.r, 0.95) : 0);
    u.uDentD.value[i].set(d ? d.d[0] * k : 0, d ? d.d[1] * k : 0, d ? d.d[2] * k : 0, i * 1.7);
  }
  u.uCrack.value.set(s.crackAt[0], s.crackAt[1], s.crackAt[2], s.crack);
  u.uBroken.value.set(+s.broken[0], +s.broken[1], +s.broken[2], +s.broken[3]);
}

/** Yangi zarbani holatga qo'shadi (eng eskisi almashtiriladi). */
export function addDent(state: DamageState, dent: Dent, crack: number, breakLights: number): DamageState {
  // Bir joyga qayta urilsa yangi chuqurcha ochilmaydi — mavjudi chuqurlashadi (cheklangan).
  const near = state.dents.findIndex((o) => Math.hypot(o.p[0] - dent.p[0], o.p[1] - dent.p[1], o.p[2] - dent.p[2]) < 0.4);
  let dents: Dent[];
  if (near >= 0) {
    const o = state.dents[near];
    const sum: [number, number, number] = [o.d[0] + dent.d[0], o.d[1] + dent.d[1], o.d[2] + dent.d[2]];
    const len = Math.hypot(sum[0], sum[1], sum[2]);
    const k = len > 0.24 ? 0.24 / len : 1;
    const merged: Dent = {
      p: [(o.p[0] + dent.p[0]) / 2, (o.p[1] + dent.p[1]) / 2, (o.p[2] + dent.p[2]) / 2],
      r: Math.min(1, Math.max(o.r, dent.r) * 1.04),
      d: [sum[0] * k, sum[1] * k, sum[2] * k],
    };
    dents = state.dents.map((x, i) => (i === near ? merged : x));
  } else dents = [...state.dents, dent].slice(-MAX_DENTS);
  const next: DamageState = { ...state, dents, broken: [...state.broken] };
  if (crack > 0) {
    next.crack = Math.min(1, Math.max(state.crack, crack));
    next.crackAt = [dent.p[0], Math.max(dent.p[1], 0.9), dent.p[2]];
  }
  // Zarba nuqtasiga yaqin chiroq sinadi.
  if (breakLights > 0 && dent.p[1] > 0.3 && dent.p[1] < 0.95 && Math.abs(dent.p[2]) > 1.2) {
    const front = dent.p[2] < 0;
    const left = dent.p[0] < 0;
    const near = Math.abs(dent.p[0]) > 0.15;
    const reach = breakLights * 1.2;
    const i = (front ? 0 : 2) + (left ? 0 : 1);
    next.broken[i] = true;
    if (!near || reach > 0.8) next.broken[(front ? 0 : 2) + (left ? 1 : 0)] = true;
  }
  return next;
}

export const isDamaged = (s: DamageState) => s.dents.length > 0 || s.crack > 0 || s.broken.some(Boolean);

/** Yomg'ir tomchilari uchun arzon tasodif; qirilish va yoriqlar esa oldindan chizilgan teksturadan olinadi (shader tez yig'iladi). */
const HASH = /* glsl */ `
uniform sampler2D uGrit;
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}`;

/** R — cho'zilgan qirilish izlari, G — singan oyna to'ri (kataklar orasidagi chiziqlar) */
function gritTexture() {
  const N = 256;
  const data = new Uint8Array(N * N * 4);
  const cells: [number, number][] = [];
  const C = 9;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) % 10000) / 10000;
  for (let i = 0; i < C * C; i++) cells.push([((i % C) + 0.15 + rnd() * 0.7) / C, (Math.floor(i / C) + 0.15 + rnd() * 0.7) / C]);
  const grid = Array.from({ length: 32 * 64 }, rnd);
  const value = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const g = (a: number, b: number) => grid[(b & 63) * 32 + (a & 31)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (g(ix, iy) * (1 - sx) + g(ix + 1, iy) * sx) * (1 - sy) + (g(ix, iy + 1) * (1 - sx) + g(ix + 1, iy + 1) * sx) * sy;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      let d1 = 9, d2 = 9;
      const cu = Math.floor(u * C), cv = Math.floor(v * C);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const i = (cu + a + C) % C, j = (cv + b + C) % C;
        const [px, py] = cells[j * C + i];
        const dx = px + (cu + a < 0 ? -1 : cu + a >= C ? 1 : 0) - u, dy = py + (cv + b < 0 ? -1 : cv + b >= C ? 1 : 0) - v;
        const d = Math.hypot(dx, dy);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      const k = (y * N + x) * 4;
      data[k] = 255 * (value(x / 8, y / 4) * 0.65 + value(x / 8 + 7, y / 2) * 0.35);
      data[k + 1] = 255 * Math.max(0, 1 - (d2 - d1) * C * 9);
      data[k + 3] = 255;
    }
  }
  const t = new DataTexture(data, N, N);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Ezilish maydoni (vertex shader). Har zarba: yo'nalishi bo'ylab silliq chuqurlik va unga ko'ndalang burmalar.
 * Ustma-ust tushgan zarbalar qo'shilib ketmaydi (o'rtachalanadi), umumiy siljish uLimit bilan chegaralangan:
 * old qism har qanday zarbadan keyin ham joyida qoladi. Normal maydon gradientidan hisoblanadi.
 */
const DENT_VERTEX = /* glsl */ `
uniform vec4 uDentP[8];
uniform vec4 uDentD[8];
uniform vec4 uLimit;
uniform vec4 uAxle;
uniform vec4 uFlare;
varying vec3 vObj;
varying vec3 vObjN;
varying float vDent;
// Arka atrofidagi kuzov tashqariga silliq bo'rtadi
float flareAt(vec3 p) {
  vec2 q = p.zy - vec2(p.z < 0.0 ? uAxle.x : uAxle.y, uAxle.z);
  float r = length(q) / uAxle.z;
  float up = 1.0 - smoothstep(1.02, 1.72, r);
  float in0 = smoothstep(uFlare.z * 0.62, uFlare.z * 0.86, abs(p.x));
  return (p.z < 0.0 ? uFlare.x : uFlare.y) * up * up * (3.0 - 2.0 * up) * in0;
}
vec3 dentWarp(vec3 p, vec3 n, out vec3 moved, out float amount) {
  vec3 total = vec3(0.0);
  vec3 grad = vec3(0.0);
  vec3 dsum = vec3(0.0);
  float sum = 0.0;
  vec3 folds = vec3(0.0);
  vec3 gfold = vec3(0.0);
  amount = 0.0;
  for (int i = 0; i < 8; i++) {
    float r = uDentP[i].w;
    if (r > 0.0) {
      vec3 q = p - uDentP[i].xyz;
      vec3 d = uDentD[i].xyz;
      float len = length(d);
      vec3 h = d / max(len, 0.0001);
      vec3 s = normalize(cross(h, vec3(0.0, 1.0, 0.0)) + vec3(0.0001, 0.0, 0.0));
      float dist = max(length(q), 0.0001);
      // Ezilgan joy: tubi yassi, devori tik (super-gauss)
      float f = exp(-pow(dist / r, 3.0));
      vec3 df = f * (-3.0 * dist / (r * r * r)) * q;
      total += d * f;
      grad += df * dot(d, n);
      sum += f;
      dsum += df;
      // Zarbaga ko'ndalang burmalar
      float amp = 0.07 * len;
      float f2 = f * f;
      vec3 wk = vec3(5.1, 7.3, 6.2);
      float wob = 1.2 * sin(dot(q, wk) + uDentD[i].w);
      float ph = dot(q, h) * 34.0 + dot(q, s) * 13.0 + wob + uDentD[i].w;
      vec3 dph = h * 34.0 + s * 13.0 + wk * (1.2 * cos(dot(q, wk) + uDentD[i].w));
      folds += n * (amp * f2 * sin(ph));
      vec3 gh = amp * (2.0 * f * df * sin(ph) + f2 * cos(ph) * dph);
      gfold += gh - n * dot(gh, n);
      amount = max(amount, f * len * 4.0);
    }
  }
  if (sum <= 0.0001) { moved = vec3(0.0); return n; }
  // Bir nechta zarba: yig'indi emas, vaznli o'rtacha
  float s4 = sum * sum * sum * sum;
  float k = pow(1.0 + s4, -0.25);
  float dk = -(s4 / sum) * pow(1.0 + s4, -1.25);
  grad = grad * k + dsum * (dk * dot(total, n));
  total *= k;
  // Kapot ustki qismigina ko'tariladi, bamper joyida qoladi
  total.y = total.y > 0.0 ? total.y * smoothstep(uAxle.w * 0.36, uAxle.w * 0.6, p.y) : total.y;
  float zl = p.z < 0.0 ? uLimit.x : uLimit.y;
  vec3 lim = vec3(uLimit.z, uLimit.w, zl);
  total = lim * tanh(total / lim);
  // G'ildirak arkasi atrofida kuzov kamroq siljiydi: arka g'ildirakka kirib ketmaydi
  float ra = min(length(p.zy - vec2(uAxle.x, uAxle.z)), length(p.zy - vec2(uAxle.y, uAxle.z))) / uAxle.z;
  float guard = mix(0.3, 1.0, smoothstep(1.0, 1.75, ra));
  total *= guard;
  moved = total + folds * k * guard;
  return normalize(n - (grad + gfold * k) * guard);
}`;

/** Nakleykalar kuzovga yon, ust, old va orqa tomondan proyeksiya qilinadi (UV kerak emas — har qanday modelda ishlaydi). */
const LIVERY = /* glsl */ `
uniform sampler2D uLivery;
uniform float uLiveryOn;
uniform vec4 uBox;
uniform float uFinish;
uniform vec3 uShift;
uniform vec4 uKey;
uniform vec3 uKeyTo;
uniform vec4 uHood;
varying float vFace;
vec4 liveryAt(vec3 p, vec3 n) {
  if (vFace > 2.5) return vec4(0.0);
  vec3 a = abs(n);
  float u = (p.z + uBox.x) / (2.0 * uBox.x);
  float side = clamp(p.y / uBox.z, 0.004, 0.996);
  vec2 uv;
  if (vFace > 0.5 ? vFace > 1.5 : a.y > 0.62 && n.y > 0.0) uv = vec2(u, 0.25 + 0.25 * clamp((p.x + uBox.y) / (2.0 * uBox.y), 0.004, 0.996));
  else if (a.z > a.x * 1.35 && a.z > 0.5) {
    float x = clamp((p.x + uBox.y) / (2.0 * uBox.y), 0.006, 0.994);
    uv = n.z < 0.0 ? vec2(0.5 * (1.0 - x), 0.25 * side) : vec2(0.5 + 0.5 * x, 0.25 * side);
  } else uv = p.x < 0.0 ? vec2(u, 0.5 + 0.25 * side) : vec2(1.0 - u, 0.75 + 0.25 * side);
  if (uv.x < 0.0 || uv.x > 1.0) return vec4(0.0);
  // Tomonlar chegarasida uv sakraydi: mip darajasi uv dan emas, sirt nuqtasidan hisoblanadi
  float px = max(length(dFdx(p)), length(dFdy(p))) * 1024.0 / uBox.x;
  return textureLod(uLivery, uv, max(0.0, log2(max(px, 0.0001)) - 0.7));
}
float carbonWeave(vec2 p, out float dir) {
  p /= 0.011;
  vec2 c = floor(p);
  vec2 f = fract(p) - 0.5;
  dir = step(mod(c.x - c.y, 4.0), 1.5);
  float across = mix(f.x, f.y, dir);
  return 0.55 + 0.45 * sqrt(max(0.0, 1.0 - 4.0 * across * across));
}`;

let blank: DataTexture | undefined;
const emptyTexture = () => {
  if (!blank) {
    blank = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    blank.needsUpdate = true;
  }
  return blank as Texture;
};

/** Bo'yoq materialining o'z uniformlari: nakleyka teksturasi, xameleon rangi va h.k. */
export const createPaintUniforms = () => ({
  uLivery: { value: emptyTexture() },
  uLiveryOn: { value: 0 },
  /** yarim uzunlik, yarim kenglik, balandlik */
  uBox: { value: new Vector4(2.4, 0.95, 1.4, 0) },
  /** 0 oddiy, 1 xameleon, 2 karbon, 3 metallik */
  uFinish: { value: 0 },
  uShift: { value: new Color('#7a3fd0') },
  /** Teksturali kuzovda almashtiriladigan zavod rangi (w — yoqilgan) */
  uKey: { value: new Vector4(0, 0, 0, 0) },
  uKeyTo: { value: new Color('#ffffff') },
  /** Karbon kapot hududi: z boshi, z oxiri, yarim kenglik, yoqilgan */
  uHood: { value: new Vector4(0, 0, 0, 0) },
});
export type PaintUniforms = ReturnType<typeof createPaintUniforms>;

export interface PatchOptions {
  glass?: boolean;
  light?: 'head' | 'tail';
  /** Bo'yoq: nakleyka, xameleon, karbon */
  paint?: boolean;
  /** Rangsiz shaffof qopqoq (fara) */
  clear?: boolean;
  /** Rang va yaltirash har nuqtada berilgan (_mr atributi) */
  mr?: boolean;
}

export function patch<T extends Material>(m: T, o: PatchOptions = {}): T {
  if (m.userData.patched) return m;
  m.userData.patched = true;
  if (o.paint) m.userData.paint = createPaintUniforms();
  const previous = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    previous.call(m, shader, renderer);
    Object.assign(shader.uniforms, bound.get(m) ?? fallback(), o.paint ? m.userData.paint : undefined);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${o.mr ? 'attribute vec4 _mr;\nvarying vec2 vMR;\n' : ''}${o.paint ? 'attribute float _face;\nvarying float vFace;\n' : ''}${DENT_VERTEX}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vec3 dentMove;
        float dentAmount;
        vObjN = objectNormal;
        ${o.mr ? 'vMR = _mr.xy;' : ''}${o.paint ? 'vFace = _face;' : ''}
        objectNormal = dentWarp(position, objectNormal, dentMove, dentAmount);
        if (uFlare.x + uFlare.y > 0.0) {
          float f0 = flareAt(position);
          float sx = sign(position.x);
          dentMove.x += sx * f0;
          vec3 gf = vec3(0.0, flareAt(position + vec3(0.0, 0.01, 0.0)) - f0, flareAt(position + vec3(0.0, 0.0, 0.01)) - f0) * 100.0;
          objectNormal = normalize(objectNormal - gf * sx * objectNormal.x);
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vObj = position;
        vDent = dentAmount;
        transformed += dentMove;`,
      );
    const light = o.light === 'head' ? 'vObj.x < 0.0 ? uBroken.x > 0.5 : uBroken.y > 0.5' : o.light === 'tail' ? 'vObj.x < 0.0 ? uBroken.z > 0.5 : uBroken.w > 0.5' : 'false';
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform vec4 uCrack;\nuniform vec4 uBroken;\nuniform float uRain;\nuniform float uTime;\nvarying vec3 vObj;\nvarying vec3 vObjN;\nvarying float vDent;\n${o.mr ? 'varying vec2 vMR;' : ''}\n${HASH}\n${o.paint ? LIVERY : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float dm = clamp(vDent, 0.0, 1.0);
        float scuff = 0.0;
        ${
          o.paint
            ? /* glsl */ `
        float decal = 0.0;
        #ifdef USE_MAP
        if (uKey.w > 0.5) {
          // Teksturadagi zavod rangi tanlangan rangga almashadi, yozuv va nakleykalar joyida qoladi
          float lum = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0001);
          float keyLum = max(dot(uKey.rgb, vec3(0.299, 0.587, 0.114)), 0.0001);
          float far = distance(diffuseColor.rgb / (lum + 0.03), uKey.rgb / (keyLum + 0.03));
          float w = 1.0 - smoothstep(0.55, 1.35, far);
          diffuseColor.rgb = mix(diffuseColor.rgb, uKeyTo * clamp(lum / keyLum, 0.25, 2.2), w);
        }
        #endif
        vec3 vn = normalize(vNormal);
        float facing = abs(dot(vn, normalize(vViewPosition)));
        bool bonnet = uHood.w > 0.5 && vObjN.y > 0.35 && vObj.z > uHood.x && vObj.z < uHood.y && abs(vObj.x) < uHood.z * mix(0.86, 1.0, smoothstep(uHood.x, uHood.y, vObj.z));
        if (uFinish > 0.5 && uFinish < 1.5 && !bonnet) diffuseColor.rgb = mix(uShift, diffuseColor.rgb, smoothstep(0.18, 0.86, facing));
        else if (bonnet || (uFinish > 1.5 && uFinish < 2.5)) {
          vec3 an = abs(vObjN);
          vec2 cp = an.y > max(an.x, an.z) ? vObj.xz : an.x > an.z ? vObj.zy : vObj.xy;
          float dir;
          float weave = carbonWeave(cp, dir);
          float fade = 1.0 - smoothstep(0.004, 0.012, length(fwidth(cp)));
          float sheen = mix(0.55, 1.0, abs(dir - pow(facing, 1.6)));
          diffuseColor.rgb = mix((bonnet ? vec3(0.05) : diffuseColor.rgb) * 0.03 + 0.018, (bonnet ? vec3(0.05) : diffuseColor.rgb) * 0.05 + 0.05, mix(0.45, weave * sheen, fade));
        }
        if (uLiveryOn > 0.5) {
          vec4 lv = liveryAt(vObj, normalize(vObjN));
          decal = lv.a;
          vec3 ink = clamp(lv.rgb / max(lv.a, 0.004), 0.0, 1.0);
          // Tekstura sRGB qiymatida saqlanadi (chetlari toza chiqishi uchun), chiziqli rangga shu yerda o'giriladi
          ink = mix(ink / 12.92, pow((ink + 0.055) / 1.055, vec3(2.4)), step(0.04045, ink));
          diffuseColor.rgb = mix(diffuseColor.rgb, ink, lv.a);
        }`
            : ''
        }
        diffuseColor.rgb *= 1.0 - 0.16 * dm;
        ${
          o.glass
            ? ''
            : /* glsl */ `
        if (dm > 0.12) {
          // Bo'yoq qirilib, ochiq metall ko'rinadi: zarba yo'nalishida cho'zilgan chiziqlar
          float sn = texture2D(uGrit, vec2(vObj.z * 0.35, vObj.y * 2.6 + vObj.x * 1.7)).r;
          scuff = smoothstep(0.5, 0.95, dm) * smoothstep(0.62, 0.8, sn);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.1, 0.11), scuff * 0.8);
        }`
        }
        bool lightBroken = ${light};
        if (lightBroken) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.03, 0.035), 0.8);
        ${
          o.glass
            ? /* glsl */ `
        float crackMask = uCrack.w * smoothstep(1.5, 0.0, distance(vObj, uCrack.xyz));
        if (crackMask > 0.01) {
          float edge = texture2D(uGrit, vec2(vObj.x + vObj.z * 0.6, vObj.y + vObj.z * 0.45) * 1.15).g;
          float radial = 1.0 - smoothstep(0.0, 0.035, abs(sin(atan(vObj.y - uCrack.y, vObj.x - uCrack.x + vObj.z - uCrack.z) * 9.0)) * length(vObj - uCrack.xyz));
          float line = max(edge, radial * 0.7) * crackMask;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.93, 0.97), line);
          diffuseColor.a = max(diffuseColor.a, line * 0.92);
        }
        vec2 gp = vec2(vObj.x + vObj.z * 0.8, vObj.y) * 19.0;
        vec2 gid = floor(gp);
        vec2 gf = fract(gp) - 0.5;
        float gh = hash12(gid);
        vec2 goff = (vec2(hash12(gid + 7.1), hash12(gid + 3.7)) - 0.5) * 0.45;
        float gr = 0.1 + 0.2 * gh;
        vec2 gv = gf - goff;
        float drop = smoothstep(gr, gr * 0.5, length(gv)) * step(1.0 - 0.75 * uRain, hash12(gid + 1.3)) * uRain;
        diffuseColor.a = min(1.0, diffuseColor.a + drop * 0.38);
        `
            : ''
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        // Shaffof oynada ham aks yorqin ko'rinsin: yaltirash bor joyda oyna zichroq
        o.glass || o.clear ? 'diffuseColor.a = clamp(diffuseColor.a + dot(totalSpecular, vec3(0.3, 0.5, 0.2)) * 0.9, 0.0, 1.0);\n#include <opaque_fragment>' : '#include <opaque_fragment>',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nif (lightBroken) totalEmissiveRadiance = vec3(0.0);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        ${o.glass ? 'normal = normalize(normal + vec3(gv / max(gr, 0.01), 0.0) * drop * 0.55);' : ''}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\n${o.mr ? 'roughnessFactor *= vMR.y;' : ''}\n${o.paint ? 'roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.4), decal);' : ''}\nroughnessFactor = mix(roughnessFactor, 0.72, scuff);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>\n${o.mr ? 'metalnessFactor *= vMR.x;' : ''}\n${o.paint ? 'metalnessFactor *= 1.0 - decal;' : ''}\nmetalnessFactor = mix(metalnessFactor, 0.85, scuff);`,
      );
  };
  m.customProgramCacheKey = () => `dmg15${o.glass ? 'g' : ''}${o.light ?? ''}${o.paint ? 'p' : ''}${o.mr ? 'm' : ''}${o.clear ? 'c' : ''}`;
  m.needsUpdate = true;
  return m;
}
