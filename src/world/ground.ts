/** Bitta chunk'ning yer geometriyasi va asfalt/o't aralashtiruvchi material. */
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector2 } from 'three';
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
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return { geometry, vertices, indices };
}

const FRAGMENT = /* glsl */ `
  float grain = texture2D(uNoise, vW.xz * 0.31).r;
  float blot = texture2D(uNoise, vW.xz * 0.037).g;
  float wide = texture2D(uNoise, vW.xz * 0.0057).b;
  vec3 land = diffuseColor.rgb * (0.55 + 0.9 * grain) * (0.75 + 0.5 * blot);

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

  vec3 tar = vec3(0.047, 0.048, 0.052) * (0.62 + 0.76 * grain) * (0.82 + 0.36 * blot) * (0.85 + 0.3 * wide);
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
`;

let material: MeshStandardMaterial | undefined;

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
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 aRoad;\nattribute float aPad;\nvarying vec2 vRoad;\nvarying float vPad;\nvarying vec3 vW;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRoad = aRoad;\nvPad = aPad;\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uNoise;\nvarying vec2 vRoad;\nvarying float vPad;\nvarying vec3 vW;',
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT}`)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62 + 0.3 * grain - 0.12 * paint, surf);',
      );
  };
  return material;
}
