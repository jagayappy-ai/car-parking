/** Telefonni rul kabi burish burchagi (daraja, musbat = o'ngga). */

export async function requestTilt() {
  const api = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
  if (!api?.requestPermission) return true;
  try {
    return (await api.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

const rad = Math.PI / 180;

export function rollAngle(beta: number, gamma: number, screen: number) {
  // Qurilma o'qlarida "yuqori" vektori (tortishishga teskari)
  const x = -Math.sin(gamma * rad) * Math.cos(beta * rad);
  const y = Math.sin(beta * rad);
  const a = screen * rad;
  const up = x * Math.sin(a) + y * Math.cos(a);
  const right = x * Math.cos(a) - y * Math.sin(a);
  // Telefon deyarli yotiq bo'lsa atan2 shovqinli — u holda qiyalikni olamiz.
  return Math.hypot(up, right) > 0.3 ? Math.atan2(-right, up) / rad : Math.asin(Math.max(-1, Math.min(1, -right))) / rad;
}

export function listenTilt(onAngle: (deg: number) => void) {
  const handle = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const angle = window.screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0;
    onAngle(rollAngle(e.beta, e.gamma, angle));
  };
  window.addEventListener('deviceorientation', handle);
  return () => window.removeEventListener('deviceorientation', handle);
}
