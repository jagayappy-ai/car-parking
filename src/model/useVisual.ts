import { useEffect, useMemo, useState } from 'react';
import type { Group } from 'three';
import type { Tuning, VehicleSpec } from '../vehicles/specs';
import { loadModel } from './glb';
import { buildVisual } from './visual';

/** GLB yuklanguncha vaqtinchalik model ko'rinib turadi. */
export function useVisual(spec: VehicleSpec, tune: Tuning) {
  const [loaded, setLoaded] = useState<{ file: string; scene: Group | null }>();
  useEffect(() => {
    let alive = true;
    loadModel(spec.file).then((scene) => alive && setLoaded({ file: spec.file, scene }));
    return () => {
      alive = false;
    };
  }, [spec.file]);

  const scene = loaded?.file === spec.file ? loaded.scene : null;
  const visual = useMemo(() => buildVisual(spec, scene), [spec, scene]);
  useEffect(() => visual.setPaint(tune.color, tune.paint), [visual, tune.color, tune.paint]);
  return visual;
}
