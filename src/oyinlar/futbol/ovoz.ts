/** Vodiy Futbol ovozlari: muxlislar, zarba, to'r, ustun, hushtak, menyu kuyi, sharhlovchi. */
import type { Sound } from '../../hub/sound';

export function sounds(S: Sound) {
  S.unlock();
  const low = S.bed('lowpass', 420, 0.4), mid = S.bed('bandpass', 900, 0.6), high = S.bed('bandpass', 2100, 0.8), wet = S.bed('highpass', 3200, 0.3);
  let mood = 0.2, burstV = 0, chant = 0;
  let stopTune: (() => void) | null = null;
  const whistle = (at: number, len: number) => {
    for (const f of [2350, 2480]) S.tone({ f, len, gain: 0.09, type: 'square', at, vib: [32, 90] });
    S.burst({ f: 2400, q: 5, len, gain: 0.12, at });
  };
  const voice = () => (typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis.getVoices().find((v) => /^uz/i.test(v.lang)));
  return {
    kick: (v: number) => {
      const k = Math.min(1, v / 28);
      S.tone({ f: 150 + k * 40, to: 55, len: 0.09 + k * 0.05, gain: 0.25 + k * 0.5 });
      S.burst({ f: 900 + k * 900, len: 0.035, gain: 0.15 + k * 0.35, q: 0.8 });
    },
    bounce: (v: number) => S.tone({ f: 120, to: 60, len: 0.06, gain: Math.min(0.22, v * 0.03) }),
    net: () => S.burst({ f: 3000, to: 1200, len: 0.28, gain: 0.22, q: 0.6 }),
    post: () => [1, 2.4, 3.9].forEach((m, i) => S.tone({ f: 520 * m, len: 0.6 / (i + 1), gain: 0.22 / (i + 1), type: 'triangle' })),
    whistle: (n: number) => {
      for (let i = 0; i < n; i++) whistle(S.now + i * 0.34, i === n - 1 && n > 1 ? 0.7 : 0.24);
    },
    tackle: () => S.burst({ f: 340, to: 160, len: 0.14, gain: 0.35, q: 0.7 }),
    roar: (v: number) => (burstV = Math.max(burstV, v)),
    /** Doimiy holat: xavf 0..1 */
    crowd: (danger: number, on: boolean, rain: boolean, dt: number) => {
      mood += (danger - mood) * Math.min(1, dt * 1.2);
      burstV *= 1 - Math.min(1, dt * 0.42);
      const v = on ? 1 : 0.25;
      low.set((0.1 + mood * 0.16 + burstV * 0.4) * v, 0.15);
      mid.set((0.045 + mood * 0.14 + burstV * 0.5) * v, 0.12);
      high.set((0.006 + mood * 0.03 + burstV * 0.16) * v, 0.12);
      wet.set(rain ? 0.05 : 0, 0.5);
      // Qarsak ritmi
      chant += dt;
      if (on && chant > 14 && S.ctx) {
        chant = Math.random() * -14;
        [0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.25, 3.5].forEach((t) => {
          S.burst({ f: 1500, q: 0.7, len: 0.07, gain: 0.05 + mood * 0.06, at: S.now + t });
          S.tone({ f: 88, to: 60, len: 0.16, gain: 0.1, at: S.now + t });
        });
      }
    },
    tune: (on: boolean) => {
      if (on && !stopTune) {
        const n = [0, 4, 7, 11, 9, 7, 4, 2, 0, 2, 4, 9, 7, 4, 2, -1], roots = [0, -3, 5, -5];
        stopTune = S.loop(() => 0.26, (i, at) => {
          const bar = Math.floor(i / 16) % 4, r = 196 * 2 ** (roots[bar] / 12), b = i % 16;
          if (b % 4 === 0) S.tone({ f: r / 2, len: 0.5, gain: 0.2, type: 'triangle', at }, S.music);
          if (b % 2 === 0) for (const k of [1, 1.26, 1.5]) S.tone({ f: r * k, len: 0.34, gain: 0.03, type: 'sawtooth', attack: 0.02, at }, S.music);
          if (b === 4 || b === 12) S.burst({ f: 1800, len: 0.1, gain: 0.13, at }, S.music);
          if (b % 4 === 2) S.burst({ f: 6500, len: 0.03, gain: 0.05, at }, S.music);
          const m = n[(b + bar * 3) % 16];
          if (m >= 0 && (b % 3 !== 1 || bar % 2)) S.tone({ f: r * 2 * 2 ** (m / 12), len: 0.24, gain: 0.05, type: 'triangle', at }, S.music);
        });
      } else if (!on && stopTune) {
        stopTune();
        stopTune = null;
      }
    },
    say: (text: string, urgent = false) => {
      const v = voice();
      if (!v) return;
      if (urgent) speechSynthesis.cancel();
      else if (speechSynthesis.speaking) return;
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v;
      u.lang = v.lang;
      u.rate = 1.1;
      speechSynthesis.speak(u);
    },
    stop: () => {
      stopTune?.();
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    },
  };
}
