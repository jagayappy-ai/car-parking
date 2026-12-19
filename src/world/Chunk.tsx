import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Euler, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import {
  BallCollider,
  ConvexHullCollider,
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  TrimeshCollider,
} from '@react-three/rapier';
import { CHUNK } from './terrain';
import { buildGround, groundMaterial } from './ground';
import { chunkLayout, type Item } from './layout';
import { CONTAINER_COLORS, props } from './props';

interface InstancedProps {
  items: Item[];
  geometry: BufferGeometry;
  material: Material;
  tints?: string[];
  lift?: number;
  shadow?: boolean;
}

function Instanced({ items, geometry, material, tints, lift = 0, shadow = true }: InstancedProps) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new Matrix4();
    const q = new Quaternion();
    const e = new Euler();
    const color = new Color();
    items.forEach((it, i) => {
      q.setFromEuler(e.set(0, it.rot, 0));
      m.compose(new Vector3(it.x, it.y + lift * it.s, it.z), q, new Vector3(it.s, it.s, it.s));
      mesh.setMatrixAt(i, m);
      if (tints) mesh.setColorAt(i, color.set(tints[it.tint % tints.length]));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, tints, lift]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadow} receiveShadow />;
}

function Cone({ item }: { item: Item }) {
  const p = props();
  return (
    <RigidBody colliders={false} position={[item.x, item.y + 0.02, item.z]} name="cone">
      <CylinderCollider args={[0.34, 0.17]} position={[0, 0.34, 0]} mass={3} friction={0.6} />
      <mesh geometry={p.coneBase} material={p.rubber} castShadow />
      <mesh geometry={p.coneBody} material={p.cone} castShadow />
      <mesh geometry={p.coneBand} material={p.coneStripe} />
    </RigidBody>
  );
}

export const Chunk = memo(function Chunk({ cx, cz }: { cx: number; cz: number }) {
  const ground = useMemo(() => buildGround(cx, cz), [cx, cz]);
  const layout = useMemo(() => chunkLayout(cx, cz), [cx, cz]);
  useEffect(() => () => ground.geometry.dispose(), [ground]);
  const p = props();
  const ox = cx * CHUNK;
  const oz = cz * CHUNK;

  return (
    <>
      <mesh geometry={ground.geometry} material={groundMaterial()} position={[ox, 0, oz]} receiveShadow />

      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={[ground.vertices, ground.indices]} position={[ox, 0, oz]} friction={0.6} />
        {layout.barriers.map((b, i) => (
          <CuboidCollider key={`b${i}`} args={[0.24, 0.43, 1.2]} position={[b.x, b.y + 0.43, b.z]} rotation={[0, b.rot, 0]} />
        ))}
        {layout.containers.map((c, i) => (
          <CuboidCollider key={`c${i}`} args={[3.03, 1.3, 1.22]} position={[c.x, c.y + 1.3, c.z]} rotation={[0, c.rot, 0]} />
        ))}
        {layout.poles.map((c, i) => (
          <CylinderCollider key={`p${i}`} args={[2, 0.16]} position={[c.x, c.y + 2, c.z]} />
        ))}
        {layout.trees.map((c, i) => (
          <CylinderCollider key={`t${i}`} args={[1.5 * c.s, 0.24 * c.s]} position={[c.x, c.y + 1.5 * c.s, c.z]} />
        ))}
        {layout.tires.map((c, i) => (
          <CylinderCollider key={`y${i}`} args={[0.55, 0.48]} position={[c.x, c.y + 0.55, c.z]} restitution={0.55} />
        ))}
        {layout.rocks.map((c, i) => (
          <BallCollider key={`r${i}`} args={[0.82 * c.s]} position={[c.x, c.y + 0.1, c.z]} />
        ))}
        {layout.ramps.map((c, i) => (
          <ConvexHullCollider key={`m${i}`} args={[p.rampHull]} position={[c.x, c.y - 0.03, c.z]} rotation={[0, c.rot, 0]} />
        ))}
      </RigidBody>

      <Instanced items={layout.barriers} geometry={p.barrier} material={p.concrete} />
      <Instanced items={layout.containers} geometry={p.containerBox} material={p.container} tints={CONTAINER_COLORS} />
      <Instanced items={layout.poles} geometry={p.lampPost} material={p.steel} />
      <Instanced items={layout.poles} geometry={p.lampHead} material={p.lampGlow} shadow={false} />
      <Instanced items={layout.tires} geometry={p.tireStack} material={p.rubber} />
      <Instanced items={layout.trees} geometry={p.trunk} material={p.bark} />
      <Instanced items={layout.trees} geometry={p.foliage} material={p.leaves} />
      <Instanced items={layout.rocks} geometry={p.boulder} material={p.rock} lift={0.1} />
      <Instanced items={layout.ramps} geometry={p.rampMesh} material={p.ramp} lift={-0.03} />
      <Instanced items={layout.ramps} geometry={p.rampLip} material={p.rampEdge} shadow={false} />
      {layout.cones.map((c, i) => (
        <Cone key={i} item={c} />
      ))}
    </>
  );
});
