/** Garaj ekrani: nom, ko'rsatkichlar, strelkalar, klasslar, tyuning, rejimlar va "Boshlash". */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CREDITS } from 'virtual:drift-assets';
import { VEHICLES, vehicleById, type VehicleSpec } from '../../vehicles/specs';
import { statsOf, type ClassId } from '../../vehicles/setup';
import { audio } from '../../game/audio';
import { playDemo, stopDemo, useDemo } from '../../game/demo';
import { useGame } from '../../state/game';
import { useGarage } from '../../state/garage';
import { useSettings, type Mode } from '../../state/settings';
import { listenHost, startHost, useLink } from '../net';
import { CarList } from './CarList';
import { Icon, Meter } from './bits';
import { PairCode } from './PairCode';
import { WorldSettings } from './SettingsPanel';
import { TunePanel } from './TunePanel';

const CLASSES: ClassId[] = ['C', 'B', 'A', 'S'];
const MODES: [Mode, string, string][] = [
  ['drift', 'Drift', 'Zonalar va ochko'],
  ['free', 'Erkin', 'Cheksiz yo‘llar'],
  ['friend', 'Do‘st bilan', 'Ekran ikkiga bo‘linadi'],
];

function Stats({ spec }: { spec: VehicleSpec }) {
  const tune = useSettings((s) => s.tunings[spec.id]);
  const s = useMemo(() => statsOf(spec, tune), [spec, tune]);
  return (
    <div className="stats">
      <Meter label="Tezlik" value={s.speed} text={`${tune.topSpeed} km/soat`} />
      <Meter label="Boshqaruv" value={s.handling} text={`${s.lateral.toFixed(2)} g`} />
      <Meter label="Tezlanish" value={s.accel} text={Number.isFinite(s.zeroTo100) ? `${s.zeroTo100.toFixed(1)} s` : '—'} />
      <Meter label="Tormoz" value={s.brake} text={`${s.brakeG.toFixed(2)} g`} />
      <Meter label="Drift" value={s.drift} text={`${Math.round(s.drift * 100)}`} />
    </div>
  );
}

function PhoneChip() {
  const linked = useLink((s) => s.linked);
  const linked2 = useLink((s) => s.linked2);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (linked) setOpen(false);
  }, [linked]);
  const n = +linked + +linked2;
  return (
    <div className="phone-chip">
      <button className={n ? 'chip live' : 'chip'} onClick={() => {
          setOpen(!open);
          setTimeout(startHost, 50);
        }}>
        <Icon name="phone" size={18} />
        {n === 2 ? '2 ta telefon ulangan' : n ? 'Telefon ulangan' : 'Telefon ulanmagan'}
      </button>
      {open && (
        <div className="pop">
          {linked ? <p className="muted">Birinchi telefon tayyor. Ikkinchi o‘yinchi shu kod bilan ulanadi:</p> : <p className="muted">Telefon kamerasi bilan kodni oching, telefon rul bo‘ladi.</p>}
          <PairCode player={linked ? 1 : 0} size={150} hint={false} />
        </div>
      )}
    </div>
  );
}

