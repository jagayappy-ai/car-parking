import { QRCodeSVG } from 'qrcode.react';
import { useLink } from '../net';

/** Telefon ochadigan manzil: localhost bo'lsa tarmoq IP'siga almashtiriladi. */
function pultUrl(code: string) {
  const url = new URL('/pult', window.location.origin);
  if (__LAN_HOST__ && ['localhost', '127.0.0.1'].includes(url.hostname)) url.hostname = __LAN_HOST__;
  url.searchParams.set('code', code);
  return url;
}

export function PairCode() {
  const { code, ready } = useLink();
  const url = pultUrl(code);
  return (
    <div className="pair">
      <div className="qr">
        <QRCodeSVG value={url.toString()} size={208} marginSize={2} />
      </div>
      <div>
        <p className="label">Ulanish kodi</p>
        <p className="code">{code}</p>
        <p className="muted">QR-kodni telefon kamerasi bilan oching yoki quyidagi manzilga kirib kodni yozing:</p>
        <p className="url">{url.host}/pult</p>
        <p className="muted">{ready ? 'Telefon kutilmoqda…' : 'Server bilan bog‘lanilmoqda…'}</p>
      </div>
    </div>
  );
}
