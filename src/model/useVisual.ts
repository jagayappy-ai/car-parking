import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import type { Tuning, VehicleSpec } from '../vehicles/specs';
import { useSettings } from '../state/settings';
import { warmUp } from '../scene/Screen';
import { loadModel, modelFile } from './glb';
import { buildVisual, type Visual } from './visual';

/**
 * Model faqat mashina tanlanganda yuklanadi. Shaderlari orqa fonda yig'ilib bo'lguncha oldingi mashina ko'rinib turadi
 * (birinchi marta — null). Tyuning o'zgarsa model qayta qurilmaydi, faqat o'zgargan qismi yangilanadi.
 */
export function useVisual(spec: VehicleSpec, tune: Tuning): { visual: Visual; spec: VehicleSpec } | null {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const [built, setBuilt] = useState<{ visual: Visual; spec: VehicleSpec } | null>(null);
  const latest = useRef(tune);
  latest.current = tune;
  useEffect(() => {
    let alive = true;
    loadModel(modelFile(spec))
      .then(async (model) => {
        if (!alive) return;
        const visual = buildVisual(spec, model, latest.current);
        await warmUp(gl, visual.root, camera, scene, useSettings.getState().quality === 'low');
        if (alive) setBuilt({ visual, spec });
      })
      .catch((error) => console.error('Mashina yuklanmadi:', error));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec]);
  useLayoutEffect(() => {
    if (built && built.spec === spec) built.visual.apply(tune);
  }, [built, spec, tune]);
  return built;
}
