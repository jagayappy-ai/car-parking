import { useSettings } from '../../state/settings';
import { useGame } from '../../state/game';
import { BRAKES, ENGINE, TIRES, VEHICLES, maxTopSpeed, vehicleById } from '../../vehicles/specs';
import { audio } from '../../game/audio';
import { startHost, useLink } from '../net';
import { QUALITY_OPTIONS, Segment } from './Segment';

const SWATCHES = ['#e8e8e4', '#141517', '#8f9498', '#a3120f', '#1f3a5f', '#1f4a38', '#c7a11b', '#c4561c'];

const options = <T extends string>(table: Record<T, { label: string }>) =>
  (Object.keys(table) as T[]).map((k) => [k, table[k].label] as const);

export function Garage() {
  const { car, tunings, quality, setCar, tune, setQuality } = useSettings();
  const spec = vehicleById(car);
  const t = tunings[car];
  const linked = useLink((s) => s.linked);

  const start = () => {
    audio.unlock();
    startHost();
    useGame.getState().setPhase(useLink.getState().linked ? 'drive' : 'lobby');
  };

  const stats = [
    ['Quvvat', `${Math.round(spec.power * ENGINE[t.engine].power)} o.k.`],
    ['Og‘irlik', `${spec.kind === 'bike' ? spec.mass - 75 : spec.mass} kg`],
    ['0–100 km/soat', `${(spec.zeroTo100 / Math.sqrt(ENGINE[t.engine].power)).toFixed(1)} s`],
    ['Maks. tezlik', `${t.topSpeed} km/soat`],
    ['Yuritma', spec.drive === 'RWD' ? 'orqa' : spec.drive === 'FWD' ? 'old' : 'to‘liq'],
  ];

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
        <dl className="stats">
          {stats.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </aside>

      <aside className="panel right">
        <h2>Sozlash</h2>
        <div className="field">
          <span className="label">Kuzov rangi</span>
          <div className="swatches">
            {SWATCHES.map((c) => (
              <button key={c} style={{ background: c }} className={c === t.color ? 'on' : ''} onClick={() => tune({ color: c })} aria-label={c} />
            ))}
            <input type="color" value={t.color} onChange={(e) => tune({ color: e.target.value })} title="Istalgan rang" />
          </div>
        </div>
        <Segment label="Bo‘yoq" value={t.paint} onChange={(paint) => tune({ paint })} options={[['metallic', 'Metallik'], ['matte', 'Matoviy']]} />
        <Segment label="Motor" value={t.engine} onChange={(engine) => tune({ engine })} options={options(ENGINE)} />
        <Segment label="Ballon" value={t.tires} onChange={(tires) => tune({ tires })} options={options(TIRES)} />
        <Segment label="Tormoz" value={t.brakes} onChange={(brakes) => tune({ brakes })} options={options(BRAKES)} />
        <Segment label="Uzatma" value={t.gearbox} onChange={(gearbox) => tune({ gearbox })} options={[['auto', 'Avtomat'], ['manual', 'Mexanik']]} />
        <label className="field">
          <span className="label">
            Maks. tezlik <b>{t.topSpeed} km/soat</b>
          </span>
          <input type="range" min={80} max={maxTopSpeed(spec, t.engine)} step={5} value={t.topSpeed} onChange={(e) => tune({ topSpeed: +e.target.value })} />
        </label>
        <label className="field">
          <span className="label">
            Osma balandligi <b>{t.rideHeight > 0 ? `+${t.rideHeight}` : t.rideHeight} sm</b>
          </span>
          <input type="range" min={-5} max={5} step={1} value={t.rideHeight} onChange={(e) => tune({ rideHeight: +e.target.value })} />
        </label>
      </aside>

      <footer className="bottom">
        <Segment label="Grafika" value={quality} onChange={setQuality} options={QUALITY_OPTIONS} />
        <button className="primary" onClick={start}>
          Boshlash
        </button>
        <span className="hint">{linked ? 'Pult ulangan' : 'Telefon rul vazifasini bajaradi'}</span>
      </footer>
    </div>
  );
}
