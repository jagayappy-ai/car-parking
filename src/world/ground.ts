/** Bitta chunk'ning yer geometriyasi va asfalt/o't aralashtiruvchi material. */
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2 } from 'three';
import {
  BLOCK,
  CHUNK,
  ROAD_HALF,
  apronDistance,
  blockType,
  heightAt,
  isPaved,
  noise,
  roadX,
  roadZ,
} from './terrain';
import { grainNormal, noiseTexture } from './textures';
import { wetUniform } from './weather';

const N = 32;
const GRASS = new Color('#55613a');
const GRASS_DRY = new Color('#7b7449');
const DIRT = new Color('#7d6a4e');
const PARK = new Color('#44552f');

export function buildGround(cx: number, cz: number) {
  const step = CHUNK / N;
  const ox = cx * CHUNK;
  const oz = cz * CHUNK;
  const ext = N + 3;
  const heights = new Float32Array(ext * ext);
  for (let iz = 0; iz < ext; iz++) {
    for (let ix = 0; ix < ext; ix++) heights[iz * ext + ix] = heightAt(ox + (ix - 1) * step, oz + (iz - 1) * step);
  }
  const h = (ix: number, iz: number) => heights[(iz + 1) * ext + ix + 1];

  const count = (N + 1) * (N + 1);
  const vertices = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);
  const road = new Float32Array(count * 2);
  const pad = new Float32Array(count);
  const dirt = new Float32Array(count);

  // Yo'l indekslari butun chunk uchun bitta: interpolyatsiyada soxta chiziq paydo bo'lmaydi.
  const ri = Math.round((ox + CHUNK / 2) / BLOCK);
  const rj = Math.round((oz + CHUNK / 2) / BLOCK);
  const bi = Math.floor((ox + CHUNK / 2) / BLOCK);
  const bj = Math.floor((oz + CHUNK / 2) / BLOCK);
  const type = blockType(bi, bj);
  const color = new Color();

  for (let iz = 0; iz <= N; iz++) {
    for (let ix = 0; ix <= N; ix++) {
      const i = iz * (N + 1) + ix;
      const x = ox + ix * step;
      const z = oz + iz * step;
      vertices.set([ix * step, h(ix, iz), iz * step], i * 3);
      const nx = h(ix - 1, iz) - h(ix + 1, iz);
      const nz = h(ix, iz - 1) - h(ix, iz + 1);
      const len = Math.hypot(nx, 2 * step, nz);
      normals.set([nx / len, (2 * step) / len, nz / len], i * 3);
      uvs.set([x / 3.2, z / 3.2], i * 2);
      road.set([x - roadX(ri, z), z - roadZ(rj, x)], i * 2);
      pad[i] = isPaved(type) ? apronDistance(x, z, bi, bj) : 100;
      const patch = noise(x / 31, z / 31);
      dirt[i] = type === 'hills' ? 1 - patch * 0.85 : 0;
      if (type === 'hills') color.copy(DIRT).lerp(GRASS_DRY, patch);
      else if (type === 'park') color.copy(PARK).lerp(GRASS, patch);
      else color.copy(GRASS).lerp(GRASS_DRY, patch);
      colors.set([color.r, color.g, color.b], i * 3);
    }
  }

  const indices = new Uint32Array(N * N * 6);
  let k = 0;
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const a = iz * (N + 1) + ix;
      const b = a + N + 1;
      indices.set([a, b, b + 1, a, b + 1, a + 1], k);
      k += 6;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('aRoad', new BufferAttribute(road, 2));
  geometry.setAttribute('aPad', new BufferAttribute(pad, 1));
  geometry.setAttribute('aDirt', new BufferAttribute(dirt, 1));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return { geometry, vertices, indices };
}

