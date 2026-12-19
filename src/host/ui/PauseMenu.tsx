import { useGame } from '../../state/game';
import { useSettings } from '../../state/settings';
import { useLink } from '../net';
import { PairCode } from './PairCode';
import { QUALITY_OPTIONS, Segment } from './Segment';

export function PauseMenu() {
  const { paused, setPaused, requestReset, setPhase } = useGame();
  const { quality, setQuality } = useSettings();
  const linked = useLink((s) => s.linked);
  if (!paused) return null;

  return (
    <div className="pause">
      <div className="dialog">
        <h2>{linked ? 'Pauza' : 'Pult uzildi'}</h2>
        {!linked && <PairCode />}
        <div className="actions">
          {linked && (
            <button className="primary" onClick={() => setPaused(false)}>
              Davom etish
            </button>
          )}
          <button onClick={requestReset}>Mashinani tiklash</button>
          <button onClick={() => setPhase('garage')}>Garaj</button>
        </div>
        <Segment label="Grafika" value={quality} onChange={setQuality} options={QUALITY_OPTIONS} />
        {quality && <p className="muted">Sichqoncha bilan mashinani aylantirib ko‘rish mumkin.</p>}
      </div>
    </div>
  );
}
