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
  NormalBlending,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  UniformsLib,
  UniformsUtils,
  ShaderMaterial,
  Vector3,
} from 'three';
import { puffTexture } from '../world/textures';
import { sky } from '../world/sky';
import { heightAt } from '../world/terrain';

const dynamic = (size: number, item: number) => new BufferAttribute(new Float32Array(size * item), item).setUsage(DynamicDrawUsage);

const instanced = (size: number, item: number) => new InstancedBufferAttribute(new Float32Array(size * item), item).setUsage(DynamicDrawUsage);

const SKIDS = 6000;
/** Iz necha soniyada butunlay o'chadi. */
const SKID_LIFE = 120;

class SkidMarks {
  readonly mesh: Mesh;
  private position = dynamic(SKIDS * 4, 3);
  private color = dynamic(SKIDS * 4, 4);
  private born = dynamic(SKIDS * 4, 1);
  /** 0 = chap chekka, 1 = o'ng chekka: yumshoq chetlar va protektor chiziqlari uchun */
  private edge = dynamic(SKIDS * 4, 1);
  private clock = { value: 0 };
  private head = 0;
  private last: ({ l: Vector3; r: Vector3; at: Vector3; alpha: number } | undefined)[] = [];

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', this.position);
    g.setAttribute('color', this.color);
    g.setAttribute('born', this.born);
    g.setAttribute('edge', this.edge);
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
        .replace('#include <common>', '#include <common>\nattribute float born;\nattribute float edge;\nuniform float clock;\nvarying float vFade;\nvarying float vEdge;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvEdge = edge;\nvFade = 1.0 - smoothstep(${(SKID_LIFE * 0.3).toFixed(1)}, ${SKID_LIFE}.0, clock - born);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFade;\nvarying float vEdge;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float across = abs(vEdge * 2.0 - 1.0);
          float tread = 0.84 + 0.16 * cos(vEdge * 18.85);
          diffuseColor.a *= vFade * tread * (1.0 - smoothstep(0.52, 1.0, across));`,
        );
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
      // Tez ketayotganda segmentlar siyrakroq: bufer uzoq to'lmaydi, burilishda ham silliq
      const gap = Math.min(0.9, 0.25 + along.length() * 0.02);
      const d = prev.at.distanceTo(point);
      if (d < gap) return;
      if (d > 6) this.last[wheel] = undefined;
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
      this.edge.setX(i + k, k === 0 || k === 3 ? 0 : 1);
    });
    for (const [attr, size] of [[this.position, 3], [this.color, 4], [this.born, 1], [this.edge, 1]] as const) {
      attr.addUpdateRange(i * size, 4 * size);
      attr.needsUpdate = true;
    }
    this.head = (this.head + 1) % SKIDS;
  }
}

const PUFFS = 1400;
const SPRAY = 700;
const WIND = new Vector3(0.9, 0, 0.35);

interface SmokeOptions {
  count: number;
  color: string;
  /** umr va o'lcham ko'paytuvchilari */
  life: number;
  size: number;
  alpha: number;
}

const WHITE = new Color(1, 1, 1);

export class Smoke {
  readonly mesh: Mesh;
  private PUFFS: number;
  private position;
  /** o'lcham, shaffoflik, burilish, yer balandligi */
  private data;
  /** Har puff o'z rangida: ikki o'yinchining tutuni har xil bo'lishi mumkin */
  private tint;
  /** Yoritilganlik; berilmasa kun vaqtidan */
  lit: number | null = null;
  private velocity: Vector3[];
  private age: Float32Array;
  private life: Float32Array;
  private power: Float32Array;
  private grow: Float32Array;
  private spin: Float32Array;
  private head = 0;
  private opts: SmokeOptions;

  constructor(opts: SmokeOptions = { count: PUFFS, color: '#ffffff', life: 1, size: 1, alpha: 0.55 }) {
    const PUFFS = opts.count;
    this.opts = opts;
    this.PUFFS = PUFFS;
    this.position = instanced(PUFFS, 3);
    this.data = instanced(PUFFS, 4);
    this.tint = instanced(PUFFS, 3);
    this.velocity = Array.from({ length: PUFFS }, () => new Vector3());
    this.age = new Float32Array(PUFFS).fill(99);
    this.life = new Float32Array(PUFFS).fill(1);
    this.power = new Float32Array(PUFFS);
    this.grow = new Float32Array(PUFFS);
    this.spin = new Float32Array(PUFFS);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('center', this.position);
    g.setAttribute('data', this.data);
    g.setAttribute('tint', this.tint);
    g.instanceCount = PUFFS;
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: UniformsUtils.merge([UniformsLib.fog, { map: { value: null }, color: { value: new Color(opts.color) }, uLit: { value: 1 } }]),
      vertexShader: /* glsl */ `
        attribute vec3 center;
        attribute vec4 data;
        attribute vec3 tint;
        varying vec3 vTint;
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
          vTint = tint;
          // Kameraga juda yaqin va yerga botgan joylari yumshoq yo'qoladi
          vAlpha = data.y * smoothstep(0.6, 3.0, -mvPosition.z);
          vHeight = center.y + dot(vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y).xy, corner) - data.w;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform vec3 color;
        uniform float uLit;
        varying vec3 vTint;
        varying vec2 vUv;
        varying float vAlpha;
        varying float vHeight;
        #include <fog_pars_fragment>
        void main() {
          float a = texture2D(map, vUv).a * vAlpha * smoothstep(0.0, 0.45, vHeight);
          if (a < 0.004) discard;
          gl_FragColor = vec4(color * vTint * uLit * mix(0.72, 1.08, clamp(vHeight * 0.6, 0.0, 1.0)), a);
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
  emit(at: Vector3, carry: Vector3, intensity: number, size = 1, tint: Color = WHITE) {
    const i = this.head;
    this.head = (this.head + 1) % this.PUFFS;
    const spread = 0.4 * size;
    this.position.setXYZ(i, at.x + (Math.random() - 0.5) * spread, at.y + 0.2 * size, at.z + (Math.random() - 0.5) * spread);
    this.velocity[i].set(carry.x * 0.45 + (Math.random() - 0.5) * 1.4, 0.4 + Math.random() * 0.9, carry.z * 0.45 + (Math.random() - 0.5) * 1.4);
    this.age[i] = 0;
    this.life[i] = (2 + Math.random() * 2.2) * (size < 1 ? 0.35 : 1) * this.opts.life;
    this.power[i] = intensity;
    this.grow[i] = size;
    this.spin[i] = Math.random() * Math.PI * 2;
    this.data.setW(i, at.y - 0.05);
    this.tint.setXYZ(i, tint.r, tint.g, tint.b);
    this.tint.needsUpdate = true;
  }

  update(dt: number) {
    (this.mesh.material as ShaderMaterial).uniforms.uLit.value = this.lit ?? 1 - 0.84 * sky.night;
    for (let i = 0; i < this.PUFFS; i++) {
      if (this.age[i] >= this.life[i]) {
        this.data.setX(i, 0);
        continue;
      }
      this.age[i] += dt;
      const t = Math.min(1, this.age[i] / this.life[i]);
      const v = this.velocity[i].multiplyScalar(1 - dt * 1.2);
      const wind = dt * t;
      this.position.setXYZ(i, this.position.getX(i) + v.x * dt + WIND.x * wind, this.position.getY(i) + (v.y + 0.22) * dt, this.position.getZ(i) + v.z * dt + WIND.z * wind);
      this.data.setX(i, (0.8 + Math.sqrt(t) * 3.8) * this.grow[i] * this.opts.size);
      this.data.setY(i, this.power[i] * this.opts.alpha * Math.min(1, t * 10) * (1 - t) ** 1.5);
      this.data.setZ(i, this.spin[i] + t * (i % 2 ? 1.2 : -1.2));
    }
    this.position.needsUpdate = this.data.needsUpdate = true;
  }
}

const SPARKS = 260;

interface SparkOptions {
  count: number;
  color: Color;
  /** true: yorqin uchqun, false: oddiy parcha (kechasi qorayadi) */
  glow: boolean;
  speed: number;
  life: number;
  gravity: number;
  trail: number;
}

const SPARK_OPTS: SparkOptions = { count: SPARKS, color: new Color(7, 3.2, 0.8), glow: true, speed: 1, life: 1, gravity: 14, trail: 0.022 };

class Sparks {
  readonly lines: LineSegments;
  private SPARKS: number;
  private opts: SparkOptions;
  private position;
  private at;
  private velocity;
  private life;
  private head = 0;

