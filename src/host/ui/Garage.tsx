import { useState } from 'react';
import { useSettings } from '../../state/settings';
import { useGame } from '../../state/game';
import { BRAKES, DIFF, DISC, ENGINE, EXHAUST, GEARING, RIMS, TIRES, TURBO, VEHICLES, maxTopSpeed, totalPower, vehicleById } from '../../vehicles/specs';
import type { RimId } from '../../vehicles/specs';
import { audio } from '../../game/audio';
import { startHost, useLink } from '../net';
import { TIME_OPTIONS } from '../../world/sky';
import { QUALITY_OPTIONS, Segment } from './Segment';

const SWATCHES = ['#e8e8e4', '#141517', '#8f9498', '#a3120f', '#1f3a5f', '#1f4a38', '#c7a11b', '#c4561c'];
const CALIPERS = ['#a3120f', '#c58a12', '#1f3a5f', '#7b7f86', '#141517', '#c4561c'];
const RIM_COLORS = ['#c9ccd0', '#141517', '#8f9498', '#b08a3a', '#a3120f', '#1f3a5f'];
const RIM_SIZES = [0, 15, 16, 17, 18, 19, 20];
const TABS = [
  ['body', 'Kuzov'],
  ['brake', 'Tormoz'],
  ['susp', 'Osma'],
  ['tire', 'Ballon'],
  ['engine', 'Motor'],
  ['trans', 'Uzatma'],
  ['rims', 'Disk'],
] as const;
type Tab = (typeof TABS)[number][0];

const options = <T extends string>(table: Record<T, { label: string }>) =>
  (Object.keys(table) as T[]).map((k) => [k, table[k].label] as const);

function Swatches({ list, value, onPick, custom }: { list: string[]; value: string; onPick: (c: string) => void; custom?: boolean }) {
  return (
    <div className="swatches">
      {list.map((c) => (
        <button key={c} style={{ background: c }} className={c === value ? 'on' : ''} onClick={() => onPick(c)} aria-label={c} />
      ))}
      {custom && <input type="color" value={value || '#c9ccd0'} onChange={(e) => onPick(e.target.value)} title="Istalgan rang" />}
    </div>
  );
}

