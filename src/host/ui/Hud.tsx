import { useEffect, useRef } from 'react';
import { telemetries } from '../../game/telemetry';

const WHEELS = ['Old chap', 'Old o‘ng', 'Orqa chap', 'Orqa o‘ng'];

/** Har kadrda DOM'ga to'g'ridan yozadi — React qayta render qilmaydi. */
export function Hud({ player = 0, half = false }: { player?: number; half?: boolean }) {
  const speed = useRef<HTMLSpanElement>(null);
  const gear = useRef<HTMLSpanElement>(null);
  const rpm = useRef<HTMLElement>(null);
  const total = useRef<HTMLSpanElement>(null);
  const combo = useRef<HTMLDivElement>(null);
  const score = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const best = useRef<HTMLSpanElement>(null);
  const tires = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const t = telemetries[player];
      speed.current!.textContent = String(Math.round(t.speed));
      gear.current!.textContent = t.gear;
      const load = Math.min(1, t.rpm / t.redline);
      rpm.current!.style.width = `${load * 100}%`;
      rpm.current!.className = load > 0.9 ? 'hot' : '';
      score.current!.style.display = t.scoring ? '' : 'none';
      total.current!.textContent = t.score.total.toLocaleString('ru-RU');
      best.current!.textContent = t.best.toLocaleString('ru-RU');
      const { current, mult } = t.score;
      const note = t.note;
      combo.current!.style.visibility = t.scoring && (current > 0 || note) ? 'visible' : 'hidden';
      if (t.scoring && (current > 0 || note)) {
        combo.current!.textContent = `${current.toLocaleString('ru-RU')}  ×${mult}${t.drifting ? `  ·  ${Math.abs(Math.round(t.angle))}°` : ''}${note ? `\n${note}` : ''}`;
      }
      zone.current!.textContent = t.scoring && t.zone ? `${t.zone} zonasi · ×2` : '';
      t.wear.forEach((w, i) => {
        const el = tires.current[i];
        if (!el) return;
        el.style.setProperty('--w', String(Math.min(1, w)));
        el.className = w >= 1 ? 'blown' : w > 0.75 ? 'bad' : w > 0.45 ? 'mid' : '';
      });
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [player]);

  return (
    <div className={`hud${half ? ' half' : ''}${player ? ' r' : ''}`}>
      {half && <div className={`tag p${player + 1}`}>{player + 1}-o‘yinchi</div>}
      <div ref={score} className="score">
        <span className="label">Drift</span>
        <span ref={total} className="total" />
        <span className="best">
          Rekord <span ref={best} />
        </span>
      </div>
      <div ref={combo} className="combo" />
      <div ref={zone} className="zone" />
      <div className="tires" title="Ballon holati">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} ref={(el) => void (tires.current[i] = el)} aria-label={WHEELS[i]} />
        ))}
      </div>
      <div className="dash">
        <span ref={gear} className="gear" />
        <span ref={speed} className="speed" />
        <span className="unit">km/soat</span>
        <div className="rpm">
          <i ref={rpm} />
        </div>
      </div>
    </div>
  );
}
