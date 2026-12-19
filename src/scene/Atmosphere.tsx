/** Osmon, quyosh soyalari va HDRI muhit. */
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { BackSide, Color, DirectionalLight, Group, ShaderMaterial, Vector3 } from 'three';

const SUN = new Vector3(45, 52, 28).normalize();
export const HORIZON = '#b4bcc2';

/** undefined — tekshirilmoqda, true — public/env.hdr bor. */
function useHdri() {
  const [has, setHas] = useState<boolean>();
  useEffect(() => {
    fetch('/env.hdr', { method: 'HEAD' })
      .then((r) => setHas(r.ok && !r.headers.get('content-type')?.includes('text/html')))
      .catch(() => setHas(false));
  }, []);
  return has;
}

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Internet bo'lmaganda ishlaydigan studiya yoritgichlari. */
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#6f767e']} />
      <Lightformer intensity={2.6} position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
      <Lightformer intensity={1.6} position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[14, 1.6, 1]} />
      <Lightformer intensity={1.6} position={[8, 2, 0]} rotation-y={-Math.PI / 2} scale={[14, 1.6, 1]} />
      <Lightformer intensity={1.1} position={[0, 3, -9]} scale={[14, 3, 1]} />
      <Lightformer form="circle" color="#3a352d" intensity={1} position={[0, -5, 0]} rotation-x={-Math.PI / 2} scale={20} />
    </Environment>
  );
}

export function EnvMap({ preset, background }: { preset: 'park' | 'warehouse'; background?: boolean }) {
  const hdri = useHdri();
  if (hdri === undefined) return null;
  const fallback = <Studio />;
  return (
    <Fallback fallback={fallback}>
      <Suspense fallback={fallback}>
        {hdri ? <Environment files="/env.hdr" background={background} /> : <Environment preset={preset} />}
      </Suspense>
    </Fallback>
  );
}

function Sky() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new Color('#4d6f96') },
          horizon: { value: new Color(HORIZON) },
          sun: { value: SUN },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top;
          uniform vec3 horizon;
          uniform vec3 sun;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 c = mix(horizon, top, pow(clamp(d.y, 0.0, 1.0), 0.55));
            float s = max(dot(d, sun), 0.0);
            c += vec3(1.0, 0.85, 0.62) * (pow(s, 900.0) * 9.0 + pow(s, 12.0) * 0.18);
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  return (
    <mesh material={material} frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[600, 32, 16]} />
    </mesh>
  );
}

export function Atmosphere({ shadowSize, fogFar }: { shadowSize: number; fogFar: number }) {
  const sun = useRef<DirectionalLight>(null);
  const dome = useRef<Group>(null);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    if (sun.current) scene.add(sun.current.target);
    const light = sun.current;
    return () => void (light && scene.remove(light.target));
  }, [scene]);

  useFrame(() => {
    dome.current?.position.copy(camera.position);
    const light = sun.current;
    if (!light) return;
    // Soya xaritasi texel to'riga "yopishadi" — soya chetlari titramaydi.
    const texel = 64 / shadowSize;
    const x = Math.round(camera.position.x / texel) * texel;
    const z = Math.round(camera.position.z / texel) * texel;
    const y = camera.position.y - 2;
    light.target.position.set(x, y, z);
    light.position.set(x + SUN.x * 80, y + SUN.y * 80, z + SUN.z * 80);
  });

  return (
    <>
      <group ref={dome}>
        <Sky />
      </group>
      <fog attach="fog" args={[HORIZON, fogFar * 0.35, fogFar]} />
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
      <hemisphereLight args={['#c4d4e8', '#4a4636', 0.35]} />
      <EnvMap preset="park" />
    </>
  );
}