  constructor(opts: SparkOptions = SPARK_OPTS) {
    this.opts = opts;
    this.SPARKS = opts.count;
    this.position = dynamic(opts.count * 2, 3);
    this.at = Array.from({ length: opts.count }, () => new Vector3(0, -999, 0));
    this.velocity = Array.from({ length: opts.count }, () => new Vector3());
    this.life = new Float32Array(opts.count);
    const g = new BufferGeometry();
    g.setAttribute('position', this.position);
    this.lines = new LineSegments(
      g,
      new LineBasicMaterial({ color: opts.color.clone(), blending: opts.glow ? AdditiveBlending : NormalBlending, depthWrite: false, transparent: true }),
    );
    this.lines.frustumCulled = false;
  }

  emit(at: Vector3, carry: Vector3, count: number) {
    for (let n = 0; n < count; n++) {
      const i = this.head;
      this.head = (this.head + 1) % this.SPARKS;
      this.at[i].copy(at);
      const k = this.opts.speed;
      this.velocity[i].set((Math.random() - 0.5) * 7 * k, Math.random() * 4.5 * k, (Math.random() - 0.5) * 7 * k).addScaledVector(carry, 0.45);
      this.life[i] = (0.18 + Math.random() * 0.45) * this.opts.life;
    }
  }

