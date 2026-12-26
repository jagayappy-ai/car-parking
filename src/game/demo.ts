/** "Ovozini eshitish": mashina garajda yoqiladi, gaz beriladi, qizil chiziqqacha aylantiriladi va o'chadi. */
import { create } from 'zustand';
import type { Tuning, VehicleSpec } from '../vehicles/specs';
import { audio } from './audio';

export const useDemo = create<{ playing: boolean }>()(() => ({ playing: false }));

let frame = 0;

export function stopDemo() {
  cancelAnimationFrame(frame);
  if (!useDemo.getState().playing) return;
  audio.setMuted(true);
  useDemo.setState({ playing: false });
}

/** [soniya, gaz] — oyoq qanday bosishi; aylanish shunga ergashadi */
const FOOT: [number, number][] = [[0, 0], [0.9, 0], [1.0, 0.7], [1.35, 0], [1.9, 0], [2.0, 0.85], [2.45, 0], [3.2, 0], [3.3, 1], [5.4, 1], [5.45, 0], [7.4, 0]];

export function playDemo(spec: VehicleSpec, tune: Tuning) {
  stopDemo();
  audio.unlock();
  audio.setVehicle(spec, tune);
  audio.setMuted(false);
  useDemo.setState({ playing: true });
  const start = performance.now();
  let last = start;
  let rpm = spec.idle * 0.6;
  let boost = 0;
  const tick = (now: number) => {
    const t = (now - start) / 1000;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (t > 7.4) return stopDemo();
    let gas = 0;
    for (let i = 1; i < FOOT.length; i++) if (t >= FOOT[i - 1][0] && t < FOOT[i][0]) gas = FOOT[i - 1][1];
    const goal = gas > 0 ? spec.idle + (spec.redline * 0.995 - spec.idle) * gas : spec.idle;
    // Yengil maxovik tez aylanadi, og'iri sekinroq tushadi
    const quick = spec.kind === 'bike' ? 5.4 : spec.redline > 8000 ? 3.6 : 2.7;
    rpm += (goal - rpm) * (1 - Math.exp(-dt * (gas > 0 ? quick * (gas < 1 ? 1.5 : 1) : 1.9)));
    const want = spec.turbo ? Math.max(0, Math.min(1, (rpm - 2300) / 2600)) * gas : 0;
    boost += (want - boost) * Math.min(1, dt * (want > boost ? 3 : 6));
    audio.update({ rpm, redline: spec.redline, throttle: gas, speed: 0, screech: 0, scrape: false, boost });
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