function Range({ label, value, text, min, max, step, onChange }: { label: string; value: number; text: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span className="label">
        {label} <b>{text}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

const onOff = [
  ['on', 'Yoqilgan'],
  ['off', 'O‘chiq'],
] as const;

export function Garage() {
  const { car, car2, setCar2, tunings, quality, mode, weather, time, wear, damage, setCar, tune, setQuality, setMode, setWeather, setTime, newTires, repair } = useSettings();
  const doors = useGame((s) => s.doors);
  const inside = useGame((s) => s.inside);
  const [tab, setTab] = useState<Tab>('body');
  const spec = vehicleById(car);
  const bike = spec.kind === 'bike';
  const t = tunings[car];
  const linked = useLink((s) => s.linked);
  const w = wear[car] ?? [0, 0, 0, 0];
  const dmg = damage[car];
  const damaged = !!dmg && (dmg.dents.length > 0 || dmg.crack > 0 || dmg.broken.some(Boolean));

  const start = () => {
    audio.unlock();
    startHost();
    const l = useLink.getState();
    useGame.getState().setPhase(l.linked && l.linked2 ? 'drive' : 'lobby');
  };
  const doRepair = () => repair();

  const hp = totalPower(spec, t);
  const stats = [
    ['Quvvat', `${hp} o.k.`],
    ['Og‘irlik', `${bike ? spec.mass - 75 : spec.mass} kg`],
    ['0–100 km/soat', `${(spec.zeroTo100 / Math.sqrt(hp / spec.power)).toFixed(1)} s`],
    ['Maks. tezlik', `${t.topSpeed} km/soat`],
    ['Yuritma', spec.drive === 'RWD' ? 'orqa' : spec.drive === 'FWD' ? 'old' : 'to‘liq'],
  ];
  const tabs = TABS.filter(([id]) => !(bike && (id === 'rims' || id === 'susp')));

  return (
    <div className="garage">
      <aside className="panel left">
        <h1>Garaj</h1>
        <ul className="cars">
          {VEHICLES.map((v) => (
            <li key={v.id}>
              <button className={v.id === car ? 'on' : ''} onClick={() => setCar(v.id)}>
                <strong>{v.name}</strong>
                <small>{v.note}</small>
              </button>
            </li>
          ))}
        </ul>
        <label className="field second">
          <span className="label">2-o‘yinchi mashinasi</span>
          <select value={car2} onChange={(e) => setCar2(e.target.value as typeof car2)}>
            {VEHICLES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <dl className="stats">
          {stats.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="wear" title="Ballon yeyilishi">
          {w.map((x, i) => (
            <span key={i} className={x >= 1 ? 'blown' : x > 0.75 ? 'bad' : x > 0.45 ? 'mid' : ''}>
              <i style={{ width: `${Math.min(100, x * 100)}%` }} />
              <em>{x >= 1 ? 'yorilgan' : `${Math.round(x * 100)}%`}</em>
            </span>
          ))}
        </div>
        {spec.credit && (
          <p className="credit">
            Model: «{spec.credit.title}», muallif {spec.credit.author}, {spec.credit.license}
          </p>
        )}
      </aside>

      <aside className="panel right">
        <h2>Sozlash</h2>
        <nav className="tabs">
          {tabs.map(([id, text]) => (
            <button key={id} className={id === tab || (!tabs.some(([x]) => x === tab) && id === 'body') ? 'on' : ''} onClick={() => setTab(id)}>
              {text}
            </button>
          ))}
        </nav>

        {tab === 'body' && (
          <>
            <div className="field">
              <span className="label">Kuzov rangi</span>
              <Swatches list={SWATCHES} value={t.color} onPick={(color) => tune({ color })} custom />
            </div>
            <Segment label="Bo‘yoq" value={t.paint} onChange={(paint) => tune({ paint })} options={[['metallic', 'Metallik'], ['matte', 'Matoviy']]} />
            <p className="muted small">Salon: «Salon» tugmasi kamerani ichkariga olib kiradi, rul telefon bilan buriladi.</p>
          </>
        )}

        {tab === 'brake' && (
          <>
            <Segment label="Tormoz sinfi" value={t.brakes} onChange={(brakes) => tune({ brakes })} options={options(BRAKES)} />
            {!bike && (
              <div className="field">
                <span className="label">Disk o‘lchami</span>
                <div className="segment">
                  {DISC.map((d, i) => (
                    <button key={d.mm} className={i === t.disc ? 'on' : ''} onClick={() => tune({ disc: i })}>
                      {d.mm} mm
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="field">
              <span className="label">Kaliper rangi</span>
              <Swatches list={CALIPERS} value={t.caliper} onPick={(caliper) => tune({ caliper })} custom />
            </div>
            <Range label="Tormoz kuchi" value={t.brakeForce} text={`${Math.round(t.brakeForce * 100)}%`} min={0.7} max={1.3} step={0.05} onChange={(brakeForce) => tune({ brakeForce })} />
            <Range label="Old / orqa taqsimot" value={t.brakeBias} text={`${Math.round(t.brakeBias * 100)} / ${Math.round((1 - t.brakeBias) * 100)}`} min={0.4} max={0.8} step={0.02} onChange={(brakeBias) => tune({ brakeBias })} />
            <Segment label="ABS" value={t.abs ? 'on' : 'off'} onChange={(v) => tune({ abs: v === 'on' })} options={onOff} />
          </>
        )}

        {tab === 'susp' && (
          <>
            <Range label="Osma balandligi" value={t.rideHeight} text={`${t.rideHeight > 0 ? '+' : ''}${t.rideHeight} sm`} min={-5} max={5} step={1} onChange={(rideHeight) => tune({ rideHeight })} />
            <Range label="Qattiqlik" value={t.stiffness} text={`${Math.round(t.stiffness * 100)}%`} min={0.7} max={1.5} step={0.05} onChange={(stiffness) => tune({ stiffness })} />
            <Range label="Kamber" value={t.camber} text={`${t.camber}°`} min={-6} max={0} step={0.5} onChange={(camber) => tune({ camber })} />
            <Segment label="Rul burchagi to‘plami" value={t.angleKit > 0.5 ? 'on' : 'off'} onChange={(v) => tune({ angleKit: v === 'on' ? 1 : 0 })} options={onOff} />
          </>
        )}

        {tab === 'tire' && (
          <>
            <Segment label="Turi" value={t.tires} onChange={(tires) => tune({ tires })} options={options(TIRES)} />
            <Range label="Kengligi" value={t.tireWidth} text={`${t.tireWidth > 0 ? '+' : ''}${t.tireWidth} mm`} min={-20} max={40} step={10} onChange={(tireWidth) => tune({ tireWidth })} />
            <Range label="Bosim" value={t.pressure} text={`${t.pressure.toFixed(1)} bar`} min={1.6} max={3} step={0.1} onChange={(pressure) => tune({ pressure })} />
            <button className="wide" onClick={newTires} disabled={w.every((x) => x < 0.01)}>
              Yangi ballonlar
            </button>
          </>
        )}

        {tab === 'engine' && (
          <>
            <Segment label="Chip (ECU)" value={t.engine} onChange={(engine) => tune({ engine })} options={options(ENGINE)} />
            <Segment label="Turbo" value={t.turbo} onChange={(turbo) => tune({ turbo })} options={options(TURBO)} />
            <Segment label="Tutun tizimi" value={t.exhaust} onChange={(exhaust) => tune({ exhaust })} options={options(EXHAUST)} />
            <Range label="Maks. tezlik" value={t.topSpeed} text={`${t.topSpeed} km/soat`} min={80} max={maxTopSpeed(spec, t)} step={5} onChange={(topSpeed) => tune({ topSpeed })} />
          </>
        )}

        {tab === 'trans' && (
          <>
            <Segment label="Uzatma qutisi" value={t.gearbox} onChange={(gearbox) => tune({ gearbox })} options={[['auto', 'Avtomat'], ['manual', 'Mexanik']]} />
            {!bike && <Segment label="Differensial" value={t.diff} onChange={(diff) => tune({ diff })} options={options(DIFF)} />}
            <Segment label="Uzatmalar nisbati" value={t.gearing} onChange={(gearing) => tune({ gearing })} options={options(GEARING)} />
          </>
        )}

        {tab === 'rims' && !bike && (
          <>
            <div className="field">
              <span className="label">Model</span>
              <div className="segment wrap">
                {(Object.keys(RIMS) as RimId[]).map((id) => (
                  <button key={id} className={id === t.rims ? 'on' : ''} onClick={() => tune({ rims: id })}>
                    {RIMS[id]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="label">O‘lcham</span>
              <div className="segment wrap">
                {RIM_SIZES.map((s) => (
                  <button key={s} className={s === t.rimSize ? 'on' : ''} onClick={() => tune({ rimSize: s })}>
                    {s === 0 ? 'Standart' : `${s}"`}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="label">Disk rangi</span>
              <Swatches list={RIM_COLORS} value={t.rimColor} onPick={(rimColor) => tune({ rimColor })} custom />
              {t.rimColor && (
                <button className="wide" onClick={() => tune({ rimColor: '' })}>
                  Standart rang
                </button>
              )}
            </div>
          </>
        )}
      </aside>

      <footer className="bottom">
        <div className="row">
          <button onClick={() => useGame.getState().toggleDoors()} className={doors ? 'toggle on' : 'toggle'}>
            Eshik
          </button>
          <button onClick={() => useGame.getState().setInside(!inside)} className={inside ? 'toggle on' : 'toggle'}>
            Salon
          </button>
          <button onClick={doRepair} disabled={!damaged}>
            Ta’mirlash
          </button>
          <button onClick={newTires} disabled={w.every((x) => x < 0.01)}>
            Yangi ballonlar
          </button>
        </div>
        <div className="row">
          <Segment label="Rejim" value={mode} onChange={setMode} options={[['free', 'Erkin'], ['drift', 'Drift']]} />
          <Segment label="Ob-havo" value={weather} onChange={setWeather} options={[['dry', 'Quruq'], ['rain', 'Yomg‘ir']]} />
          <Segment label="Vaqt" value={time} onChange={setTime} options={TIME_OPTIONS} />
          <Segment label="Grafika" value={quality} onChange={setQuality} options={QUALITY_OPTIONS} />
        </div>
        <button className="primary" onClick={start}>
          Boshlash
        </button>
        <span className="hint">{linked ? 'Pult ulangan' : 'Telefon rul vazifasini bajaradi'}</span>
      </footer>
    </div>
  );
}
