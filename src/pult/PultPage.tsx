import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { HostMsg, PultCommand } from '../shared/protocol';
import { audio } from '../game/audio';
import { vehicleById } from '../vehicles/specs';
import { createClient, type ClientStatus } from './client';
import { Gauge, Handbrake, Pedal } from './controls';
import { canVibrate, createHaptics } from './haptics';
import { listenTilt, requestTilt } from './tilt';

type HostState = Extract<HostMsg, { t: 'st' }>;
type Controls = { steer: number; gas: number; brake: number; hand: 0 | 1; horn: 0 | 1 };

const STATUS: Record<ClientStatus, string> = { connecting: 'Ulanmoqda…', linked: 'Ulandi', retry: 'Qayta ulanmoqda…' };
const SOUND_KEY = 'pult-ovoz';

export function Drive({ code, player }: { code: string; player: number }) {
  const [status, setStatus] = useState<ClientStatus>('connecting');
  const [host, setHost] = useState<HostState>();
  const [sensor, setSensor] = useState(true);
  const [sound, setSound] = useState(() => localStorage.getItem(SOUND_KEY) !== '0');
  const [gear, setGear] = useState('1');
  const controls = useRef<Controls>({ steer: 0, gas: 0, brake: 0, hand: 0, horn: 0 });
  const tilt = useRef({ angle: 0, zero: 0, seen: false });
  const client = useRef<ReturnType<typeof createClient>>(null);
  const seq = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const wheel = useRef<SVGSVGElement>(null);
  const speedNeedle = useRef<SVGGElement>(null);
  const speedText = useRef<SVGTextElement>(null);
  const rpmNeedle = useRef<SVGGElement>(null);
  const rpmText = useRef<SVGTextElement>(null);
  const drift = useRef<HTMLSpanElement>(null);
  const live = useRef({ sound, host: undefined as HostState | undefined, vehicle: '' });
  live.current.sound = sound;
  live.current.host = host;

  const sendInput = () => {
    const c = controls.current;
    client.current?.send({ t: 'in', n: ++seq.current, s: c.steer, g: c.gas, b: c.brake, h: c.hand, k: c.horn });
  };
  const command = (c: PultCommand) => client.current?.send({ t: 'cmd', c });
  // Aloqa zaif bo'lsa buyruq yo'qolishi mumkin: noutbuk mashina tuzalganini tasdiqlaguncha qayta yuboriladi
  const [fixing, setFixing] = useState(false);
  const damaged = !!host?.damaged;
  useEffect(() => {
    if (!fixing) return;
    if (!damaged) return setFixing(false);
    command('repair');
    const again = setInterval(() => command('repair'), 600);
    const stop = setTimeout(() => setFixing(false), 15000);
    return () => {
      clearInterval(again);
      clearTimeout(stop);
    };
  }, [fixing, damaged]);
  const input = <K extends keyof Controls>(key: K, value: Controls[K]) => {
    controls.current[key] = value;
    sendInput(); // bosilishi bilan darhol
  };

  useEffect(() => {
    let flashTimer = 0;
    const haptics = createHaptics({
      flash: (ms) => {
        root.current?.classList.add('buzz');
        clearTimeout(flashTimer);
        flashTimer = window.setTimeout(() => root.current?.classList.remove('buzz'), Math.max(60, ms));
      },
      tick: (level) => audio.tick(level),
    });
    let shownGear = '';
    let lastFrame = 0;
    const onMessage = (m: HostMsg) => {
      if (m.t === 'st') {
        setHost(m);
        return;
      }
      lastFrame = performance.now();
      const state = live.current.host;
      if (state?.paused || !state?.driving) {
        audio.setMuted(true);
        return;
      }
      speedNeedle.current?.setAttribute('transform', `rotate(${-135 + Math.min(1, m.v / 340) * 270} 60 60)`);
      rpmNeedle.current?.setAttribute('transform', `rotate(${-135 + Math.min(1, m.rpm / 10000) * 270} 60 60)`);
      if (speedText.current) speedText.current.textContent = String(m.v);
      if (rpmText.current) rpmText.current.textContent = (m.rpm / 1000).toFixed(1);
      if (drift.current) drift.current.textContent = m.d > 0 ? `+${m.d}` : `${m.total}`;
      if (m.g !== shownGear) setGear((shownGear = m.g));
      haptics.update(m, controls.current.brake);
      const key = `${state.car}:${state.exhaust}:${state.power}`;
      if (live.current.vehicle !== key) {
        live.current.vehicle = key;
        audio.setVehicle(vehicleById(state.car), state);
      }
      audio.setMuted(!live.current.sound);
      audio.setHorn(controls.current.horn === 1);
      audio.update({ rpm: m.rpm, redline: m.redline, throttle: controls.current.gas, speed: m.v, screech: m.sc, scrape: false, boost: m.v > 20 ? controls.current.gas * Math.min(1, m.rpm / m.redline) : 0 });
    };
    client.current = createClient(code, onMessage, setStatus);

    const stop = listenTilt((angle) => {
      const t = tilt.current;
      t.angle = angle;
      t.seen = true;
      let d = ((angle - t.zero + 540) % 360) - 180;
      d = Math.sign(d) * Math.max(0, Math.abs(d) - 1.5);
      const s = Math.max(-1, Math.min(1, d / 36));
      controls.current.steer = Math.round(Math.sign(s) * Math.abs(s) ** 1.25 * 1000) / 1000;
    });
    const loop = setInterval(() => {
      sendInput();
      if (wheel.current) wheel.current.style.transform = `rotate(${controls.current.steer * 110}deg)`;
      // Holat kelmay qolsa ovoz va titrash o'chadi
      if (lastFrame && performance.now() - lastFrame > 700) {
        lastFrame = 0;
        audio.setMuted(true);
        haptics.stop();
      }
    }, 1000 / 60);
    const check = setTimeout(() => setSensor(tilt.current.seen), 1500);

    let lock: WakeLockSentinel | undefined;
    const awake = () => {
      if (document.visibilityState === 'visible') {
        navigator.wakeLock?.request('screen').then((l) => (lock = l), () => {});
        audio.unlock();
      } else {
        audio.setMuted(true);
        haptics.stop();
      }
    };
    awake();
    document.addEventListener('visibilitychange', awake);

    return () => {
      stop();
      clearInterval(loop);
      clearTimeout(check);
      clearTimeout(flashTimer);
      haptics.stop();
      audio.setMuted(true);
      document.removeEventListener('visibilitychange', awake);
      void lock?.release();
      client.current?.close();
    };
  }, [code]);

  const driving = status === 'linked' && host?.driving;
  const selected = gear === 'R' ? 'R' : gear === 'N' ? 'N' : 'D';
  const toggleSound = () => {
    localStorage.setItem(SOUND_KEY, sound ? '0' : '1');
    audio.unlock();
    audio.setMuted(sound);
    setSound(!sound);
  };

  return (
    <div ref={root} className="pult" onContextMenu={(e) => e.preventDefault()} onPointerDown={() => audio.unlock()}>
      <header>
        <span className={`dot ${status}`} />
        <span className="who">{player === 2 ? '2-o‘yinchi · ' : ''}{status === 'linked' ? (host?.name ?? STATUS.linked) : STATUS[status]}</span>
        <button
          className="horn"
          onPointerDown={() => input('horn', 1)}
          onPointerUp={() => input('horn', 0)}
          onPointerLeave={() => input('horn', 0)}
          onPointerCancel={() => input('horn', 0)}
        >
          <span>Signal</span>
        </button>
        <button onClick={() => command('door')}><span>Eshik</span></button>
        <button onClick={() => command('camera')}><span>Kamera</span></button>
        {host?.damaged && <button className="fix" onClick={() => setFixing(true)}><span>{fixing ? 'Tuzatilyapti' : 'Ta’mirlash'}</span></button>}
        <button onClick={toggleSound}><span>{sound ? 'Ovoz bor' : 'Ovozsiz'}</span></button>
        <button onClick={() => (tilt.current.zero = tilt.current.angle)}><span>To‘g‘rilash</span></button>
        <button onClick={() => command('pause')}><span>Pauza</span></button>
      </header>

      <Pedal kind="brake" label="Tormoz" onChange={(v) => input('brake', v)} />

      <section className="dashboard">
        <div className="gauges">
          <Gauge max={340} step={40} unit="km/soat" needle={speedNeedle} value={speedText} />
          <div className="gearbox">
            <b className="gear">{gear}</b>
            <span ref={drift} className="drift">
              0
            </span>
          </div>
          <Gauge max={10} step={1} unit="x1000 ayl/daq" needle={rpmNeedle} value={rpmText} />
        </div>
        <div className="selector">
          {host?.manual && <button onPointerDown={() => command('gearDown')}>−</button>}
          {(['R', 'N', 'D'] as const).map((g) => (
            <button key={g} className={selected === g ? 'on' : ''} onPointerDown={() => command(`sel${g}`)}>
              {g}
            </button>
          ))}
          {host?.manual && <button onPointerDown={() => command('gearUp')}>+</button>}
        </div>
        <div className="lower">
          <svg ref={wheel} className="steering" viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="43" fill="none" stroke="#7d786b" strokeWidth="9" />
            <path d="M10 50h28M62 50h28M50 62v28" stroke="#7d786b" strokeWidth="7" />
            <circle cx="50" cy="50" r="13" fill="#2a2823" stroke="#7d786b" strokeWidth="3" />
            <rect x="47" y="2" width="6" height="11" fill="#e0ab1f" />
          </svg>
          <Handbrake onChange={(on) => input('hand', on ? 1 : 0)} />
        </div>
        {!sensor && (
          <label className="fallback">
            <span>Sensor topilmadi — rulni shu yerdan boshqaring</span>
            <input
              type="range"
              min={-100}
              max={100}
              defaultValue={0}
              onInput={(e) => (controls.current.steer = +e.currentTarget.value / 100)}
              onPointerUp={(e) => {
                e.currentTarget.value = '0';
                controls.current.steer = 0;
              }}
            />
          </label>
        )}
      </section>

      <Pedal kind="gas" label="Gaz" onChange={(v) => input('gas', v)} />

      {status === 'linked' && host && !driving && <div className="notice">Noutbukda mashinani tanlab, «Boshlash» tugmasini bosing.</div>}
      {driving && host.paused && (
        <div className="notice">
          <b>Pauza</b>
          <button className="cut" onClick={() => command('pause')}>Davom etish</button>
          {host.damaged && <button className="cut ghost" onClick={() => setFixing(true)}>{fixing ? 'Tuzatilyapti' : 'Ta’mirlash'}</button>}
          <button className="cut ghost" onClick={() => command('reset')}>Mashinani tiklash</button>
          <button className="cut ghost" onClick={() => command('garage')}>Garajga qaytish</button>
        </div>
      )}
      <div className="rotate">Telefonni yoniga buring</div>
    </div>
  );
}

