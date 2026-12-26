/** Garaj: o'rtada tanlangan mashina, atrofida 3D xona. Sichqoncha bilan aylantiriladi. */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, Color, Group, MathUtils, Mesh, PCFShadowMap, PMREMGenerator, PerspectiveCamera, Scene, Vector3, type WebGLRenderTarget } from 'three';
import { useGame } from '../state/game';
import { useGarage, type Focus } from '../state/garage';
import { useSettings } from '../state/settings';
import { syncDamage } from '../model/patch';
import { cabinPoints } from '../model/cockpit';
import { vehicleById, type VehicleSpec } from '../vehicles/specs';
import { useVisual } from '../model/useVisual';
import { wheelSize } from '../model/visual';
import { Smoke } from './fx';
import { Screen, warmUp } from './Screen';
import { ROOM, buildRoom } from './garage/room';
import { MirrorFloor, mirror } from './garage/MirrorFloor';

/** Kamera holati (daraja, metr): tyuning bo'limi ochilganda shu joyga suriladi */
function viewOf(focus: Focus, s: VehicleSpec): { yaw: number; pitch: number; dist: number; at: [number, number, number] } {
  const L = s.length / 2;
  if (s.kind === 'bike') return { yaw: focus === 'rear' ? 150 : 48, pitch: 8, dist: 3.5, at: [0, 0.62, 0] };
  switch (focus) {
    case 'front': return { yaw: 24, pitch: 9, dist: 4.1, at: [0, 0.5, -L + 0.5] };
    case 'rear': return { yaw: 156, pitch: 11, dist: 4.3, at: [0, 0.55, L - 0.5] };
    case 'side': return { yaw: 88, pitch: 6, dist: 5.6, at: [0, 0.55, 0] };
    case 'wheel': return { yaw: 58, pitch: 5, dist: 2.7, at: [s.width / 2 - 0.1, s.wheelRadius + 0.04, (s.axleZ ?? -s.wheelbase / 2)] };
    case 'hood': return { yaw: 32, pitch: 27, dist: 4.4, at: [0, 0.72, -L * 0.45] };
    case 'wing': return { yaw: 148, pitch: 17, dist: 4.5, at: [0, 0.85, L - 0.55] };
    default: return { yaw: 38, pitch: 8, dist: s.length > 4.85 ? 7.1 : 6.8, at: [0, 0.34, 0] };
  }
}

