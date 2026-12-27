/** Telefon: xonaga ulanadi, o'yinga mos pultni o'zi ko'rsatadi. */
import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { useSearchParams } from 'react-router';
import './hub.css';
import type { HostMsg, PultMsg } from '../shared/protocol';
import { createClient, type ClientStatus } from '../pult/client';
import { requestTilt } from '../pult/tilt';
import { COLORS, type PadKind, type Panel, type ToHost, type ToPhone } from './protocol';

const DriftPult = lazy(() => import('../pult/PultPage').then((m) => ({ default: m.Drive })));
type State = Extract<ToPhone, { t: 'st' }>;

// Bitta oyna — bitta telefon: sahifa yangilansa ham o'rnini yo'qotmaydi
const myId = (() => {
  const id = sessionStorage.getItem('telefon-id') ?? Math.random().toString(36).slice(2, 10);
  sessionStorage.setItem('telefon-id', id);
  return id;
})();
const vibrate = (p: number | number[]) => void navigator.vibrate?.(p);

/** [tugma, x, y, radius] — o'ng yarmida, balandlikka nisbatan (vh) o'ngdan va pastdan */
const LAYOUT: Record<Exclude<PadKind, 'drift'>, [i: number, right: number, bottom: number, r: number][]> = {
  bozor: [[0, 62, 24, 15], [1, 25, 24, 15], [2, 25, 61, 13], [3, 62, 61, 13]],
  laylak: [[0, 28, 32, 22], [1, 78, 28, 17]],
  futbol: [[0, 60, 20, 13.5], [1, 92, 33, 11.5], [2, 60, 54, 11.5], [3, 25, 47, 15.5], [4, 23, 14, 11]],
};
const DEFAULT: Record<Exclude<PadKind, 'drift'>, string[]> = {
  bozor: ['Musht', 'Tepish', 'Sakrash', 'Ushlash'],
  laylak: ['Sakrash', 'Cho‘qish'],
  futbol: ['Pas', 'Bo‘sh joyga', 'Uzun pas', 'Zarba', 'Tezlik'],
};

class Link {
  private n = 0;
  private k = Date.now() % 1e9;
  private counts = [0, 0, 0, 0, 0];
  private at = 0;
  private later = 0;
  b = 0;
  x = 0;
  y = 0;
  constructor(private send: (m: ToHost) => void, private seat: number) {}
  private out(m: ToHost) {
    this.send(this.seat ? { ...m, o: this.seat } : m);
  }
  push = () => {
    clearTimeout(this.later);
    this.later = 0;
    this.at = performance.now();
    this.out({ t: 'pad', i: myId, n: ++this.n, b: this.b, x: +this.x.toFixed(2), y: +this.y.toFixed(2), c: this.counts });
  };
  buttons(b: number) {
    if (b === this.b) return;
    const fresh = b & ~this.b;
    for (let i = 0; i < 5; i++) if (fresh & (1 << i)) this.counts = this.counts.map((v, j) => (j === i ? (v + 1) % 1000 : v));
    this.b = b;
    if (fresh) vibrate(14);
    this.push();
    // Bitta paket yo'qolsa ham tugma "yopishib" qolmasin
    setTimeout(this.push, 70);
  }
  /** Joystik: soniyasiga ko'pi bilan 30 marta */
  stick(x: number, y: number) {
    this.x = x;
    this.y = y;
    const wait = 34 - (performance.now() - this.at);
    if (wait <= 0 || (!x && !y)) this.push();
    else if (!this.later) this.later = window.setTimeout(this.push, wait);
  }
  private thrice(m: ToHost) {
    for (const t of [0, 130, 320]) setTimeout(() => this.out(m), t);
  }
  cmd = (c: 'pause' | 'exit' | 'start') => {
    vibrate(18);
    this.thrice({ t: 'cmd', i: myId, k: ++this.k, c });
  };
  set = (id: string, d: number) => {
    vibrate(12);
    this.thrice({ t: 'set', i: myId, k: ++this.k, id, d });
  };
}

