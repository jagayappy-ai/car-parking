/** Shina izlari, tutun va uchqunlar — oldindan ajratilgan halqa buferlar. */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  UniformsLib,
  UniformsUtils,
  ShaderMaterial,
  Vector3,
} from 'three';
import { puffTexture } from '../world/textures';

const dynamic = (size: number, item: number) => new BufferAttribute(new Float32Array(size * item), item).setUsage(DynamicDrawUsage);

const instanced = (size: number, item: number) => new InstancedBufferAttribute(new Float32Array(size * item), item).setUsage(DynamicDrawUsage);

const SKIDS = 3000;
/** Iz necha soniyada butunlay o'chadi. */
const SKID_LIFE = 45;

class SkidMarks {
  readonly mesh: Mesh;
  private position = dynamic(SKIDS * 4, 3);
  private color = dynamic(SKIDS * 4, 4);
  private born = dynamic(SKIDS * 4, 1);
  private clock = { value: 0 };
  private head = 0;
  private last: ({ l: Vector3; r: Vector3; at: Vector3; alpha: number } | undefined)[] = [];

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', this.position);
    g.setAttribute('color', this.color);
    g.setAttribute('born', this.born);
    const index: number[] = [];
    for (let i = 0; i < SKIDS; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    g.setIndex(index);
    this.mesh = new Mesh(
      g,
      new MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    (this.mesh.material as MeshBasicMaterial).onBeforeCompile = (shader) => {
      shader.uniforms.clock = this.clock;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float born;\nuniform float clock;\nvarying float vFade;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFade = 1.0 - smoothstep(${(SKID_LIFE * 0.3).toFixed(1)}, ${SKID_LIFE}.0, clock - born);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFade;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;');
    };
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(dt: number) {
    this.clock.value += dt;
  }

  lift(wheel: number) {
    this.last[wheel] = undefined;
  }

  add(wheel: number, point: Vector3, normal: Vector3, along: Vector3, width: number, alpha: number) {
    const prev = this.last[wheel];
    if (prev) {
      const d = prev.at.distanceTo(point);
      if (d < 0.22) return;
      if (d > 3) this.last[wheel] = undefined;
    }
    const side = new Vector3().crossVectors(normal, along).setLength(width / 2);
    const at = point.clone().addScaledVector(normal, 0.015);
    const next = { l: at.clone().sub(side), r: at.clone().add(side), at: point.clone(), alpha };
    const from = this.last[wheel];
    this.last[wheel] = next;
    if (!from) return;
    const i = this.head * 4;
    [from.l, from.r, next.r, next.l].forEach((v, k) => {
      this.position.setXYZ(i + k, v.x, v.y, v.z);
      this.color.setXYZW(i + k, 0.008, 0.008, 0.009, (k < 2 ? from.alpha : alpha) * 0.72);
      this.born.setX(i + k, this.clock.value);
    });
    for (const [attr, size] of [[this.position, 3], [this.color, 4], [this.born, 1]] as const) {
      attr.addUpdateRange(i * size, 4 * size);
      attr.needsUpdate = true;
    }
    this.head = (this.head + 1) % SKIDS;
  }
}

const PUFFS = 1400;
const WIND = new Vector3(0.9, 0, 0.35);

class Smoke {
  readonly mesh: Mesh;
  private position = instanced(PUFFS, 3);
  /** o'lcham, shaffoflik, burilish, yer balandligi */
  private data = instanced(PUFFS, 4);
  private velocity = Array.from({ length: PUFFS }, () => new Vector3());
  private age = new Float32Array(PUFFS).fill(99);
  private life = new Float32Array(PUFFS).fill(1);
  private power = new Float32Array(PUFFS);
  private grow = new Float32Array(PUFFS);
  private spin = new Float32Array(PUFFS);
  private head = 0;

  constructor() {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('center', this.position);
    g.setAttribute('data', this.data);
    g.instanceCount = PUFFS;
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: UniformsUtils.merge([UniformsLib.fog, { map: { value: null }, color: { value: new Color('#d9dadb') } }]),
      vertexShader: /* glsl */ `
        attribute vec3 center;
        attribute vec4 data;
        varying vec2 vUv;
        varying float vAlpha;
        varying float vHeight;
        #include <fog_pars_vertex>
        void main() {
          vec4 mvPosition = viewMatrix * vec4(center, 1.0);
          float c = cos(data.z);
          float s = sin(data.z);
          vec2 corner = mat2(c, s, -s, c) * position.xy * data.x;
          mvPosition.xy += corner;
          vUv = position.xy + 0.5;
          // Kameraga juda yaqin va yerga botgan joylari yumshoq yo'qoladi
          vAlpha = data.y * smoothstep(0.6, 3.0, -mvPosition.z);
          vHeight = center.y + dot(vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y).xy, corner) - data.w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform vec3 color;
        varying vec2 vUv;
        varying float vAlpha;
        varying float vHeight;
        #include <fog_pars_fragment>
        void main() {
          float a = texture2D(map, vUv).a * vAlpha * smoothstep(0.0, 0.45, vHeight);
          if (a < 0.004) discard;
          gl_FragColor = vec4(color * mix(0.72, 1.08, clamp(vHeight * 0.6, 0.0, 1.0)), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    material.uniforms.map.value = puffTexture();
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** size — oxirgi o'lchamga ko'paytuvchi (egzoz uchun kichik). */
  emit(at: Vector3, carry: Vector3, intensity: number, size = 1) {
    const i = this.head;
    this.head = (this.head + 1) % PUFFS;
    const spread = 0.4 * size;
    this.position.setXYZ(i, at.x + (Math.random() - 0.5) * spread, at.y + 0.2 * size, at.z + (Math.random() - 0.5) * spread);
    this.velocity[i].set(carry.x * 0.45 + (Math.random() - 0.5) * 1.4, 0.4 + Math.random() * 0.9, carry.z * 0.45 + (Math.random() - 0.5) * 1.4);
    this.age[i] = 0;
    this.life[i] = (2 + Math.random() * 2.2) * (size < 1 ? 0.35 : 1);
    this.power[i] = intensity;
    this.grow[i] = size;
    this.spin[i] = Math.random() * Math.PI * 2;
    this.data.setW(i, at.y - 0.05);
  }

  update(dt: number) {
    for (let i = 0; i < PUFFS; i++) {
      if (this.age[i] >= this.life[i]) {
        this.data.setX(i, 0);
        continue;
      }
      this.age[i] += dt;
      const t = Math.min(1, this.age[i] / this.life[i]);
      const v = this.velocity[i].multiplyScalar(1 - dt * 1.2);
      const wind = dt * t;
      this.position.setXYZ(i, this.position.getX(i) + v.x * dt + WIND.x * wind, this.position.getY(i) + (v.y + 0.22) * dt, this.position.getZ(i) + v.z * dt + WIND.z * wind);
      this.data.setX(i, (0.8 + Math.sqrt(t) * 3.8) * this.grow[i]);
      this.data.setY(i, this.power[i] * 0.55 * Math.min(1, t * 10) * (1 - t) ** 1.5);
      this.data.setZ(i, this.spin[i] + t * (i % 2 ? 1.2 : -1.2));
    }
    this.position.needsUpdate = this.data.needsUpdate = true;
  }
}

const SPARKS = 260;

class Sparks {
  readonly lines: LineSegments;
  private position = dynamic(SPARKS * 2, 3);
  private at = Array.from({ length: SPARKS }, () => new Vector3(0, -999, 0));
  private velocity = Array.from({ length: SPARKS }, () => new Vector3());
  private life = new Float32Array(SPARKS);
  private head = 0;

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', this.position);
    this.lines = new LineSegments(
      g,
      new LineBasicMaterial({ color: new Color(7, 3.2, 0.8), blending: AdditiveBlending, depthWrite: false, transparent: true }),
    );
    this.lines.frustumCulled = false;
  }

  emit(at: Vector3, carry: Vector3, count: number) {
    for (let n = 0; n < count; n++) {
      const i = this.head;
      this.head = (this.head + 1) % SPARKS;
      this.at[i].copy(at);
      this.velocity[i].set((Math.random() - 0.5) * 7, Math.random() * 4.5, (Math.random() - 0.5) * 7).addScaledVector(carry, 0.45);
      this.life[i] = 0.18 + Math.random() * 0.45;
    }
  }

  update(dt: number) {
    for (let i = 0; i < SPARKS; i++) {
      const p = this.at[i];
      if (this.life[i] > 0) {
        this.life[i] -= dt;
        this.velocity[i].y -= 14 * dt;
        p.addScaledVector(this.velocity[i], dt);
      }
      const on = this.life[i] > 0;
      const v = this.velocity[i];
      this.position.setXYZ(i * 2, p.x, on ? p.y : -999, p.z);
      this.position.setXYZ(i * 2 + 1, p.x - v.x * 0.022, on ? p.y - v.y * 0.022 : -999, p.z - v.z * 0.022);
    }
    this.position.needsUpdate = true;
  }
}

export class Effects3D {
  readonly skids = new SkidMarks();
  readonly smoke = new Smoke();
  readonly sparks = new Sparks();
  readonly group = new Group().add(this.skids.mesh, this.smoke.mesh, this.sparks.lines);

  update(dt: number) {
    this.skids.update(dt);
    this.smoke.update(dt);
    this.sparks.update(dt);
  }

  dispose() {
    this.group.children.forEach((o) => (o as Mesh).geometry.dispose());
  }
}