function CameraMan({ spec }: { spec: VehicleSpec }) {
  const gl = useThree((s) => s.gl);
  const focus = useGarage((s) => s.focus);
  const screen = useGarage((s) => s.screen);
  const goal = useRef({ yaw: 38, pitch: 7.5, dist: 6.4, at: new Vector3(0, 0.6, 0) });
  const now = useRef({ yaw: 62, pitch: 12, dist: 7.2, at: new Vector3(0, 0.6, 0), shift: 0, idle: 0, sway: 0 });

  useEffect(() => {
    const v = viewOf(focus, spec);
    const g = goal.current;
    // Eng qisqa yo'l bilan buriladi
    g.yaw += ((((v.yaw - g.yaw) % 360) + 540) % 360) - 180;
    g.pitch = v.pitch;
    g.dist = v.dist;
    g.at.set(...v.at);
  }, [focus, spec, screen]);

  useEffect(() => {
    const el = gl.domElement;
    let drag = false;
    const down = () => (drag = true);
    const up = () => (drag = false);
    const move = (e: PointerEvent) => {
      if (!drag) return;
      goal.current.yaw -= e.movementX * 0.32;
      goal.current.pitch = MathUtils.clamp(goal.current.pitch + e.movementY * 0.16, 1.5, 42);
      now.current.idle = 0;
    };
    const wheel = (e: WheelEvent) => {
      goal.current.dist = MathUtils.clamp(goal.current.dist * (1 + Math.sign(e.deltaY) * 0.07), 2.1, 7.6);
      now.current.idle = 0;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointermove', move);
    el.addEventListener('wheel', wheel, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointermove', move);
      el.removeEventListener('wheel', wheel);
    };
  }, [gl]);

  useFrame(({ camera, size, clock }, raw) => {
    const cam = camera as PerspectiveCamera;
    const dt = Math.min(raw, 0.05);
    const g = goal.current;
    const n = now.current;
    const inside = useGame.getState().inside && spec.kind === 'car';
    if (inside) {
      const tune = useSettings.getState().tunings[spec.id];
      const [x, y, z] = cabinPoints(spec).eye;
      cam.position.set(x, y + tune.rideHeight / 100, z);
      cam.lookAt(x + Math.sin(clock.elapsedTime * 0.25) * 0.5, y - 0.12, z - 3);
      if (cam.fov !== 72) {
        cam.fov = 72;
        cam.near = 0.06;
        cam.clearViewOffset();
        cam.updateProjectionMatrix();
      }
      return;
    }
    const k = 1 - Math.exp(-dt * 4.2);
    n.idle += dt;
    // Harakatsiz turganda kamera sekin suziladi
    n.sway += ((screen === 'main' && n.idle > 3 ? 1 : 0) - n.sway) * Math.min(1, dt * 0.6);
    n.yaw += (g.yaw - n.yaw) * k;
    n.pitch += (g.pitch - n.pitch) * k;
    n.at.lerp(g.at, k);
    const aspect = size.width / size.height;
    n.dist += (g.dist * Math.max(1, 1.6 / aspect) - n.dist) * k;
    const yaw = ((n.yaw + Math.sin(clock.elapsedTime * 0.16) * 11 * n.sway) * Math.PI) / 180;
    const pitch = (n.pitch * Math.PI) / 180;
    cam.position.set(n.at.x + Math.sin(yaw) * Math.cos(pitch) * n.dist, n.at.y + Math.sin(pitch) * n.dist, n.at.z - Math.cos(yaw) * Math.cos(pitch) * n.dist);
    cam.position.x = MathUtils.clamp(cam.position.x, -ROOM.W + 0.9, ROOM.W - 0.9);
    cam.position.z = MathUtils.clamp(cam.position.z, -ROOM.D + 0.6, ROOM.D - 0.9);
    cam.position.y = MathUtils.clamp(cam.position.y, 0.16, ROOM.H - 0.9);
    cam.lookAt(n.at);
    // O'ng tomonda panel ochiq bo'lsa mashina bo'sh joyning o'rtasiga suriladi
    const panel = screen === 'looks' || screen === 'tech' ? size.width * 0.115 : 0;
    n.shift += (panel - n.shift) * k;
    if (n.shift > 0.5) cam.setViewOffset(size.width, size.height, n.shift, 0, size.width, size.height);
    else cam.clearViewOffset();
    cam.fov = 34;
    cam.near = 0.1;
    cam.updateProjectionMatrix();
  }, -10);
  return null;
}

/** Mashina tagidagi yumshoq soya: kuzov polga "yopishib" turadi */
function shade() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.filter = 'blur(13px)';
  g.fillStyle = 'rgba(0,0,0,0.92)';
  g.fillRect(27, 26, 74, 204);
  return new CanvasTexture(c);
}

