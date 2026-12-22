/**
 * Materiallarga qo'shiladigan shader: urilishdan ezilish (vertex siljishi), oyna yoriqlari,
 * singan chiroqlar va yomg'ir tomchilari. Hamma qiymatlar bitta umumiy uniform to'plamida.
 */
import { Material, Vector4, type Mesh, type Object3D } from 'three';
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

export const createDamageUniforms = () => ({
  uDentP: { value: Array.from({ length: MAX_DENTS }, () => new Vector4()) },
  uDentD: { value: Array.from({ length: MAX_DENTS }, () => new Vector4()) },
  uCrack: { value: new Vector4() },
  uBroken: { value: new Vector4() },
  uRain: wetUniform,
  uTime: { value: 0 },
});
export type DamageUniforms = ReturnType<typeof createDamageUniforms>;
export const shared = createDamageUniforms();

const bound = new WeakMap<Material, DamageUniforms>();
/** Modelning barcha materiallari ezilish ma'lumotini faqat shu modelning o'zidan oladi (ikki mashina bir-biriga ta'sir qilmasin). */
export function bindDamage(root: Object3D, u: DamageUniforms) {
  root.traverse((o) => {
    const mat = (o as Mesh).material as Material | Material[] | undefined;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) bound.set(m, u);
  });
}

/** Shaderdagi qiymatlarni holatga moslaydi. */
export function syncDamage(state?: DamageState, u: DamageUniforms = shared) {
  const s = state ?? emptyDamage();
  for (let i = 0; i < MAX_DENTS; i++) {
    const d = s.dents[i];
    // Eski (kattaroq) saqlangan chuqurchalar ham yangi chegaralarga sig'adi.
    const len = d ? Math.hypot(d.d[0], d.d[1], d.d[2]) : 0;
    const k = len > 0.42 ? 0.42 / len : 1;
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
    const k = len > 0.42 ? 0.42 / len : 1;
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

const HASH = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 hash33(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}
float crackEdge(vec3 p) {
  vec3 ip = floor(p);
  vec3 fp = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec3 g = vec3(float(i), float(j), float(k));
    float d = length(g + hash33(ip + g) - fp);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 w = fract(p);
  w = w * w * (3.0 - 2.0 * w);
  float n000 = hash33(i).x;
  float n100 = hash33(i + vec3(1.0, 0.0, 0.0)).x;
  float n010 = hash33(i + vec3(0.0, 1.0, 0.0)).x;
  float n110 = hash33(i + vec3(1.0, 1.0, 0.0)).x;
  float n001 = hash33(i + vec3(0.0, 0.0, 1.0)).x;
  float n101 = hash33(i + vec3(1.0, 0.0, 1.0)).x;
  float n011 = hash33(i + vec3(0.0, 1.0, 1.0)).x;
  float n111 = hash33(i + vec3(1.0, 1.0, 1.0)).x;
  return mix(mix(mix(n000, n100, w.x), mix(n010, n110, w.x), w.y), mix(mix(n001, n101, w.x), mix(n011, n111, w.x), w.y), w.z);
}`;

/**
 * Ezilish maydoni (vertex shader). Har zarba: zarba yo'nalishi bo'ylab silliq chuqurlik va sirt normali bo'ylab
 * zarbaga ko'ndalang burmalar. Yangi normal maydonning gradientidan hisoblanadi — shuning uchun soya silliq,
 * "uchburchak parchalari" ko'rinmaydi.
 */
const DENT_VERTEX = /* glsl */ `
uniform vec4 uDentP[8];
uniform vec4 uDentD[8];
varying vec3 vObj;
varying float vDent;
vec3 dentWarp(vec3 p, vec3 n, out vec3 moved, out float amount) {
  vec3 total = vec3(0.0);
  vec3 grad = vec3(0.0);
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
      vec3 qn = q / dist;
      // Ezilgan joy: tubi yassi, devori tik (super-gauss)
      float f = exp(-pow(dist / r, 3.0));
      vec3 df = f * (-3.0 * dist / (r * r * r)) * q;
      total += d * f;
      grad += df * dot(d, n);
      // Ezilgan joy atrofida metall siqilib ko'tariladi
      float wr = 0.3 * r;
      float e = (dist - 1.1 * r) / wr;
      float rim = exp(-e * e);
      float rimAmp = 0.14 * len;
      total += n * (rimAmp * rim);
      vec3 gr = rimAmp * rim * (-2.0 * e / wr) * qn;
      grad += gr - n * dot(gr, n);
      // Zarbaga ko'ndalang burmalar
      float amp = 0.075 * len;
      float f2 = f * f + rim * 0.25;
      vec3 wk = vec3(5.1, 7.3, 6.2);
      float wob = 1.2 * sin(dot(q, wk) + uDentD[i].w);
      float ph = dot(q, h) * 34.0 + dot(q, s) * 13.0 + wob + uDentD[i].w;
      vec3 dph = h * 34.0 + s * 13.0 + wk * (1.2 * cos(dot(q, wk) + uDentD[i].w));
      total += n * (amp * f2 * sin(ph));
      vec3 gh = amp * ((2.0 * f * df + 0.25 * gr / max(rimAmp, 0.0001)) * sin(ph) + f2 * cos(ph) * dph);
      grad += gh - n * dot(gh, n);
      amount += max(f, rim * 0.5) * len * 3.2;
    }
  }
  float l = length(total);
  float k = l > 0.0001 ? 0.42 * tanh(l / 0.42) / l : 1.0;
  moved = total * k;
  return normalize(n - grad * k);
}`;

export interface PatchOptions {
  glass?: boolean;
  light?: 'head' | 'tail';
}

export function patch<T extends Material>(m: T, o: PatchOptions = {}): T {
  if (m.userData.patched) return m;
  m.userData.patched = true;
  const previous = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    previous.call(m, shader, renderer);
    Object.assign(shader.uniforms, bound.get(m) ?? shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${DENT_VERTEX}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        vec3 dentMove;
        float dentAmount;
        objectNormal = dentWarp(position, objectNormal, dentMove, dentAmount);`,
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
        `#include <common>\nuniform vec4 uCrack;\nuniform vec4 uBroken;\nuniform float uRain;\nuniform float uTime;\nvarying vec3 vObj;\nvarying float vDent;\n${HASH}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float dm = clamp(vDent, 0.0, 1.0);
        float scuff = 0.0;
        diffuseColor.rgb *= 1.0 - 0.16 * dm;
        ${
          o.glass
            ? ''
            : /* glsl */ `
        if (dm > 0.12) {
          // Bo'yoq qirilib, ochiq metall ko'rinadi: zarba yo'nalishida cho'zilgan chiziqlar
          float sn = vnoise(vec3(vObj.x * 38.0, vObj.y * 44.0, vObj.z * 3.2));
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
          float edge = 1.0 - smoothstep(0.0, 0.06, crackEdge(vObj * 10.0));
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
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nif (lightBroken) totalEmissiveRadiance = vec3(0.0);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        ${o.glass ? 'normal = normalize(normal + vec3(gv / max(gr, 0.01), 0.0) * drop * 0.55);' : ''}`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.72, scuff);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.85, scuff);');
  };
  m.customProgramCacheKey = () => `dmg6${o.glass ? 'g' : ''}${o.light ?? ''}`;
  m.needsUpdate = true;
  return m;
}
