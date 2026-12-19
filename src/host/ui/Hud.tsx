import { useEffect, useRef } from 'react';
import { telemetry } from '../../game/telemetry';

/** Har kadrda DOM'ga to'g'ridan yozadi — React qayta render qilmaydi. */
export function Hud() {
  const speed = useRef<HTMLSpanElement>(null);
  const gear = useRef<HTMLSpanElement>(null);
  const rpm = useRef<HTMLElement>(null);
  const total = useRef<HTMLSpanElement>(null);
  const combo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const t = telemetry;
      speed.current!.textContent = String(Math.round(t.speed));
      gear.current!.textContent = t.gear;
      const load = Math.min(1, t.rpm / t.redline);
      rpm.current!.style.width = `${load * 100}%`;
      rpm.current!.className = load > 0.9 ? 'hot' : '';
      total.current!.textContent = t.score.total.toLocaleString('ru-RU');
      const { current, mult } = t.score;
      combo.current!.style.visibility = current > 0 ? 'visible' : 'hidden';
      if (current > 0) {
        combo.current!.textContent = `${current.toLocaleString('ru-RU')}  ×${mult}${t.drifting ? `  ·  ${Math.abs(Math.round(t.angle))}°` : ''}`;
      }
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="hud">
      <div className="score">
        <span className="label">Drift</span>
        <span ref={total} className="total" />
      </div>
      <div ref={combo} className="combo" />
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