function Showcase({ spec, onChange }: { spec: VehicleSpec; onChange: () => void }) {
  const tune = useSettings((s) => s.tunings[s.car]);
  const damage = useSettings((s) => s.damage[s.car]);
  const built = useVisual(spec, tune);
  const visual = built?.visual;
  const group = useRef<Group>(null);
  const bounce = useRef(0);
  const smoke = useMemo(() => {
    const s = new Smoke({ count: 260, color: '#ffffff', life: 0.75, size: 0.8, alpha: 0.5 });
    s.lit = 0.62;
    return s;
  }, []);
  const tmp = useMemo(() => ({ at: new Vector3(), v: new Vector3(), color: new Color(), acc: 0 }), []);
  const under = useMemo(shade, []);

  useEffect(() => {
    if (visual) syncDamage(damage, visual.u);
  }, [damage, visual]);
  useEffect(() => {
    // Yangi mashina osmasida bir silkinib o'tiradi
    if (visual) bounce.current = 1;
    // Qaysi mashina ko'rinib turgani (ekran o'quvchi va sinovlar uchun)
    document.documentElement.dataset.car = built ? built.spec.id : '';
  }, [visual, built]);
  useEffect(() => {
    if (visual && built?.spec === spec) visual.settle(tune);
    onChange();
  }, [visual, built, spec, tune, damage, onChange]);
  useEffect(() => () => useGame.getState().setInside(false), []);
  useEffect(() => {
    useGame.setState({ doors: false });
  }, [spec]);

  useFrame(({ clock }, raw) => {
    if (!visual) return;
    const dt = Math.min(raw, 0.05);
    const g = useGame.getState();
    visual.setDoors(g.doors);
    if (visual.tick(dt)) onChange();
    const inside = g.inside && spec.kind === 'car' && !!visual.cockpit;
    visual.cockpit?.setInside(inside);
    const steer = inside ? Math.sin(clock.elapsedTime * 0.8) * 0.35 : 0;
    visual.setSteer(steer);
    visual.cockpit?.update({ speed: 0, rpm: 900, redline: spec.redline, gear: 'N', steer }, inside);

    if (bounce.current > 0.01 && group.current) {
      bounce.current *= Math.exp(-dt * 5);
      group.current.position.y = Math.sin(clock.elapsedTime * 17) * 0.012 * bounce.current;
      group.current.rotation.x = Math.sin(clock.elapsedTime * 14) * 0.004 * bounce.current;
    } else if (group.current) {
      group.current.position.y = 0;
      group.current.rotation.x = 0;
    }

    // Drift tutunini garajda ko'rish: harakatlantiruvchi g'ildiraklar aylanadi
    const burning = performance.now() < useGarage.getState().smokeUntil;
    const fwd = tune.drive === 'FWD';
    for (const w of visual.wheels) {
      if (!burning || (tune.drive !== 'AWD' && w.front !== fwd)) continue;
      w.spin.rotation.x -= dt * 42;
    }
    if (burning) {
      tmp.acc += dt * 34 * tune.smokeDensity;
      tmp.color.set(tune.smokeColor);
      while (tmp.acc > 1) {
        tmp.acc--;
        const drive = visual.wheels.filter((w) => tune.drive === 'AWD' || w.front === fwd);
        const w = drive[Math.floor(Math.random() * drive.length)];
        if (!w) break;
        const { radius } = wheelSize(w, tune);
        tmp.at.set(w.pivot.position.x, 0.04, w.pivot.position.z + radius * 0.5);
        tmp.v.set((Math.random() - 0.5) * 1.5, 0, 1.6 + Math.random() * 1.6);
        smoke.emit(tmp.at, tmp.v, 0.75 * Math.min(1.4, tune.smokeDensity), 0.8 * tune.smokeSize, tmp.color);
      }
    }
    smoke.update(dt);
  });

  return (
    <>
      <group ref={group} name="mashina">
        {visual && <primitive object={visual.root} />}
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} renderOrder={1} scale={[spec.width * (spec.kind === 'bike' ? 1.2 : 1.62), spec.length * 1.2, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={under} transparent depthWrite={false} opacity={0.85} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
      <primitive object={smoke.mesh} />
    </>
  );
}

/** Xonaning o'zidan muhit xaritasi olinadi: bo'yoqda aynan shu garaj chiroqlari aks etadi. */
function RoomLight({ ready, hold }: { ready: () => boolean; hold: { current: boolean } }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    let timer = 0;
    let tries = 0;
    const pm = new PMREMGenerator(gl);
    // Darhol sodda kulrang muhit: shaderlar keyin qayta yig'ilmasligi uchun muhit boshidan bo'lishi kerak
    const blank = new Scene();
    blank.background = new Color('#5d564d');
    let target: WebGLRenderTarget | null = pm.fromScene(blank, 0, 0.1, 10, { size: 256 });
    scene.environment = target.texture;
    const shoot = () => {
      const car = scene.getObjectByName('mashina');
      const shown = car?.visible ?? true;
      if (car) car.visible = false;
      mirror.off = true;
      // Ikkinchi surat birinchisi bilan yoritilgan: yorug'lik devorlardan qaytgandek bo'ladi
      for (let i = 0; i < 2; i++) {
        const next = pm.fromScene(scene, 0.012, 0.1, 40, { size: 256, position: new Vector3(0, 1.1, 0) });
        target?.dispose();
        target = next;
        scene.environment = next.texture;
      }
      scene.environmentIntensity = 1;
      mirror.off = false;
      if (car) car.visible = shown;
    };
    const wait = () => {
      if (!ready() && tries++ < 60) {
        timer = window.setTimeout(wait, 150);
      } else {
        shoot();
        pm.dispose();
      }
    };
    // Xona shaderlari orqa fonda yig'iladi, shungacha ekranda "Yuklanmoqda" turadi
    let alive = true;
    timer = window.setTimeout(async () => {
      await warmUp(gl, scene, camera, scene, useSettings.getState().quality === 'low');
      if (!alive) return;
      wait();
      hold.current = false;
      useGarage.setState({ ready: true });
    }, 0);
    return () => {
      alive = false;
      hold.current = true;
      useGarage.setState({ ready: false });
      clearTimeout(timer);
      scene.environment = null;
      target?.dispose();
    };
  }, [gl, scene, camera, ready, hold]);
  return null;
}