export function Garage() {
  const { car, car2, mode, damage, setCar, setMode, repair } = useSettings();
  const tunings = useSettings((s) => s.tunings);
  const screen = useGarage((s) => s.screen);
  const cls = useGarage((s) => s.cls);
  const { open, setClass } = useGarage.getState();
  const doors = useGame((s) => s.doors);
  const inside = useGame((s) => s.inside);
  const playing = useDemo((s) => s.playing);
  const spec = vehicleById(car);
  const tune = tunings[car];
  const classes = useMemo(() => new Map(VEHICLES.map((v) => [v.id, statsOf(v, tunings[v.id]).cls])), [tunings]);
  const own = classes.get(car)!;
  const dmg = damage[car];
  const damaged = !!dmg && (dmg.dents.length > 0 || dmg.crack > 0 || dmg.broken.some(Boolean));
  const credit = CREDITS[car];

  const pool = useMemo(() => VEHICLES.filter((v) => !cls || classes.get(v.id) === cls), [cls, classes]);
  const step = useCallback(
    (d: number) => {
      if (!pool.length) return;
      const i = pool.findIndex((v) => v.id === car);
      setCar(pool[(i < 0 ? (d > 0 ? 0 : pool.length - 1) : i + d + pool.length) % pool.length].id);
    },
    [pool, car, setCar],
  );
  const start = useCallback(() => {
    stopDemo();
    audio.unlock();
    startHost();
    const l = useLink.getState();
    const friend = useSettings.getState().mode === 'friend';
    useGame.getState().setPhase(l.linked && (l.linked2 || !friend) ? 'drive' : 'lobby');
  }, []);

  useEffect(() => {
    // Telefon holati garajdayoq ko'rinishi uchun ulanish xonasi oldindan ochiladi
    const id = setTimeout(listenHost, 400);
    return () => {
      clearTimeout(id);
      stopDemo();
    };
  }, []);
  useEffect(() => stopDemo, [car]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') {
        if (e.key === 'Escape') el.blur();
        return;
      }
      const now = useGarage.getState().screen;
      if (e.key === 'Escape' && now !== 'main') open('main');
      if (now !== 'main') return;
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'Enter' && el.tagName !== 'BUTTON') start();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [step, start, open]);

  const filter = (c: ClassId) => {
    const next = cls === c ? null : c;
    setClass(next);
    if (next && own !== next) {
      const first = VEHICLES.find((v) => classes.get(v.id) === next);
      if (first) setCar(first.id);
    }
  };

  if (screen === 'cars') return <CarList />;
  const main = screen === 'main' || screen === 'settings';
  return (
    <div className="garage">
      <header className="top">
        <div className="title">
          <span className="brand">{spec.brand}</span>
          <h1>{spec.model}</h1>
          <span className="engine">
            <b className="badge">{own}</b>
            {spec.engine} · {Math.round(spec.power * tune.power)} o.k.
          </span>
        </div>
        {main && (
        <div className="top-right">
          <PhoneChip />
          <button className={playing ? 'chip live' : 'chip'} onClick={() => (playing ? stopDemo() : playDemo(spec, tune))}>
            <Icon name={playing ? 'stop' : 'sound'} size={18} />
            {playing ? 'To‘xtatish' : 'Ovozini eshitish'}
          </button>
          <button className="chip" onClick={() => open('cars')}>
            <Icon name="grid" size={18} /> Hamma mashinalar
          </button>
          <button className={screen === 'settings' ? 'chip live' : 'chip'} onClick={() => open(screen === 'settings' ? 'main' : 'settings')} aria-label="Sozlamalar">
            <Icon name="gear" size={18} /> Sozlamalar
          </button>
        </div>
        )}
      </header>

      <Stats spec={spec} />

      {screen === 'settings' && (
        <aside className="sheet">
          <h2>Sozlamalar</h2>
          <WorldSettings />
        </aside>
      )}

      {main && (
        <>
          <button className="arrow prev" onClick={() => step(-1)} aria-label="Oldingi mashina">
            <svg viewBox="0 0 40 90" aria-hidden><path d="M30 3 6 45l24 42h8L16 45 38 3z" /></svg>
          </button>
          <button className="arrow next" onClick={() => step(1)} aria-label="Keyingi mashina">
            <svg viewBox="0 0 40 90" aria-hidden><path d="M10 3l24 42-24 42H2l22-42L2 3z" /></svg>
          </button>

          <div className="left-bottom">
            <div className="quick">
              {spec.kind === 'car' && (
                <>
                  <button className={doors ? 'on' : ''} onClick={() => useGame.getState().toggleDoors()}>
                    <Icon name="door" size={16} /> Eshik
                  </button>
                  <button className={inside ? 'on' : ''} onClick={() => useGame.getState().setInside(!inside)}>
                    <Icon name="seat" size={16} /> Salon
                  </button>
                </>
              )}
              {damaged && (
                <button onClick={() => repair()}>
                  <Icon name="hammer" size={16} /> Ta’mirlash
                </button>
              )}
            </div>
            <div className="classes" role="group" aria-label="Klass">
              {CLASSES.map((c) => (
                <button key={c} className={`${cls === c ? 'on' : ''}${own === c ? ' own' : ''}`} onClick={() => filter(c)}>
                  {c}
                </button>
              ))}
              <span>{cls ? `${pool.length} ta mashina` : 'hamma klass'}</span>
            </div>
            <div className="big-buttons">
              <button className="cut" onClick={() => open('tech')}>
                <Icon name="wrench" size={24} /> Sozlash
              </button>
              <button className="cut light" onClick={() => open('looks')}>
                <Icon name="spray" size={24} /> Ko‘rinish
              </button>
            </div>
          </div>

          <div className="right-bottom">
            {mode === 'friend' && (
              <button className="second" onClick={() => open('cars', true)}>
                2-o‘yinchi: <b>{vehicleById(car2).name}</b> <span>almashtirish</span>
              </button>
            )}
            <div className="modes">
              {MODES.map(([id, name, text]) => (
                <button key={id} className={mode === id ? 'on' : ''} aria-pressed={mode === id} onClick={() => setMode(id)}>
                  <img src={`/ui/${id}.webp`} alt="" draggable={false} />
                  <span>
                    <b>{name}</b>
                    <small>{text}</small>
                  </span>
                </button>
              ))}
            </div>
            <button className="cut start" onClick={start}>
              Boshlash
            </button>
          </div>
          {credit && (
            <p className="credit">
              Model: «{credit.title}», {credit.author}, {credit.license}
            </p>
          )}
        </>
      )}
      {(screen === 'looks' || screen === 'tech') && <TunePanel key={screen} kind={screen} />}
    </div>
  );
}
