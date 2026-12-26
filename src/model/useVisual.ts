import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Group } from 'three';
import type { Tuning, VehicleSpec } from '../vehicles/specs';
import { loadModel, modelFile } from './glb';
import { buildVisual, type Visual } from './visual';

/**
 * Model faqat mashina tanlanganda yuklanadi. Yuklanguncha oldingi mashina ko'rinib turadi (birinchi marta — null).
 * Tyuning o'zgarsa model qayta qurilmaydi, faqat o'zgargan qismi yangilanadi.
 */
export function useVisual(spec: VehicleSpec, tune: Tuning): { visual: Visual; spec: VehicleSpec } | null {
  const file = modelFile(spec);
  const [loaded, setLoaded] = useState<{ spec: VehicleSpec; scene: Group | null }>();
  useEffect(() => {
    let alive = true;
    loadModel(file).then((scene) => alive && setLoaded({ spec, scene }));
    return () => {
      alive = false;
    };
  }, [spec, file]);

  const latest = useRef(tune);
  latest.current = tune;
  const built = useMemo(() => (loaded ? { visual: buildVisual(loaded.spec, loaded.scene, latest.current), spec: loaded.spec } : null), [loaded]);
  useLayoutEffect(() => {
    if (built && built.spec === spec) built.visual.apply(tune);
  }, [built, spec, tune]);
  return built;
}