function Shadows({ dirty }: { dirty: { current: number } }) {
  useFrame(({ gl }) => {
    // Mashina qimirlamaydi: soya faqat o'zgarganda qayta chiziladi
    gl.shadowMap.autoUpdate = false;
    if (dirty.current > 0) {
      gl.shadowMap.needsUpdate = true;
      dirty.current--;
    }
  }, -5);
  return null;
}

export default function GarageScene() {
  const quality = useSettings((s) => s.quality);
  const car = useSettings((s) => s.car);
  const covered = useGarage((s) => s.screen === 'cars');
  const spec = vehicleById(car);
  const room = useMemo(() => buildRoom(), []);
  const dirty = useRef(4);
  const hold = useRef(true);
  const change = useMemo(() => () => void (dirty.current = 3), []);
  const ready = useMemo(() => () => room.textures.every((t) => !!t.image), [room]);
  useEffect(
    () => () => {
      room.group.traverse((o) => (o as Mesh).geometry?.dispose());
      room.textures.forEach((t) => t.dispose());
    },
    [room],
  );
  return (
    <Canvas
      key={quality}
      shadows={{ type: PCFShadowMap }}
      dpr={quality === 'high' ? [1, 1.5] : 1}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance', toneMappingExposure: 1.28 }}
      camera={{ fov: 34, near: 0.1, far: 40, position: [4, 1.6, -5] }}
      frameloop={covered ? 'never' : 'always'}
    >
      <color attach="background" args={['#1a1918']} />
      <primitive object={room.group} />
      <MirrorFloor resolution={quality === 'low' ? 0 : quality === 'medium' ? 768 : 1280} />
      <hemisphereLight args={['#dfe4e8', '#5c5147', 0.34]} />
      <spotLight position={[2.2, 4.2, -2.6]} angle={1.12} penumbra={0.9} intensity={70} decay={1.8} color="#fff3df" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={5} shadow-camera-near={0.5} shadow-camera-far={12} />
      <pointLight position={[-4.2, 3.6, 3.4]} intensity={26} decay={1.8} color="#ffeeda" />
      <pointLight position={[4.4, 3.5, 3.9]} intensity={20} decay={1.8} color="#eef3ff" />
      <pointLight position={[-3.6, 3.6, -4.2]} intensity={14} decay={1.8} color="#ffeeda" />
      <Suspense fallback={null}>
        <Showcase spec={spec} onChange={change} />
      </Suspense>
      <CameraMan spec={spec} />
      <RoomLight ready={ready} hold={hold} />
      <Shadows dirty={dirty} />
      <Screen direct={quality === 'low'} vignette={0.42} hold={hold} />
    </Canvas>
  );
}