export default function PultPage() {
  const [params] = useSearchParams();
  const [code, setCode] = useState(() => (params.get('code') ?? '').replace(/\D/g, '').slice(0, 6));
  const [started, setStarted] = useState(false);
  const [denied, setDenied] = useState(false);

  const start = async () => {
    // Titrash va ovoz faqat bosish ichida yoqiladi.
    audio.unlock();
    if (canVibrate) navigator.vibrate([60, 60, 60]);
    // iOS ruxsatni faqat bosish ichida so'raydi.
    const ok = await requestTilt();
    setDenied(!ok);
    try {
      await document.documentElement.requestFullscreen?.();
      await (window.screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    } catch {
      // iOS to'liq ekran va yo'nalishni qulflashni qo'llamaydi.
    }
    if (ok) setStarted(true);
  };

  if (started) return <Drive code={code} player={params.get('p') === '2' ? 2 : 1} />;

  return (
    <div className="join">
      <h1>{params.get('p') === '2' ? '2-o‘yinchi' : 'Telefon — rul'}</h1>
      <label>
        <span className="cap">Noutbukdagi 6 xonali kod</span>
        <input inputMode="numeric" autoComplete="off" value={code} placeholder="000000" onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      </label>
      <button className="cut" disabled={code.length !== 6} onClick={start}>
        Boshlash
      </button>
      {denied && <p className="muted">Harakat sensoriga ruxsat berilmadi. Brauzer sozlamalaridan yoqib, sahifani qayta oching.</p>}
    </div>
  );
}
