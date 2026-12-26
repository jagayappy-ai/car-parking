/** Telefon tomoni: to'g'ri (WebRTC) ulanish, ochilmasa relay; uzilsa avtomatik qayta ulanadi. */
import type { DataConnection, Peer } from 'peerjs';
import { peerIdFor, type HostMsg, type PultMsg } from '../shared/protocol';
import { createRelay, relayTopic } from '../shared/relay';

export type ClientStatus = 'connecting' | 'linked' | 'retry';

export function createClient(code: string, onMessage: (m: HostMsg) => void, onStatus: (s: ClientStatus) => void) {
  const id = Math.random().toString(36).slice(2, 10);
  const startedAt = performance.now();
  let peer: Peer | null = null;
  let conn: DataConnection | null = null;
  let timer = 0;
  let directSeen = 0;
  let relaySeen = 0;
  let relayVia: number | undefined;
  let relayInputAt = 0;
  let dialedAt = 0;
  let wasLinked = false;
  let status: ClientStatus = 'connecting';
  let closed = false;

  const directAlive = () => !!conn?.open && performance.now() - directSeen < 4000;
  const relayAlive = () => relayVia !== undefined && performance.now() - relaySeen < 4000;

  const report = () => {
    const linked = directAlive() || relayAlive();
    wasLinked ||= linked;
    const next = linked ? 'linked' : wasLinked ? 'retry' : 'connecting';
    if (next !== status) onStatus((status = next));
  };

  const relay = createRelay(relayTopic(code, 'down'), relayTopic(code, 'up'), (data, via) => {
    if (directAlive()) return;
    if (relayAlive() && via !== relayVia) return;
    relayVia = via;
    relaySeen = performance.now();
    report();
    onMessage(data as HostMsg);
  });

  const teardown = () => {
    const p = peer;
    peer = null;
    conn = null;
    p?.destroy();
  };

  const retry = () => {
    if (closed || timer) return;
    teardown();
    report();
    timer = window.setTimeout(() => void open(), 1500);
  };

  async function open() {
    clearTimeout(timer);
    timer = 0;
    if (closed) return;
    teardown();
    dialedAt = performance.now();
    const lib = await import('peerjs');
    if (closed || peer) return;
    const p = new lib.Peer();
    peer = p;
    p.on('open', () => {
      if (p !== peer) return;
      const c = p.connect(peerIdFor(code), { reliable: false, serialization: 'json' });
      conn = c;
      c.on('open', () => {
        directSeen = performance.now();
        relayVia = undefined;
        report();
      });
      c.on('data', (data) => {
        directSeen = performance.now();
        onMessage(data as HostMsg);
      });
      c.on('close', () => c === conn && retry());
      c.on('error', () => c === conn && retry());
    });
    p.on('error', () => p === peer && retry());
  }

  const watchdog = window.setInterval(() => {
    const now = performance.now();
    if (conn?.open) {
      if (now - directSeen > 4000) retry();
    } else if (peer && now - dialedAt > 10000) retry();
    report();
  }, 1000);

  const visible = () => {
    if (document.visibilityState === 'visible' && !conn?.open) void open();
    else directSeen = performance.now();
  };
  document.addEventListener('visibilitychange', visible);
  void open();

  return {
    send(msg: PultMsg) {
      const now = performance.now();
      if (conn?.open) {
        // Tarmoq tiqilsa eski kiritmalar navbatga yig'ilmasin.
        if ((conn.dataChannel?.bufferedAmount ?? 0) < 2048) void conn.send(msg);
        return;
      }
      // To'g'ri ulanishga 3 soniya imkon beramiz; relay orqali 30 Hz yetarli.
      if (now - startedAt < 3000) return;
      if (msg.t === 'in') {
        if (now - relayInputAt < 30) return;
        relayInputAt = now;
      }
      relay.send({ id, m: msg }, relayAlive() ? relayVia : undefined);
    },
    close() {
      closed = true;
      clearTimeout(timer);
      clearInterval(watchdog);
      document.removeEventListener('visibilitychange', visible);
      teardown();
      relay.close();
    },
  };
}
