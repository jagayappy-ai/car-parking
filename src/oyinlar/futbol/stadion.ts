/** Stadion: maydon, darvozalar, tribuna va muxlislar, chiroqlar, yomg'ir. */
import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Scene, Vector3, Vector4, type Texture,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { B, GH, GW, L } from './mantiq';

export type Time = 'kun' | 'kech';
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};
const tex = (c: HTMLCanvasElement) => {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

function pitch(wet: boolean) {
  const W = 126, H = 86, k = 18;
  const [c, g] = canvas(W * k, H * k);
  g.fillStyle = '#435f33';
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, (W / 2) * k, (H / 2) * k);
  const N = 18, w = (2 * L) / N;
  for (let i = -1; i <= N; i++) (g.fillStyle = i % 2 ? '#56783f' : '#4a6a37'), g.fillRect(-L + i * w, -B - 2.5, w, 2 * B + 5);
  // Eskirgan joylar
  for (let i = 0; i < 900; i++) {
    const near = Math.random() < 0.35, x = near ? (Math.random() < 0.5 ? -1 : 1) * (L - Math.random() * 7) : (Math.random() * 2 - 1) * L, z = near ? (Math.random() - 0.5) * 11 : (Math.random() * 2 - 1) * B;
    g.fillStyle = near ? 'rgba(140,125,70,.05)' : Math.random() < 0.5 ? 'rgba(30,60,20,.02)' : 'rgba(150,180,90,.018)';
    g.beginPath();
    g.ellipse(x, z, 0.4 + Math.random() * 1.6, 0.3 + Math.random(), Math.random() * 3, 0, 7);
    g.fill();
  }
  g.strokeStyle = g.fillStyle = 'rgba(240,244,232,.9)';
  g.lineWidth = 0.13;
  const line = (f: () => void) => (g.beginPath(), f(), g.stroke());
  line(() => g.rect(-L, -B, 2 * L, 2 * B));
  line(() => (g.moveTo(0, -B), g.lineTo(0, B)));
  line(() => g.arc(0, 0, 9.15, 0, 7));
  g.beginPath(), g.arc(0, 0, 0.18, 0, 7), g.fill();
  for (const s of [-1, 1]) {
    line(() => g.rect(s > 0 ? L - 16.5 : -L, -20.16, 16.5, 40.32));
    line(() => g.rect(s > 0 ? L - 5.5 : -L, -9.16, 5.5, 18.32));
    g.beginPath(), g.arc(s * (L - 11), 0, 0.16, 0, 7), g.fill();
    line(() => (s > 0 ? g.arc(L - 11, 0, 9.15, Math.PI - 0.927, Math.PI + 0.927) : g.arc(-L + 11, 0, 9.15, -0.927, 0.927)));
    for (const z of [-1, 1]) line(() => g.arc(s * L, z * B, 1, s > 0 ? (z > 0 ? Math.PI : Math.PI / 2) : z > 0 ? -Math.PI / 2 : 0, s > 0 ? (z > 0 ? Math.PI * 1.5 : Math.PI) : z > 0 ? 0 : Math.PI / 2));
  }
  // O't tolalari
  const [n, q] = canvas(256, 256);
  q.fillStyle = '#808080';
  q.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 90 + Math.random() * 90;
    q.strokeStyle = `rgba(${v},${v},${v},.5)`;
    const x = Math.random() * 256, y = Math.random() * 256;
    q.beginPath(), q.moveTo(x, y), q.lineTo(x + (Math.random() - 0.5) * 5, y + 3 + Math.random() * 5), q.stroke();
  }
  const blades = new CanvasTexture(n);
  blades.wrapS = blades.wrapT = RepeatWrapping;
  blades.anisotropy = 8;
  const mat = new MeshStandardMaterial({ map: tex(c), roughness: wet ? 0.5 : 0.95, color: wet ? '#b9c4b4' : '#ffffff' });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uBlades = { value: blades };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position.xz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uBlades;\nvarying vec2 vG;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat bl = texture2D(uBlades, vG * 0.45).r * 0.6 + texture2D(uBlades, vG * 0.071).r * 0.4;\ndiffuseColor.rgb *= 0.62 + bl * 0.76;');
  };
  const m = new Mesh(new PlaneGeometry(W, H).rotateX(-Math.PI / 2), mat);
  m.receiveShadow = true;
  return m;
}