  update(dt: number) {
    if (!this.opts.glow) (this.lines.material as LineBasicMaterial).color.copy(this.opts.color).multiplyScalar(1 - 0.82 * sky.night);
    for (let i = 0; i < this.SPARKS; i++) {
      const p = this.at[i];
      if (this.life[i] > 0) {
        this.life[i] -= dt;
        this.velocity[i].y -= this.opts.gravity * dt;
        p.addScaledVector(this.velocity[i], dt);
        if (!this.opts.glow) {
          // parchalar yerga tushib yotadi
          const gy = heightAt(p.x, p.z) + 0.02;
          if (p.y < gy) {
            p.y = gy;
            this.velocity[i].set(0, 0, 0);
          }
        }
      }
      const on = this.life[i] > 0;
      const v = this.velocity[i];
      this.position.setXYZ(i * 2, p.x, on ? p.y : -999, p.z);
      const tr = this.opts.trail;
      const base = this.opts.glow ? 0 : 0.035;
      this.position.setXYZ(i * 2 + 1, p.x - v.x * tr - base, on ? p.y - v.y * tr : -999, p.z - v.z * tr - base * 0.6);
    }
    this.position.needsUpdate = true;
  }
}

export class Effects3D {
  readonly skids = new SkidMarks();
  readonly smoke = new Smoke();
  /** Yomg'irda g'ildirak orqasidagi suv changi */
  readonly spray = new Smoke({ count: SPRAY, color: '#c3ccd3', life: 0.55, size: 0.5, alpha: 0.42 });
  /** Tuproq/o't ustida g'ildiraklardan ko'tariladigan chang */
  readonly dust = new Smoke({ count: 900, color: '#a89574', life: 0.7, size: 0.9, alpha: 0.36 });
  readonly sparks = new Sparks();
  /** Urilishda sachraydigan oyna/plastik parchalari */
  readonly debris = new Sparks({ count: 140, color: new Color('#d3dbe0'), glow: false, speed: 0.85, life: 3.2, gravity: 17, trail: 0.05 });
  readonly group = new Group().add(this.skids.mesh, this.smoke.mesh, this.spray.mesh, this.dust.mesh, this.sparks.lines, this.debris.lines);

  update(dt: number) {
    this.skids.update(dt);
    this.smoke.update(dt);
    this.spray.update(dt);
    this.dust.update(dt);
    this.sparks.update(dt);
    this.debris.update(dt);
  }

  dispose() {
    this.group.children.forEach((o) => (o as Mesh).geometry.dispose());
  }
}
