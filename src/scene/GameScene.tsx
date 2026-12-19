import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Group, PCFShadowMap } from 'three';
import { useGame } from '../state/game';
import { useSettings } from '../state/settings';
import { vehicleById } from '../vehicles/specs';
import { World } from '../world/World';
import { CHUNK, SPAWN, heightAt } from '../world/terrain';
import { Vehicle } from './Vehicle';
import { CameraRig } from './CameraRig';
import { Atmosphere } from './Atmosphere';
import { Effects } from './Effects';
import { Effects3D } from './fx';

const QUALITY = {
  low: { dpr: 1, radius: 2, shadow: 1024 },
  medium: { dpr: 1, radius: 3, shadow: 2048 },
  high: { dpr: 1.25, radius: 3, shadow: 2048 },
};

function Particles({ fx }: { fx: Effects3D }) {
  useFrame((_, dt) => {
    if (!useGame.getState().paused) fx.update(Math.min(dt, 0.05));
  });
  return <primitive object={fx.group} />;
}

export default function GameScene() {
  const quality = useSettings((s) => s.quality);
  const paused = useGame((s) => s.paused);
  // Transport sozlamalari o'yin davomida o'zgarmaydi.
  const [{ spec, tune }] = useState(() => {
    const s = useSettings.getState();
    return { spec: vehicleById(s.car), tune: s.tunings[s.car] };
  });
  const target = useRef<Group>(null);
  const fx = useMemo(() => new Effects3D(), []);
  const [scale, setScale] = useState(1);
  const q = QUALITY[quality];
  useEffect(() => () => fx.dispose(), [fx]);
  const y = heightAt(SPAWN.x, SPAWN.z);

  return (
    <Canvas
      key={quality}
      shadows={{ type: PCFShadowMap }}
      dpr={Math.max(0.8, Math.min(window.devicePixelRatio, q.dpr) * scale)}
      camera={{ fov: 56, near: 0.3, far: 900, position: [SPAWN.x, y + 3, SPAWN.z + 7] }}
      gl={{ antialias: quality === 'low', powerPreference: 'high-performance' }}
    >
      <PerformanceMonitor bounds={() => [50, 60]} onDecline={() => setScale((s) => Math.max(0.65, s - 0.15))} />
      <Suspense fallback={null}>
        <Atmosphere shadowSize={q.shadow} fogFar={q.radius * CHUNK + 30} />
        <Physics timeStep={1 / 60} paused={paused} updatePriority={-50}>
          <World radius={q.radius} />
          <Vehicle spec={spec} tune={tune} target={target} fx={fx} />
        </Physics>
        <Particles fx={fx} />
        <CameraRig target={target} spec={spec} />
        {quality !== 'low' && <Effects quality={quality} />}
      </Suspense>
    </Canvas>
  );
}
