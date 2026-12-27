import { useGame } from '../../state/game';
import { isDamaged } from '../../model/patch';
import { useSettings } from '../../state/settings';
import { useLink } from '../net';
import { PairCode } from './PairCode';
import { WorldSettings } from './SettingsPanel';

export function PauseMenu() {
  const { paused, setPaused, requestReset, setPhase } = useGame();
  const linked = useLink((s) => s.linked);
  const linked2 = useLink((s) => s.linked2);
  const { car, car2, damage, repair } = useSettings();
  const broken = isDamaged(damage[car]) || (linked2 && isDamaged(damage[car2]));
  if (!paused) return null;

  return (
    <div className="pause">
      <div className="dialog">
        <h2>{linked ? 'Pauza' : 'Telefon uzildi'}</h2>
        {!linked && <PairCode size={130} hint={false} />}
        <div className="actions">
          {linked && (
            <button className="cut" onClick={() => setPaused(false)}>
              Davom etish
            </button>
          )}
          {broken && (
            <button className="cut ghost" onClick={() => { repair(car); if (linked2) repair(car2); }}>
              Ta’mirlash
            </button>
          )}
          <button className="cut ghost" onClick={() => requestReset(0)}>
            Mashinani tiklash
          </button>
          {linked2 && (
            <button className="cut ghost" onClick={() => requestReset(1)}>
              2-mashinani tiklash
            </button>
          )}
          <button className="cut ghost" onClick={() => setPhase('garage')}>
            Garajga qaytish
          </button>
        </div>
        <WorldSettings />
        {linked && !linked2 && (
          <div>
            <span className="cap">Do‘stingiz qo‘shilishi uchun</span>
            <PairCode player={1} size={104} hint={false} />
          </div>
        )}
      </div>
    </div>
  );
}
