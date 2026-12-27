/** Osmon, quyosh/oy soyalari, kun vaqti va HDRI muhit. */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BackSide,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Fog,
  Group,
  HemisphereLight,
  PMREMGenerator,
  ShaderMaterial,
  Vector3,
  type Camera,
  type Scene,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { stepWeather, weather, wetUniform } from '../world/weather';
import { SKY, SUN_AZIMUTH, envFor, sky, stepSky } from '../world/sky';
import { useSettings } from '../state/settings';
import { props } from '../world/props';
import { sharedShadow, viewFollowers } from './views';

export const HORIZON = SKY.day.horizon;

const targets = new WeakMap<WebGLRenderer, Map<string, WebGLRenderTarget>>();

/**
 * public/env/<name>.hdr yuklanadi va PMREM'ga aylantiriladi. Yuklanguncha (yoki fayl bo'lmasa)
 * kod bilan yasalgan studiya muhiti ishlatiladi. Eski muhit yangisi tayyor bo'lgunicha saqlanadi.
 */
function useEnvironment(name: string) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    let alive = true;
    let cache = targets.get(gl);
    if (!cache) targets.set(gl, (cache = new Map()));
    const store = cache;
    const apply = (key: string) => {
      const rt = store.get(key);
      if (alive && rt) scene.environment = rt.texture;
    };
    if (!store.has('room')) {
      const pm = new PMREMGenerator(gl);
      store.set('room', pm.fromScene(new RoomEnvironment(), 0.04));
      pm.dispose();
    }
    if (store.has(name)) apply(name);
    else {
      if (!scene.environment) apply('room');
      new HDRLoader().load(
        `/env/${name}.hdr`,
        (texture) => {
          texture.mapping = EquirectangularReflectionMapping;
          const pm = new PMREMGenerator(gl);
          store.set(name, pm.fromEquirectangular(texture));
          pm.dispose();
          texture.dispose();
          apply(name);
        },
        undefined,
        () => undefined,
      );
    }
    return () => {
      alive = false;
    };
  }, [gl, scene, name]);
}

function setRotation(scene: Scene, hdriAzimuth: number) {
  // Muhit xaritasi burilib, undagi quyosh soya beradigan quyosh bilan mos tushadi.
  scene.environmentRotation.set(0, SUN_AZIMUTH - hdriAzimuth, 0);
}

/** Garaj uchun statik studiya muhiti. */
export function EnvMap({ name, intensity = 1 }: { name: string; intensity?: number }) {
  useEnvironment(name);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.environmentIntensity = intensity;
    scene.environmentRotation.set(0, 0, 0);
  }, [scene, intensity]);
  return null;
}

const SUN_DIR = new Vector3();
const sunDirection = (elevationDeg: number, out = SUN_DIR) => {
  const e = (elevationDeg * Math.PI) / 180;
  return out.set(Math.cos(e) * Math.cos(SUN_AZIMUTH), Math.sin(e), Math.cos(e) * Math.sin(SUN_AZIMUTH));
};

