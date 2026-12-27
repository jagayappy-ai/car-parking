/** Ikki o'yinchining boshqaruvi: telefon va klaviatura bitta holatga qo'shiladi. */
export const BTN = 5;

const KEYS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', b: ['KeyF', 'KeyG', 'KeyH', 'KeyR', 'KeyT'] },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', b: ['KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyO'] },
];

export class Pad {
  phone = { x: 0, y: 0, b: 0, n: -1, c: [] as number[] };
  keys = 0;
  kx = 0;
  ky = 0;
  private hits = 0;

  /** chapga -1, o'ngga 1 */
  get x() {
    return this.vec()[0];
  }
  /** yuqoriga -1, pastga 1 */
  get y() {
    return this.vec()[1];
  }
  private vec(): [number, number] {
    const [x, y] = this.kx || this.ky ? [this.kx, this.ky] : [this.phone.x, this.phone.y];
    const l = Math.hypot(x, y);
    return l > 1 ? [x / l, y / l] : [x, y];
  }
  down(i: number) {
    return !!((this.keys | this.phone.b) & (1 << i));
  }
  /** Oxirgi so'rovdan beri bosilganmi (bir marta true qaytadi) */
  hit(i: number) {
    const on = !!(this.hits & (1 << i));
    this.hits &= ~(1 << i);
    return on;
  }
  press(i: number) {
    this.hits |= 1 << i;
  }
  clear() {
    this.hits = 0;
  }
  fromPhone(m: { n: number; b: number; x: number; y: number; c: number[] }) {
    const p = this.phone;
    if (m.n <= p.n) return;
    // Bosishlar sanog'i bilan keladi: paket yo'qolsa ham bosish yo'qolmaydi
    if (p.n >= 0) m.c.forEach((v, i) => v !== (p.c[i] ?? 0) && this.press(i));
    this.phone = { n: m.n, b: m.b, x: m.x, y: m.y, c: m.c };
  }
  release() {
    this.phone = { x: 0, y: 0, b: 0, n: -1, c: [] };
  }
}

export const pads = [new Pad(), new Pad()];
/** Bir kishilik o'yinda ikkala klaviatura tomoni ham 1-o'yinchiniki */
export const padMode = { players: 1 as 1 | 2, active: false };

const held = new Set<string>();
function sync() {
  const state = KEYS.map((k) => ({
    x: +held.has(k.right) - +held.has(k.left),
    y: +held.has(k.down) - +held.has(k.up),
    b: k.b.reduce((m, c, i) => (held.has(c) ? m | (1 << i) : m), 0),
  }));
  const set = (p: Pad, s: { x: number; y: number; b: number }) => {
    for (let i = 0; i < BTN; i++) if (s.b & (1 << i) && !(p.keys & (1 << i))) p.press(i);
    p.keys = s.b;
    p.kx = s.x;
    p.ky = s.y;
  };
  if (padMode.players === 1) {
    set(pads[0], { x: state[0].x || state[1].x, y: state[0].y || state[1].y, b: state[0].b | state[1].b });
    set(pads[1], { x: 0, y: 0, b: 0 });
  } else state.forEach((s, i) => set(pads[i], s));
}
const used = new Set(KEYS.flatMap((k) => [k.up, k.down, k.left, k.right, ...k.b]));
window.addEventListener('keydown', (e) => {
  if (!padMode.active || !used.has(e.code) || e.ctrlKey || e.metaKey || (e.target as HTMLElement).tagName === 'INPUT') return;
  e.preventDefault();
  if (e.repeat) return;
  held.add(e.code);
  sync();
});
window.addEventListener('keyup', (e) => {
  if (held.delete(e.code)) sync();
});
window.addEventListener('blur', () => {
  held.clear();
  sync();
});
