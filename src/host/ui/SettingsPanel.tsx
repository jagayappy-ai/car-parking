import { useSettings } from '../../state/settings';
import { TIME_OPTIONS } from '../../world/sky';
import { Pick, Slide } from './bits';

export const QUALITY_OPTIONS = [['low', 'Past'], ['medium', 'O‘rta'], ['high', 'Yuqori']] as const;

/** Garajda ham, pauzada ham bir xil sozlamalar */
export function WorldSettings() {
  const { quality, setQuality, weather, setWeather, time, setTime, volume, setVolume } = useSettings();
  return (
    <>
      <Pick label="Grafika" value={quality} onChange={setQuality} options={QUALITY_OPTIONS} />
      <Pick label="Ob-havo" value={weather} onChange={setWeather} options={[['dry', 'Quruq'], ['rain', 'Yomg‘ir']]} />
      <Pick label="Vaqt" value={time} onChange={setTime} options={TIME_OPTIONS} />
      <Slide label="Ovoz balandligi" value={Math.round(volume * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => setVolume(v / 100)} />
    </>
  );
}
