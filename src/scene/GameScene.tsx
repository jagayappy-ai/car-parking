import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Group, PCFShadowMap, PerspectiveCamera } from 'three';
import { useGame } from '../state/game';
import { useSettings } from '../state/settings';
import { vehicleById } from '../vehicles/specs';
import { World } from '../world/World';
import { DriftArena } from '../world/DriftArena';
import { setWeather } from '../world/weather';
import { groundQuality } from '../world/ground';
import { Rain } from './Rain';
import { CHUNK, SPAWN, heightAt } from '../world/terrain';
import { Vehicle } from './Vehicle';
import { CameraRig } from './CameraRig';
import { Atmosphere } from './Atmosphere';
import { Effects } from './Effects';
import { Effects3D } from './fx';
import { SplitView } from './SplitView';
import { useLink } from '../host/net';

const QUALITY = {
  low: { dpr: 1, radius: 2, shadow: 1024, rain: 1500 },
  medium: { dpr: 1, radius: 3, shadow: 2048, rain: 3500 },
  high: { dpr: 1.25, radius: 3, shadow: 2048, rain: 6000 },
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
  const [{ spec, tune, drift }] = useState(() => {
    const s = useSettings.getState();
    setWeather(s.weather === 'rain', true);
    return { spec: vehicleById(s.car), tune: s.tunings[s.car], drift: s.mode === 'drift' };
  });
  const rain = useSettings((s) => s.weather);
  useEffect(() => {
    setWeather(rain === 'rain');
  }, [rain]);
  const target = useRef<Group>(null);
  const target2 = useRef<Group>(null);
  // 2-o'yinchi qo'shilsa ekran ikkiga bo'linadi.
  const two = useLink((s) => s.linked2);
  const car2 = useSettings((s) => s.car2);
  const spec2 = useMemo(() => vehicleById(car2), [car2]);
  const tune2 = useMemo(() => useSettings.getState().tunings[car2], [car2]);
  const cams = useMemo<[PerspectiveCamera, PerspectiveCamera]>(() => [new PerspectiveCamera(56, 1, 0.3, 900), new PerspectiveCamera(56, 1, 0.3, 900)], []);
  const fx = useMemo(() => new Effects3D(), []);
  const [scale, setScale] = useState(1);
  const q = QUALITY[quality];
  groundQuality.value = quality === 'low' ? 0 : 1;
  useEffect(() => () => fx.dispose(), [fx]);
  const y = heightAt(SPAWN.x, SPAWN.z);

  return (
    <Canvas
      key={quality}
      shadows={{ type: PCFShadowMap }}
      dpr={Math.max(0.8, Math.min(window.devicePixelRatio, q.dpr) * scale)}
      camera={{ fov: 56, near: 0.3, far: 900, position: [SPAWN.x, y + 3, SPAWN.z + 7] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <PerformanceMonitor bounds={() => [50, 60]} onDecline={() => setScale((s) => Math.max(0.65, s - 0.15))} />
      <Suspense fallback={null}>
        <Atmosphere shadowSize={q.shadow} fogFar={q.radius * CHUNK + 30} />
        <Physics timeStep={1 / 60} paused={paused} updatePriority={-50}>
          <World radius={q.radius} two={two} />
          {drift && <DriftArena />}
          <Vehicle spec={spec} tune={tune} target={target} fx={fx} />
          {two && <Vehicle key={car2} player={1} spec={spec2} tune={tune2} target={target2} fx={fx} />}
        </Physics>
        <Particles fx={fx} />
        <Rain count={q.rain} />
        <CameraRig target={target} spec={spec} camera={two ? cams[0] : undefined} />
        {two && <CameraRig target={target2} spec={spec2} player={1} camera={cams[1]} />}
        {two && <SplitView cameras={cams} />}
        {quality !== 'low' && !two && <Effects quality={quality} />}
      </Suspense>
    </Canvas>
  );
}
