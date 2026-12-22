/** Telefon titrashi noutbukdan kelgan holat bo'yicha shu yerda hisoblanadi. */
import type { Telemetry } from '../shared/protocol';

export const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export interface Feedback {
  /** iPhone uchun: ekrandagi ko'rsatkich va qisqa ovoz. */
  flash: (ms: number) => void;
  tick: (level: number) => void;
}

const sum = (p: number[]) => p.reduce((a, b) => a + b, 0);

/** Berilgan vaqt oralig'ini qisqa impulslar bilan to'ldiradi. */
function pulses(on: number, off: number, length = 220) {
  const out: number[] = [];
  for (let t = 0; t < length; t += on + off) out.push(Math.round(on), Math.round(off));
  return out;
}

export function createHaptics(feedback: Feedback) {
  let until = 0;
  let level = 0;
  let hi: number | undefined;
  let bi: number | undefined;
  let bl: number | undefined;
  let gear = '';

  const play = (priority: number, pattern: number[], sound = 0) => {
    const now = performance.now();
    if (now < until && priority <= level) return;
    level = priority;
    until = now + sum(pattern);
    if (canVibrate) navigator.vibrate(pattern);
    else {
      feedback.flash(Math.min(400, sum(pattern)));
      if (sound) feedback.tick(sound);
    }
  };

  return {
    update(m: Telemetry, brake: number) {
      const hit = hi !== undefined && m.hi !== hi;
      const bump = bi !== undefined && m.bi !== bi;
      const shifted = gear !== '' && m.g !== gear;
      const blown = bl !== undefined && m.bl !== bl;
      bl = m.bl;
      hi = m.hi;
      bi = m.bi;
      gear = m.g;

      if (blown) play(8, [320, 60, 260, 60, 200, 60, 140], 1);
      else if (hit) play(6, [Math.round(Math.max(50, Math.min(400, 40 + m.hit * 28)))], Math.min(1, m.hit / 10));
      else if (bump) play(5, [Math.round(20 + m.bm * 50)], 0.3 * m.bm);
      else if (shifted) play(4, [22], 0.15);
      else if (!m.gr) return;
      else if (m.abs) play(3, pulses(35, 35));
      else if (m.sc > 0.55 || (brake > 0.8 && m.v > 40)) play(2, pulses(18, 28));
      else if (m.sl > 0.3) play(1, pulses(6 + m.sl * 18, 30 - m.sl * 18));
      else if (m.rpm > m.redline * 0.82) play(0.5, pulses(5, 45));
    },
    stop() {
      until = 0;
      if (canVibrate) navigator.vibrate(0);
    },
  };
}
