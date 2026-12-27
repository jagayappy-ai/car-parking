import { lazy, Suspense, useEffect } from 'react';
import { CAMERA_LABEL, useGame } from '../state/game';
import { useGarage } from '../state/garage';
import { useSettings } from '../state/settings';
import { vehicleById } from '../vehicles/specs';
import { telemetries } from '../game/telemetry';
import { audio, audios } from '../game/audio';
import { isDamaged } from '../model/patch';
import { hostSend, isDirect, pultInputs, setCommandHandler, useLink } from './net';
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
  for (const p of [0, 1]) {
    const id = p ? s.car2 : s.car;
    hostSend(
      {
        t: 'st',
        driving: g.phase === 'drive',
        paused: g.paused,
        manual: s.tunings[id].gearbox === 'manual',
        name: vehicleById(id).name,
        camera: CAMERA_LABEL[p ? g.camera2 : g.camera],
        car: id,
        exhaust: s.tunings[id].exhaust,
        power: s.tunings[id].power,
        doors: p ? g.doors2 : g.doors,
        damaged: isDamaged(s.damage[id]),
        top: s.tunings[id].topSpeed,
      },
      p,
    );
  }
}

export default function HostPage() {
  const phase = useGame((s) => s.phase);
  const linked = useLink((s) => s.linked);
  const two = useLink((s) => s.linked2);

  useEffect(() => {
    setCommandHandler((c, p) => {
      const g = useGame.getState();
      if (c === 'door') {
        g.toggleDoors(undefined, p);
        return;
      }
      const s = useSettings.getState();
      if (c === 'repair') {
        s.repair(p ? s.car2 : s.car);
        return;
      }
      if (g.phase !== 'drive') return;
      if (c === 'camera') g.nextCamera(p);
      else if (c === 'pause') g.setPaused(!g.paused);
      else if (c === 'reset') g.requestReset(p);
      else if (c === 'garage' && p === 0) g.setPhase('garage');
    });
    const unsubscribe = [useGame.subscribe(sendState), useLink.subscribe(sendState), useSettings.subscribe(sendState)];
    const state = setInterval(sendState, 1000);
    // Har kadrda telefonga holat (zaxira kanalda 20 Hz)
    let frame = 0;
    let sent = 0;
    const stream = (now: number) => {
      frame = requestAnimationFrame(stream);
      const g = useGame.getState();
      if (g.phase !== 'drive') return;
      for (const p of [0, 1]) {
        const input = pultInputs[p];
        audios[p].setHorn(!g.paused && input.horn === 1 && performance.now() - input.at < 900);
      }
      if (now - sent < (isDirect() && isDirect(1) ? 15 : 50)) return;
      sent = now;
      for (const p of [0, 1]) {
        const telemetry = telemetries[p];
        hostSend(
          {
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
          },
          p,
        );
      }
    };
    frame = requestAnimationFrame(stream);
    // Ovoz faqat foydalanuvchi bosgandan keyin yoqiladi.
    const unlock = () => audios.forEach((a) => a.unlock());
    window.addEventListener('pointerdown', unlock);
    return () => {
      unsubscribe.forEach((u) => u());
      clearInterval(state);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', unlock);
    };
  }, []);

  const gameReady = useGame((s) => s.ready);
  const roomReady = useGarage((s) => s.ready);
  const volume = useSettings((s) => s.volume);
  useEffect(() => audios.forEach((a) => a.setVolume(volume)), [volume]);

  // O'yin kodi kod ekrani ochilgandayoq yuklanadi, telefon ulangach kutilmaydi.
  useEffect(() => {
    if (phase === 'lobby' || linked) void loadGame();
  }, [phase, linked]);

  // O'yinni Lobby boshlaydi; 1-telefon uzilsa pauza.
  useEffect(() => {
    const g = useGame.getState();
    if (g.phase === 'drive') g.setPaused(!linked);
    if (!linked) audio.setMuted(true);
  }, [linked]);

  return (
    <main className="host">
      <Suspense fallback={<div className="boot">Yuklanmoqda…</div>}>
        {phase === 'drive' ? <GameScene /> : <GarageScene />}
      </Suspense>
      {phase !== 'drive' && !roomReady && <div className="boot">Garaj ochilmoqda</div>}
      {phase === 'garage' && <Garage />}
      {phase === 'lobby' && <Lobby />}
      {phase === 'drive' && !gameReady && <div className="boot">Yo‘lga chiqilmoqda</div>}
      {phase === 'drive' && (
        <>
          <Hud half={two} />
          {two && <Hud player={1} half />}
          {two && <div className="split-line" />}
          <PauseMenu />
        </>
      )}
    </main>
  );
}
