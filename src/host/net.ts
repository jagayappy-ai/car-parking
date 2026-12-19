/** Noutbuk tomoni: PeerJS "xona", telefon kiritmasi va unga javob xabarlari. */
import Peer, { type DataConnection } from 'peerjs';
import { create } from 'zustand';
import { peerIdFor, type HostMsg, type PultCommand, type PultMsg } from '../shared/protocol';
import { createRelay, relayTopic, type Relay } from '../shared/relay';

export const useLink = create<{ code: string; ready: boolean; linked: boolean }>()(() => ({
  code: '',
  ready: false,
  linked: false,
}));

/** Telefondan kelgan oxirgi holat. */
export const pultInput = { steer: 0, gas: 0, brake: 0, hand: 0, horn: 0, shift: 0, select: '' as '' | 'R' | 'N' | 'D', at: 0, seq: 0 };
/** To'g'ridan-to'g'ri (WebRTC) kanal ochiqmi. */
export const isDirect = () => !!conn?.open;

let peer: Peer | null = null;
let conn: DataConnection | null = null;
let onCommand: (c: PultCommand) => void = () => {};
let lastSeen = 0;
let relay: Relay | null = null;
let relayCode = '';
/** Telefon zaxira kanal orqali gapirayotgan bo'lsa. */
let relayPeer: { id: string; via: number; seen: number } | null = null;

export function setCommandHandler(handler: (c: PultCommand) => void) {
  onCommand = handler;
}

export function hostSend(msg: HostMsg) {
  if (conn?.open) void conn.send(msg);
  else if (relayPeer) relay?.send(msg, relayPeer.via);
}

function newCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0];
  return String(100000 + (n % 900000));
}

function drop(c: DataConnection) {
  if (c !== conn) return;
  conn = null;
  unlink();
  c.close();
}

function unlink() {
  Object.assign(pultInput, { steer: 0, gas: 0, brake: 0, hand: 0, horn: 0 });
  useLink.setState({ linked: false });
}

function listenRelay(code: string) {
  if (relayCode === code) return;
  relay?.close();
  relayCode = code;
  relay = createRelay(
    relayTopic(code, 'up'),
    relayTopic(code, 'down'),
    (data, via) => {
      if (conn?.open) return; // to'g'ri ulanish ustun
      const { id, m } = data as { id: string; m: PultMsg };
      // Bitta xabar ikkala brokerdan kelmasligi uchun birinchisiga bog'lanamiz.
      if (relayPeer?.id === id && relayPeer.via !== via) return;
      if (relayPeer?.id !== id) {
        relayPeer = { id, via, seen: 0 };
        pultInput.seq = 0;
        useLink.setState({ linked: true });
      }
      relayPeer.seen = performance.now();
      receive(m);
    },
    () => useLink.setState({ ready: true }),
  );
}

function receive(msg: PultMsg) {
  if (msg.t === 'in') {
    if (msg.n <= pultInput.seq) return; // tartibsiz kelgan eski paket
    Object.assign(pultInput, { seq: msg.n, steer: msg.s, gas: msg.g, brake: msg.b, hand: msg.h, horn: msg.k, at: performance.now() });
  } else if (msg.t === 'cmd') {
    if (msg.c === 'gearUp') pultInput.shift++;
    else if (msg.c === 'gearDown') pultInput.shift--;
    else if (msg.c === 'selR' || msg.c === 'selN' || msg.c === 'selD') pultInput.select = msg.c.slice(3) as 'R' | 'N' | 'D';
    else onCommand(msg.c);
  }
}

export function startHost() {
  if (peer && !peer.destroyed) return;
  const code = sessionStorage.getItem('drift-kod') ?? newCode();
  sessionStorage.setItem('drift-kod', code);
  useLink.setState({ code, ready: false });
  listenRelay(code);

  const p = new Peer(peerIdFor(code));
  peer = p;
  const restart = (delay: number) => {
    p.destroy();
    if (peer === p) peer = null;
    setTimeout(startHost, delay);
  };
  p.on('open', () => useLink.setState({ ready: true }));
  p.on('connection', (c) => {
    c.on('open', () => {
      const old = conn;
      conn = c;
      relayPeer = null;
      old?.close();
      pultInput.seq = 0;
      lastSeen = performance.now();
      useLink.setState({ linked: true });
    });
    c.on('data', (data) => {
      if (c !== conn) return;
      lastSeen = performance.now();
      receive(data as PultMsg);
    });
    c.on('close', () => drop(c));
    c.on('error', () => drop(c));
  });
  p.on('disconnected', () => {
    setTimeout(() => !p.destroyed && p.disconnected && p.reconnect(), 1500);
  });
  p.on('error', (err) => {
    if (err.type === 'unavailable-id') {
      sessionStorage.removeItem('drift-kod');
      restart(300);
    } else if (!conn && ['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
      restart(3000);
    }
  });
}

// Telefon jim qolsa (ekran o'chgan, tarmoq uzilgan) ulanishni yopamiz.
setInterval(() => {
  if (conn && performance.now() - lastSeen > 4000) drop(conn);
  if (relayPeer && !conn && performance.now() - relayPeer.seen > 4000) {
    relayPeer = null;
    unlink();
  }
}, 1000);
