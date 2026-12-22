import { useEffect, useState } from 'react';
import { useGame } from '../../state/game';
import { useLink } from '../net';
import { PairCode } from './PairCode';

const WAIT = 6;

/** PlayStation kabi: 1-o'yinchi ulangach, 2-o'yinchiga ulanish uchun bir necha soniya beriladi. */
export function Lobby() {
  const linked = useLink((s) => s.linked);
  const linked2 = useLink((s) => s.linked2);
  const [left, setLeft] = useState(WAIT);

  useEffect(() => {
    if (!linked) {
      setLeft(WAIT);
      return;
    }
    if (linked2) {
      const id = setTimeout(() => useGame.getState().setPhase('drive'), 900);
      return () => clearTimeout(id);
    }
    const id = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(id);
  }, [linked, linked2]);

  useEffect(() => {
    if (linked && left <= 0) useGame.getState().setPhase('drive');
  }, [linked, left]);

  const status = !linked ? '1-o‘yinchi telefonini ulasin' : linked2 ? 'Ikkalasi tayyor — boshlanmoqda…' : `2-o‘yinchi ulanishi mumkin · ${left} soniyada boshlanadi`;

  return (
    <div className="overlay">
      <div className="dialog lobby">
        <h2>O‘yinchilarni ulang</h2>
        <div className="pairs">
          <PairCode player={0} size={168} hint={false} />
          <PairCode player={1} size={168} hint={false} />
        </div>
        <p className="muted">Har bir o‘yinchi o‘z telefonida QR-kodni skanerlaydi. Ikkalasi ham bir joyda, ekran ikkiga bo‘lingan holda o‘ynaydi.</p>
        <p className="status">{status}</p>
        <div className="row">
          <button onClick={() => useGame.getState().setPhase('garage')}>Orqaga</button>
          <button className="primary" disabled={!linked} onClick={() => useGame.getState().setPhase('drive')}>
            {linked2 ? 'Boshlash' : 'Yolg‘iz boshlash'}
          </button>
        </div>
      </div>
    </div>
  );
}
