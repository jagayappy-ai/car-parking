/** SOZLASH (texnik) va KO'RINISH panellari. Har o'zgarish 3D da darhol ko'rinadi va shu mashinaga saqlanadi. */
import { useEffect, useState, type ReactNode } from 'react';
import { EXHAUST, KITS, PAINTS, RIMS, SPOILERS, TIPS, TIRES, defaultTuning, topSpeedLimit, vehicleById, type Exhaust, type Paint, type RimId, type SpoilerId, type Tires, type TipsId, type Tuning, type VehicleSpec } from '../../vehicles/specs';
import { statsOf } from '../../vehicles/setup';
import { useGarage, type Focus } from '../../state/garage';
import { useSettings } from '../../state/settings';
import { Colors, Icon, Pick, Slide } from './bits';
import { DecalEditor } from './DecalEditor';

const PAINT_COLORS = ['#e8e6df', '#8f9498', '#3a3d42', '#121314', '#8e1a14', '#c4561c', '#d3a21a', '#2f5a33', '#1f4a38', '#27608a', '#1f3a7a', '#4a2a6b', '#6b4a35'];
const RIM_COLORS = ['#c9ccd0', '#8b8f94', '#3b3d41', '#141517', '#b08a3a', '#7a5a3a', '#e8e6df', '#8e1a14'];
const SMOKE_COLORS = ['#d9dadb', '#ffffff', '#8f9498', '#c23b2c', '#d98324', '#d8c02f', '#4f8f4a', '#3f7fae', '#7a55a5', '#d07ba0'];
const LIGHT_COLORS = ['#f1f5ff', '#ffe9b0', '#ffc62e', '#ff8a2a', '#9fd0ff', '#d23a2a'];

interface Tab {
  id: string;
  name: string;
  focus: Focus;
  bike?: boolean;
  body: (t: Tuning, set: (p: Partial<Tuning>) => void, spec: VehicleSpec) => ReactNode;
}

const list = <T extends string>(table: Record<T, string>) => (Object.keys(table) as T[]).map((k) => [k, table[k]] as const);
const percent = (v: number) => Math.round(v * 100);

/** Disk naqshining kichik chizmasi */
function RimIcon({ id }: { id: RimId }) {
  const n: Record<RimId, [count: number, spread: number, width: number]> = {
    stock: [5, 0, 4], five: [5, 0, 5], six: [6, 0, 4.4], seven: [7, 0, 3.2], ten: [10, 0, 2.2], y: [5, 13, 2.4], twin: [5, 5, 2.4], multi: [10, 4, 1.3],
    mesh: [12, 14, 1.2], cross: [16, 20, 0.9], star: [5, 9, 3], blade: [9, -14, 3], turbine: [18, -14, 1.5], dish: [5, 0, 5], tri: [3, 0, 9], race: [10, 3, 1.3], aero: [0, 0, 0], steel: [0, 0, 0],
  };
  const [count, spread, width] = n[id];
  const at = (deg: number, r: number) => `${(24 + Math.cos((deg * Math.PI) / 180) * r).toFixed(1)} ${(24 + Math.sin((deg * Math.PI) / 180) * r).toFixed(1)}`;
  const outer = id === 'dish' ? 13 : 18;
  const lines = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 360 - 90;
    if (spread > 0) return `M${at(a - (id === 'twin' ? spread * 2 : 0), 4)}L${at(a - spread, outer)}M${at(a + (id === 'twin' ? spread * 2 : 0), 4)}L${at(a + spread, outer)}`;
    return `M${at(a, 4)}L${at(a - spread, outer)}`;
  }).join('');
  return (
    <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden>
      <circle cx="24" cy="24" r="21.500" fill="none" stroke="currentColor" strokeWidth="1.400" opacity=".5" />
      <circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" strokeWidth="1.800" />
      {id === 'dish' && <circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" strokeWidth="1.200" />}
      {id === 'aero' && <circle cx="24" cy="24" r="15" fill="currentColor" opacity=".55" />}
      {id === 'steel' && Array.from({ length: 8 }, (_, i) => <circle key={i} cx={24 + Math.cos((i / 8) * 6.283) * 12} cy={24 + Math.sin((i / 8) * 6.283) * 12} r="2.600" fill="currentColor" />)}
      <path d={lines} stroke="currentColor" strokeWidth={width} fill="none" />
      <circle cx="24" cy="24" r="4" fill="currentColor" />
    </svg>
  );
}

