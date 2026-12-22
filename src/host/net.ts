/** Noutbuk tomoni: PeerJS "xona", telefon kiritmasi va unga javob xabarlari. Ikkita telefon uchun ikkita bo'lak (slot). */
import Peer, { type DataConnection } from 'peerjs';
import { create } from 'zustand';
import { peerIdFor, type HostMsg, type PultCommand, type PultMsg } from '../shared/protocol';
import { createRelay, relayTopic, type Relay } from '../shared/relay';

interface Link {
  code: string;
  ready: boolean;
  linked: boolean;
  code2: string;
  ready2: boolean;
  linked2: boolean;
}

export const useLink = create<Link>()(() => ({
  code: '',
  ready: false,
  linked: false,
  code2: '',
  ready2: false,
  linked2: false,
}));

const KEYS = [
  { code: 'code', ready: 'ready', linked: 'linked' },
  { code: 'code2', ready: 'ready2', linked: 'linked2' },
] as const;

const emptyInput = () => ({ steer: 0, gas: 0, brake: 0, hand: 0, horn: 0, shift: 0, select: '' as '' | 'R' | 'N' | 'D', at: 0, seq: 0 });
/** Har bir telefondan kelgan oxirgi holat: [0] — 1-o'yinchi, [1] — 2-o'yinchi. */
export const pultInputs = [emptyInput(), emptyInput()];
export const pultInput = pultInputs[0];

let onCommand: (c: PultCommand, slot: number) => void = () => {};
export function setCommandHandler(handler: (c: PultCommand, slot: number) => void) {
  onCommand = handler;
}

/** Telefondan kelgan xabarlar uchun bitta kanal. */
class Slot {
  peer: Peer | null = null;
  conn: DataConnection | null = null;
  lastSeen = 0;
  relay: Relay | null = null;
  relayCode = '';
  /** Telefon zaxira kanal orqali gapirayotgan bo'lsa. */
  relayPeer: { id: string; via: number; seen: number } | null = null;
  constructor(readonly index: number) {}

  get input() {
    return pultInputs[this.index];
  }
  set(patch: Partial<{ code: string; ready: boolean; linked: boolean }>) {
    const k = KEYS[this.index];
    const next: Partial<Link> = {};
    if (patch.code !== undefined) next[k.code] = patch.code;
    if (patch.ready !== undefined) next[k.ready] = patch.ready;
    if (patch.linked !== undefined) next[k.linked] = patch.linked;
    useLink.setState(next);
  }

  send(msg: HostMsg) {
    if (this.conn?.open) void this.conn.send(msg);
    else if (this.relayPeer) this.relay?.send(msg, this.relayPeer.via);
  }

  unlink() {
    Object.assign(this.input, { steer: 0, gas: 0, brake: 0, hand: 0, horn: 0 });
    this.set({ linked: false });
  }

  drop(c: DataConnection) {
    if (c !== this.conn) return;
    this.conn = null;
    this.unlink();
    c.close();
  }

  listenRelay(code: string) {
    if (this.relayCode === code) return;
    this.relay?.close();
    this.relayCode = code;
    this.relay = createRelay(
      relayTopic(code, 'up'),
      relayTopic(code, 'down'),
      (data, via) => {
        if (this.conn?.open) return; // to'g'ri ulanish ustun
        const { id, m } = data as { id: string; m: PultMsg };
        // Bitta xabar ikkala brokerdan kelmasligi uchun birinchisiga bog'lanamiz.
        if (this.relayPeer?.id === id && this.relayPeer.via !== via) return;
        if (this.relayPeer?.id !== id) {
          this.relayPeer = { id, via, seen: 0 };
          this.input.seq = 0;
          this.set({ linked: true });
        }
        this.relayPeer.seen = performance.now();
        this.receive(m);
      },
      () => this.set({ ready: true }),
    );
  }

  receive(msg: PultMsg) {
    const input = this.input;
    if (msg.t === 'in') {
      if (msg.n <= input.seq) return; // tartibsiz kelgan eski paket
      Object.assign(input, { seq: msg.n, steer: msg.s, gas: msg.g, brake: msg.b, hand: msg.h, horn: msg.k, at: performance.now() });
    } else if (msg.t === 'cmd') {
      if (msg.c === 'gearUp') input.shift++;
      else if (msg.c === 'gearDown') input.shift--;
      else if (msg.c === 'selR' || msg.c === 'selN' || msg.c === 'selD') input.select = msg.c.slice(3) as 'R' | 'N' | 'D';
      else onCommand(msg.c, this.index);
    }
  }

  start() {
    if (this.peer && !this.peer.destroyed) return;
    const key = this.index ? 'drift-kod2' : 'drift-kod';
    const other = useLink.getState()[this.index ? 'code' : 'code2'];
    let code = sessionStorage.getItem(key) ?? newCode();
    while (code === other) code = newCode();
    sessionStorage.setItem(key, code);
    this.set({ code, ready: false });
    this.listenRelay(code);

    const p = new Peer(peerIdFor(code));
    this.peer = p;
    const restart = (delay: number) => {
      p.destroy();
      if (this.peer === p) this.peer = null;
      setTimeout(() => this.start(), delay);
    };
    p.on('open', () => this.set({ ready: true }));
    p.on('connection', (c) => {
      c.on('open', () => {
        const old = this.conn;
        this.conn = c;
        this.relayPeer = null;
        old?.close();
        this.input.seq = 0;
        this.lastSeen = performance.now();
        this.set({ linked: true });
      });
      c.on('data', (data) => {
        if (c !== this.conn) return;
        this.lastSeen = performance.now();
        this.receive(data as PultMsg);
      });
      c.on('close', () => this.drop(c));
      c.on('error', () => this.drop(c));
    });
    p.on('disconnected', () => {
      setTimeout(() => !p.destroyed && p.disconnected && p.reconnect(), 1500);
    });
    p.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        sessionStorage.removeItem(key);
        restart(300);
      } else if (!this.conn && ['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        restart(3000);
      }
    });
  }

  watchdog() {
    const now = performance.now();
    if (this.conn && now - this.lastSeen > 4000) this.drop(this.conn);
    if (this.relayPeer && !this.conn && now - this.relayPeer.seen > 4000) {
      this.relayPeer = null;
      this.unlink();
    }
  }
}

const slots = [new Slot(0), new Slot(1)];

/** To'g'ridan-to'g'ri (WebRTC) kanal ochiqmi. */
export const isDirect = (slot = 0) => !!slots[slot].conn?.open;

export function hostSend(msg: HostMsg, slot = 0) {
  slots[slot].send(msg);
}

function newCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0];
  return String(100000 + (n % 900000));
}

/** Ikkala telefon uchun xonani ochadi (1-o'yinchi birinchi, 2-o'yinchi undan keyin). */
export function startHost() {
  slots[0].start();
  slots[1].start();
}

// Telefon jim qolsa (ekran o'chgan, tarmoq uzilgan) ulanishni yopamiz.
setInterval(() => slots.forEach((s) => s.watchdog()), 1000);
