import { useGame } from '../../state/game';
import { useSettings } from '../../state/settings';
import { useLink } from '../net';
import { PairCode } from './PairCode';
import { QUALITY_OPTIONS, Segment } from './Segment';
import { TIME_OPTIONS } from '../../world/sky';

export function PauseMenu() {
  const { paused, setPaused, requestReset, setPhase } = useGame();
  const { quality, setQuality, weather, setWeather, time, setTime } = useSettings();
  const linked = useLink((s) => s.linked);
  const linked2 = useLink((s) => s.linked2);
  if (!paused) return null;

  return (
    <div className="pause">
      <div className="dialog">
        <h2>{linked ? 'Pauza' : 'Pult uzildi'}</h2>
        {!linked && <PairCode />}
        {linked && !linked2 && (
          <div>
            <p className="label">2-o‘yinchi qo‘shilishi uchun skanerlang</p>
            <PairCode player={1} size={132} hint={false} />
          </div>
        )}
        <div className="actions">
          {linked && (
            <button className="primary" onClick={() => setPaused(false)}>
              Davom etish
            </button>
          )}
          <button onClick={() => requestReset(0)}>Mashinani tiklash</button>
          {linked2 && <button onClick={() => requestReset(1)}>2-mashinani tiklash</button>}
          <button onClick={() => setPhase('garage')}>Garaj</button>
        </div>
        <Segment label="Grafika" value={quality} onChange={setQuality} options={QUALITY_OPTIONS} />
        <Segment label="Ob-havo" value={weather} onChange={setWeather} options={[['dry', 'Quruq'], ['rain', 'Yomg‘ir']]} />
        <Segment label="Vaqt" value={time} onChange={setTime} options={TIME_OPTIONS} />
        {quality && <p className="muted">Sichqoncha bilan mashinani aylantirib ko‘rish mumkin.</p>}
      </div>
    </div>
  );
}
