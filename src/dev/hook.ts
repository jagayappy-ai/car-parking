/** Faqat `npm run dev` da: sinov skriptlari telefonsiz ham o'yinni boshqara olishi uchun window.oyin. Saytga chiqmaydi. */
import { useGame } from '../state/game';
import { useGarage } from '../state/garage';
import { useSettings } from '../state/settings';
import { pultInputs, useLink } from '../host/net';
import { telemetries } from '../game/telemetry';

const tools = {
  game: useGame,
  garage: useGarage,
  settings: useSettings,
  link: useLink,
  tele: telemetries,
  /** Rul, gaz, tormoz, qo'l tormozi: har kadrda telefon yuborayotgandek ushlab turiladi */
  hold(input: Partial<(typeof pultInputs)[0]>, player = 0) {
    Object.assign(held[player], input);
  },
  start(two = false) {
    useLink.setState({ linked: true, linked2: two });
    useGame.getState().setPhase('drive');
  },
};
const held: Partial<(typeof pultInputs)[0]>[] = [{}, {}];
setInterval(() => held.forEach((h, i) => Object.assign(pultInputs[i], h, { at: performance.now() })), 30);
(window as unknown as { oyin: typeof tools }).oyin = tools;