/** To'r: urilgan joyi tashqariga chiqib tebranadi */
function goal(side: number) {
  const g = new Group();
  const white = new MeshStandardMaterial({ color: '#f4f4ef', roughness: 0.35 });
  const post = (x: number, y: number, z: number, h: number, rot?: 'x') => {
    const m = new Mesh(new CylinderGeometry(0.06, 0.06, h, 14), white);
    m.position.set(x, y, z);
    if (rot) m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    g.add(m);
  };
  const x = side * L;
  post(x, GH / 2 + 0.03, -GW - 0.06, GH + 0.12);
  post(x, GH / 2 + 0.03, GW + 0.06, GH + 0.12);
  post(x, GH + 0.06, 0, 2 * GW + 0.24, 'x');
  const [c, q] = canvas(64, 64);
  q.clearRect(0, 0, 64, 64);
  q.strokeStyle = '#ffffff';
  q.lineWidth = 5;
  q.strokeRect(0, 0, 64, 64);
  const t = tex(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  const hit = { value: new Vector4(0, 0, 0, 0) };
  const mat = new MeshBasicMaterial({ map: t, transparent: true, opacity: 0.62, side: DoubleSide, depthWrite: false });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uHit = hit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uHit;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat hd = distance(position, uHit.xyz);\ntransformed.x += ${side.toFixed(1)} * uHit.w * exp(-hd * hd * 0.55);\ntransformed.y += uHit.w * 0.25 * exp(-hd * hd);`);
  };
  const cell = 0.14;
  const sheet = (w: number, h: number, f: (u: number, v: number) => [number, number, number]) => {
    const geo = new PlaneGeometry(1, 1, Math.ceil(w * 3), Math.ceil(h * 3)), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, [a, b, d] = f(u, v);
      p.setXYZ(i, a, b, d);
      uv.setXY(i, (u * w) / cell, (v * h) / cell);
    }
    return geo;
  };
  const D = 2, T = 1.25;
  const back = sheet(2 * GW, GH + 0.2, (u, v) => [x + side * (D + (T - D) * v), v * GH, (u - 0.5) * 2 * GW]);
  const top = sheet(2 * GW, T, (u, v) => [x + side * T * v, GH + 0.06, (u - 0.5) * 2 * GW]);
  const sides = [-1, 1].map((s) => sheet(D, GH, (u, v) => [x + side * u * (D + (T - D) * v), v * GH, s * (GW + 0.02)]));
  const net = new Mesh(mergeGeometries([back, top, ...sides]), mat);
  net.frustumCulled = false;
  g.add(net);
  return { group: g, hit };
}

const ADS = ['Bozor jangi', 'Quvasoy anori', 'Laylak uyi', 'Ipak yo‘li gilam', 'Vodiy choyi', 'Drift garaji', 'Chorsu noni', 'Zarafshon suvi'];
function boards() {
  const [c, g] = canvas(4096, 64);
  const cols = [['#17332c', '#f0e6cf'], ['#7d2a26', '#f6e3bd'], ['#efe4ca', '#7d2a26'], ['#23385e', '#f0e6cf']];
  for (let i = 0; i < 16; i++) {
    const [a, b] = cols[i % 4];
    g.fillStyle = a;
    g.fillRect(i * 256, 0, 256, 64);
    g.fillStyle = b;
    g.font = "800 40px 'Saira Condensed', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(ADS[i % 8], i * 256 + 128, 35, 236);
  }
  const t = tex(c);
  t.wrapS = RepeatWrapping;
  const g3 = new Group();
  const m = new MeshStandardMaterial({ map: t, roughness: 0.6, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.12 });
  const add = (w: number, x: number, z: number, ry: number) => {
    const geo = new PlaneGeometry(w, 0.95), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * w) / 72);
    const q = new Mesh(geo, m);
    q.position.set(x, 0.5, z);
    q.rotation.y = ry;
    g3.add(q);
  };
  add(112, 0, -B - 5, 0);
  add(112, 0, B + 6, Math.PI);
  add(74, -L - 6.5, 0, Math.PI / 2);
  add(74, L + 6.5, 0, -Math.PI / 2);
  return g3;
}

export interface Stadium {
  scene: Scene;
  sun: DirectionalLight;
  update: (dt: number, focus: Vector3) => void;
  hitNet: (side: number, x: number, y: number, z: number, power: number) => void;
  setNoise: (v: number) => void;
  dispose: () => void;
}

export function stadium(o: { time: Time; rain: boolean; colors: [string, string]; light: boolean }): Stadium {
  const scene = new Scene(), night = o.time === 'kech';
  // Osmon
  const [sc, sg] = canvas(8, 256);
  const gr = sg.createLinearGradient(0, 0, 0, 256);
  const stops = o.rain ? (night ? ['#0c1218', '#1c262e', '#2f3a42'] : ['#6f7f8b', '#93a1aa', '#b4bdc1']) : night ? ['#0a1322', '#15243b', '#3a4a63'] : ['#4f8fc4', '#93bcd8', '#e2dcc4'];
  stops.forEach((s, i) => gr.addColorStop([0.15, 0.55, 0.85][i], s));
  sg.fillStyle = gr;
  sg.fillRect(0, 0, 8, 256);
  scene.background = tex(sc);
  scene.fog = new Fog(stops[1], 110, o.rain ? 210 : 330);
  const sun = new DirectionalLight(night ? '#eef3ff' : o.rain ? '#dfe6ea' : '#fff1d8', night ? 3.4 : o.rain ? 1.5 : 3.1);
  sun.castShadow = !o.light;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 34, bottom: -34, near: 10, far: 150 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = night || o.rain ? 5 : 2.5;
  scene.add(sun, sun.target, new HemisphereLight(night ? '#9fb4d6' : '#cfe2f2', '#4c6a3a', night ? 1.25 : 1.25), new AmbientLight('#ffffff', night ? 0.12 : 0.2));
  const from = night ? new Vector3(22, 62, 34) : new Vector3(-38, 58, 30);

  scene.add(pitch(o.rain), boards());
  const goals = [goal(-1), goal(1)];
  goals.forEach((g) => scene.add(g.group));
  // Burchak bayroqlari
  for (const x of [-L, L]) for (const z of [-B, B]) {
    const p = new Mesh(new CylinderGeometry(0.02, 0.02, 1.5, 6), new MeshStandardMaterial({ color: '#f2ecd8' }));
    p.position.set(x, 0.75, z);
    const f = new Mesh(new PlaneGeometry(0.42, 0.3), new MeshStandardMaterial({ color: '#c9432f', side: DoubleSide }));
    f.position.set(x - Math.sign(x) * 0.21, 1.34, z);
    scene.add(p, f);
  }
  // Tashqi yer va tribunalar
  const outer = new Mesh(new PlaneGeometry(420, 360).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#4a4640', roughness: 1 }));
  outer.position.y = -0.05;
  scene.add(outer);
  const ROWS = 19, RISE = 0.5, DEEP = 0.86;
  const concrete = new MeshStandardMaterial({ color: '#8f8a80', roughness: 0.95 }), roofM = new MeshStandardMaterial({ color: '#d9d2c2', roughness: 0.7, side: DoubleSide }), beam = new MeshStandardMaterial({ color: '#5d6a6c', roughness: 0.6 });
  type Side = { ry: number; dist: number; len: number; full: number };
  const sides: Side[] = [{ ry: 0, dist: B + 8, len: 122, full: 0.9 }, { ry: Math.PI, dist: B + 11, len: 122, full: 0.5 }, { ry: Math.PI / 2, dist: L + 11, len: 78, full: 0.82 }, { ry: -Math.PI / 2, dist: L + 11, len: 78, full: 0.82 }];
  const seats: Matrix4[] = [], tint: Color[] = [];
  const shirts = [o.colors[0], o.colors[0], o.colors[1], '#c9c1b0', '#4c4a52', '#8c3b36', '#38506b', '#d9d5ca', '#6b6a62', '#2e2c30'];
  for (const s of sides) {
    const g = new Group();
    g.rotation.y = s.ry;
    // Pog'onalar
    const pts: number[] = [];
    for (let r = 0; r < ROWS; r++) {
      const y0 = 1.2 + r * RISE, y1 = y0 + RISE, z0 = -s.dist - r * DEEP, z1 = z0 - DEEP, x = s.len / 2 + r * 0.55;
      for (const [a, b] of [[[y0, z0], [y1, z0]], [[y1, z0], [y1, z1]]]) pts.push(-x, a[0], a[1], x, a[0], a[1], x, b[0], b[1], -x, a[0], a[1], x, b[0], b[1], -x, b[0], b[1]);
    }
    const wall = [-s.len / 2, 0, s.len / 2, 1.2];
    pts.push(wall[0], 0, -s.dist, wall[2], 0, -s.dist, wall[2], 1.2, -s.dist, wall[0], 0, -s.dist, wall[2], 1.2, -s.dist, wall[0], 1.2, -s.dist);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    geo.computeVertexNormals();
    g.add(new Mesh(geo, concrete));
    const topY = 1.2 + ROWS * RISE, backZ = -s.dist - ROWS * DEEP;
    const back = new Mesh(new BoxGeometry(s.len + 20, topY + 9, 0.8), new MeshStandardMaterial({ color: '#b9a888', roughness: 0.95 }));
    back.position.set(0, (topY + 9) / 2, backZ - 0.6);
    g.add(back);
    if (s.ry !== Math.PI) {
      const roof = new Mesh(new BoxGeometry(s.len + 20, 0.5, 14), roofM);
      roof.position.set(0, topY + 8.6, backZ + 5.6);
      roof.rotation.x = -0.09;
      g.add(roof);
      for (let x = -s.len / 2; x <= s.len / 2; x += 15) {
        const b = new Mesh(new BoxGeometry(0.4, topY + 8.4, 0.4), beam);
        b.position.set(x, (topY + 8.4) / 2, backZ + 0.4);
        g.add(b);
      }
    }
    scene.add(g);
    g.updateMatrixWorld(true);
    const step = o.light ? 1.25 : 0.68;
    for (let r = 0; r < ROWS; r++)
      for (let x = -s.len / 2 + 0.6; x < s.len / 2 - 0.4; x += step) {
        if (Math.abs((x + 200) % 15) < 1.1 || Math.random() > s.full * (0.75 + 0.25 * Math.sin(x * 0.12 + r))) continue;
        const m = new Matrix4().makeScale(1, 0.94 + Math.random() * 0.14, 1);
        m.setPosition(x + (Math.random() - 0.5) * 0.16, 1.2 + (r + 1) * RISE, -s.dist - r * DEEP - 0.5);
        seats.push(m.premultiply(g.matrixWorld));
        tint.push(new Color(shirts[Math.floor(Math.random() * shirts.length)]).multiplyScalar(0.75 + Math.random() * 0.4));
      }
  }
  // Muxlis: gavda, bosh, qo'llar; gol bo'lsa sakraydi
  const partOf = (g: BufferGeometry, k: number) => {
    const q = g.index ? g.toNonIndexed() : g;
    q.setAttribute('kind', new BufferAttribute(new Float32Array(q.attributes.position.count).fill(k), 1));
    q.deleteAttribute('uv');
    return q;
  };
  const fan = mergeGeometries([partOf(new BoxGeometry(0.42, 0.56, 0.26).translate(0, 0.42, 0), 0), partOf(new IcosahedronGeometry(0.125, 0).translate(0, 0.86, 0), 1), partOf(new BoxGeometry(0.4, 0.2, 0.42).translate(0, 0.14, 0.16), 3), partOf(new BoxGeometry(0.09, 0.42, 0.09).translate(0.26, 0.5, 0.04), 2), partOf(new BoxGeometry(0.09, 0.42, 0.09).translate(-0.26, 0.5, 0.04), 2)]);
  const uJoy = { value: 0 }, uTime = { value: 0 };
  const fanM = new MeshStandardMaterial({ roughness: 0.95 });
  fanM.onBeforeCompile = (s) => {
    s.uniforms.uJoy = uJoy;
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind;\nuniform float uJoy;\nuniform float uTime;\nvarying float vKind;\nvarying float vId;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vKind = kind; vId = fract(float(gl_InstanceID) * 0.6180339);
        float hop = max(0.0, sin(uTime * (6.0 + vId * 4.0) + vId * 40.0));
        float lively = smoothstep(1.0 - uJoy, 1.15 - uJoy, vId * 0.9 + 0.1);
        transformed.y += hop * 0.3 * lively + sin(uTime * 1.3 + vId * 30.0) * 0.012;
        if (kind > 1.5 && kind < 2.5) transformed.y += lively * 0.5;
        transformed.x += sin(uTime * 0.7 + vId * 50.0) * 0.02;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind;\nvarying float vId;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vKind > 0.5 && vKind < 1.5) diffuseColor.rgb = mix(vec3(0.62, 0.4, 0.27), vec3(0.25, 0.15, 0.1), step(0.62, fract(vId * 7.0)) * 0.5);\nelse if (vKind > 2.5) diffuseColor.rgb = vec3(0.12, 0.13, 0.17);');
  };
  const crowd = new InstancedMesh(fan, fanM, seats.length);
  seats.forEach((m, i) => (crowd.setMatrixAt(i, m), crowd.setColorAt(i, tint[i])));
  crowd.frustumCulled = false;
  scene.add(crowd);
  // Chiroq ustunlari
  const lampM = new MeshBasicMaterial({ color: night ? '#fffdf2' : '#c9cdd0', fog: false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const pole = new Mesh(new CylinderGeometry(0.5, 0.9, 38, 8), beam);
    pole.position.set(x * 74, 19, z * 62);
    const head = new Mesh(new BoxGeometry(9, 5.4, 0.8), beam);
    head.position.set(x * 74, 40, z * 62);
    head.lookAt(0, 0, 0);
    scene.add(pole, head);
    for (let i = 0; i < 12; i++) {
      const b = new Mesh(new PlaneGeometry(1.5, 1.2), lampM);
      b.position.set(-3 + (i % 4) * 2, -1.6 + Math.floor(i / 4) * 1.6, 0.45);
      head.add(b);
    }
  }
  // Yomg'ir
  let rain: LineSegments | null = null;
  if (o.rain) {
    const N = 1300, a = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 90, y = Math.random() * 34, z = (Math.random() - 0.5) * 70;
      a.set([x, y, z, x + 0.05, y + 0.75, z], i * 6);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(a, 3));
    rain = new LineSegments(g, new LineBasicMaterial({ color: '#c7d2d8', transparent: true, opacity: 0.32 }));
    rain.frustumCulled = false;
    scene.add(rain);
  }
  const net = [0, 0];
  let joy = 0.04;
  return {
    scene, sun,
    update(dt, focus) {
      uTime.value += dt;
      uJoy.value += (joy - uJoy.value) * Math.min(1, dt * 3);
      const k = 2;
      const fx = Math.round(focus.x / k) * k, fz = Math.round((focus.z * 0.5) / k) * k;
      sun.target.position.set(fx, 0, fz);
      sun.position.set(fx + from.x, from.y, fz + from.z);
      goals.forEach((g, i) => {
        net[i] = Math.max(0, net[i] - dt);
        const t = 1.6 - net[i];
        g.hit.value.w = net[i] > 0 ? Math.exp(-t * 2.6) * Math.cos(t * 13) * 0.75 : 0;
      });
      if (rain) {
        const p = rain.geometry.attributes.position as BufferAttribute, a = p.array as Float32Array;
        for (let i = 0; i < a.length; i += 6) {
          let y = a[i + 1] - dt * 24;
          if (y < 0) y += 34;
          a[i + 1] = y;
          a[i + 4] = y + 0.75;
        }
        p.needsUpdate = true;
        rain.position.set(focus.x, 0, focus.z + 12);
      }
    },
    hitNet(side, x, y, z) {
      const i = side < 0 ? 0 : 1;
      if (net[i] > 1.2) return;
      net[i] = 1.6;
      goals[i].hit.value.set(x, y, z, 0);
    },
    setNoise: (v) => (joy = v),
    dispose() {
      scene.traverse((q) => {
        const m = q as Mesh;
        m.geometry?.dispose?.();
        for (const mat of [m.material].flat()) if (mat) {
          for (const v of Object.values(mat)) if ((v as Texture)?.isTexture) (v as Texture).dispose();
          mat.dispose();
        }
      });
      (scene.background as Texture).dispose();
    },
  };
}
