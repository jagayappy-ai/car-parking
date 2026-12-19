/**
 * Zaxira kanal: WebRTC ochilmaydigan tarmoqlar uchun ommaviy MQTT broker (WSS) orqali.
 * Faqat QoS 0 kerak bo'lgani uchun kichik o'z mijozi ishlatiladi.
 */
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const str = (s: string) => {
  const b = encoder.encode(s);
  return [b.length >> 8, b.length & 255, ...b];
};

function packet(header: number, body: number[]) {
  const length: number[] = [];
  let n = body.length;
  do {
    length.push((n % 128) | (n > 127 ? 128 : 0));
    n = Math.floor(n / 128);
  } while (n);
  return new Uint8Array([header, ...length, ...body]);
}

export interface Relay {
  /** via berilmasa barcha ulangan brokerlarga yuboriladi. */
  send(data: unknown, via?: number): void;
  close(): void;
}

export function createRelay(
  subscribe: string,
  publish: string,
  onMessage: (data: unknown, via: number) => void,
  onReady?: () => void,
): Relay {
  const sockets: (WebSocket | undefined)[] = [];
  let closed = false;

  const connect = (index: number) => {
    if (closed) return;
    const ws = new WebSocket(BROKERS[index], 'mqtt');
    ws.binaryType = 'arraybuffer';
    sockets[index] = ws;
    let ping = 0;
    ws.onopen = () => {
      const id = `drift-${Math.random().toString(36).slice(2, 12)}`;
      // CONNECT: MQTT 3.1.1, toza sessiya, 30 s keepalive
      ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str(id)]));
      ping = window.setInterval(() => ws.send(new Uint8Array([0xc0, 0])), 20000);
    };
    ws.onmessage = (e) => {
      const bytes = new Uint8Array(e.data as ArrayBuffer);
      let i = 0;
      while (i < bytes.length) {
        const type = bytes[i] >> 4;
        let length = 0;
        let scale = 1;
        let digit: number;
        i++;
        do {
          digit = bytes[i++];
          length += (digit & 127) * scale;
          scale *= 128;
        } while (digit & 128);
        const end = i + length;
        if (type === 2) {
          ws.send(packet(0x82, [0, 1, ...str(subscribe), 0]));
          onReady?.();
        } else if (type === 3) {
          const start = i + 2 + ((bytes[i] << 8) | bytes[i + 1]);
          try {
            onMessage(JSON.parse(decoder.decode(bytes.subarray(start, end))), index);
          } catch {
            // buzuq xabar e'tiborsiz qoldiriladi
          }
        }
        i = end;
      }
    };
    ws.onclose = () => {
      clearInterval(ping);
      if (!closed) setTimeout(() => connect(index), 2000);
    };
  };

  BROKERS.forEach((_, i) => connect(i));

  return {
    send(data, via) {
      const message = packet(0x30, [...str(publish), ...encoder.encode(JSON.stringify(data))]);
      sockets.forEach((ws, i) => {
        if (ws?.readyState === WebSocket.OPEN && (via === undefined || via === i) && ws.bufferedAmount < 4096) ws.send(message);
      });
    },
    close() {
      closed = true;
      sockets.forEach((ws) => ws?.close());
    },
  };
}

export const relayTopic = (code: string, direction: 'up' | 'down') => `uzdrift/v1/${code}/${direction}`;
