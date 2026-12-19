interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}

export function Segment<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      <div className="segment">
        {options.map(([id, text]) => (
          <button key={id} className={id === value ? 'on' : ''} onClick={() => onChange(id)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export const QUALITY_OPTIONS = [
  ['low', 'Past'],
  ['medium', 'O‘rta'],
  ['high', 'Yuqori'],
] as const;
