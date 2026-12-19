import { useGame } from '../../state/game';
import { PairCode } from './PairCode';

export function Lobby() {
  return (
    <div className="overlay">
      <div className="dialog">
        <h2>Telefonni ulang</h2>
        <PairCode />
        <button onClick={() => useGame.getState().setPhase('garage')}>Orqaga</button>
      </div>
    </div>
  );
}
