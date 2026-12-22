/** Drift rejimi: asfalt maydonchasidagi belgilangan zonalar (qo'lda chizilgandek oddiy oq halqalar). */
import { useMemo } from 'react';
import { DoubleSide, MeshBasicMaterial } from 'three';
import { ZONES, zoneHeight } from './arena';

export function DriftArena() {
  const ring = useMemo(() => new MeshBasicMaterial({ color: '#e6e3dc', transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: DoubleSide }), []);
  const fill = useMemo(() => new MeshBasicMaterial({ color: '#c4561c', transparent: true, opacity: 0.09, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), []);
  return (
    <>
      {ZONES.map((z) => (
        <group key={z.name} position={[z.x, zoneHeight(z) + 0.025, z.z]} rotation-x={-Math.PI / 2}>
          <mesh material={ring}>
            <ringGeometry args={[z.r - 0.35, z.r, 96]} />
          </mesh>
          <mesh material={ring}>
            <ringGeometry args={[z.r * 0.42 - 0.18, z.r * 0.42, 64, 1, 0, Math.PI * 1.5]} />
          </mesh>
          <mesh material={fill}>
            <circleGeometry args={[z.r, 64]} />
          </mesh>
        </group>
      ))}
    </>
  );
}
