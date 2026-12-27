/**
 * Xona: 4 xonali kod, har o'ringa bittadan QR. Drift ishlatadigan PeerJS va zaxira kanal (relay) shu yerda ham ishlaydi.
 * Telefon o'yin almashganda uzilmaydi, uzilib qaytsa o'z o'rnini oladi.
 */
import type { DataConnection, Peer } from 'peerjs';
import { create } from 'zustand';
import { peerIdFor } from '../shared/protocol';
import { createRelay, relayTopic, type Relay } from '../shared/relay';
import { pads } from './pads';
import type { PadKind, Panel, ToHost, ToPhone } from './protocol';

interface Room {
  code: string;
  ready: boolean;
  linked: [boolean, boolean];
}
export const useRoom = create<Room>()(() => ({ code: '', ready: false, linked: [false, false] }));

/** Telefonlarga ko'rsatiladigan holat */
export interface Scene {
  game: string;
  title: string;
  phase: 'katalog' | 'sahifa' | 'oyin';
  players: 1 | 2;
  pad: PadKind | '';
  labels: [string[], string[]];
  paused: boolean;
  panel: Panel | null;
  extra: string;
  drift: [string, string] | null;
}
let scene: Scene = { game: '', title: '', phase: 'katalog', players: 1, pad: '', labels: [[], []], paused: false, panel: null, extra: '', drift: null };

type Handler = (m: { c: 'pause' | 'exit' | 'start' } | { id: string; d: number }, slot: number) => void;
let handler: Handler = () => {};
export const onPhone = (h: Handler) => {
  handler = h;
  return () => {
    if (handler === h) handler = () => {};
  };
};

interface Phone {
  id: string;
  conn: DataConnection | null;
  via: number | null;
  seen: number;
  k: number;
  /** telefon oxirgi marta so'ragan o'rin */
  want: number;
}
const seats: (Phone | null)[] = [null, null];
let extra: Phone[] = [];
const alive = (p: Phone | null) => !!p && performance.now() - p.seen < 4000;
let peer: Peer | null = null;
let relay: Relay | null = null;
const KEY = 'xona-kod';
const newCode = () => String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));

function send(p: Phone, m: ToPhone) {
  if (p.conn?.open) void p.conn.send(m);
  else if (p.via !== null) relay?.send(m, p.via);
}
function stateFor(p: Phone, slot: number): ToPhone {
  const s = scene;
  const code = s.drift?.[slot];
  return {
    t: 'st', to: p.id, slot, game: s.game, title: s.title, phase: s.phase, players: s.players, joined: useRoom.getState().linked,
    pad: s.pad, labels: s.labels[slot] ?? [], paused: s.paused, panel: s.panel, extra: s.extra, ...(code ? { drift: { code, p: (slot + 1) as 1 | 2 } } : {}),
  };
}
function broadcast() {
  seats.forEach((p, i) => p && alive(p) && send(p, stateFor(p, i)));
  extra = extra.filter(alive);
  extra.forEach((p) => send(p, stateFor(p, -1)));
}
export function setScene(patch: Partial<Scene>) {
  scene = { ...scene, ...patch };
  broadcast();
}
export function buzz(slot: number, p: number[]) {
  const seat = seats[slot];
  if (seat && alive(seat)) send(seat, { t: 'bz', to: seat.id, p });
}

function refresh() {
  const linked: [boolean, boolean] = [alive(seats[0]), alive(seats[1])];
  const old = useRoom.getState().linked;
  if (old[0] === linked[0] && old[1] === linked[1]) return;
  linked.forEach((on, i) => !on && pads[i].release());
  useRoom.setState({ linked });
  broadcast();
}

/** Telefonlar o'rnini almashtiradi */
export function swapSeats() {
  seats.reverse();
  pads.slice(0, 2).forEach((p) => p.release());
  refresh();
  broadcast();
}
/** Bir kishilik o'yinda yolg'iz telefon ikkinchi o'rinda qolib ketmasin */
export function firstSeat() {
  if (!alive(seats[0]) && alive(seats[1])) swapSeats();
}

