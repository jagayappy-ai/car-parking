/** Drift o'yini katalog ichida: o'yinning o'zi o'zgarmaydi, xonadagi telefonlar uning ruliga o'tkaziladi. */
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import './hub.css';
import { audios } from '../game/audio';
import HostPage from '../host/HostPage';
import { listenHost, useLink } from '../host/net';
import { useGame } from '../state/game';
import { useSettings } from '../state/settings';
import { remember } from './games';
import { openRoom, setScene } from './room';

export default function DriftHost() {
  const players = (useLocation().state as { players?: 1 | 2 } | null)?.players ?? 1;
  const phase = useGame((s) => s.phase);
  const { code, code2 } = useLink();
  const mode = useSettings((s) => s.mode);
  const two = mode === 'friend';
  useEffect(() => {
    document.title = 'Drift';
    remember('drift');
    openRoom();
    listenHost();
    if (players === 2) useSettings.getState().setMode('friend');
    else if (useSettings.getState().mode === 'friend') useSettings.getState().setMode('drift');
    return () => {
      useGame.getState().setPhase('garage');
      audios.forEach((a) => a.setMuted(true));
    };
  }, [players]);
  useEffect(() => {
    setScene({ game: 'drift', title: 'Drift', phase: 'oyin', pad: 'drift', players: two ? 2 : 1, paused: false, panel: null, drift: code ? [code, two ? code2 : ''] : null });
  }, [code, code2, two]);
  return (
    <>
      <HostPage />
      {phase === 'garage' && <Link className="to-hub" to="/">Hamma o‘yinlar</Link>}
    </>
  );
}
