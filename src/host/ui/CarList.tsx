/** Hamma mashinalar: qidiruv, filtr va 3D modeldan olingan rasmli kartalar. */
import { useMemo, useState } from 'react';
import { DRIVES, VEHICLES, defaultTuning, vehicleById, type Drive, type VehicleSpec } from '../../vehicles/specs';
import { statsOf, type ClassId } from '../../vehicles/setup';
import { useGarage } from '../../state/garage';
import { useSettings } from '../../state/settings';
import { Icon } from './bits';

const CLASSES: ClassId[] = ['C', 'B', 'A', 'S'];

/** Karta foni: mashina rangining juda och tusi */
export const pale = (hex: string) => `color-mix(in oklab, ${hex} 15%, #f3f1ec)`;

export const cardImage = (id: string) => `/cards/${id}.webp`;

const norm = (s: string) => s.toLowerCase().replace(/[‘’'`ʻ]/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function Card({ spec, on, onPick }: { spec: VehicleSpec; on: boolean; onPick: () => void }) {
  const stats = useMemo(() => statsOf(spec, defaultTuning(spec)), [spec]);
  return (
    <button className={`card${on ? ' on' : ''}`} style={{ background: pale(spec.color) }} onClick={onPick}>
      <span className="card-mark" aria-hidden>
        {spec.brand}
      </span>
      <span className="card-head">
        <span>
          <small>{spec.brand}</small>
          <strong>{spec.model}</strong>
        </span>
        <b className="badge">{stats.cls}</b>
      </span>
      <img fetchPriority="high" src={cardImage(spec.id)} alt={spec.name} loading="lazy" decoding="async" draggable={false} />
      <span className="card-foot">
        <span className="card-engine">{spec.engine}</span>
        <span>
          <b>{spec.power}</b> o.k.
        </span>
      </span>
    </button>
  );
}

export function CarList() {
  const second = useGarage((s) => s.second);
  const open = useGarage((s) => s.open);
  const { car, car2, setCar, setCar2 } = useSettings();
  const [query, setQuery] = useState('');
  const [cls, setCls] = useState<ClassId | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const [drive, setDrive] = useState<Drive | null>(null);
  const brands = useMemo(() => [...new Set(VEHICLES.map((v) => v.brand))], []);
  const classes = useMemo(() => new Map(VEHICLES.map((v) => [v.id, statsOf(v, defaultTuning(v)).cls])), []);
  const words = norm(query).split(/\s+/).filter(Boolean);
  const list = VEHICLES.filter((v) => {
    if (cls && classes.get(v.id) !== cls) return false;
    if (brand && v.brand !== brand) return false;
    if (drive && v.drive !== drive) return false;
    const text = norm(`${v.name} ${v.engine} ${v.id}`);
    return words.every((w) => text.includes(w));
  });
  const current = second ? car2 : car;
  const choose = (v: VehicleSpec) => {
    if (second) setCar2(v.id);
    else {
      setCar(v.id);
      useGarage.getState().setClass(null);
    }
    open('main');
  };
  return (
    <section className="cars-page">
      <header>
        <button className="flat dark" onClick={() => open('main')}>
          <Icon name="back" size={18} /> Garaj
        </button>
        <h1>{second ? '2-o‘yinchi mashinasi' : 'Hamma mashinalar'}</h1>
        <label className="find">
          <Icon name="search" size={18} />
          <input autoFocus value={query} placeholder="Nomi yoki dvigateli" onChange={(e) => setQuery(e.target.value)} />
        </label>
      </header>
      <div className="filters">
        <div>
          {CLASSES.map((c) => (
            <button key={c} className={cls === c ? 'on' : ''} onClick={() => setCls(cls === c ? null : c)}>
              {c} klass
            </button>
          ))}
        </div>
        <div>
          {(Object.keys(DRIVES) as Drive[]).map((d) => (
            <button key={d} className={drive === d ? 'on' : ''} onClick={() => setDrive(drive === d ? null : d)}>
              {DRIVES[d]} yuritma
            </button>
          ))}
        </div>
        <div>
          {brands.map((b) => (
            <button key={b} className={brand === b ? 'on' : ''} onClick={() => setBrand(brand === b ? null : b)}>
              {b}
            </button>
          ))}
        </div>
        <span className="count">{list.length} ta</span>
      </div>
      <div className="cards">
        {list.map((v) => (
          <Card key={v.id} spec={v} on={v.id === current} onPick={() => choose(v)} />
        ))}
        {!list.length && <p className="nothing">Bunday mashina topilmadi. Filtrni olib tashlab ko‘ring.</p>}
      </div>
    </section>
  );
}

export const carName = (id: Parameters<typeof vehicleById>[0]) => vehicleById(id).name;