function receive(m: ToHost, conn: DataConnection | null, via: number | null) {
  if (!m?.i) return;
  let slot = seats.findIndex((s) => s?.id === m.i);
  let phone = slot >= 0 ? seats[slot]! : (extra.find((e) => e.id === m.i) ?? null);
  if (!phone) phone = { id: m.i, conn: null, via: null, seen: 0, k: 0, want: 0 };
  const fresh = !alive(phone);
  phone.seen = performance.now();
  if (conn) phone.conn = conn;
  else if (!phone.conn?.open) phone.via = via;
  const want = m.o === 1 || m.o === 2 ? m.o : 0;
  if (want !== phone.want) {
    phone.want = want;
    // Boshqa o'yinchining QR kodi o'qildi: o'sha o'rin bo'sh bo'lsa ko'chadi
    if (want && slot >= 0 && slot !== want - 1 && !alive(seats[want - 1])) {
      pads[slot].release();
      seats[slot] = null;
      slot = -1;
    }
  }
  if (slot < 0) {
    if (want && !alive(seats[want - 1])) slot = want - 1;
    // Avval uzilgan telefonning o'rni, keyin bo'sh o'rin
    if (slot < 0) slot = seats.findIndex((s) => s && !alive(s));
    if (slot < 0) slot = seats.indexOf(null);
    if (slot >= 0) {
      seats[slot] = phone;
      pads[slot].release();
      extra = extra.filter((e) => e !== phone);
    } else if (!extra.includes(phone)) {
      extra.push(phone);
      broadcast();
    }
  }
  if (slot < 0) return;
  if (fresh) {
    phone.k = 0;
    pads[slot].release();
    refresh();
    broadcast();
  }
  if (m.t === 'pad') pads[slot].fromPhone(m);
  else {
    if (m.k <= phone.k) return;
    phone.k = m.k;
    handler(m.t === 'cmd' ? { c: m.c } : { id: m.id, d: m.d }, slot);
  }
}

async function openPeer(code: string) {
  const { Peer } = await import('peerjs');
  const p = new Peer(peerIdFor(code));
  peer = p;
  const again = (ms: number) => {
    p.destroy();
    if (peer !== p) return;
    peer = null;
    setTimeout(() => void openPeer(useRoom.getState().code), ms);
  };
  p.on('open', () => {
    tries = 0;
    useRoom.setState({ ready: true });
  });
  p.on('connection', (c) => {
    c.on('data', (d) => receive(d as ToHost, c, null));
    const gone = () => {
      for (const s of seats) if (s?.conn === c) {
        s.conn = null;
        s.seen = 0;
      }
      refresh();
    };
    c.on('close', gone);
    c.on('error', gone);
  });
  p.on('disconnected', () => setTimeout(() => !p.destroyed && p.disconnected && p.reconnect(), 1500));
  p.on('error', (e) => {
    if (e.type === 'unavailable-id') {
      // Sahifa hozirgina yangilangan bo'lsa eski kod birozdan keyin bo'shaydi; bu paytda telefonlar zaxira kanalda ulanadi.
      // Telefon ulangan bo'lsa kod hech qachon almashmaydi
      if (tries++ < 20 || useRoom.getState().linked.some(Boolean)) again(2500);
      else {
        setCode(newCode());
        again(100);
      }
    } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) again(3000);
  });
}
let tries = 0;
function setCode(code: string) {
  sessionStorage.setItem(KEY, code);
  useRoom.setState({ code, ready: false });
  relay?.close();
  relay = createRelay(relayTopic(code, 'up'), relayTopic(code, 'down'), (data, via) => receive((data as { m: ToHost }).m, null, via), () => useRoom.setState({ ready: true }));
}

/** Xona bir marta ochiladi va sahifalar almashganda ham yashaydi */
export function openRoom() {
  if (relay) return;
  setCode(sessionStorage.getItem(KEY) ?? newCode());
  void openPeer(useRoom.getState().code);
  setInterval(() => {
    refresh();
    broadcast();
  }, 1000);
}
