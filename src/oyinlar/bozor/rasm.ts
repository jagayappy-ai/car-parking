/** Bozor jangi rasmlari: qahramonlar bo'g'imlardan, fonlar va narsalar to'g'ridan-to'g'ri piksellardan chiziladi. */
export type Pose = {
  /** tos: balandligi (oyoq uzunligiga nisbatan pasayish), oldga siljish */
  drop?: number;
  dx?: number;
  lean?: number;
  /** butun gavda burilishi (yiqilish) */
  rot?: number;
  head?: number;
  /** [yelka, tirsak], [son, tizza]; 0 — pastga, musbat — oldinga */
  aF: [number, number];
  aB: [number, number];
  lF: [number, number];
  lB: [number, number];
  hurt?: boolean;
};
export type Look = {
  size: number; // gavda kengligi
  tall: number;
  skin: string;
  hair: string;
  top: string;
  top2: string;
  legs: string;
  shoe: string;
  belt: string;
  robe: boolean; // uzun chopon
  hat: 'doppi' | 'braids' | 'cap' | 'bald' | 'fur';
  beard?: boolean;
  vest?: string;
  fur?: string;
};
export const W = 96, H = 84, FX = 44, FY = 80;
const INK = '#17100d';

export const LOOKS: Record<string, Look> = {
  palvon: { size: 8, tall: 1, skin: '#c98d5f', hair: '#2a1a14', top: '#2f6f73', top2: '#e3b45a', legs: '#e8dcc2', shoe: '#6b3a22', belt: '#c4472f', robe: true, hat: 'doppi', beard: true },
  nilufar: { size: 5.6, tall: 0.95, skin: '#dba277', hair: '#24150f', top: '#c8472f', top2: '#f0d9a8', legs: '#33456b', shoe: '#ece2cd', belt: '#e3b45a', robe: false, hat: 'braids', vest: '#e09a3a' },
  dushman: { size: 6.4, tall: 0.97, skin: '#b98258', hair: '#1f1613', top: '#6d5a48', top2: '#5a493a', legs: '#3b3f46', shoe: '#1f1b1a', belt: '#8d7a5b', robe: false, hat: 'cap', vest: '#4a5a45' },
  dushman2: { size: 8.4, tall: 1.05, skin: '#c08a62', hair: '#3a261c', top: '#8c8577', top2: '#77705f', legs: '#4b3328', shoe: '#211915', belt: '#2d241f', robe: false, hat: 'bald', beard: true, vest: '#5b2f2a' },
  bori: { size: 10.4, tall: 1.16, skin: '#b67f58', hair: '#6c6660', top: '#3f3a44', top2: '#57505e', legs: '#2b2730', shoe: '#120f10', belt: '#c9a24a', robe: true, hat: 'fur', beard: true, fur: '#a79f93' },
};

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const shade = (c: string, k: number) => '#' + hex(c).map((v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))).toString(16).padStart(2, '0')).join('');

class Grid {
  px: (string | null)[] = Array(W * H).fill(null);
  set(x: number, y: number, c: string) {
    if (x >= 0 && y >= 0 && x < W && y < H) this.px[y * W + x] = c;
  }
  get(x: number, y: number) {
    return x >= 0 && y >= 0 && x < W && y < H ? this.px[y * W + x] : null;
  }
  /** Ikki nuqta orasidagi hajmli bo'lak: chetida to'q chiziq, soyasi va yorug'i bor */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, color: string, paint?: (t: number, s: number, c: string) => string) {
    const R = Math.max(r0, r1) + 2;
    const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
    const lines: [number, number][] = [];
    const fill: [number, number, string][] = [];
    for (let y = Math.floor(Math.min(y0, y1) - R); y <= Math.max(y0, y1) + R; y++)
      for (let x = Math.floor(Math.min(x0, x1) - R); x <= Math.max(x0, x1) + R; x++) {
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L2));
        const px = x - x0 - dx * t, py = y - y0 - dy * t;
        const d = Math.hypot(px, py), r = r0 + (r1 - r0) * t;
        if (d <= r) {
          const s = (px * 0.75 - py * 0.65) / (r || 1);
          const c = s > 0.42 ? shade(color, 0.16) : s < -0.38 ? shade(color, -0.3) : color;
          fill.push([x, y, paint ? paint(t, s, c) : c]);
        } else if (d <= r + 1 && this.get(x, y)) lines.push([x, y]);
      }
    lines.forEach(([x, y]) => this.set(x, y, INK));
    fill.forEach(([x, y, c]) => this.set(x, y, c));
  }
  outline() {
    const src = [...this.px];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (src[y * W + x]) continue;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = (y + b) * W + x + a;
        if (x + a >= 0 && x + a < W && y + b >= 0 && y + b < H && src[i]) {
          this.px[y * W + x] = INK;
          break;
        }
      }
    }
  }
}