function Stick({ link }: { link: Link }) {
  const zone = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLElement>(null);
  const hold = useRef<{ id: number; x: number; y: number } | null>(null);
  const move = (e: PE) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    const R = innerHeight * 0.17;
    let dx = e.clientX - h.x, dy = e.clientY - h.y;
    const l = Math.hypot(dx, dy);
    if (l > R) {
      // Barmoq uzoqlashsa markaz ergashadi: yo'nalishni almashtirish tez bo'ladi
      h.x += (dx / l) * (l - R);
      h.y += (dy / l) * (l - R);
      dx *= R / l;
      dy *= R / l;
    }
    const m = Math.hypot(dx, dy) / R;
    const k = m < 0.16 ? 0 : Math.min(1, (m - 0.16) / 0.7) / (m || 1);
    const box = zone.current!.getBoundingClientRect();
    base.current!.style.left = `${h.x - box.left}px`;
    base.current!.style.top = `${h.y - box.top}px`;
    knob.current!.style.transform = `translate(${dx}px, ${dy}px)`;
    link.stick((dx / R) * k, (dy / R) * k);
  };
  const end = (e: PE) => {
    if (hold.current?.id !== e.pointerId) return;
    hold.current = null;
    base.current!.style.left = base.current!.style.top = '';
    knob.current!.style.transform = '';
    link.stick(0, 0);
  };
  return (
    <div
      className="stick"
      ref={zone}
      onPointerDown={(e) => {
        if (hold.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div ref={base}><i ref={knob} /></div>
    </div>
  );
}

function Buttons({ kind, labels, link }: { kind: Exclude<PadKind, 'drift'>; labels: string[]; link: Link }) {
  const root = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, number>());
  const [mask, setMask] = useState(0);
  const layout = LAYOUT[kind];
  const text = labels.length ? labels : DEFAULT[kind];
  const update = () => {
    let b = 0;
    for (const i of fingers.current.values()) if (i >= 0) b |= 1 << i;
    setMask(b);
    link.buttons(b);
  };
  /** Barmoqqa eng yaqin tugma: barmoqni surib keyingisiga o'tsa ham bo'ladi */
  const near = (e: PE) => {
    const box = root.current!.getBoundingClientRect();
    const u = innerHeight / 100;
    let best = -1, bd = 1.45;
    for (const [i, r, bt, rad] of layout) {
      const d = Math.hypot(box.right - r * u - e.clientX, box.bottom - bt * u - e.clientY) / (rad * u);
      if (d < bd) [best, bd] = [i, d];
    }
    return best;
  };
  const end = (e: PE) => {
    if (fingers.current.delete(e.pointerId)) update();
  };
  return (
    <div
      className="buttons"
      ref={root}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        fingers.current.set(e.pointerId, near(e));
        update();
      }}
      onPointerMove={(e) => {
        const was = fingers.current.get(e.pointerId);
        if (was === undefined) return;
        const now = near(e);
        if (now !== was && now >= 0) {
          fingers.current.set(e.pointerId, now);
          update();
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {layout.map(([i, r, b, rad]) => (
        <span key={i} className={mask & (1 << i) ? 'on' : ''} style={{ right: `${r - rad}vh`, bottom: `${b - rad}vh`, width: `${rad * 2}vh`, height: `${rad * 2}vh` }}>{text[i]}</span>
      ))}
    </div>
  );
}

function PanelView({ p, link }: { p: Panel; link: Link }) {
  return (
    <div className="phone-panel">
      <h2>{p.title}</h2>
      {p.text && <p>{p.text}</p>}
      <div className="rows">
        {p.rows.map((r) => (
          <div key={r.id}>
            <span>{r.label}</span>
            <button aria-label="Oldingi" onClick={() => link.set(r.id, -1)}><i className="l" /></button>
            <b>{r.value}</b>
            <button aria-label="Keyingi" onClick={() => link.set(r.id, 1)}><i className="r" /></button>
          </div>
        ))}
      </div>
      {p.buttons.length > 0 && <div className="acts">{p.buttons.map((b) => <button key={b.id} className={b.main ? 'main' : ''} onClick={() => link.set(b.id, 1)}>{b.label}</button>)}</div>}
    </div>
  );
}

function Remote({ code, seat }: { code: string; seat: number }) {
  const [status, setStatus] = useState<ClientStatus>('connecting');
  const [st, setSt] = useState<State | null>(null);
  const [tilt, setTilt] = useState(false);
  const link = useRef<Link>(null);
  const [, ready] = useState(false);
  useEffect(() => {
    const client = createClient(
      code,
      (raw: HostMsg) => {
        const m = raw as unknown as ToPhone;
        if (m.to !== myId) return;
        if (m.t === 'bz') vibrate(m.p);
        else setSt((old) => (JSON.stringify(old) === JSON.stringify(m) ? old : m));
      },
      setStatus,
    );
    const l = (link.current = new Link((m) => client.send(m as unknown as PultMsg), seat));
    ready(true);
    const beat = setInterval(l.push, 500);
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', stop);
    document.addEventListener('contextmenu', stop);
    document.addEventListener('touchmove', stop, { passive: false });
    // Birinchi tegishda to'liq ekran va yotiq holat
    const first = () => {
      void document.documentElement
        .requestFullscreen?.()
        .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape'))
        .catch(() => undefined);
    };
    window.addEventListener('click', first, { once: true });
    let lock: { release: () => Promise<void> } | undefined;
    const awake = () => void (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock?.request('screen').then((w) => (lock = w)).catch(() => undefined);
    awake();
    const back = () => document.visibilityState === 'visible' && awake();
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(beat);
      client.close();
      document.removeEventListener('gesturestart', stop);
      document.removeEventListener('contextmenu', stop);
      document.removeEventListener('touchmove', stop);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('click', first);
      void lock?.release().catch(() => undefined);
    };
  }, [code, seat]);

  const l = link.current;
  const linked = status === 'linked' && st;
  if (st?.phase === 'oyin' && st.pad === 'drift' && st.slot >= 0) {
    if (!st.drift) return <div className="remote"><p className="mid">Drift bir kishilik rejimda. Garajda «Do‘st bilan» tanlansa, bu telefon ham ulanadi.</p></div>;
    if (!tilt) return <div className="remote"><div className="mid"><p>Drift: telefon rul bo‘ladi</p><button className="big" onClick={() => void requestTilt().then(() => setTilt(true))}>Rulni yoqish</button></div></div>;
    return <Suspense fallback={null}><DriftPult key={st.drift.code} code={st.drift.code} player={st.drift.p} /></Suspense>;
  }
  if (!l || !linked)
    return <div className="remote"><div className="mid"><p>{status === 'retry' ? 'Aloqa uzildi, qayta ulanmoqda' : 'Ulanmoqda'}</p>{seat > 0 && <span className="who">{seat}-o‘yinchi</span>}<b className="room-code">{code}</b><small>Noutbukda shu kod turgan bo‘lsa, bir necha soniya kuting</small></div></div>;
  if (st.slot < 0) return <div className="remote"><p className="mid">Xonada ikkala o‘rin ham band.</p></div>;
  const me = <span className="who">{st.slot + 1}-o‘yinchi</span>;
  const color = { ['--c' as string]: COLORS[st.slot] };
  if (st.phase !== 'oyin') {
    const all = st.joined.slice(0, st.players).every(Boolean);
    return (
      <div className="remote" style={color}>
        <header>{me}<b>{st.title}</b>{st.phase === 'sahifa' && <button onClick={() => l.cmd('exit')}>O‘yinlar</button>}</header>
        <div className="lobby-body">
          {st.panel && <PanelView p={st.panel} link={l} />}
          {st.phase === 'sahifa' && (
            <div className="wait">
              {[0, 1].slice(0, st.players).map((i) => <p key={i}>{i + 1}-o‘yinchi {st.joined[i] ? 'ulandi' : 'kutilmoqda'}</p>)}
              <button className="big" disabled={!all || st.slot >= st.players} onClick={() => l.cmd('start')}>Boshlash</button>
            </div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="remote pad" style={color}>
      <header>
        {me}
        <b>{st.title}</b>
        <button onClick={() => l.cmd('pause')}>{st.paused ? 'Davom' : 'Pauza'}</button>
        <button onClick={() => l.cmd('exit')}>Chiqish</button>
      </header>
      {st.paused ? <div className="mid"><p>Pauza</p><button className="big" onClick={() => l.cmd('pause')}>Davom etish</button>{st.extra && <button className="plain" onClick={() => l.set('pauza-qoshimcha', 1)}>{st.extra}</button>}</div>
        : st.panel ? <PanelView p={st.panel} link={l} />
        : st.slot >= st.players ? <p className="mid">Bu o‘yin bir kishilik tanlangan.</p>
        : <><Stick link={l} /><Buttons kind={st.pad as 'bozor'} labels={st.labels} link={l} /></>}
      <div className="turn">Telefonni yoniga buring</div>
    </div>
  );
}

export default function Phone() {
  const [params, setParams] = useSearchParams();
  const code = (params.get('x') ?? '').replace(/\D/g, '');
  const [text, setText] = useState('');
  useEffect(() => void (document.title = 'Pult'), []);
  if (code.length === 4) return <Remote key={code} code={code} seat={+(params.get('o') ?? 0)} />;
  return (
    <div className="remote">
      <form className="mid" onSubmit={(e) => { e.preventDefault(); if (text.length === 4) setParams({ x: text }); }}>
        <p>Noutbukdagi 4 xonali kod</p>
        <input inputMode="numeric" autoComplete="off" autoFocus value={text} placeholder="0000" onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        <button className="big" disabled={text.length !== 4}>Ulanish</button>
      </form>
    </div>
  );
}
