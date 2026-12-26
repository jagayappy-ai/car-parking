import { QRCodeSVG } from 'qrcode.react';
import { useLink } from '../net';

/** Telefon ochadigan manzil: localhost bo'lsa tarmoq IP'siga almashtiriladi. */
function pultUrl(code: string, player: number) {
  const url = new URL('/pult', window.location.origin);
  if (__LAN_HOST__ && ['localhost', '127.0.0.1'].includes(url.hostname)) url.hostname = __LAN_HOST__;
  url.searchParams.set('code', code);
  if (player) url.searchParams.set('p', String(player + 1));
  return url;
}

/** size — QR tomoni, 14 px asosida (rem ga o'giriladi) */
export function PairCode({ player = 0, size = 200, hint = true }: { player?: number; size?: number; hint?: boolean }) {
  const code = useLink((s) => (player ? s.code2 : s.code));
  const ready = useLink((s) => (player ? s.ready2 : s.ready));
  const linked = useLink((s) => (player ? s.linked2 : s.linked));
  const url = pultUrl(code, player);
  return (
    <div className={`pair p${player + 1}`}>
      <div className="qr" style={{ width: `${size / 14}rem` }}>
        <QRCodeSVG value={url.toString()} size={size} marginSize={1} />
      </div>
      <div>
        <p className="muted">{player + 1}-o‘yinchi kodi</p>
        <p className="code">{code}</p>
        {hint && <p className="muted">QR kodni telefon kamerasi bilan oching yoki shu manzilga kirib kodni yozing:</p>}
        {hint && <p className="url">{url.host}/pult</p>}
        <p className={linked ? 'ok' : 'muted'}>{linked ? 'Ulandi' : ready ? 'Telefon kutilmoqda' : 'Serverga ulanmoqda'}</p>
      </div>
    </div>
  );
}