export function figure(look: Look, p: Pose): HTMLCanvasElement {
  const g = new Grid();
  const k = look.tall, leg = 12.5 * k, arm = 9.2 * k, tor = 19 * k, S = look.size;
  const hx = FX + (p.dx ?? 0), hy = FY - 2 - leg * 2 + (p.drop ?? 0);
  const rot = p.rot ?? 0, cr = Math.cos(rot), sr = Math.sin(rot);
  const T = (x: number, y: number): [number, number] => [hx + (x - hx) * cr - (y - hy) * sr, hy + (x - hx) * sr + (y - hy) * cr];
  const go = (x: number, y: number, a: number, l: number): [number, number] => [x + Math.sin(a) * l, y + Math.cos(a) * l];
  const lean = p.lean ?? 0;
  const nx = hx + Math.sin(lean) * tor, ny = hy - Math.cos(lean) * tor;
  const limb = (a: [number, number], b: [number, number], r0: number, r1: number, c: string, paint?: (t: number, s: number, c: string) => string) => g.limb(...T(...a), ...T(...b), r0, r1, c, paint);
  const lr = 2.5 + S * 0.22, ar = 1.9 + S * 0.16;
  const legs = (l: [number, number], back: boolean) => {
    const o: [number, number] = [hx + (back ? -1.2 : 1.4), hy];
    const kn = go(...o, l[0], leg), ft = go(...kn, l[0] + l[1], leg);
    const c = back ? shade(look.legs, -0.25) : look.legs;
    limb(o, kn, lr + 0.5, lr - 0.2, c);
    limb(kn, ft, lr - 0.2, lr - 0.9, c);
    const toe = l[0] + l[1] * 0.75;
    limb([ft[0] - 0.5, ft[1]], [ft[0] + Math.cos(toe) * 4.2, ft[1] - Math.sin(toe) * 4.2 + 0.6], 2.3, 1.9, back ? shade(look.shoe, -0.2) : look.shoe);
  };
  const arms = (a: [number, number], back: boolean) => {
    const o: [number, number] = [nx + (back ? -S * 0.35 : S * 0.1), ny + 3];
    const el = go(...o, a[0], arm), ha = go(...el, a[0] + a[1], arm);
    const cloth = back ? shade(look.top, -0.28) : look.top;
    const stripe = look.robe && !look.fur ? (t: number, _s: number, c: string) => (Math.floor(t * 5) % 2 ? c : shade(c, -0.12)) : undefined;
    limb(o, el, ar + 0.9, ar + 0.2, cloth, stripe);
    limb(el, [el[0] + (ha[0] - el[0]) * 0.65, el[1] + (ha[1] - el[1]) * 0.65], ar + 0.1, ar - 0.3, look.robe ? cloth : back ? shade(look.skin, -0.2) : look.skin);
    limb([el[0] + (ha[0] - el[0]) * 0.8, el[1] + (ha[1] - el[1]) * 0.8], ha, ar + 0.1, ar + 0.5, back ? shade(look.skin, -0.15) : look.skin);
  };
  arms(p.aB, true);
  legs(p.lB, true);
  legs(p.lF, false);
  // Chopon etagi
  if (look.robe) {
    const sway = (p.lF[0] + p.lB[0]) / 2;
    limb([hx, hy - 2], [hx + Math.sin(sway) * 9, hy + 9 * k], S * 0.82, S * 1.0, look.top, (_t, s, c) => (!look.fur && Math.abs(((s + 1) * 3.4) % 1.7) < 0.5 ? look.top2 : c));
  }
  // Gavda
  limb([hx, hy - 1], [nx, ny + S * 0.62], S * 0.78, S, look.top, (t, s, c) => {
    if (t < 0.13) return look.belt;
    if (look.vest && s < 0.25) return s < -0.4 ? shade(look.vest, -0.3) : look.vest;
    if (look.robe && !look.fur && Math.abs(((s + 1) * 3.4) % 1.7) < 0.5) return shade(look.top2, s < -0.3 ? -0.25 : 0);
    return c;
  });
  if (look.fur) limb([nx - S * 0.7, ny + 4], [nx + S * 0.7, ny + 4], 3.4, 3.4, look.fur, (t, s, c) => ((Math.floor(t * 9) + Math.floor(s * 2)) % 2 ? shade(c, -0.18) : c));
  // Bosh
  const ha = lean * 0.6 + (p.head ?? 0), hr = 5.1 + S * 0.09;
  const cx = nx + Math.sin(ha) * (hr + 1.5) + 1, cy = ny - Math.cos(ha) * (hr + 0.6);
  limb([nx + 0.5, ny + 3], [cx, cy + 3], 2.4, 2.4, shade(look.skin, -0.2));
  if (look.hat === 'braids') {
    limb([cx - 3, cy], [cx - 6 - Math.sin(rot) * 2, cy + 13], 2, 1.1, look.hair);
    limb([cx - 1.4, cy + 2], [cx - 3.4, cy + 15], 1.7, 0.9, look.hair);
  }
  limb([cx, cy - 0.8], [cx + 0.4, cy + 1.4], hr, hr - 0.7, look.skin);
  const at = (x: number, y: number, c: string) => {
    const q = T(cx + x, cy + y);
    g.set(Math.round(q[0]), Math.round(q[1]), c);
  };
  // Soch, peshona
  if (look.hat !== 'bald') for (let a = -6; a <= 6; a++) for (let b = -7; b <= 2; b++) if (Math.hypot(a, b + 0.8) <= hr + 0.3 && (b < -3.4 || a < -2.2 - (b > 0 ? 1 : 0))) at(a, b, a < -4 ? shade(look.hair, -0.2) : look.hair);
  const eye = p.hurt ? INK : '#fff4e2';
  at(2, -1, eye);
  at(3, -1, INK);
  at(3, -0.1, p.hurt ? shade(look.skin, -0.2) : INK);
  for (const x of [1.6, 2.6, 3.6]) at(x, -2.4, look.hair);
  at(hr + 0.7, 0.6, look.skin);
  at(hr + 0.7, 1.5, shade(look.skin, -0.2));
  if (look.beard) {
    for (let x = 1; x <= 5; x++) at(x, 2.6, look.hair);
    if (look.hat !== 'doppi') for (let x = -2; x <= 5; x++) for (let y = 3; y <= (look.fur ? 8 : 5); y++) if (Math.hypot(x - 1, (y - 2) * 0.8) < 4.2) at(x, y, (x + y) % 3 ? look.hair : shade(look.hair, 0.15));
  } else at(3, 3, shade(look.skin, -0.4)), at(4, 3, shade(look.skin, -0.4));
  if (look.hat === 'doppi') {
    for (let a = -6; a <= 6; a++) for (let b = -9; b <= -4; b++) if (Math.abs(a) <= 5.6 - (b < -8 ? 1.4 : 0)) at(a, b, b === -4 ? '#0e0b0c' : (a * a + b) % 5 === 0 ? '#f2ead8' : '#1c1a20');
  } else if (look.hat === 'cap') {
    for (let a = -6; a <= 8; a++) for (let b = -7; b <= -3; b++) if (a <= 5.6 || b === -3) if (Math.abs(a) <= 5.8 - (b < -6 ? 1.6 : 0) || (b === -3 && a > 0)) at(a, b, b === -3 ? '#2b2723' : '#4b433a');
  } else if (look.hat === 'braids') {
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= -4; b++) at(a, b, a % 3 ? look.vest! : '#c8472f');
  } else if (look.hat === 'fur') {
    for (let a = -8; a <= 8; a++) for (let b = -12; b <= -3; b++) if (Math.hypot(a / 8.2, (b + 6.5) / 5.4) <= 1) at(a, b, (a * 3 + b * 5) % 4 === 0 ? shade(look.fur!, -0.25) : b < -8 ? shade(look.fur!, 0.12) : look.fur!);
  }
  arms(p.aF, false);
  g.outline();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  g.px.forEach((v, i) => {
    if (!v) return;
    x.fillStyle = v;
    x.fillRect(i % W, (i / W) | 0, 1, 1);
  });
  return c;
}

