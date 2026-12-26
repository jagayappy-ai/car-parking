/** Pult boshqaruv elementlari: analog pedal, qo'l tormozi richagi, strelkali asbob. */
import { useState, type PointerEvent, type RefObject } from 'react';

const capture = (e: PointerEvent<HTMLElement>) => {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    // ba'zi brauzerlarda allaqachon qo'yib yuborilgan bo'lishi mumkin
  }
};

/** Barmoq qancha pastda bo'lsa, shuncha kuchli bosiladi (0..1). */
export function Pedal({ kind, label, onChange }: { kind: 'gas' | 'brake'; label: string; onChange: (v: number) => void }) {
  const [value, setValue] = useState(0);
  const set = (v: number) => {
    setValue(v);
    onChange(v);
  };
  const read = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    set(Math.round(Math.max(0.1, Math.min(1, ((e.clientY - r.top) / r.height) * 1.2)) * 100) / 100);
  };
  return (
    <div
      className={`pedal ${kind}${value ? ' on' : ''}`}
      onPointerDown={(e) => {
        capture(e);
        read(e);
      }}
      onPointerMove={(e) => value && read(e)}
      onPointerUp={() => set(0)}
      onPointerCancel={() => set(0)}
      onLostPointerCapture={() => set(0)}
    >
      <div className="plate" style={{ transform: `perspective(600px) translateY(${value * 16}px) rotateX(${value * 14}deg)` }}>
        {Array.from({ length: kind === 'gas' ? 9 : 5 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <span>
        {label} <b>{Math.round(value * 100)}%</b>
      </span>
    </div>
  );
}

export function Handbrake({ onChange }: { onChange: (on: boolean) => void }) {
  const [on, setOn] = useState(false);
  const set = (v: boolean) => {
    setOn(v);
    onChange(v);
  };
  return (
    <div
      className={`hand${on ? ' on' : ''}`}
      onPointerDown={(e) => {
        capture(e);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
    >
      <svg viewBox="0 0 120 90" aria-hidden>
        <path d="M14 84h80l-10-16H26z" fill="#2a2823" stroke="#3d3a32" />
        <g className="lever">
          <rect x="30" y="64" width="62" height="9" rx="4" fill="#a79f8f" />
          <rect x="72" y="61" width="34" height="15" rx="6" fill="#17161a" stroke="#3d3a32" />
          <rect x="105" y="65" width="7" height="7" rx="3" fill="#e0ab1f" />
        </g>
        <circle cx="34" cy="69" r="6" fill="#5c594f" />
      </svg>
      <span>Qo‘l tormozi</span>
    </div>
  );
}

const point = (deg: number, r: number) => [60 + Math.sin((deg * Math.PI) / 180) * r, 60 - Math.cos((deg * Math.PI) / 180) * r];

export function Gauge({ max, step, unit, needle, value }: { max: number; step: number; unit: string; needle: RefObject<SVGGElement | null>; value: RefObject<SVGTextElement | null> }) {
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  return (
    <svg className="gauge" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="57" fill="#1d1c19" stroke="#3d3a32" strokeWidth="3" />
      {ticks.map((t) => {
        const a = -135 + (t / max) * 270;
        const [x1, y1] = point(a, 52);
        const [x2, y2] = point(a, 46);
        const [tx, ty] = point(a, 37);
        return (
          <g key={t}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ece7db" strokeWidth="1.5" />
            <text x={tx} y={ty + 3} textAnchor="middle" fontSize="8" fill="#a79f8f">
              {t}
            </text>
          </g>
        );
      })}
      <text ref={value} x="60" y="89" textAnchor="middle" fontSize="16" fill="#ece7db">
        0
      </text>
      <text x="60" y="100" textAnchor="middle" fontSize="7" fill="#a79f8f">
        {unit}
      </text>
      <g ref={needle} transform="rotate(-135 60 60)">
        <path d="M58.6 68L60 14l1.4 54z" fill="#e0ab1f" />
      </g>
      <circle cx="60" cy="60" r="5" fill="#ece7db" />
    </svg>
  );
}
