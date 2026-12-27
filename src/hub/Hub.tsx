/** Katalog, o'yin sahifasi va o'yin ekrani (noutbuk tomoni). */
import { type CSSProperties, QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import './hub.css';
import { CATEGORIES, GAMES, gameById, recentGames, remember, type Category, type Game, type GameHandle } from './games';
import { padMode, pads } from './pads';
import { COLORS } from './protocol';
import { buzz, onPhone, openRoom, setScene, useRoom } from './room';
import { Sound, useVolume } from './sound';

const setup = localStorage;
const people = (n: number) => (n === 2 ? '1–2 kishi' : '1 kishi');

function Card({ g }: { g: Game }) {
  const art = (
    <>
      <span className="art">
        <img src={`/oyinlar/${g.image}.webp`} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
        {!g.soon && <i style={{ backgroundImage: `url(/oyinlar/${g.image}-kadr.webp)` }} />}
      </span>
      <span className="line">
        <b>{g.name}</b>
        <small>{g.soon ? 'Tez orada' : people(g.players)}</small>
      </span>
      <small className="kind">{g.category}</small>
    </>
  );
  return g.soon ? <div className="game soon">{art}</div> : <Link className="game" to={`/oyin/${g.id}`}>{art}</Link>;
}

export function Catalog() {
  const [cat, setCat] = useState<Category | ''>('');
  const [q, setQ] = useState('');
  const go = useNavigate();
  const linked = useRoom((s) => s.linked);
  const [recent] = useState(recentGames);
  useEffect(() => {
    document.title = 'O‘yinlar';
    padMode.active = false;
    openRoom();
    setScene({ game: '', title: 'O‘yinlar', phase: 'katalog', pad: '', paused: false, drift: null, players: 2, panel: { title: 'O‘yin tanlang', rows: [], buttons: GAMES.filter((g) => !g.soon).map((g) => ({ id: g.id, label: g.name })) } });
    return onPhone((m) => 'id' in m && gameById(m.id) && void go(`/oyin/${m.id}`));
  }, [go]);
  const fold = (s: string) => s.toLowerCase().replace(/[‘’'`]/g, '');
  const list = GAMES.filter((g) => (!cat || g.category === cat) && fold(g.name + g.category).includes(fold(q.trim())));
  const n = linked.filter(Boolean).length;
  return (
    <main className="hub">
      <header>
        <h1>O‘yinlar</h1>
        <nav>
          {(['', ...CATEGORIES] as const).map((c) => (
            <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>{c || 'Hammasi'}</button>
          ))}
        </nav>
        <input type="search" value={q} placeholder="O‘yin nomi" aria-label="Qidiruv" onChange={(e) => setQ(e.target.value)} />
      </header>
      {recent.length > 0 && !q && !cat && (
        <section className="recent">
          <h2>Oxirgi o‘ynalgan</h2>
          {recent.map((g) => (
            <Link key={g.id} to={`/oyin/${g.id}`}>
              <img src={`/oyinlar/${g.image}.webp`} alt="" />
              {g.name}
            </Link>
          ))}
        </section>
      )}
      <section className="shelf">{list.map((g) => <Card key={g.id} g={g} />)}</section>
      {!list.length && <p className="none">Bunday o‘yin topilmadi.</p>}
      <footer>{n ? `${n} ta telefon ulangan. O‘yinni telefondan ham tanlasa bo‘ladi.` : 'O‘yin noutbukda, boshqaruv telefonda. Telefonsiz klaviatura bilan ham o‘ynaladi.'}</footer>
    </main>
  );
}

export function Volumes() {
  const v = useVolume();
  return (
    <div className="volumes">
      {([['music', 'Musiqa'], ['sfx', 'Ovoz']] as const).map(([k, label]) => (
        <label key={k}>
          {label}
          <input type="range" style={{ '--at': `${v[k] * 100}%` } as CSSProperties} min={0} max={100} value={Math.round(v[k] * 100)} onChange={(e) => useVolume.setState({ [k]: +e.target.value / 100 })} />
        </label>
      ))}
    </div>
  );
}

export function GamePage() {
  const { id = '' } = useParams();
  const g = gameById(id);
  const go = useNavigate();
  const { code, linked } = useRoom();
  const [players, setPlayers] = useState<1 | 2>(() => (setup.getItem('oyinchilar') === '2' ? 2 : 1));
  const [playing, setPlaying] = useState(false);
  const ok = !!g && !g.soon;
  const joined = linked.slice(0, players).every(Boolean);

  const start = useCallback(() => {
    if (!g) return;
    remember(g.id);
    if (g.route) return void go(g.route, { state: { players } });
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
    setPlaying(true);
  }, [g, go, players]);

  useEffect(() => openRoom(), []);
  useEffect(() => {
    if (!ok) return void go('/', { replace: true });
    if (playing) return;
    document.title = g.name;
    padMode.active = false;
    setup.setItem('oyinchilar', String(players));
    setScene({ game: g.id, title: g.name, phase: 'sahifa', pad: g.pad, players, paused: false, drift: null, panel: { title: g.name, rows: [{ id: 'players', label: 'O‘yinchilar', value: `${players} kishi` }], buttons: [] } });
    return onPhone((m) => {
      if ('id' in m) setPlayers((p) => (p === 1 ? 2 : 1));
      else if (m.c === 'start' && useRoom.getState().linked.slice(0, players).every(Boolean)) start();
      else if (m.c === 'exit') void go('/');
    });
  }, [ok, g, go, players, playing, start]);

  if (!g || !ok) return null;
  if (playing) return <Stage g={g} players={players} onExit={() => setPlaying(false)} />;
  const url = `${location.origin}/telefon?x=${code}`;
  return (
    <main className="hub page">
      <Link className="back" to="/">Hamma o‘yinlar</Link>
      <div className="left">
        <img className="poster" src={`/oyinlar/${g.image}.webp`} alt="" />
        <h1>{g.name}</h1>
        <p>{g.about}</p>
      </div>
      <div className="right">
        <div className="seg">
          {([1, 2] as const).map((n) => (
            <button key={n} className={n === players ? 'on' : ''} onClick={() => setPlayers(n)}>{n} o‘yinchi</button>
          ))}
        </div>
        <div className="join-box">
          {code && <QRCodeSVG value={url} size={400} level="M" bgColor="#f1e9db" fgColor="#1c1713" marginSize={2} />}
          <div>
            <small>Telefon kamerasi bilan oching</small>
            <b className="room-code">{code}</b>
            <small>yoki {location.host}/telefon da shu kodni yozing</small>
          </div>
        </div>
        <ul className="seats">
          {[0, 1].slice(0, players).map((i) => (
            <li key={i} className={linked[i] ? 'on' : ''} style={{ ['--c' as string]: COLORS[i] }}>
              {i + 1}-o‘yinchi {linked[i] ? 'ulandi' : 'telefoni kutilmoqda'}
            </li>
          ))}
        </ul>
        <button className="go" onClick={start}>{joined || g.route ? 'Boshlash' : 'Klaviatura bilan boshlash'}</button>
        <table>
          <tbody>
            {!g.route && <tr><td><kbd>WASD</kbd></td>{players === 2 && <td><kbd>Strelkalar</kbd></td>}<td>Yurish</td></tr>}
            {g.controls.map(([a, b, what]) => (
              <tr key={what}><td><kbd>{a}</kbd></td>{players === 2 && <td><kbd>{b}</kbd></td>}<td>{what}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function Stage({ g, players, onExit }: { g: Game; players: 1 | 2; onExit: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const handle = useRef<GameHandle>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const linked = useRoom((s) => s.linked);
  const seen = useRef([false, false]);
  const lost = [0, 1].slice(0, players).filter((i) => seen.current[i] && !linked[i]);
  const out = useRef(onExit);
  out.current = onExit;
  linked.forEach((on, i) => on && (seen.current[i] = true));
  const stop = paused || lost.length > 0;

  useEffect(() => {
    let gone = false;
    const sound = new Sound();
    sound.unlock();
    padMode.players = players;
    padMode.active = true;
    pads.forEach((p) => p.clear());
    setScene({ phase: 'oyin', players, panel: null, extra: '', paused: false, labels: [[], []] });
    const labels: [string[], string[]] = [[], []];
    void g.load!()
      .then(({ default: create }) => {
        if (gone || !root.current) return;
        handle.current = create({
          root: root.current, players, pads, sound, buzz,
          labels: (slot, list) => {
            if (labels[slot].join() === list.join()) return;
            labels[slot] = list;
            setScene({ labels: [labels[0], labels[1]] });
          },
          panel: (panel) => setScene({ panel }),
          exit: () => out.current(),
        });
        setScene({ extra: handle.current.extra?.label ?? '' });
        setReady(true);
      })
      .catch((e: unknown) => {
        console.error(e);
        setError('O‘yin ochilmadi. Internetni tekshirib, qaytadan urinib ko‘ring.');
      });
    const wake = () => sound.unlock();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      gone = true;
      padMode.active = false;
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      handle.current?.dispose();
      handle.current = null;
      sound.close();
      setReady(false);
    };
  }, [g, players, round]);

  useEffect(() => {
    handle.current?.setPaused(stop);
    setScene({ paused: stop });
    pads.forEach((p) => p.clear());
  }, [stop, ready]);
  useEffect(() => {
    const off = onPhone((m, slot) => {
      if ('id' in m && m.id === 'pauza-qoshimcha') {
        setPaused(false);
        handle.current?.extra?.open();
      } else if ('id' in m) handle.current?.onPanel?.(m.id, m.d, slot);
      else if (m.c === 'pause') setPaused((p) => !p);
      else if (m.c === 'exit') out.current();
    });
    const key = (e: KeyboardEvent) => e.code === 'Escape' && !e.repeat && setPaused((p) => !p);
    const hide = () => document.hidden && setPaused(true);
    window.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', hide);
    return () => {
      off();
      window.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  return (
    <div className={`stage ${g.pad}`}>
      <div className="game-root" ref={root} key={round} />
      {!ready && !error && <p className="note">Yuklanmoqda</p>}
      {error && <div className="veil"><div className="sheet-box"><p>{error}</p><button onClick={onExit}>Orqaga</button></div></div>}
      {ready && stop && (
        <div className="veil">
          <div className="sheet-box">
            <h2>{lost.length ? 'Telefon uzildi' : 'Pauza'}</h2>
            {lost.length > 0 && <p>{lost.map((i) => `${i + 1}-o‘yinchi`).join(' va ')} telefoni qaytishi bilan o‘yin davom etadi.</p>}
            {lost.length > 0 ? (
              <button className="main" onClick={() => { lost.forEach((i) => (seen.current[i] = false)); setPaused(false); setRound((r) => r); useRoom.setState({ linked: [...linked] as [boolean, boolean] }); }}>Klaviatura bilan davom etish</button>
            ) : (
              <button className="main" onClick={() => setPaused(false)}>Davom etish</button>
            )}
            {!lost.length && handle.current?.extra && <button onClick={() => { setPaused(false); handle.current?.extra?.open(); }}>{handle.current.extra.label}</button>}
            <button onClick={() => { setPaused(false); setRound((r) => r + 1); }}>Boshidan boshlash</button>
            <button onClick={onExit}>O‘yindan chiqish</button>
            <Volumes />
          </div>
        </div>
      )}
    </div>
  );
}