const FRAGMENT = /* glsl */ `
  float grain = texture2D(uNoise, vW.xz * 0.31).r;
  float blot = texture2D(uNoise, vW.xz * 0.037).g;
  float wide = texture2D(uNoise, vW.xz * 0.0057).b;
  vec3 land = diffuseColor.rgb * (0.55 + 0.9 * grain) * (0.75 + 0.5 * blot);
  float asphaltDetail = 0.62 + 0.76 * grain;
  if (uTex > 0.001) {
    // Haqiqiy PBR teksturalar (CC0): takrorlanish ikkinchi burilgan qatlam bilan buziladi
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    float tm = smoothstep(0.35, 0.65, wide);
    vec2 gp = vW.xz / 2.6;
    vec3 gt = mix(texture2D(uGrassD, gp).rgb, texture2D(uGrassD, rot * gp * 0.71 + 0.31).rgb, tm);
    vec3 dt = texture2D(uDirtD, vW.xz / 2.4).rgb;
    vec3 gr = mix(gt / GRASS_AVG, dt / DIRT_AVG, vDirt);
    gr = clamp(mix(vec3(dot(gr, vec3(0.3333))), gr, 0.55), 0.15, 3.2);
    land = mix(land, diffuseColor.rgb * gr * (0.82 + 0.36 * blot), uTex);
    vec2 ap = vW.xz / 2.2;
    vec3 at = mix(texture2D(uAsphaltD, ap).rgb, texture2D(uAsphaltD, rot * ap * 0.71 + 0.31).rgb, tm);
    float al = dot(at, vec3(0.2126, 0.7152, 0.0722)) / dot(ASPH_AVG, vec3(0.2126, 0.7152, 0.0722));
    asphaltDetail = mix(asphaltDetail, clamp(al, 0.3, 2.4), uTex);
  }

  vec2 d = abs(vRoad);
  vec2 aa = fwidth(vRoad) + 0.02;
  float roadA = 1.0 - smoothstep(${ROAD_HALF.toFixed(1)} - aa.x, ${ROAD_HALF.toFixed(1)} + aa.x, d.x);
  float roadB = 1.0 - smoothstep(${ROAD_HALF.toFixed(1)} - aa.y, ${ROAD_HALF.toFixed(1)} + aa.y, d.y);
  float road = max(roadA, roadB);
  float pa = fwidth(vPad) + 0.02;
  float pad = 1.0 - smoothstep(-pa, pa, vPad);
  float surf = max(road, pad);

  // Yo'l chetidagi shag'al
  float edge = min(d.x, d.y) - ${ROAD_HALF.toFixed(1)};
  float gravel = (1.0 - smoothstep(0.6, 1.6, edge)) * step(0.0, edge) * (1.0 - pad);
  land = mix(land, vec3(0.17, 0.15, 0.125) * (0.45 + 1.1 * grain), gravel);

  vec3 tar = vec3(0.047, 0.048, 0.052) * asphaltDetail * (0.82 + 0.36 * blot) * (0.85 + 0.3 * wide);
  tar *= mix(1.0, 1.18, pad * (1.0 - road));
  float lane = min(d.x, d.y);
  tar *= 1.0 - road * 0.14 * (1.0 - smoothstep(0.35, 1.2, abs(lane - 2.9)));

  float paint = 0.0;
  if (roadA > 0.5 && roadB < 0.5) {
    paint = max(paint, (1.0 - smoothstep(0.09, 0.09 + aa.x, d.x)) * step(fract(vW.z / 8.0), 0.5));
    paint = max(paint, 1.0 - smoothstep(0.08, 0.08 + aa.x, abs(d.x - 6.4)));
  }
  if (roadB > 0.5 && roadA < 0.5) {
    paint = max(paint, (1.0 - smoothstep(0.09, 0.09 + aa.y, d.y)) * step(fract(vW.x / 8.0), 0.5));
    paint = max(paint, 1.0 - smoothstep(0.08, 0.08 + aa.y, abs(d.y - 6.4)));
  }
  paint = max(paint, pad * (1.0 - road) * (1.0 - smoothstep(0.1, 0.1 + pa, abs(vPad + 1.4))) * 0.7);
  tar = mix(tar, vec3(0.5, 0.49, 0.45) * (0.7 + 0.5 * grain), paint * 0.9);

  diffuseColor.rgb = mix(land, tar, surf);

  // Yomg'ir: ho'l yuza qorayadi, past joylarda ko'lmaklar paydo bo'ladi
  float wetSurf = uWet * surf;
  float pud = smoothstep(0.575, 0.66, blot * 0.45 + wide * 0.55) * wetSurf;
  diffuseColor.rgb *= mix(1.0, 0.62, uWet * (0.45 + 0.55 * surf));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.016, 0.018, 0.022), pud * 0.85);
`;