const kit = (key: 'front' | 'rear' | 'sills' | 'hood' | 'arches' | 'diffuser', t: Tuning, set: (p: Partial<Tuning>) => void, focus: Focus) => (
  <Pick
    key={key}
    label={KITS[key].label}
    value={t[key]}
    cols={4}
    options={[['stock', 'Zavodniki'], ['a', KITS[key].a], ['b', KITS[key].b], ['c', KITS[key].c]]}
    onChange={(v) => {
      set({ [key]: v });
      useGarage.getState().look(focus);
    }}
  />
);

const LOOKS: Tab[] = [
  {
    id: 'paint', name: 'Rang', focus: 'car', bike: true,
    body: (t, set) => (
      <>
        <Colors label="Kuzov rangi" value={t.color} list={PAINT_COLORS} onChange={(color) => set({ color })} />
        <Pick<Paint> label="Bo‘yoq turi" value={t.paint} options={list(PAINTS)} cols={3} onChange={(paint) => set({ paint })} />
        {t.paint === 'chameleon' && <Colors label="Ikkinchi rang (qiya burchakda)" value={t.color2} list={['#7a3fd0', '#2f9a6a', '#c2542a', '#d3a21a', '#2a6fb0', '#b0356a']} onChange={(color2) => set({ color2 })} />}
      </>
    ),
  },
  {
    id: 'rims', name: 'Disk', focus: 'wheel',
    body: (t, set) => (
      <>
        <div className="rims">
          {(Object.keys(RIMS) as RimId[]).map((id) => (
            <button key={id} className={id === t.rims ? 'on' : ''} onClick={() => set({ rims: id })}>
              <RimIcon id={id} />
              {RIMS[id]}
            </button>
          ))}
        </div>
        <Colors label="Disk rangi" value={t.rimColor} list={RIM_COLORS} empty="Zavodniki" onChange={(rimColor) => set({ rimColor })} />
        <Pick label="O‘lchami" value={t.rimSize} cols={5} options={[[0, 'Zavod'], [15, '15"'], [16, '16"'], [17, '17"'], [18, '18"'], [19, '19"'], [20, '20"'], [21, '21"'], [22, '22"']]} onChange={(rimSize) => set({ rimSize })} />
        <Slide label="Kengligi" value={t.rimWidth} min={-40} max={90} step={5} unit="mm" onChange={(rimWidth) => set({ rimWidth })} />
        <Slide label="Chuqurligi" value={percent(t.rimDepth)} min={0} max={100} step={5} unit="%" note={t.rims === 'stock' ? 'Zavod diskida chuqurlik faqat tanlangan disklarda sezilarli o‘zgaradi' : undefined} onChange={(v) => set({ rimDepth: v / 100 })} />
      </>
    ),
  },
  {
    id: 'tires', name: 'Shina', focus: 'wheel',
    body: (t, set) => (
      <>
        <Pick<Tires> label="Turi" value={t.tires} cols={3} options={(Object.keys(TIRES) as Tires[]).map((k) => [k, TIRES[k].label] as const)} onChange={(tires) => set({ tires })} />
        <Slide label="Profili (devor balandligi)" value={t.profile} min={60} max={170} step={5} unit="%" onChange={(profile) => set({ profile })} />
        <label className="text-line">
          <span className="cap">Yon yozuvi</span>
          <input maxLength={18} value={t.tireText} placeholder="Yozuvsiz" onChange={(e) => set({ tireText: e.target.value })} />
        </label>
        {t.tireText && <Colors label="Yozuv rangi" value={t.tireTextColor} list={['#e8e6df', '#d3a21a', '#c23b2c', '#3f7fae', '#4f8f4a']} onChange={(tireTextColor) => set({ tireTextColor })} />}
      </>
    ),
  },
  {
    id: 'body', name: 'Kuzov', focus: 'front',
    body: (t, set) => (
      <>
        {kit('front', t, set, 'front')}
        {kit('hood', t, set, 'hood')}
        {kit('arches', t, set, 'side')}
        {kit('sills', t, set, 'side')}
        {kit('rear', t, set, 'rear')}
      </>
    ),
  },
  {
    id: 'back', name: 'Orqa', focus: 'wing',
    body: (t, set, spec) => (
      <>
        <Pick<SpoilerId> label="Spoyler va qanot" value={t.spoiler} cols={3} options={list(SPOILERS).filter(([id]) => id !== 'none' || spec.wing)} onChange={(spoiler) => set({ spoiler })} />
        {kit('diffuser', t, set, 'rear')}
        <Pick<TipsId> label="Glushitel uchlari" value={t.tips} cols={3} options={list(TIPS)} onChange={(tips) => set({ tips })} />
      </>
    ),
  },
  { id: 'decals', name: 'Nakleyka', focus: 'side', body: () => <DecalEditor /> },
  {
    id: 'glass', name: 'Oyna, fara', focus: 'front', bike: true,
    body: (t, set) => (
      <>
        <Slide label="Oyna qoraligi" value={percent(t.tint)} min={0} max={100} step={5} unit="%" onChange={(v) => set({ tint: v / 100 })} />
        <Colors label="Fara rangi" value={t.headColor} list={LIGHT_COLORS} onChange={(headColor) => set({ headColor })} />
        <Colors label="Kaliper rangi" value={t.caliper} list={['#7b7f86', '#121314', '#c23b2c', '#c58a12', '#27608a', '#4f8f4a']} onChange={(caliper) => set({ caliper })} />
      </>
    ),
  },
  {
    id: 'stance', name: 'Balandlik', focus: 'side',
    body: (t, set) => (
      <>
        <Slide label="Kuzov balandligi" value={t.rideHeight} min={-8} max={18} step={1} unit="sm" onChange={(rideHeight) => set({ rideHeight })} />
        <Slide label="G‘ildirak qiyaligi" value={t.camber} min={-10} max={0} step={0.5} digits={1} unit="°" onChange={(camber) => set({ camber })} />
      </>
    ),
  },
  {
    id: 'smoke', name: 'Tutun', focus: 'rear',
    body: (t, set) => (
      <>
        <Colors label="Tutun rangi" value={t.smokeColor} list={SMOKE_COLORS} onChange={(smokeColor) => set({ smokeColor })} />
        <Slide label="Quyuqligi" value={percent(t.smokeDensity)} min={20} max={200} step={10} unit="%" onChange={(v) => set({ smokeDensity: v / 100 })} />
        <Slide label="Kattaligi" value={percent(t.smokeSize)} min={40} max={200} step={10} unit="%" onChange={(v) => set({ smokeSize: v / 100 })} />
        <button className="cut light wide" onClick={() => useGarage.getState().testSmoke()}>
          Tutunni ko‘rish
        </button>
      </>
    ),
  },
];

