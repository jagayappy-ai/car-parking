import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, MeshReflectorMaterial } from '@react-three/drei';
import { Group, PCFShadowMap, Vector3 } from 'three';
import { useGame } from '../state/game';
import { syncDamage } from '../model/patch';
import { cabinPoints } from '../model/cockpit';
import { useSettings } from '../state/settings';
import { vehicleById } from '../vehicles/specs';
import { useVisual } from '../model/useVisual';
import { EnvMap } from './Atmosphere';

function Turntable() {
  const car = useSettings((s) => s.car);
  const tune = useSettings((s) => s.tunings[s.car]);
  const spec = vehicleById(car);
  const built = useVisual(spec, tune);
  const visual = built?.visual;
  const group = useRef<Group>(null);
  const gl = useThree((s) => s.gl);
  const spin = useRef({ drag: false, speed: 0.28 });
  const damage = useSettings((s) => s.damage[s.car]);
  const eye = useRef(new Vector3());

  useEffect(() => {
    if (visual) syncDamage(damage, visual.u);
  }, [damage, car, visual]);
  useEffect(() => () => useGame.getState().setInside(false), []);
  useEffect(() => {
    useGame.setState({ doors: false });
  }, [car]);

  useEffect(() => {
    const el = gl.domElement;
    const down = () => (spin.current.drag = true);
    const up = () => (spin.current.drag = false);
    const move = (e: PointerEvent) => {
      if (spin.current.drag && group.current) group.current.rotation.y += e.movementX * 0.008;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointermove', move);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointermove', move);
    };
  }, [gl]);

  useFrame(({ camera, clock }, dt) => {
    const g = useGame.getState();
    if (!visual) return;
    visual.setDoors(g.doors);
    visual.tick(dt);
    const inside = g.inside && spec.kind === 'car' && !!visual.cockpit;
    visual.cockpit?.setInside(inside);
    if (visual.cockpit) {
      const s = Math.sin(clock.elapsedTime * 0.8) * 0.35;
      visual.cockpit.update({ speed: 0, rpm: 900, redline: spec.redline ?? 7000, gear: 'N', steer: s }, inside);
    }
    const cam = camera as import('three').PerspectiveCamera;
    const near = inside ? 0.08 : 0.1;
    const fov = inside ? 72 : 34;
    if (cam.near !== near || cam.fov !== fov) {
      cam.near = near;
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    if (inside && group.current) {
      group.current.rotation.y = 0;
      const [ex, ey, ez] = cabinPoints(spec).eye;
      eye.current.set(ex, ey + tune.rideHeight / 100, ez);
      camera.position.copy(eye.current);
      camera.lookAt(eye.current.x + Math.sin(clock.elapsedTime * 0.25) * 0.5, eye.current.y - 0.12, eye.current.z - 3);
      return;
    }
    if (group.current && !spin.current.drag) group.current.rotation.y += dt * spin.current.speed;
    const zoom = spec.kind === 'bike' ? 0.58 : 1;
    const aspect = gl.domElement.width / gl.domElement.height;
    const back = zoom * Math.max(1, 1.65 / aspect);
    camera.position.set(5.4 * back, 1.9 * back + 0.2, 6.2 * back);
    camera.lookAt(0, 0.55, 0);
  });

  return (
    <group ref={group} rotation-y={-0.6}>
      <group position-y={tune.rideHeight / 100}>
        {visual && <primitive object={visual.root} />}
      </group>
    </group>
  );
}

export default function GarageScene() {
  const quality = useSettings((s) => s.quality);
  return (
    <Canvas shadows={{ type: PCFShadowMap }} dpr={[1, 1.25]} camera={{ fov: 34 }}>
      <color attach="background" args={['#17181a']} />
      <fog attach="fog" args={['#17181a', 12, 26]} />
      <Suspense fallback={null}>
        <Turntable />
        <EnvMap name="studio" intensity={0.8} />
      </Suspense>
      <spotLight position={[4, 7, 3]} angle={0.6} penumbra={0.8} intensity={90} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0003} />
      <spotLight position={[-6, 4, -4]} angle={0.7} penumbra={1} intensity={45} color="#b9c8dd" />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.012} receiveShadow>
        <circleGeometry args={[30, 64]} />
        {quality === 'low' ? (
          <meshStandardMaterial color="#1d1e20" roughness={0.45} metalness={0.3} envMapIntensity={0.35} />
        ) : (
          <MeshReflectorMaterial
            key={quality}
            resolution={512}
            mirror={0.5}
            blur={[400, 120]}
            mixBlur={0.9}
            mixStrength={2.2}
            depthScale={1}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.3}
            color="#323336"
            roughness={0.85}
            metalness={0.4}
            envMapIntensity={0.3}
          />
        )}
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.006}>
        <ringGeometry args={[3.25, 3.28, 96]} />
        <meshBasicMaterial color="#44464a" />
      </mesh>
      {/* y manfiy bo'lishi shart: xiralash tekisligi y=0 da, undan yuqoridagi kamera uni ko'rmaydi */}
      <ContactShadows position-y={-0.001} scale={11} blur={2.4} far={2} opacity={0.8} resolution={512} />
    </Canvas>
  );
}