const walk = (t: number, run = 0): Pose => {
  const s = Math.sin(t), c = Math.cos(t);
  return { drop: 1.2 - Math.abs(c) * 1.6 + run * 2, lean: 0.06 + run * 0.35, lF: [s * (0.55 + run * 0.3) + 0.05, -0.15 - Math.max(0, -c) * (0.8 + run * 0.5)], lB: [-s * (0.55 + run * 0.3) + 0.05, -0.15 - Math.max(0, c) * (0.8 + run * 0.5)], aF: [-s * 0.5 + 0.35, 1.3 + run * 0.3], aB: [s * 0.5 + 0.5, 1.35 + run * 0.3] };
};
const stand: Pick<Pose, 'lF' | 'lB'> = { lF: [0.34, -0.3], lB: [-0.3, -0.22] };
export const POSES: Record<string, Pose> = {
  idle0: { ...stand, drop: 1.4, lean: 0.06, aF: [0.45, 1.75], aB: [0.75, 1.55] },
  idle1: { ...stand, drop: 2.2, lean: 0.09, aF: [0.38, 1.85], aB: [0.7, 1.6] },
  ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`walk${i}`, walk((i / 6) * Math.PI * 2)])),
  ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`run${i}`, walk((i / 6) * Math.PI * 2, 1)])),
  jabw: { ...stand, drop: 2, lean: 0, dx: -1, aF: [-0.5, 2.1], aB: [0.8, 1.5] },
  jab: { lF: [0.5, -0.35], lB: [-0.5, -0.1], drop: 2.4, lean: 0.22, dx: 3, aF: [1.5, 0.08], aB: [0.2, 1.9] },
  crossw: { ...stand, drop: 2, lean: 0.02, aF: [0.7, 1.7], aB: [-0.7, 2.0] },
  cross: { lF: [0.55, -0.4], lB: [-0.6, -0.1], drop: 3, lean: 0.3, dx: 4, aF: [0.1, 1.9], aB: [1.55, 0.04] },
  upw: { lF: [0.6, -0.9], lB: [-0.1, -0.8], drop: 6, lean: 0.35, aF: [-0.3, 1.2], aB: [0.8, 1.5] },
  up: { lF: [0.3, -0.1], lB: [-0.35, -0.1], drop: 0, lean: -0.1, dx: 4, aF: [2.5, 0.35], aB: [-0.2, 1.4], head: -0.15 },
  kickw: { lF: [1.1, -1.7], lB: [-0.1, -0.15], drop: 1, lean: -0.12, aF: [0.2, 1.7], aB: [0.8, 1.5] },
  kick: { lF: [1.62, -0.05], lB: [-0.25, -0.12], drop: 1.6, lean: -0.42, dx: 2, aF: [-0.4, 0.9], aB: [0.9, 1.2] },
  jump: { lF: [0.9, -1.5], lB: [0.2, -1.4], lean: 0.1, aF: [1.0, 1.2], aB: [-0.6, 0.9] },
  jkick: { lF: [1.35, -0.05], lB: [0.7, -1.9], lean: -0.35, rot: 0.15, aF: [-0.9, 0.6], aB: [0.7, 1.3] },
  hold: { ...stand, drop: 2, lean: 0.12, aF: [1.35, 0.35], aB: [1.2, 0.5] },
  knee: { lF: [1.4, -1.9], lB: [-0.2, -0.1], drop: 0.5, lean: 0.05, aF: [1.1, 0.7], aB: [1.0, 0.8] },
  throw: { lF: [0.6, -0.8], lB: [-0.35, -0.5], drop: 5, lean: 0.5, aF: [2.2, 0.3], aB: [2.0, 0.4] },
  lift: { ...stand, drop: 1, lean: -0.1, aF: [2.8, 0.15], aB: [2.7, 0.2] },
  hurt: { lF: [0.4, -0.5], lB: [-0.35, -0.35], drop: 3, lean: -0.4, dx: -2, head: -0.35, aF: [0.5, 0.5], aB: [-0.3, 0.7], hurt: true },
  fall: { lF: [1.0, -0.6], lB: [0.6, -0.9], rot: -1.0, drop: 4, aF: [1.6, 0.4], aB: [2.2, 0.3], hurt: true },
  lie: { lF: [0.12, -0.25], lB: [-0.05, -0.1], rot: -1.52, drop: 21, aF: [-0.4, 0.2], aB: [0.4, 0.3], hurt: true },
  rise: { lF: [1.3, -1.9], lB: [-0.3, -1.6], drop: 11, lean: 0.55, aF: [0.5, 0.4], aB: [0.3, 0.5] },
  swingw: { ...stand, drop: 1.5, lean: -0.15, aF: [-2.4, -0.5], aB: [0.9, 1.3] },
  swing: { lF: [0.55, -0.4], lB: [-0.55, -0.1], drop: 3, lean: 0.35, dx: 3, aF: [1.45, 0.1], aB: [0.1, 1.2] },
};
/** Tayoq ushlangan qo'l uchi (qahramon kadrida) */
export const HAND: Record<string, [x: number, y: number, a: number]> = { swingw: [-9, -52, -2.2], swing: [22, -46, 0.1], idle0: [14, -40, -1.1], idle1: [14, -39, -1.1] };