const TECH: Tab[] = [
  {
    id: 'engine', name: 'Dvigatel', focus: 'hood', bike: true,
    body: (t, set, spec) => {
      const s = statsOf(spec, t);
      return (
        <>
          <Slide label="Maksimal tezlik" value={t.topSpeed} min={80} max={topSpeedLimit(spec)} step={5} unit="km/soat" onChange={(topSpeed) => set({ topSpeed })} />
          <Slide label="Quvvat" value={Math.round(spec.power * t.power)} min={Math.round(spec.power * 0.5)} max={Math.round(spec.power * 2.5)} step={5} unit="o.k." note={`Zavodniki ${spec.power} o.k.`} onChange={(v) => set({ power: v / spec.power })} />
          <Slide label="Tezlanish" value={percent(t.accel)} min={70} max={160} step={5} unit="%" note={`0–100 km/soat: ${Number.isFinite(s.zeroTo100) ? `${s.zeroTo100.toFixed(1)} soniya` : 'yetmaydi'}`} onChange={(v) => set({ accel: v / 100 })} />
          <Pick<Exhaust> label="Glushitel ovozi" value={t.exhaust} options={list(EXHAUST)} onChange={(exhaust) => set({ exhaust })} />
        </>
      );
    },
  },
  {
    id: 'brakes', name: 'Tormoz', focus: 'wheel', bike: true,
    body: (t, set, spec) => (
      <>
        <Slide label="Tormoz kuchi" value={percent(t.brakeForce)} min={50} max={170} step={5} unit="%" note={`Sekinlashish ${statsOf(spec, t).brakeG.toFixed(2)} g`} onChange={(v) => set({ brakeForce: v / 100 })} />
        <Slide label="Old o‘qdagi ulushi" value={percent(t.brakeBias)} min={35} max={80} step={1} unit="%" note={`Orqa o‘qda ${100 - percent(t.brakeBias)}%`} onChange={(v) => set({ brakeBias: v / 100 })} />
        <Slide label="Qo‘l tormozi" value={percent(t.handbrake)} min={40} max={160} step={5} unit="%" onChange={(v) => set({ handbrake: v / 100 })} />
        <Pick label="ABS" value={t.abs} options={[[true, 'Yoqilgan'], [false, 'O‘chiq']]} onChange={(abs) => set({ abs })} />
      </>
    ),
  },
  {
    id: 'steer', name: 'Rul va ushlash', focus: 'wheel', bike: true,
    body: (t, set, spec) => (
      <>
        <Slide label="Rul sezgirligi" value={percent(t.steerSens)} min={50} max={180} step={5} unit="%" onChange={(v) => set({ steerSens: v / 100 })} />
        {spec.kind === 'car' && <Slide label="Burilish burchagi" value={t.steerAngle} min={24} max={65} step={1} unit="°" onChange={(steerAngle) => set({ steerAngle })} />}
        <Slide label="Old shina ushlashi" value={percent(t.gripF)} min={50} max={150} step={5} unit="%" onChange={(v) => set({ gripF: v / 100 })} />
        <Slide label="Orqa shina ushlashi" value={percent(t.gripR)} min={50} max={150} step={5} unit="%" note={`Yon tutish ${statsOf(spec, t).lateral.toFixed(2)} g`} onChange={(v) => set({ gripR: v / 100 })} />
      </>
    ),
  },
  {
    id: 'susp', name: 'Osma', focus: 'side', bike: true,
    body: (t, set) => (
      <>
        <Slide label="Prujina qattiqligi" value={percent(t.stiffness)} min={50} max={220} step={5} unit="%" onChange={(v) => set({ stiffness: v / 100 })} />
        <Slide label="Amortizator" value={percent(t.damping)} min={40} max={200} step={5} unit="%" onChange={(v) => set({ damping: v / 100 })} />
        <Slide label="Balandlik" value={t.rideHeight} min={-8} max={18} step={1} unit="sm" onChange={(rideHeight) => set({ rideHeight })} />
      </>
    ),
  },
  {
    id: 'trans', name: 'Uzatma', focus: 'car', bike: true,
    body: (t, set, spec) => (
      <>
        <Pick label="Uzatmalar qutisi" value={t.gearbox} options={[['auto', 'Avtomat'], ['manual', 'Mexanik']]} onChange={(gearbox) => set({ gearbox })} />
        <Slide label="Bosh uzatma" value={percent(t.gearing)} min={70} max={150} step={5} unit="%" note="Katta bo‘lsa tezroq oladi, uzatmalar tez-tez almashadi" onChange={(v) => set({ gearing: v / 100 })} />
        {spec.kind === 'car' && (
          <>
            <Pick label="Yuritma" value={t.drive} options={[['RWD', 'Orqa'], ['FWD', 'Old'], ['AWD', 'To‘liq']]} onChange={(drive) => set({ drive })} />
            <Slide label="Differensial qulfi" value={percent(t.diff)} min={0} max={100} step={5} unit="%" onChange={(v) => set({ diff: v / 100 })} />
          </>
        )}
      </>
    ),
  },
  {
    id: 'drift', name: 'Drift', focus: 'rear',
    body: (t, set) => (
      <>
        <Slide label="Drift yordami" value={percent(t.assist)} min={0} max={100} step={5} unit="%" note={t.assist < 0.3 ? 'Yordam kam: mashina oson aylanib ketadi' : t.assist > 0.75 ? 'Burchakni mashina o‘zi ushlab turadi' : 'O‘rtacha yordam'} onChange={(v) => set({ assist: v / 100 })} />
        <Slide label="Burilish burchagi" value={t.steerAngle} min={24} max={65} step={1} unit="°" onChange={(steerAngle) => set({ steerAngle })} />
        <Slide label="Qo‘l tormozi" value={percent(t.handbrake)} min={40} max={160} step={5} unit="%" onChange={(v) => set({ handbrake: v / 100 })} />
        <button className="cut light wide" onClick={() => set({ assist: 0.9, steerAngle: 55, diff: 0.9, tires: 'drift', handbrake: 1.2, gripR: 0.95 })}>
          Driftga tayyorlash
        </button>
      </>
    ),
  },
];

