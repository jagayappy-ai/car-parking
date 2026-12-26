/** Nakleykalar: chiziq, raqam, matn, rasm va tayyor to'plamlar. Joyi, o'lchami, burchagi va ranglari o'zgaradi. */
import { useState, type ChangeEvent } from 'react';
import { PLATES, SETS, STRIPES, shrinkImage, type SetId } from '../../model/livery';
import { useGarage } from '../../state/garage';
import { useSettings } from '../../state/settings';
import type { Decal, DecalKind, DecalSide } from '../../vehicles/specs';
import { Colors, Icon, Pick, Slide } from './bits';

const NAMES: Record<DecalKind, string> = { stripe: 'Chiziq', number: 'Raqam', text: 'Matn', image: 'Rasm', set: 'To‘plam' };
const SIDES: [DecalSide, string][] = [['both', 'Ikki yon'], ['left', 'Chap'], ['right', 'O‘ng'], ['top', 'Ust'], ['front', 'Old'], ['rear', 'Orqa']];
const INKS = ['#ece7db', '#17161a', '#e0ab1f', '#c23b2c', '#27608a', '#1f3a7a', '#4f8f4a', '#d98324', '#8f9498'];
const MAX = 12;
const MAX_IMAGES = 3;

const START: Record<DecalKind, Partial<Decal>> = {
  stripe: { side: 'top', x: 0.5, y: 0.5, size: 0.3, text: 'double' },
  number: { side: 'both', x: 0.47, y: 0.46, size: 0.3, text: 'circle|7', color: '#17161a', color2: '#ece7db' },
  text: { side: 'both', x: 0.5, y: 0.3, size: 0.13, text: 'DRIFT', color2: '' },
  image: { side: 'both', x: 0.5, y: 0.42, size: 0.3 },
  set: { side: 'both', x: 0.5, y: 0.5, size: 0.5, text: 'shards', color: '#e0ab1f', color2: '#17161a' },
};

export function DecalEditor() {
  const decals = useSettings((s) => s.tunings[s.car].decals);
  const tune = useSettings((s) => s.tune);
  const [picked, setPicked] = useState<number | null>(decals.at(-1)?.id ?? null);
  const [error, setError] = useState('');
  const current = decals.find((d) => d.id === picked) ?? null;

  const focus = (side: DecalSide) => useGarage.getState().look(side === 'front' ? 'front' : side === 'rear' ? 'rear' : side === 'top' ? 'hood' : 'side');
  const add = (kind: DecalKind, more: Partial<Decal> = {}) => {
    if (decals.length >= MAX) return setError(`Bitta mashinaga ${MAX} tagacha nakleyka sig‘adi`);
    const d: Decal = { id: Date.now(), kind, side: 'both', x: 0.5, y: 0.5, size: 0.3, angle: 0, color: '#ece7db', color2: '', text: '', ...START[kind], ...more };
    tune({ decals: kind === 'set' ? [d, ...decals] : [...decals, d] });
    setPicked(d.id);
    setError('');
    focus(d.side);
  };
  const change = (patch: Partial<Decal>) => tune({ decals: decals.map((d) => (d.id === picked ? { ...d, ...patch } : d)) });
  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (decals.filter((d) => d.kind === 'image').length >= MAX_IMAGES) return setError(`${MAX_IMAGES} tagacha rasm qo‘yish mumkin`);
    try {
      add('image', { image: await shrinkImage(file), text: file.name.slice(0, 24) });
    } catch {
      setError('Bu faylni rasm sifatida ochib bo‘lmadi');
    }
  };
  const [plate, digits] = current?.kind === 'number' ? (current.text.includes('|') ? current.text.split('|') : ['plain', current.text]) : ['', ''];

  return (
    <>
      <div className="decal-add">
        <button onClick={() => add('stripe')}>Chiziq</button>
        <button onClick={() => add('number')}>Raqam</button>
        <button onClick={() => add('text')}>Matn</button>
        <label>
          Rasm
          <input type="file" accept="image/*" onChange={upload} />
        </label>
        <button onClick={() => add('set')}>To‘plam</button>
      </div>
      {error && <p className="muted">{error}</p>}
      {!decals.length && <p className="muted">Hali nakleyka yo‘q. Yuqoridan birini tanlang, u mashinada darhol ko‘rinadi.</p>}
      {decals.length > 0 && (
        <div className="decal-list">
          {decals.map((d) => (
            <div key={d.id} className={d.id === picked ? 'on' : ''}>
              <i style={{ background: d.color }} />
              <button className="name" onClick={() => { setPicked(d.id); focus(d.side); }}>
                {NAMES[d.kind]} {d.kind === 'number' ? d.text.split('|').at(-1) : d.kind === 'text' || d.kind === 'image' ? d.text : ''}
              </button>
              <button className="del" aria-label="O‘chirish" onClick={() => tune({ decals: decals.filter((x) => x.id !== d.id) })}>
                <Icon name="trash" size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
      {current && (
        <>
          {current.kind === 'text' && (
            <label className="text-line">
              <span className="cap">Matn</span>
              <input maxLength={24} value={current.text} onChange={(e) => change({ text: e.target.value })} />
            </label>
          )}
          {current.kind === 'number' && (
            <>
              <label className="text-line">
                <span className="cap">Raqam</span>
                <input maxLength={3} inputMode="numeric" value={digits} onChange={(e) => change({ text: `${plate}|${e.target.value.replace(/[^0-9A-Za-z]/g, '')}` })} />
              </label>
              <Pick label="Foni" value={plate} options={Object.entries(PLATES)} onChange={(p) => change({ text: `${p}|${digits}` })} />
            </>
          )}
          {current.kind === 'stripe' && <Pick label="Turi" value={current.text} cols={4} options={Object.entries(STRIPES)} onChange={(text) => change({ text })} />}
          {current.kind === 'set' && <Pick label="Naqsh" value={current.text} cols={3} options={Object.entries(SETS) as [SetId, string][]} onChange={(text) => change({ text })} />}
          {current.kind !== 'set' && <Pick label="Tomoni" value={current.side} cols={3} options={SIDES} onChange={(side) => { change({ side }); focus(side); }} />}
          <Slide label="Oldinga, orqaga" value={Math.round(current.x * 100)} min={0} max={100} unit="%" onChange={(v) => change({ x: v / 100 })} />
          <Slide label="Balandligi" value={Math.round(current.y * 100)} min={0} max={100} unit="%" onChange={(v) => change({ y: v / 100 })} />
          <Slide label="O‘lchami" value={Math.round(current.size * 100)} min={3} max={120} unit="%" onChange={(v) => change({ size: v / 100 })} />
          {current.kind !== 'set' && <Slide label="Burchagi" value={current.angle} min={-90} max={90} unit="°" onChange={(angle) => change({ angle })} />}
          {current.kind !== 'image' && <Colors label="Rangi" value={current.color} list={INKS} onChange={(color) => change({ color })} />}
          {current.kind !== 'image' && <Colors label={current.kind === 'text' ? 'Hoshiyasi' : current.kind === 'number' ? 'Fon rangi' : 'Ikkinchi rangi'} value={current.color2} list={INKS} empty={current.kind === 'set' ? undefined : 'Yo‘q'} onChange={(color2) => change({ color2 })} />}
        </>
      )}
    </>
  );
}
