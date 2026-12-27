/** 3D futbolchi: bitta umumiy to'r, 13 bo'g'imli skelet, harakatlar koddan. Oldi +z, chapi +x. */
import { Bone, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh, Vector2 } from 'three';
import type { Kit, Man } from './jamoalar';
import type { P } from './mantiq';

const [HIP, SPINE, HEAD, UAL, FAL, UAR, FAR, THL, SHL, FTL, THR, SHR, FTR] = Array.from({ length: 13 }, (_, i) => i);
const REST: [number, number, number, number][] = [
  [-1, 0, 0.95, 0], [HIP, 0, 1.08, 0], [SPINE, 0, 1.5, 0], [SPINE, 0.19, 1.42, 0], [UAL, 0.2, 1.13, 0], [SPINE, -0.19, 1.42, 0], [UAR, -0.2, 1.13, 0],
  [HIP, 0.095, 0.92, 0], [THL, 0.1, 0.5, 0], [SHL, 0.1, 0.09, 0], [HIP, -0.095, 0.92, 0], [THR, -0.1, 0.5, 0], [SHR, -0.1, 0.09, 0],
];
/** qismlar: 0 teri, 1 ko'ylak, 2 shortik, 3 paypoq, 4 butsi, 5 soch, 6 ko'z */
let shared: BufferGeometry | null = null;
function body() {
  if (shared) return shared;
  const pos: number[] = [], part: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
  type W = (y: number) => [number, number, number]; // suyak a, suyak b, b ulushi
  const S = 12;
  const tube = (rings: [y: number, rx: number, rz: number, cx: number, cz: number][], kind: number, w: W, close = true) => {
    const base = pos.length / 3;
    const add = (x: number, y: number, z: number) => {
      pos.push(x, y, z);
      part.push(kind);
      const [a, b, k] = w(y);
      si.push(a, b, 0, 0);
      sw.push(1 - k, k, 0, 0);
    };
    rings.forEach(([y, rx, rz, cx, cz]) => {
      for (let i = 0; i < S; i++) {
        const a = (i / S) * Math.PI * 2;
        add(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz);
      }
    });
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < S; i++) {
      const a = base + j * S + i, b = base + j * S + ((i + 1) % S), c = a + S, d = b + S;
      if (rings[1][0] > rings[0][0]) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
    if (close) {
      for (const j of [0, rings.length - 1]) {
        const [y, , , cx, cz] = rings[j], c = pos.length / 3;
        add(cx, y, cz);
        const up = (j === 0) !== rings[1][0] > rings[0][0];
        for (let i = 0; i < S; i++) {
          const a = base + j * S + i, b = base + j * S + ((i + 1) % S);
          idx.push(...(up ? [c, b, a] : [c, a, b]));
        }
      }
    }
  };
  const ball = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, kind: number, bone: number, from = 0, to = 1, n = 7) =>
    tube(Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (from + ((to - from) * i) / n), r = Math.sin(a); return [cy - Math.cos(a) * ry, Math.max(0.0005, r * rx), Math.max(0.0005, r * rz), cx, cz]; }), kind, () => [bone, bone, 0], false);
  const mix = (a: number, b: number, y0: number, y1: number): W => (y) => [a, b, Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))];
  const torso: W = (y) => (y < 1.02 ? [HIP, SPINE, Math.max(0, (y - 0.9) / 0.24)] : [HIP, SPINE, Math.min(1, 0.5 + (y - 1.02) / 0.16)]);
  tube([[0.905, 0.15, 0.108, 0, 0], [0.95, 0.158, 0.114, 0, 0], [1.06, 0.152, 0.108, 0, 0.004], [1.18, 0.165, 0.113, 0, 0.008], [1.3, 0.186, 0.122, 0, 0.01], [1.385, 0.183, 0.108, 0, 0], [1.43, 0.152, 0.092, 0, -0.004], [1.462, 0.1, 0.075, 0, -0.004], [1.485, 0.062, 0.06, 0, 0]], 1, torso);
  tube([[1.44, 0.056, 0.058, 0, 0.002], [1.56, 0.05, 0.055, 0, 0.012]], 0, mix(SPINE, HEAD, 1.46, 1.54), false);
  // Bosh: iyagi tor
  tube([[1.525, 0.03, 0.035, 0, 0.045], [1.545, 0.052, 0.062, 0, 0.03], [1.585, 0.067, 0.083, 0, 0.018], [1.64, 0.074, 0.094, 0, 0.012], [1.69, 0.074, 0.094, 0, 0.008], [1.735, 0.06, 0.077, 0, 0.004], [1.765, 0.028, 0.036, 0, 0]], 0, () => [HEAD, HEAD, 0]);
  ball(0, 1.627, 0.108, 0.012, 0.02, 0.016, 0, HEAD, 0, 1, 4);
  for (const s of [-1, 1]) ball(s * 0.076, 1.635, 0.008, 0.01, 0.024, 0.016, 0, HEAD, 0, 1, 4), ball(s * 0.029, 1.655, 0.097, 0.011, 0.007, 0.006, 6, HEAD, 0, 1, 4), ball(s * 0.029, 1.677, 0.097, 0.017, 0.004, 0.006, 5, HEAD, 0, 1, 4);
  // Soch: tepasi va orqasi
  tube([[1.585, 0.07, 0.066, 0, -0.027], [1.63, 0.081, 0.083, 0, -0.018], [1.69, 0.083, 0.102, 0, 0.0], [1.735, 0.072, 0.092, 0, 0.002], [1.768, 0.046, 0.06, 0, 0], [1.784, 0.012, 0.016, 0, 0]], 5, () => [HEAD, HEAD, 0]);
  for (const [s, ua, fa, th, sh, ft] of [[1, UAL, FAL, THL, SHL, FTL], [-1, UAR, FAR, THR, SHR, FTR]] as const) {
    const arm: W = (y) => (y > 1.13 ? [ua, fa, Math.max(0, 0.5 - (y - 1.13) / 0.12)] : [ua, fa, Math.min(1, 0.5 + (1.13 - y) / 0.12)]);
    const sh0: W = (y) => (y > 1.36 ? [SPINE, ua, Math.max(0.35, 1 - (y - 1.36) / 0.12)] : arm(y));
    tube([[1.468, 0.02, 0.03, s * 0.135, 0], [1.452, 0.045, 0.052, s * 0.16, 0], [1.415, 0.06, 0.064, s * 0.183, 0], [1.35, 0.062, 0.068, s * 0.198, 0], [1.27, 0.064, 0.069, s * 0.205, 0], [1.19, 0.066, 0.071, s * 0.205, 0]], 1, sh0, false);
    tube([[1.25, 0.047, 0.05, s * 0.202, 0], [1.17, 0.043, 0.046, s * 0.202, 0], [1.12, 0.038, 0.041, s * 0.202, 0], [1.05, 0.041, 0.043, s * 0.202, 0.003], [0.95, 0.031, 0.034, s * 0.202, 0.004], [0.885, 0.024, 0.029, s * 0.202, 0.004]], 0, arm, false);
    ball(s * 0.202, 0.83, 0.008, 0.024, 0.062, 0.038, 0, fa, 0, 1, 5);
    const leg: W = (y) => (y > 0.5 ? [th, sh, Math.max(0, 0.5 - (y - 0.5) / 0.14)] : [th, sh, Math.min(1, 0.5 + (0.5 - y) / 0.14)]);
    const hip: W = (y) => (y > 0.8 ? [HIP, th, Math.max(0.15, 1 - (y - 0.8) / 0.18)] : leg(y));
    tube([[0.975, 0.088, 0.121, s * 0.08, 0], [0.92, 0.096, 0.127, s * 0.086, 0], [0.84, 0.103, 0.124, s * 0.093, 0], [0.74, 0.101, 0.112, s * 0.102, 0], [0.6, 0.103, 0.112, s * 0.106, 0]], 2, hip, false);
    tube([[0.74, 0.078, 0.086, s * 0.1, 0], [0.62, 0.068, 0.075, s * 0.1, 0.002], [0.54, 0.056, 0.062, s * 0.1, 0.004], [0.49, 0.054, 0.061, s * 0.1, 0.006], [0.43, 0.051, 0.057, s * 0.1, 0]], 0, leg, false);
    tube([[0.445, 0.055, 0.062, s * 0.1, -0.004], [0.36, 0.057, 0.066, s * 0.1, -0.012], [0.26, 0.046, 0.053, s * 0.1, -0.008], [0.14, 0.036, 0.041, s * 0.1, -0.002], [0.07, 0.037, 0.044, s * 0.1, 0]], 3, (y) => (y > 0.16 ? leg(y) : [sh, ft, Math.min(1, (0.16 - y) / 0.08)]), false);
    // Butsi
    const b0 = pos.length / 3;
    ball(s * 0.102, 0.045, 0.05, 0.047, 0.048, 0.142, 4, ft, 0, 1, 6);
    for (let i = b0; i < pos.length / 3; i++) pos[i * 3 + 1] = Math.max(0.004, pos[i * 3 + 1]) * (pos[i * 3 + 2] > 0.1 ? 0.78 : 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(si), 4));
  g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(sw), 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return (shared = g);
}

