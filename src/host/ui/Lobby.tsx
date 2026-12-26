import { useEffect } from 'react';
import { useGame } from '../../state/game';
import { useSettings } from '../../state/settings';
import { useLink } from '../net';
import { PairCode } from './PairCode';

/** Yakka rejimda telefon ulanishi bilan boshlanadi; "Do'st bilan" da ikkala telefon kutiladi. */
export function Lobby() {
  const linked = useLink((s) => s.linked);
  const linked2 = useLink((s) => s.linked2);
  const friend = useSettings((s) => s.mode === 'friend');
  const ready = linked && (!friend || linked2);

  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => useGame.getState().setPhase('drive'), 700);
    return () => clearTimeout(id);
  }, [ready]);

  const status = ready ? 'Boshlanmoqda' : friend ? (linked ? '2-o‘yinchi telefonini ulasin' : linked2 ? '1-o‘yinchi telefonini ulasin' : 'Ikkala telefonni ulang') : 'Telefonni ulang';
  return (
    <div className="overlay">
      <div className="dialog lobby">
        <h2>{friend ? 'Ikki o‘yinchi' : 'Telefon rul bo‘ladi'}</h2>
        {friend ? (
          <div className="pairs">
            <PairCode player={0} size={190} hint={false} />
            <PairCode player={1} size={190} hint={false} />
          </div>
        ) : (
          <PairCode size={210} />
        )}
        <p className="status">{status}</p>
        <div className="row">
          <button className="cut ghost" onClick={() => useGame.getState().setPhase('garage')}>
            Garajga
          </button>
          {friend && (
            <button className="cut" disabled={!linked} onClick={() => useGame.getState().setPhase('drive')}>
              Yolg‘iz boshlash
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
