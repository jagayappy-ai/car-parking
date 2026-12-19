import { lazy, Suspense, useEffect } from 'react';
import { CAMERA_LABEL, useGame } from '../state/game';
import { useSettings } from '../state/settings';
import { vehicleById } from '../vehicles/specs';
import { telemetry } from '../game/telemetry';
import { audio } from '../game/audio';
import { hostSend, isDirect, pultInput, setCommandHandler, useLink } from './net';
import { Garage } from './ui/Garage';
import { Lobby } from './ui/Lobby';
import { Hud } from './ui/Hud';
import { PauseMenu } from './ui/PauseMenu';

const loadGame = () => import('../scene/GameScene');
const GameScene = lazy(loadGame);
const GarageScene = lazy(() => import('../scene/GarageScene'));

function sendState() {
  const g = useGame.getState();
  const s = useSettings.getState();
  hostSend({
    t: 'st',
    driving: g.phase === 'drive',
    paused: g.paused,
    manual: s.tunings[s.car].gearbox === 'manual',
    name: vehicleById(s.car).name,
    camera: CAMERA_LABEL[g.camera],
    car: s.car,
    engine: s.tunings[s.car].engine,
    top: s.tunings[s.car].topSpeed,
  });
}

export default function HostPage() {
  const phase = useGame((s) => s.phase);
  const linked = useLink((s) => s.linked);

  useEffect(() => {
    setCommandHandler((c) => {
      const g = useGame.getState();
      if (g.phase !== 'drive') return;
      if (c === 'camera') g.nextCamera();
      else if (c === 'pause') g.setPaused(!g.paused);
      else if (c === 'reset') g.requestReset();
      else if (c === 'garage') g.setPhase('garage');
    });
    const unsubscribe = [useGame.subscribe(sendState), useLink.subscribe(sendState)];
    const state = setInterval(sendState, 1000);
    // Har kadrda telefonga holat (zaxira kanalda 20 Hz)
    let frame = 0;
    let sent = 0;
    const stream = (now: number) => {
      frame = requestAnimationFrame(stream);
      const g = useGame.getState();
      if (g.phase !== 'drive') return;
      audio.setHorn(!g.paused && pultInput.horn === 1 && performance.now() - pultInput.at < 900);
      if (now - sent < (isDirect() ? 15 : 50)) return;
      sent = now;
      hostSend({
        t: 'tm',
        v: Math.round(telemetry.speed),
        g: telemetry.gear,
        rpm: Math.round(telemetry.rpm),
        redline: telemetry.redline,
        d: telemetry.score.current,
        total: telemetry.score.total,
        sl: Math.round(telemetry.slip * 100) / 100,
        sc: Math.round(telemetry.screech * 100) / 100,
        gr: telemetry.grounded ? 1 : 0,
        abs: telemetry.abs ? 1 : 0,
        hit: Math.round(telemetry.hit * 10) / 10,
        hi: telemetry.hitId,
        bm: Math.round(telemetry.bump * 100) / 100,
        bi: telemetry.bumpId,
      });
    };
    frame = requestAnimationFrame(stream);
    // Ovoz faqat foydalanuvchi bosgandan keyin yoqiladi.
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    return () => {
      unsubscribe.forEach((u) => u());
      clearInterval(state);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', unlock);
    };
  }, []);

  // O'yin kodi kod ekrani ochilgandayoq yuklanadi, telefon ulangach kutilmaydi.
  useEffect(() => {
    if (phase === 'lobby') void loadGame();
  }, [phase]);

  // Telefon ulanishi bilan o'yin boshlanadi; uzilsa pauza.
  useEffect(() => {
    const g = useGame.getState();
    if (linked && g.phase === 'lobby') g.setPhase('drive');
    else if (g.phase === 'drive') g.setPaused(!linked);
    if (!linked) audio.setMuted(true);
  }, [linked]);

  return (
    <main className="host">
      <Suspense fallback={<div className="boot">Yuklanmoqda…</div>}>
        {phase === 'drive' ? <GameScene /> : <GarageScene />}
      </Suspense>
      {phase === 'garage' && <Garage />}
      {phase === 'lobby' && <Lobby />}
      {phase === 'drive' && (
        <>
          <Hud />
          <PauseMenu />
        </>
      )}
    </main>
  );
}