const lastTab: Record<'looks' | 'tech', string> = { looks: 'paint', tech: 'engine' };

export function TunePanel({ kind }: { kind: 'looks' | 'tech' }) {
  const car = useSettings((s) => s.car);
  const tune = useSettings((s) => s.tunings[s.car]);
  const set = useSettings((s) => s.tune);
  const reset = useSettings((s) => s.resetTuning);
  const open = useGarage((s) => s.open);
  const spec = vehicleById(car);
  const [ask, setAsk] = useState(false);
  const tabs = (kind === 'looks' ? LOOKS : TECH).filter((t) => spec.kind === 'car' || t.bike);
  const [id, setId] = useState(lastTab[kind]);
  const tab = tabs.find((t) => t.id === id) ?? tabs[0];

  useEffect(() => {
    lastTab[kind] = tab.id;
    useGarage.getState().look(tab.focus);
  }, [kind, tab]);

  const touched = JSON.stringify(tune) !== JSON.stringify(defaultTuning(spec));
  return (
    <aside className="tune">
      <header>
        <h2>{kind === 'looks' ? 'Ko‘rinish' : 'Sozlash'}</h2>
        <button className="square" onClick={() => open('main')} aria-label="Yopish">
          <Icon name="close" size={18} />
        </button>
      </header>
      <nav>
        {tabs.map((t) => (
          <button key={t.id} className={t === tab ? 'on' : ''} onClick={() => setId(t.id)}>
            {t.name}
          </button>
        ))}
      </nav>
      <div className="tune-body" key={tab.id}>
        {tab.body(tune, set, spec)}
      </div>
      <footer>
        {ask ? (
          <>
            <span>Hamma o‘zgarish o‘chadimi?</span>
            <button className="cut" onClick={() => { reset(); setAsk(false); }}>Ha</button>
            <button className="cut ghost" onClick={() => setAsk(false)}>Yo‘q</button>
          </>
        ) : (
          <>
            <button className="cut ghost" disabled={!touched} onClick={() => setAsk(true)}>Zavod holatiga qaytarish</button>
            <button className="cut" onClick={() => open('main')}>Tayyor</button>
          </>
        )}
      </footer>
    </aside>
  );
}