let material: MeshStandardMaterial | undefined;

/** 0 — past grafika: faqat albedo teksturalar, normal xaritalarsiz */
export const groundQuality = { value: 1 };
const texReady = { value: 0 };

function loadTextures() {
  const loader = new TextureLoader();
  let pending = 6;
  const load = (file: string, srgb: boolean) => {
    const t = loader.load(`/tex/${file}.webp`, () => {
      if (--pending === 0) texReady.value = 1;
    });
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = SRGBColorSpace;
    return t;
  };
  return {
    uGrassD: { value: load('grass_d', true) },
    uGrassN: { value: load('grass_n', false) },
    uDirtD: { value: load('dirt_d', true) },
    uDirtN: { value: load('dirt_n', false) },
    uAsphaltD: { value: load('asphalt_d', true) },
    uAsphaltN: { value: load('asphalt_n', false) },
  };
}

export function groundMaterial() {
  if (material) return material;
  material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    normalMap: grainNormal(),
    normalScale: new Vector2(0.55, 0.55),
    envMapIntensity: 0.65,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoise = { value: noiseTexture() };
    shader.uniforms.uWet = wetUniform;
    shader.uniforms.uTex = texReady;
    shader.uniforms.uTexQ = groundQuality;
    Object.assign(shader.uniforms, loadTextures());
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 aRoad;\nattribute float aPad;\nattribute float aDirt;\nvarying vec2 vRoad;\nvarying float vPad;\nvarying float vDirt;\nvarying vec3 vW;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRoad = aRoad;\nvPad = aPad;\nvDirt = aDirt;\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uNoise;\nuniform sampler2D uGrassD;\nuniform sampler2D uGrassN;\nuniform sampler2D uDirtD;\nuniform sampler2D uDirtN;\nuniform sampler2D uAsphaltD;\nuniform sampler2D uAsphaltN;\nuniform float uTex;\nuniform float uTexQ;\nuniform float uWet;\nvarying vec2 vRoad;\nvarying float vPad;\nvarying float vDirt;\nvarying vec3 vW;\nconst vec3 GRASS_AVG = vec3(0.079, 0.0473, 0.0076);\nconst vec3 DIRT_AVG = vec3(0.1917, 0.1283, 0.0459);\nconst vec3 ASPH_AVG = vec3(0.2368, 0.2211, 0.2093);',
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT}`)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62 + 0.3 * grain - 0.12 * paint, surf);\nroughnessFactor = mix(roughnessFactor, 0.3, wetSurf * 0.8);\nroughnessFactor = mix(roughnessFactor, 0.03, pud);',
      )
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.45, pud);')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (uTexQ > 0.5 && uTex > 0.001) {
  mat2 rotN = mat2(0.8, 0.6, -0.6, 0.8);
  vec2 np = vW.xz / 2.2;
  vec3 nA1 = texture2D(uAsphaltN, np).xyz * 2.0 - 1.0;
  vec3 nA2 = texture2D(uAsphaltN, rotN * np * 0.71 + 0.31).xyz * 2.0 - 1.0;
  nA2.xy = nA2.xy * rotN;
  vec3 nA = mix(nA1, nA2, smoothstep(0.35, 0.65, wide));
  vec3 nG = texture2D(uGrassN, vW.xz / 2.6).xyz * 2.0 - 1.0;
  vec3 nD = texture2D(uDirtN, vW.xz / 2.4).xyz * 2.0 - 1.0;
  vec3 nT = mix(mix(nG, nD, vDirt), nA, surf);
  nT.xy *= uTex * (1.0 - pud) * mix(1.15, 0.8, surf);
  normal = normalize(tbn * normalize(vec3(nT.xy + mapN.xy * 0.35, max(nT.z, 0.25))));
}
normal = normalize(mix(normal, nonPerturbedNormal, clamp(pud * 1.5 + wetSurf * 0.3, 0.0, 1.0)));`,
      );
  };
  return material;
}
