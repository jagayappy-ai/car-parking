/**
 * Modellarni tekshirish va kartalar uchun rasm olish studiyasi (faqat `npm run dev` da: /studio.html).
 * Playwright skriptlari window.studio orqali boshqaradi. Saytga chiqmaydi.
 */
import {
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Group,
  type LOD,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshNormalMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
  ACESFilmicToneMapping,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { VEHICLES, defaultTuning, vehicleById, type CarId, type Tuning } from '../vehicles/specs';
import { loadModel, modelFile } from '../model/glb';
import { buildVisual, type Visual } from '../model/visual';
import { emptyDamage, syncDamage, type DamageState } from '../model/patch';

const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.toneMapping = ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
document.body.append(renderer.domElement);

const scene = new Scene();
const camera = new PerspectiveCamera(30, 1, 0.05, 100);
const key = new DirectionalLight('#fff4e6', 2.2);
key.position.set(5, 8, -4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0003;
key.shadow.normalBias = 0.02;
Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
const fill = new DirectionalLight('#bcd0ea', 0.9);
fill.position.set(-6, 4, 3);
scene.add(key, fill, new AmbientLight('#ffffff', 0.25));
const floor = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#74787d', roughness: 0.85 }));
floor.receiveShadow = true;
const catcher = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.42 }));
catcher.receiveShadow = true;
catcher.visible = false;
scene.add(floor, catcher);
const holder = new Group();
scene.add(holder);

const envReady = new Promise<void>((resolve) => {
  new HDRLoader().load('/env/studio.hdr', (t) => {
    t.mapping = EquirectangularReflectionMapping;
    scene.environment = new PMREMGenerator(renderer).fromEquirectangular(t).texture;
    scene.environmentIntensity = 0.85;
    resolve();
  }, undefined, () => resolve());
});

let visual: Visual | undefined;

interface View {
  /** 0 — oldidan, 90 — o'ngidan, 180 — orqasidan (daraja) */
  yaw?: number;
  pitch?: number;
  dist?: number;
  fov?: number;
  at?: [number, number, number];
}

const api = {
  ids: () => VEHICLES.map((v) => v.id),
  spec: (id: CarId) => vehicleById(id),
  async load(id: CarId, patch: Partial<Tuning> = {}, damage?: DamageState) {
    await envReady;
    const spec = vehicleById(id);
    const tune = { ...defaultTuning(spec), ...patch };
    const t0 = performance.now();
    const glb = await loadModel(modelFile(spec));
    const t1 = performance.now();
    holder.clear();
    visual = buildVisual(spec, glb, tune);
    syncDamage(damage ?? emptyDamage(), visual.u);
    holder.add(visual.root);
    api.lod('near');
    const box = new Box3().setFromObject(visual.root);
    const size = box.getSize(new Vector3());
    let tris = 0;
    let meshes = 0;
    visual.root.traverseVisible((o) => {
      const g = (o as Mesh).geometry;
      if (!(o as Mesh).isMesh || !g || !((o as Mesh).material as { colorWrite?: boolean }).colorWrite) return;
      meshes++;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    return { id, glb: !!glb, load: Math.round(t1 - t0), build: Math.round(performance.now() - t1), size: size.toArray().map((v) => +v.toFixed(3)), minY: +box.min.y.toFixed(3), tris: Math.round(tris), meshes, wheels: visual.wheels.length };
  },
  /** GLB faylni hech qanday ishlovsiz ko'rsatadi (asl ko'rinish bilan solishtirish uchun). */
  async raw(url: string, length = 4.7, turn = 0) {
    await envReady;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene: model, parser } = await loader.loadAsync(url);
    holder.clear();
    visual = undefined;
    const g = new Group();
    g.add(model);
    g.rotation.y = (turn * Math.PI) / 180;
    g.updateMatrixWorld(true);
    let box = new Box3().setFromObject(g);
    const raw = box.getSize(new Vector3());
    const k = length / Math.max(raw.x, raw.z);
    g.scale.setScalar(k);
    g.updateMatrixWorld(true);
    box = new Box3().setFromObject(g);
    const c = box.getCenter(new Vector3());
    g.position.set(-c.x, -box.min.y, -c.z);
    holder.add(g);
    const parts: { name: string; mat: string; tris: number; min: number[]; max: number[] }[] = [];
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const b = new Box3().setFromObject(mesh);
      const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      parts.push({ name: `${mesh.parent?.name ?? ''}/${mesh.name}`, mat: m.name, tris: Math.round((mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3), min: b.min.toArray().map((v) => +v.toFixed(2)), max: b.max.toArray().map((v) => +v.toFixed(2)) });
      mesh.castShadow = mesh.receiveShadow = true;
    });
    return { url, raw: raw.toArray(), size: box.getSize(new Vector3()).toArray().map((v) => +v.toFixed(3)), asset: parser.json.asset, parts };
  },
  /** Fon: 'floor' — kulrang pol, 'none' — shaffof (kartalar uchun). */
  background(kind: 'floor' | 'none') {
    floor.visible = kind === 'floor';
    catcher.visible = kind === 'none';
    scene.background = kind === 'floor' ? new Color('#8b9096') : null;
    renderer.setClearAlpha(kind === 'floor' ? 1 : 0);
    document.documentElement.style.background = document.body.style.background = kind === 'floor' ? '' : 'transparent';
  },
  view({ yaw = 35, pitch = 12, dist = 8.2, fov = 30, at = [0, 0.62, 0] }: View = {}) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    const a = (yaw * Math.PI) / 180;
    const p = (pitch * Math.PI) / 180;
    camera.position.set(at[0] + Math.sin(a) * Math.cos(p) * dist, at[1] + Math.sin(p) * dist, at[2] - Math.cos(a) * Math.cos(p) * dist);
    camera.lookAt(...at);
    renderer.info.reset();
    renderer.render(scene, camera);
    return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  },
  /** Yaqin yoki uzoq ko'rinishni majburan yoqadi (o'yinda masofaga qarab o'zi almashadi) */
  lod(level: 'near' | 'far') {
    visual?.root.traverse((o) => {
      const l = o as LOD;
      if (!l.isLOD) return;
      l.autoUpdate = false;
      l.levels.forEach((v, i) => (v.object.visible = level === 'near' ? i === 0 : i === l.levels.length - 1));
    });
  },
  /** Tekshirish: 'normal' — normallar rangi, 'wire' — uchburchaklar */
  debug(mode: '' | 'normal' | 'wire', v: View) {
    scene.overrideMaterial = mode === 'normal' ? new MeshNormalMaterial({ side: DoubleSide }) : mode === 'wire' ? new MeshBasicMaterial({ wireframe: true, color: '#111' }) : null;
    const r = api.view(v);
    scene.overrideMaterial = null;
    return r;
  },
  scene,
  camera,
  renderer,
  get visual() {
    return visual;
  },
};
export type Studio = typeof api;
(window as unknown as { studio: Studio }).studio = api;
api.background('floor');