let digits: CanvasTexture | null = null;
function digitTexture() {
  if (digits) return digits;
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 96;
  const x = c.getContext('2d')!;
  x.fillStyle = '#000';
  x.fillRect(0, 0, 640, 96);
  x.fillStyle = '#fff';
  x.font = "800 98px 'Saira Condensed', 'Arial Narrow', sans-serif";
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) x.fillText(String(i), i * 64 + 32, 53, 60);
  digits = new CanvasTexture(c);
  digits.anisotropy = 4;
  return digits;
}
const SKIN = ['#f0c6a2', '#dfa981', '#c98f66', '#a56f4a', '#7a4d33'];
const HAIR = ['#17120f', '#2c1d14', '#4a3020', '#0e0d0e', '#6b4a2c'];

function material(kit: Kit, man: Man) {
  const col = [SKIN[man.skin], kit.shirt, kit.shorts, kit.socks, ['#e9e6dc', '#1c1c20', '#d8582f', '#2f7f86', '#d8b44a'][(man.num * 7) % 5], HAIR[man.hair], '#16110f'].map((c) => new Color(c));
  const u = {
    uCol: { value: col }, uSecond: { value: new Color(kit.second) }, uNumCol: { value: new Color(kit.num) }, uPattern: { value: kit.pattern },
    uNum: { value: new Vector2(man.num > 9 ? Math.floor(man.num / 10) : -1, man.num % 10) }, uDigits: { value: digitTexture() }, uHair: { value: [0.004, -0.012, 0.02, 0.009, 0.013][man.hairKind] },
  };
  const m = new MeshStandardMaterial({ roughness: 0.78, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float part;\nuniform float uHair;\nvarying float vPart;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part;\nvRest = position;\nif (part > 4.5 && part < 5.5 && position.z < 0.09) transformed += objectNormal * uHair;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCol[7];\nuniform vec3 uSecond;\nuniform vec3 uNumCol;\nuniform int uPattern;\nuniform vec2 uNum;\nuniform sampler2D uDigits;\nvarying float vPart;\nvarying vec3 vRest;')
      .replace('#include <color_fragment>', /* glsl */ `
        int pt = int(vPart + 0.5);
        vec3 pc = pt == 0 ? uCol[0] : pt == 1 ? uCol[1] : pt == 2 ? uCol[2] : pt == 3 ? uCol[3] : pt == 4 ? uCol[4] : pt == 5 ? uCol[5] : uCol[6];
        if (pt == 1) {
          float s = 0.0;
          if (uPattern == 1) s = step(0.5, fract(vRest.x * 9.0 + 0.25));
          else if (uPattern == 2) s = step(0.55, fract(vRest.y * 7.5));
          else if (uPattern == 3) s = 1.0 - step(0.045, abs(vRest.x * 0.75 + vRest.y - 1.2));
          else if (uPattern == 4) s = step(0.0, vRest.x);
          if (abs(vRest.x) > 0.18 && vRest.y < 1.215) s = 1.0;
          pc = mix(pc, uSecond, s);
          if (vRest.z < 0.0 && vRest.y > 1.11 && vRest.y < 1.37) {
            float wide = uNum.x < 0.0 ? 0.105 : 0.2;
            float k = 0.5 - vRest.x / wide;
            if (k > 0.0 && k < 1.0) {
              float d = uNum.x < 0.0 ? uNum.y : (k < 0.5 ? uNum.x : uNum.y);
              float f = uNum.x < 0.0 ? k : fract(k * 2.0);
              float n = textureLod(uDigits, vec2((d + 0.06 + f * 0.88) / 10.0, (vRest.y - 1.11) / 0.26), 0.0).r;
              pc = mix(pc, uNumCol, smoothstep(0.35, 0.65, n));
            }
          }
        } else if (pt == 2 && abs(vRest.x) > 0.197) pc = mix(pc, uSecond, 0.8);
        else if (pt == 3 && vRest.y > 0.4) pc = mix(pc, uSecond, 0.85);
        diffuseColor.rgb = pc;`);
  };
  m.customProgramCacheKey = () => 'futbolchi3';
  return m;
}

export const POSE = 13 * 3 + 3;
const sm = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Figure {
  readonly root = new Group();
  readonly mesh: SkinnedMesh;
  private bones: Bone[];
  readonly pose = new Float32Array(POSE);
  private want = new Float32Array(POSE);
  private from = new Float32Array(POSE);
  private key = '';
  private mixT = 1;
  phase = Math.random() * 6;
  constructor(kit: Kit, man: Man) {
    this.bones = REST.map(() => new Bone());
    const at = REST.map(([, x, y, z]) => [x, y, z]);
    REST.forEach(([p, x, y, z], i) => {
      const b = this.bones[i];
      b.rotation.order = 'YXZ';
      if (p < 0) b.position.set(x, y, z);
      else {
        b.position.set(x - at[p][0], y - at[p][1], z - at[p][2]);
        this.bones[p].add(b);
      }
    });
    this.mesh = new SkinnedMesh(body(), material(kit, man));
    this.mesh.add(this.bones[0]);
    this.mesh.bind(new Skeleton(this.bones, at.map(([x, y, z]) => new Matrix4().makeTranslation(-x, -y, -z))));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.root.add(this.mesh);
    this.root.scale.setScalar(man.tall / 1.775);
  }
  dress(kit: Kit, man: Man) {
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.mesh.material = material(kit, man);
    this.root.scale.setScalar(man.tall / 1.775);
  }
  /** Holatga mos poza; holat almashganda 0.13 soniyada silliq o'tadi */
  update(p: P, dt: number, o: { ball: { x: number; y: number; z: number }; holding: boolean; time: number }) {
    const w = this.want;
    w.fill(0);
    const set = (b: number, x: number, y = 0, z = 0) => {
      w[b * 3] = x;
      w[b * 3 + 1] = y;
      w[b * 3 + 2] = z;
    };
    const add = (b: number, x: number, y = 0, z = 0) => {
      w[b * 3] += x;
      w[b * 3 + 1] += y;
      w[b * 3 + 2] += z;
    };
    const Y = 39 + 1;
    const sp = Math.hypot(p.vx, p.vz), fw = p.vx * Math.sin(p.h) + p.vz * Math.cos(p.h), sd = p.vx * Math.cos(p.h) - p.vz * Math.sin(p.h);
    const a = Math.min(1, sp / 7.6), on = Math.min(1, sp / 1.1);
    this.phase += dt * (sp < 0.2 ? 0 : (2.6 + sp * 1.42) * (fw < -0.5 ? -1 : 1)) * 1.12;
    const f = this.phase, back = fw < -0.5;
    const L = p.side > 0;
    // Yugurish, yurish
    const run = (k = 1) => {
      const amp = (0.2 + 0.72 * a) * on * k * (back ? 0.55 : 1), side = on * Math.max(-1, Math.min(1, sd / 4)) * 0.35;
      for (const [th, sh, ft, q] of [[THL, SHL, FTL, f], [THR, SHR, FTR, f + Math.PI]] as const) {
        set(th, -Math.sin(q) * amp - 0.14 * a - 0.05, 0, side * Math.sin(q));
        set(sh, 0.12 + (0.35 + 1.45 * a) * on * k * Math.max(0, Math.cos(q + 0.45)));
        set(ft, -0.1 * on + 0.35 * a * Math.max(0, -Math.sin(q + 0.3)));
      }
      set(UAL, Math.sin(f) * (0.18 + 0.78 * a) * on, 0, 0.13 + 0.05 * a);
      set(UAR, -Math.sin(f) * (0.18 + 0.78 * a) * on, 0, -0.13 - 0.05 * a);
      set(FAL, -0.22 - 1.25 * a - 0.2 * a * Math.sin(f));
      set(FAR, -0.22 - 1.25 * a + 0.2 * a * Math.sin(f));
      set(SPINE, 0.05 + (back ? -0.05 : 0.21 * a), -Math.sin(f) * 0.13 * on);
      set(HIP, 0.03 * a, Math.sin(f) * 0.1 * on, -sd * 0.012);
      set(HEAD, -0.05 - 0.13 * a);
      w[Y] = -0.018 - 0.03 * a + 0.045 * a * Math.abs(Math.cos(f + 0.4));
      if (sp < 0.4) {
        const br = Math.sin(o.time * 1.9 + p.id) * 0.02;
        add(SPINE, br);
        add(UAL, -0.03, 0, br);
      }
    };
    run();
    // To'pga qarash
    const la = Math.atan2(o.ball.x - p.x, o.ball.z - p.z) - p.h, lk = Math.atan2(Math.sin(la), Math.cos(la));
    if (Math.abs(lk) < 2.2) add(HEAD, Math.max(-0.35, Math.min(0.3, -(o.ball.y - 1.4) * 0.12 + 0.12)), Math.max(-0.95, Math.min(0.95, lk * 0.75)));
    const near = Math.hypot(o.ball.x - p.x, o.ball.z - p.z);
    let key = 'run';
    const u = p.dur ? p.at / p.dur : 0;
    if (p.gk && !p.act && sp < 2.6 && near < 34 && !o.holding) {
      key = 'gk';
      set(THL, -0.5, 0, 0.2), set(THR, -0.5, 0, -0.2), set(SHL, 0.85), set(SHR, 0.85), set(FTL, -0.35), set(FTR, -0.35);
      add(THL, -Math.sin(f) * 0.25 * on), add(THR, Math.sin(f) * 0.25 * on);
      set(SPINE, 0.42), set(UAL, -0.5, 0, 0.55), set(UAR, -0.5, 0, -0.55), set(FAL, -0.7), set(FAR, -0.7), add(HEAD, -0.35);
      w[Y] = -0.13 + Math.sin(o.time * 5 + p.id) * 0.012;
    }
    if (o.holding) {
      key = 'hold';
      set(UAL, -0.75, 0, -0.12), set(UAR, -0.75, 0, 0.12), set(FAL, -1.05, 0, -0.3), set(FAR, -1.05, 0, 0.3);
    }
    const K = L ? [THL, SHL, FTL, UAL, UAR, FAL, FAR] : [THR, SHR, FTR, UAR, UAL, FAR, FAL], q = L ? 1 : -1, O = L ? [THR, SHR] : [THL, SHL];
    switch (p.act) {
      case 'kick': case 'pass': {
        key = 'kick';
        const s = p.act === 'kick' ? 1 : 0.55, w1 = sm(0, 0.17, u), w2 = sm(0.17, 0.36, u), w3 = sm(0.5, 1, u);
        const th = 0.85 * s * w1 * (1 - w2) - (0.75 + 0.6 * s) * w2 * (1 - w3), kn = 1.55 * s * w1 * (1 - w2) + 0.12 + 0.35 * w3 * (1 - w3) * 4 * 0.4;
        set(K[0], th, 0, q * 0.12 * w1), set(K[1], kn), set(K[2], 0.45 * w2 * (1 - w3));
        set(O[0], -0.22 * w1 * (1 - w3)), set(O[1], 0.32 * w1 * (1 - w3) + 0.08);
        set(SPINE, 0.12 - 0.22 * s * w1 * (1 - w2) + 0.3 * s * w2 * (1 - w3), q * (0.35 * w1 * (1 - w2) - 0.4 * w2 * (1 - w3)) * s, q * 0.12 * s * w1);
        set(K[3], 0.55 * w2 * s * (1 - w3) + 0.1, 0, q * (0.2 + 0.35 * w1 * s)), set(K[4], -0.75 * w2 * s * (1 - w3) + 0.45 * w1 * (1 - w2) * s, 0, -q * (0.25 + 0.75 * w1 * s * (1 - w3))), set(K[5], -0.5), set(K[6], -0.45);
        w[Y] = -0.045 * w1 * (1 - w3);
        break;
      }
      case 'header': {
        key = 'header';
        const j = Math.sin(Math.min(1, u * 1.15) * Math.PI), h = sm(0.12, 0.34, u);
        w[Y] = 0.4 * j;
        set(SPINE, -0.42 * (1 - h) + 0.45 * h), set(HEAD, -0.2 + 0.45 * h);
        set(THL, 0.25 - 0.5 * h), set(THR, 0.3 - 0.5 * h), set(SHL, 0.95 * j), set(SHR, 0.75 * j);
        set(UAL, -0.5 + 0.7 * h, 0, 0.75), set(UAR, -0.5 + 0.7 * h, 0, -0.75), set(FAL, -0.9), set(FAR, -0.9);
        break;
      }
      case 'tackle': {
        key = 'tackle';
        const s = sm(0, 0.3, u) * (1 - sm(0.6, 1, u));
        add(K[0], -0.9 * s), set(K[1], 0.15), add(O[0], 0.45 * s), add(O[1], 0.55 * s), add(SPINE, 0.12 * s, 0, -q * 0.2 * s), set(K[4], -0.4, 0, -q * 0.9 * s), set(K[3], 0.4, 0, q * 0.7 * s);
        w[Y] = -0.17 * s;
        break;
      }
      case 'slide': {
        key = 'slide';
        const s = sm(0, 0.16, u) * (1 - sm(0.78, 1, u));
        set(HIP, -0.85 * s, 0, q * 0.35 * s), set(SPINE, 0.35 * s, 0, 0), set(HEAD, 0.35 * s);
        set(K[0], -0.72 * s, 0, 0), set(K[1], 0.06), set(K[2], 0.3), set(O[0], -0.95 * s), set(O[1], 1.75 * s);
        set(K[3], 0.9 * s, 0, q * 0.75 * s), set(K[4], 1.0 * s, 0, -q * 0.55 * s), set(FAL, -0.3), set(FAR, -0.3);
        w[Y] = -0.73 * s;
        break;
      }
      case 'fall': {
        key = 'fall';
        const s = sm(0, 0.2, u), g = sm(0.68, 1, u), k = s * (1 - g);
        set(HIP, 1.42 * k, 0, q * 0.4 * k), set(SPINE, 0.12 * k), set(HEAD, -0.45 * k);
        set(THL, -0.2 * k - 0.9 * g * (1 - g) * 4 * 0.6), set(THR, 0.05 * k), set(SHL, 0.5 * k + g * (1 - g) * 4), set(SHR, 0.2 * k + g * (1 - g) * 3);
        set(UAL, -2.2 * k, 0, 0.5 * k), set(UAR, -2.0 * k, 0, -0.5 * k), set(FAL, -0.7), set(FAR, -0.7);
        w[Y] = -0.8 * k - 0.25 * g * (1 - g) * 4;
        break;
      }
      case 'dive': {
        key = 'dive';
        const left = p.dz * Math.cos(p.h + Math.PI / 2) > 0 ? 1 : -1; // z o'qi bo'yicha tomon -> chap/o'ng
        const s = sm(0, 0.24, u), g = sm(0.74, 1, u), k = s * (1 - g), low = p.dy < 0.8;
        if (Math.abs(p.dz) < 0.7) {
          set(THL, -0.8 * k, 0, 0.12), set(THR, -0.8 * k, 0, -0.12), set(SHL, 1.4 * k), set(SHR, 1.4 * k), set(SPINE, 0.5 * k);
          const up = p.dy > 1.5 ? -2.7 : -1.1;
          set(UAL, up * k, 0, 0.1), set(UAR, up * k, 0, -0.1), set(FAL, -0.35), set(FAR, -0.35);
          w[Y] = p.dy > 1.5 ? 0.22 * k : -0.3 * k;
        } else {
          const arc = Math.sin(Math.min(1, u / 0.5) * Math.PI) * (low ? 0.05 : 0.5);
          set(HIP, 0.1, 0, -left * 1.32 * k), set(SPINE, 0.08, 0, -left * 0.16 * k);
          set(UAL, -2.75 * k, 0, 0.12), set(UAR, -2.75 * k, 0, -0.12), set(FAL, -0.18), set(FAR, -0.18);
          set(left > 0 ? THR : THL, -0.75 * k), set(left > 0 ? SHR : SHL, 1.1 * k), set(left > 0 ? THL : THR, 0.18 * k), set(left > 0 ? SHL : SHR, 0.25 * k);
          w[Y] = (-0.74 + arc + (low ? 0 : 0.18 * (1 - u))) * k;
        }
        break;
      }
      case 'hold': case 'throw': {
        key = 'throw';
        const r = p.act === 'throw' ? sm(0.35, 0.62, u) : 0;
        set(UAL, -2.95 + 1.55 * r, 0, -0.12), set(UAR, -2.95 + 1.55 * r, 0, 0.12), set(FAL, -0.75 + 0.6 * r), set(FAR, -0.75 + 0.6 * r);
        set(SPINE, -0.22 + 0.55 * r), set(HEAD, 0.05), set(THL, -0.25), set(THR, 0.25), set(SHL, 0.12), set(SHR, 0.15);
        break;
      }
      case 'joy': {
        key = 'joy';
        const j = p.at > 3.2 ? Math.abs(Math.sin(p.at * 6)) : 0;
        set(UAL, -2.5 - j * 0.3, 0, 0.65), set(UAR, -2.5 - j * 0.3, 0, -0.65), set(FAL, -0.25), set(FAR, -0.25), set(SPINE, -0.12), set(HEAD, -0.25);
        w[Y] = j * 0.22;
        break;
      }
      case 'sad':
        key = 'sad';
        set(UAL, -2.3, 0, 0.35), set(UAR, -2.3, 0, -0.35), set(FAL, -2.2, 0, -0.4), set(FAR, -2.2, 0, 0.4), set(SPINE, 0.15), set(HEAD, 0.35);
        break;
    }
    if (key !== this.key) {
      this.from.set(this.pose);
      this.key = key;
      this.mixT = 0;
    }
    this.mixT = Math.min(1, this.mixT + dt / (key === 'kick' || key === 'dive' ? 0.07 : 0.16));
    const m = sm(0, 1, this.mixT);
    for (let i = 0; i < POSE; i++) this.pose[i] = this.from[i] + (w[i] - this.from[i]) * m;
    this.place(p.x, p.y, p.z, p.h);
  }
  place(x: number, y: number, z: number, h: number) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = h;
    this.draw();
  }
  draw() {
    const p = this.pose;
    for (let i = 0; i < 13; i++) this.bones[i].rotation.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    this.bones[0].position.set(p[39], 0.95 + p[40], p[41]);
  }
  dispose() {
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.mesh.skeleton.dispose();
  }
}