export type Sheet = Record<string, HTMLCanvasElement>;
export const sheet = (look: Look): Sheet => Object.fromEntries(Object.entries(POSES).map(([k, p]) => [k, figure(look, p)]));

// ------------------------------------------------------------------ yozuv (5x7)
const FONT: Record<string, string> = {
  A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941', F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '417F41', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F',
  N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543',
  0: '3E5149453E', 1: '427F40', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E', '!': '5F', '.': '6060', ',': '5030', ':': '3636', '-': '08080808', '?': '0201510906', '‘': '0301', '/': '2010080402', ' ': '000000', '>': '7F3E1C08',
};
export function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, color = '#f2e6d2', align: 0 | 0.5 | 1 = 0, back: string | null = INK) {
  s = s.toUpperCase().replace(/[’'`]/g, '‘');
  const w = measure(s);
  x = Math.round(x - w * align);
  const put = (ox: number, oy: number, col: string) => {
    c.fillStyle = col;
    let px = x + ox;
    for (const ch of s) {
      const d = FONT[ch] ?? FONT['?'];
      for (let i = 0; i < d.length; i += 2) {
        const v = parseInt(d.slice(i, i + 2), 16);
        for (let b = 0; b < 7; b++) if (v & (1 << b)) c.fillRect(px + i / 2, y + b + oy, 1, 1);
      }
      px += d.length / 2 + 1;
    }
  };
  if (back) put(1, 1, back);
  put(0, 0, color);
}
export const measure = (s: string) => [...s.toUpperCase().replace(/[’'`]/g, '‘')].reduce((n, ch) => n + (FONT[ch] ?? FONT['?']).length / 2 + 1, -1);

// ------------------------------------------------------------------ fonlar
type C2 = CanvasRenderingContext2D;
const canvas = (w: number, h: number): [HTMLCanvasElement, C2] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
};
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) % 10000) / 10000;
const R = (c: C2, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** Ranglar pog'onali, orasi shaxmatcha */
function sky(c: C2, w: number, h: number, cols: string[]) {
  const n = cols.length - 1;
  for (let y = 0; y < h; y++) {
    const f = (y / h) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    R(c, 0, y, w, 1, t > 0.75 ? cols[i + 1] : cols[i]);
    if (t > 0.4 && t <= 0.75) for (let x = (y % 2) + (t < 0.55 && y % 4 < 2 ? 1 : 0); x < w; x += t < 0.55 ? 4 : 2) R(c, x, y, 1, 1, cols[i + 1]);
  }
}
const disc = (c: C2, x: number, y: number, r: number, col: string, ry = r) => {
  c.fillStyle = col;
  for (let j = -Math.ceil(ry); j <= ry; j++) {
    const w = Math.floor(r * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2)));
    c.fillRect(Math.round(x - w), Math.round(y + j), w * 2 + 1, 1);
  }
};
function skyline(c: C2, w: number, base: number, col: string, lit: string | null, seed: number) {
  const r = rng(seed);
  for (let x = -20; x < w; ) {
    const bw = 26 + r() * 40, h = 12 + r() * 22;
    R(c, x, base - h, bw, h + 30, col);
    const kind = r();
    if (kind < 0.35) disc(c, x + bw / 2, base - h, bw * 0.34, col, bw * 0.36);
    else if (kind < 0.55) {
      R(c, x + 6, base - h - 30, 7, 40, col);
      R(c, x + 4, base - h - 32, 11, 3, col);
      disc(c, x + 9.5, base - h - 34, 4, col);
    }
    if (lit) for (let i = 0; i < 3; i++) if (r() < 0.5) R(c, x + 5 + r() * (bw - 10), base - h + 5 + r() * (h - 6), 2, 3, lit);
    x += bw + r() * 6;
  }
}
const tent = (c: C2, x: number, y: number, w: number, a: string, b: string) => {
  for (let i = 0; i < w; i++) {
    const s = Math.floor(i / 8) % 2;
    const col = s ? a : b;
    R(c, x + i, y, 1, 13, col);
    R(c, x + i, y + 9, 1, 4, shade(col, -0.18));
    const sag = Math.round(Math.sin(((i % 8) / 8) * Math.PI) * 3);
    R(c, x + i, y + 13, 1, sag, shade(col, -0.28));
  }
  R(c, x, y - 1, w, 1, INK);
};
const lamp = (c: C2, x: number, y: number) => {
  c.globalAlpha = 0.13;
  disc(c, x, y, 26, '#ffc46a', 20);
  disc(c, x, y, 15, '#ffd68c', 12);
  c.globalAlpha = 1;
  R(c, x - 2, y - 3, 5, 6, '#ffe6a6');
  R(c, x - 3, y - 4, 7, 1, '#5a3a22');
  R(c, x - 1, y - 9, 1, 5, '#2a1a14');
};
function goods(c: C2, r: () => number, x: number, y: number, w: number) {
  const kind = Math.floor(r() * 5);
  if (kind === 0) for (let i = 4; i < w - 4; i += 9) disc(c, x + i, y - 3, 4.5, i % 2 ? '#e2b23d' : '#cf9a2c', 3.4), R(c, x + i - 2, y - 5, 3, 1, '#f2d574');
  else if (kind === 1) for (let i = 3; i < w - 3; i += 6) for (let j = 0; j < 2; j++) disc(c, x + i + j * 3, y - 2 - j * 4, 2.4, '#a92d2a'), R(c, x + i + j * 3 - 1, y - 4 - j * 4, 1, 1, '#e4705d');
  else if (kind === 2) for (let i = 2; i < w - 6; i += 8) R(c, x + i, y - 9, 6, 9, ['#8c3b2e', '#2f6470', '#c4903a', '#53683d'][(i / 2) % 4 | 0]), R(c, x + i, y - 7, 6, 1, '#efe0ba'), R(c, x + i, y - 3, 6, 1, '#efe0ba');
  else if (kind === 3) for (let i = 4; i < w - 4; i += 10) disc(c, x + i, y - 2, 4.6, '#d9a05b', 2.2), disc(c, x + i, y - 2, 2.2, '#b9793a', 1), disc(c, x + i + 3, y - 6, 4.6, '#dfaa66', 2.2), disc(c, x + i + 3, y - 6, 2.2, '#b9793a', 1);
  else for (let i = 3; i < w - 3; i += 11) R(c, x + i, y - 5, 8, 5, '#b99868'), disc(c, x + i + 4, y - 6, 4, ['#c8501f', '#dba528', '#6b7f35', '#7c2d23'][(i / 11) % 4 | 0], 3);
}
function ground(c: C2, w: number, y: number, a: string, b: string, tw: number, seed: number) {
  const r = rng(seed);
  R(c, 0, y, w, 180 - y, a);
  let h = 4;
  for (let j = y, k = 0; j < 180; j += h, h += 1.6, k++) {
    R(c, 0, j, w, 1, b);
    for (let x = (k % 2) * tw * 0.5; x < w; x += tw) R(c, x + (j - y) * 0.15, j, 1, h, b);
    for (let i = 0; i < w / 26; i++) R(c, r() * w, j + 1 + r() * (h - 2), 2 + r() * 5, 1, r() < 0.5 ? shade(a, 0.06) : shade(a, -0.1));
  }
  for (let i = 0; i < 8; i++) {
    c.globalAlpha = 0.05;
    R(c, 0, y, w, 8 - i, '#000000');
  }
  c.globalAlpha = 1;
}

export interface Backdrop {
  far: HTMLCanvasElement;
  near: HTMLCanvasElement;
  width: number;
  /** yo'lakning tepasi */
  top: number;
}
export function backdrop(kind: number, width: number): Backdrop {
  const [far, f] = canvas(320 + Math.ceil(width * 0.3), 110);
  const [near, c] = canvas(width, 180);
  const r = rng(77 + kind * 13);
  if (kind === 0) {
    sky(f, far.width, 110, ['#39324f', '#6d4456', '#b2604e', '#e39a57', '#f2c77c']);
    disc(f, 210, 74, 13, '#ffe3a0');
    skyline(f, far.width, 88, '#6b3f4b', null, 5);
    skyline(f, far.width, 100, '#4a2c3a', '#f0b35c', 9);
    ground(c, width, 104, '#8d6a50', '#6f5040', 26, 3);
    for (let x = 6, i = 0; x < width; i++) {
      const w = 84 + Math.floor(r() * 46);
      const cols = [['#c4472f', '#ecdcb6'], ['#2f6f73', '#ecdcb6'], ['#c98d2d', '#7c3427'], ['#4c6b3c', '#e6d3a5']][i % 4];
      R(c, x + 2, 48, w - 4, 58, '#38231e');
      R(c, x + 6, 62, w - 12, 20, '#4d3128');
      for (let k = 0; k < 2; k++) R(c, x + 6, 70 + k * 11, w - 12, 1, '#23140f'), goods(c, r, x + 8, 70 + k * 11, w - 18);
      R(c, x + 2, 88, w - 4, 16, '#7b4f33');
      R(c, x + 2, 88, w - 4, 2, '#a26f47');
      for (let k = 6; k < w - 4; k += 12) R(c, x + k, 91, 1, 13, '#5b3825');
      goods(c, r, x + 4, 88, w - 8);
      R(c, x, 46, 3, 60, '#5b3825');
      R(c, x + w - 3, 46, 3, 60, '#5b3825');
      tent(c, x - 4, 40, w + 8, cols[0], cols[1]);
      lamp(c, x + w * 0.5, 66);
      R(c, x, 104, w, 3, '#5a4234');
      x += w + 12 + Math.floor(r() * 26);
    }
  } else if (kind === 1) {
    R(f, 0, 0, far.width, 110, '#1c1513');
    R(c, 0, 0, width, 104, '#4a342a');
    for (let y = 0; y < 104; y += 6) for (let x = ((y / 6) % 2) * 7; x < width; x += 14) R(c, x, y, 13, 5, r() < 0.2 ? '#59402f' : r() < 0.3 ? '#3f2c24' : '#513a2e');
    ground(c, width, 104, '#5a4435', '#3f2f26', 40, 8);
    R(c, 0, 100, width, 4, '#2c1f19');
    for (let x = 10; x < width; ) {
      const t = r();
      if (t < 0.45) {
        const cols = 2 + Math.floor(r() * 3);
        for (let i = 0; i < cols; i++) for (let j = 0; j < 1 + Math.floor(r() * 3.4); j++) crate(c, x + i * 23, 82 - j * 21, 22, 21);
        x += cols * 23 + 12;
      } else if (t < 0.75) {
        const w = 90;
        for (const y of [44, 68, 92]) R(c, x, y, w, 3, '#7a5236'), R(c, x, y + 3, w, 1, '#1f1511'), goods(c, r, x + 3, y, w - 6);
        for (const k of [0, w - 3]) R(c, x + k, 30, 3, 74, '#5e3e29');
        x += w + 14;
      } else {
        for (let i = 0; i < 3; i++) disc(c, x + 10 + i * 17, 95, 10, '#b59a6c', 9), R(c, x + 6 + i * 17, 84, 8, 4, '#9a7f55'), R(c, x + 4 + i * 17, 93, 11, 1, '#8c7450');
        x += 62;
      }
    }
    for (let x = 70; x < width; x += 150) {
      R(c, x, 0, 1, 20, '#17100d');
      c.globalAlpha = 0.07;
      for (let i = 0; i < 5; i++) {
        c.fillStyle = '#ffd48a';
        c.beginPath();
        c.moveTo(x, 22);
        c.lineTo(x - 30 - i * 9, 176);
        c.lineTo(x + 30 + i * 9, 176);
        c.fill();
      }
      c.globalAlpha = 1;
      R(c, x - 7, 19, 15, 3, '#2d241f');
      R(c, x - 3, 22, 7, 3, '#fff0c0');
    }
  } else {
    sky(f, far.width, 110, ['#0e1424', '#141d33', '#1d2b45', '#2c4059']);
    for (let i = 0; i < 90; i++) R(f, r() * far.width, r() * 70, 1, 1, r() < 0.2 ? '#fff3cf' : '#8fa3bd');
    disc(f, 250, 26, 11, '#f3ead0');
    disc(f, 255, 23, 9.5, '#141d33');
    skyline(f, far.width, 96, '#0b1120', '#e8b04a', 21);
    ground(c, width, 104, '#3e4656', '#2b3342', 32, 6);
    // Peshtoqli darvozalar
    for (let x = 30; x < width; x += 210) {
      R(c, x, 22, 112, 84, '#28324a');
      R(c, x + 4, 26, 104, 80, '#34425f');
      for (let i = 0; i < 104; i += 8) R(c, x + 4 + i, 28, 6, 4, (i / 8) % 2 ? '#4f8a94' : '#c99a45');
      for (let j = 0; j < 9; j++) R(c, x + 8, 36 + j * 8, 5, 5, j % 2 ? '#4f8a94' : '#35506e'), R(c, x + 99, 36 + j * 8, 5, 5, j % 2 ? '#4f8a94' : '#35506e');
      disc(c, x + 56, 66, 30, '#0d1322', 28);
      R(c, x + 26, 66, 61, 40, '#0d1322');
      R(c, x + 40, 78, 33, 28, '#3b2b22');
      R(c, x + 56, 78, 1, 28, '#1a1210');
      for (const k of [-34, 126]) {
        R(c, x + k, 40, 22, 66, '#202a40');
        disc(c, x + k + 11, 40, 11, '#3d7480', 11);
        R(c, x + k + 8, 62, 6, 9, '#e8b04a');
      }
    }
    for (let x = 0; x < width; x += 80) {
      for (let i = 0; i <= 80; i += 2) R(c, x + i, 30 + Math.sin((i / 80) * Math.PI) * 12, 1, 1, '#11182a');
      for (let i = 10; i < 80; i += 20) lamp(c, x + i, 40 + Math.sin((i / 80) * Math.PI) * 12);
    }
  }
  return { far, near, width, top: 110 };
}
export function crate(c: C2, x: number, y: number, w: number, h: number) {
  R(c, x, y, w, h, INK);
  R(c, x + 1, y + 1, w - 2, h - 2, '#a5733f');
  for (let i = 1; i < 4; i++) R(c, x + 1, y + (h * i) / 4, w - 2, 1, '#6d4726');
  R(c, x + 1, y + 1, 3, h - 2, '#bd8a50');
  R(c, x + w - 4, y + 1, 3, h - 2, '#8a5c31');
  R(c, x + 1, y + 1, w - 2, 1, '#d6a768');
}
export function props(): Record<'quti' | 'kuza' | 'non' | 'tayoq' | 'soya', HTMLCanvasElement> {
  const [q, a] = canvas(24, 24);
  crate(a, 1, 2, 22, 21);
  const [k, b] = canvas(20, 26);
  disc(b, 10, 16, 8, INK, 9);
  disc(b, 10, 16, 7, '#b5673c', 8);
  disc(b, 12, 14, 3, '#d08a58', 4);
  R(b, 6, 2, 9, 7, INK);
  R(b, 7, 3, 7, 6, '#a3582f');
  for (let i = 4; i < 17; i += 3) R(b, i, 16, 2, 1, '#efd9a8');
  const [n, d] = canvas(18, 12);
  disc(d, 9, 6, 8, INK, 5.4);
  disc(d, 9, 6, 7, '#dfa45c', 4.4);
  disc(d, 9, 6, 3.4, '#b87a3c', 1.8);
  for (const [x, y] of [[8, 5], [10, 6], [9, 7]]) R(d, x, y, 1, 1, '#f7e5bd');
  const [t, e] = canvas(30, 5);
  R(e, 0, 0, 30, 5, INK);
  R(e, 1, 1, 28, 3, '#9a6a3c');
  R(e, 1, 1, 28, 1, '#c4935c');
  const [s, g] = canvas(30, 8);
  g.globalAlpha = 0.4;
  disc(g, 15, 4, 13, '#000000', 3);
  return { quti: q, kuza: k, non: n, tayoq: t, soya: s };
}