function Sky() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: sky.top },
          uHorizon: { value: sky.horizon },
          uGlow: { value: sky.glow },
          uCloudLit: { value: sky.cloudLit },
          uCloudShade: { value: sky.cloudShade },
          uSun: { value: new Vector3() },
          uGlowSize: { value: 1 },
          uDisk: { value: 9 },
          uStars: { value: 0 },
          uCloud: { value: 0.5 },
          uTime: { value: 0 },
          uWet: wetUniform,
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uHorizon;
          uniform vec3 uGlow;
          uniform vec3 uCloudLit;
          uniform vec3 uCloudShade;
          uniform vec3 uSun;
          uniform float uGlowSize;
          uniform float uDisk;
          uniform float uStars;
          uniform float uCloud;
          uniform float uTime;
          uniform float uWet;
          varying vec3 vDir;

          float hash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }
          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          float fbm(vec2 p) {
            float a = 0.5;
            float s = 0.0;
            for (int i = 0; i < 5; i++) {
              s += a * vnoise(p);
              p = p * 2.03 + vec2(17.1, 9.7);
              a *= 0.5;
            }
            return s;
          }

          void main() {
            vec3 d = normalize(vDir);
            float h = clamp(d.y, 0.0, 1.0);
            vec3 c = mix(uHorizon, uTop, pow(h, mix(0.55, 0.4, uWet)));
            float s = max(dot(d, uSun), 0.0);

            // Quyosh past bo'lganda ufq quyosh tomonda yonadi
            vec2 dFlat = normalize(d.xz + 1e-5);
            vec2 sunFlat = normalize(uSun.xz + 1e-5);
            float side = pow(max(dot(dFlat, sunFlat), 0.0), 3.0);
            c = mix(c, uGlow * 0.85, exp(-h * 7.0) * side * clamp((uGlowSize - 1.0) / 2.2, 0.0, 1.0) * (1.0 - uWet * 0.8));

            // Quyosh / oy va uning yaltirashi
            c += uGlow * (pow(s, 900.0) * uDisk + pow(s, 14.0 / uGlowSize) * 0.2 * uGlowSize) * (1.0 - uWet * 0.92);

            // Yulduzlar
            if (uStars > 0.01 && d.y > -0.05) {
              vec3 p = d * 150.0;
              vec3 ip = floor(p);
              vec3 fp = fract(p) - 0.5;
              float hs = fract(sin(dot(ip, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
              float star = step(0.993, hs) * smoothstep(0.38, 0.0, length(fp));
              float tw = 0.65 + 0.35 * sin(uTime * 3.0 + hs * 60.0);
              c += vec3(0.9, 0.95, 1.0) * star * tw * uStars * smoothstep(0.02, 0.25, d.y);
            }

            // Bulutlar
            if (d.y > 0.0) {
              vec2 uv = d.xz / (d.y + 0.14) * 0.85 + vec2(uTime * 0.006, uTime * 0.0015);
              float n = fbm(uv * 1.15);
              float cover = clamp(uCloud, 0.0, 1.0);
              float dens = smoothstep(0.95 - cover * 0.62, 1.15 - cover * 0.62, n);
              float body = fbm(uv * 3.1 + 4.0);
              dens *= 0.75 + 0.5 * body;
              dens = clamp(dens, 0.0, 1.0);
              float lit = clamp(0.3 + 0.7 * (1.0 - dens) + 0.45 * pow(s, 3.0) + 0.2 * body, 0.0, 1.0);
              vec3 cc = mix(uCloudShade, uCloudLit, lit);
              c = mix(c, cc, dens * smoothstep(0.0, 0.2, d.y) * mix(0.92, 1.0, uWet));
            }
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  useFrame(({ clock }) => {
    const u = material.uniforms;
    sunDirection(sky.elevation, u.uSun.value as Vector3);
    u.uGlowSize.value = sky.glowSize;
    u.uDisk.value = sky.disk;
    u.uStars.value = sky.stars;
    u.uCloud.value = sky.cloud;
    u.uTime.value = clock.elapsedTime;
  });
  return (
    <mesh material={material} frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[600, 32, 16]} />
    </mesh>
  );
}

export function Atmosphere({ shadowSize, fogFar }: { shadowSize: number; fogFar: number }) {
  const sun = useRef<DirectionalLight>(null);
  const dome = useRef<Group>(null);
  const fog = useRef<Fog>(null);
  const hemi = useRef<HemisphereLight>(null);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const time = useSettings((s) => s.time);
  const raining = useSettings((s) => s.weather) === 'rain';
  const env = envFor(time, raining);
  useEnvironment(env);
  const lamps = useMemo(() => props().lampGlow, []);

  useEffect(() => {
    if (sun.current) scene.add(sun.current.target);
    const light = sun.current;
    return () => void (light && scene.remove(light.target));
  }, [scene]);

  const dir = useMemo(() => new Vector3(), []);
  // Osmon gumbazi va soya xaritasi ko'rinayotgan kameraga ergashadi (bo'lingan ekranda har bir ko'rinish uchun).
  const follow = useCallback(
    (cam: Camera) => {
      dome.current?.position.copy(cam.position);
      const light = sun.current;
      if (!light) return;
      sunDirection(sky.elevation, dir);
      // Soya xaritasi texel to'riga "yopishadi" — soya chetlari titramaydi.
      const texel = 64 / shadowSize;
      const x = Math.round((sharedShadow.on ? sharedShadow.x : cam.position.x) / texel) * texel;
      const z = Math.round((sharedShadow.on ? sharedShadow.z : cam.position.z) / texel) * texel;
      const y = sharedShadow.on ? sharedShadow.y : cam.position.y - 2;
      light.target.position.set(x, y, z);
      light.position.set(x + dir.x * 80, y + dir.y * 80, z + dir.z * 80);
    },
    [dir, shadowSize],
  );
  useEffect(() => {
    viewFollowers.add(follow);
    return () => void viewFollowers.delete(follow);
  }, [follow]);
  useFrame((_, dt) => {
    const step = Math.min(dt, 0.1);
    stepWeather(step);
    const wet = weather.wet;
    stepSky(time, wet, step);
    if (fog.current) {
      fog.current.color.copy(sky.fog);
      const vis = sky.visibility;
      fog.current.near = fogFar * 0.35 * (1 - 0.8 * wet) * vis;
      fog.current.far = fogFar * (1 - 0.55 * wet) * vis;
    }
    if (hemi.current) {
      hemi.current.color.copy(sky.hemiSky);
      hemi.current.groundColor.copy(sky.hemiGround);
      hemi.current.intensity = sky.hemiIntensity;
    }
    scene.environmentIntensity = sky.envIntensity;
    setRotation(scene, SKY[env === 'overcast' ? 'day' : env].envAzimuth);
    lamps.emissiveIntensity = 0.55 + 3.6 * sky.night;

    const light = sun.current;
    if (!light) return;
    light.color.copy(sky.light);
    light.intensity = sky.lightIntensity;
    follow(camera);
  });

  return (
    <>
      <group ref={dome}>
        <Sky />
      </group>
      <fog ref={fog} attach="fog" args={[HORIZON, fogFar * 0.35, fogFar]} />
      <directionalLight
        ref={sun}
        color="#ffedd2"
        intensity={2.7}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
        shadow-radius={3.5}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-camera-near={10}
        shadow-camera-far={180}
      />
      <hemisphereLight ref={hemi} args={['#c4d4e8', '#4a4636', 0.35]} />
    </>
  );
}
