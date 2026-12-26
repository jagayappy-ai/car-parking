/** Umumiy bo'laklar: ikonkalar, slayder (raqami bilan), tanlovlar, ranglar, bo'lakli ko'rsatkich. */
import { useEffect, useState, type ReactNode } from 'react';

const PATHS: Record<string, ReactNode> = {
  // Ikonkalar qo'lda chizilgan, 24x24
  wrench: <path d="M20.6 6.2a5 5 0 0 1-6.7 5.8L6.6 19.4a1.9 1.9 0 0 1-2.8-2.7l7.5-7.3a5 5 0 0 1 6-6.4l-2.9 2.9.6 2.7 2.7.6z" />,
  spray: (
    <>
      <path d="M7 11h7v10H7zM8 8h5v3H8zM9.4 5h2.2v3H9.4z" />
      <path d="M14.5 5.2h1.6M17.4 3.6h1.6M17.4 5.2H19M17.4 6.8H19" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </>
  ),
  sound: (
    <>
      <path d="M3 9.5h3.6L12 5v14l-5.4-4.5H3z" />
      <path d="M15 8.6a5 5 0 0 1 0 6.8M17.6 6a8.6 8.6 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </>
  ),
  stop: <path d="M6 6h12v12H6z" />,
  gear: <path d="M10.3 2.5h3.4l.5 2.6 1.7.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.7 2.6.5v3.4l-2.6.5-.7 1.7 1.5 2.2-2.4 2.4-2.2-1.5-1.7.7-.5 2.6h-3.4l-.5-2.6-1.7-.7-2.2 1.5-2.4-2.4L5 16.7 4.300 15l-2.600-.5v-3.400l2.600-.5.7-1.700-1.500-2.200 2.400-2.400 2.200 1.500 1.700-.7zM12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z" fillRule="evenodd" />,
  phone: <path d="M7 2h10a1.500 1.500 0 0 1 1.500 1.500v17A1.500 1.500 0 0 1 17 22H7a1.500 1.500 0 0 1-1.500-1.500v-17A1.500 1.500 0 0 1 7 2zm.500 3v12h9V5zM11 18.600v1.400h2v-1.400z" fillRule="evenodd" />,
  grid: <path d="M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z" />,
  back: <path d="M14.500 4 6 12l8.500 8 2-2.200L10.400 12l6.100-5.800z" />,
  close: <path d="m6.200 4.200 5.800 5.700 5.800-5.700 2 2L14.100 12l5.700 5.800-2 2-5.800-5.700-5.800 5.700-2-2L9.900 12 4.200 6.200z" />,
  search: <path d="M10.500 3.500a7 7 0 1 0 4.300 12.500l4.500 4.500 1.700-1.700-4.500-4.500a7 7 0 0 0-6-10.800zm0 2.300a4.700 4.700 0 1 1 0 9.400 4.700 4.700 0 0 1 0-9.400z" fillRule="evenodd" />,
  door: <path d="M4 21V9.500L10.500 3H20v18zm2.400-10.500h11.200V5.300h-6.100zM15 13.500h2.600v1.600H15z" fillRule="evenodd" />,
  seat: <path d="M7 3h4.500l1.500 9h5a2 2 0 0 1 2 2v3H9.200zM8 18.500h11V21H8z" />,
  hammer: <path d="M13.500 3 21 7.500l-1.600 2.800-2.200-1.300-1 1.700-2.700-1.600L5.800 21l-2.700-1.600 7.700-13.200-1.300-.8L11 3z" />,
  trash: <path d="M9 3h6v2h5v2.200H4V5h5zM5.500 8.500h13L17.500 21h-11z" />,
  plus: <path d="M10.600 4h2.800v6.600H20v2.800h-6.600V20h-2.800v-6.600H4v-2.800h6.600z" />,
};

export const Icon = ({ name, size = 22 }: { name: keyof typeof PATHS | string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    {PATHS[name]}
  </svg>
);

/** Slayder va yonida yozib bo'ladigan raqam. */
export function Slide({ label, value, min, max, step = 1, unit = '', digits = 0, note, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string; digits?: number; note?: string; onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => setDraft(null), [value]);
  const commit = () => {
    if (draft === null) return;
    const v = Number(draft.replace(',', '.'));
    if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
    setDraft(null);
  };
  const share = ((value - min) / (max - min)) * 100;
  return (
    <div className="slide">
      <div className="slide-top">
        <span>{label}</span>
        <span className="slide-num">
          <input inputMode="decimal" aria-label={label} value={draft ?? value.toFixed(digits)} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
          {unit && <em>{unit}</em>}
        </span>
      </div>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ '--at': `${share}%` } as React.CSSProperties} onChange={(e) => onChange(+e.target.value)} />
      {note && <small>{note}</small>}
    </div>
  );
}

/** Bir nechta variantdan bittasi. */
export function Pick<T extends string | number | boolean>({ label, value, options, onChange, cols }: {
  label?: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; cols?: number;
}) {
  return (
    <div className="pick">
      {label && <span className="cap">{label}</span>}
      <div className="pick-row" style={cols ? { display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)` } : undefined}>
        {options.map(([id, text]) => (
          <button key={String(id)} className={id === value ? 'on' : ''} aria-pressed={id === value} onClick={() => onChange(id)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Colors({ label, value, list, onChange, empty }: { label: string; value: string; list: readonly string[]; onChange: (c: string) => void; /** "zavod rangi" tugmasi matni */ empty?: string }) {
  return (
    <div className="pick">
      <span className="cap">{label}</span>
      <div className="colors">
        {empty !== undefined && (
          <button className={`none${value === '' ? ' on' : ''}`} onClick={() => onChange('')}>
            {empty}
          </button>
        )}
        {list.map((c) => (
          <button key={c} className={c.toLowerCase() === value.toLowerCase() ? 'on' : ''} style={{ background: c }} onClick={() => onChange(c)} aria-label={c} />
        ))}
        <label className="any" title="Istalgan rang">
          <input type="color" value={value || '#c9ccd0'} onChange={(e) => onChange(e.target.value)} />
        </label>
      </div>
    </div>
  );
}

export function Meter({ label, value, text }: { label: string; value: number; text: string }) {
  const n = 12;
  const full = value * n;
  return (
    <div className="meter">
      <div className="meter-top">
        <span>{label}</span>
        <b>{text}</b>
      </div>
      <div className="meter-bar" role="meter" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
        {Array.from({ length: n }, (_, i) => (
          <i key={i} className={full >= i + 0.5 ? 'on' : ''} />
        ))}
      </div>
    </div>
  );
}
