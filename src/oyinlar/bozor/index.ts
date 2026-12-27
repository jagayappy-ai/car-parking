/** Bozor jangi: 1-2 kishilik piksel ko'cha jangi. Ichki o'lcham 320x180. */
import type { GameCtx, GameHandle } from '../../hub/games';
import type { Pad } from '../../hub/pads';
import type { Sound } from '../../hub/sound';
import { FX, FY, HAND, LOOKS, backdrop, measure, props, sheet, text, type Backdrop, type Sheet } from './rasm';

const VW = 320, VH = 180, TOP = 112, BOT = 174;
type State = 'free' | 'atk' | 'jump' | 'hurt' | 'fall' | 'lie' | 'rise' | 'hold' | 'held' | 'throw' | 'enter' | 'charge' | 'dizzy' | 'out';

interface Move {
  frames: [string, number][]; // kadr, tugash vaqti
  hit: number;
  range: number;
  dmg: number;
  push: number;
  knock?: boolean;
  sound: 'musht' | 'tepish' | 'tayoq';
}
const MOVES: Record<string, Move> = {
  m1: { frames: [['jabw', 0.05], ['jab', 0.2]], hit: 0.06, range: 27, dmg: 6, push: 40, sound: 'musht' },
  m2: { frames: [['crossw', 0.06], ['cross', 0.23]], hit: 0.07, range: 29, dmg: 7, push: 50, sound: 'musht' },
  m3: { frames: [['upw', 0.1], ['up', 0.36]], hit: 0.11, range: 27, dmg: 12, push: 95, knock: true, sound: 'musht' },
  k: { frames: [['kickw', 0.11], ['kick', 0.3], ['kickw', 0.38]], hit: 0.12, range: 33, dmg: 10, push: 120, sound: 'tepish' },
  t: { frames: [['swingw', 0.12], ['swing', 0.34]], hit: 0.14, range: 41, dmg: 16, push: 130, knock: true, sound: 'tayoq' },
  knee: { frames: [['knee', 0.18], ['hold', 0.26]], hit: 0.06, range: 20, dmg: 8, push: 0, sound: 'tepish' },
  e: { frames: [['crossw', 0.42], ['cross', 0.68]], hit: 0.44, range: 27, dmg: 6, push: 70, sound: 'musht' },
  e2: { frames: [['upw', 0.55], ['up', 0.85]], hit: 0.57, range: 29, dmg: 11, push: 120, knock: true, sound: 'musht' },
  b1: { frames: [['crossw', 0.45], ['cross', 0.75]], hit: 0.47, range: 36, dmg: 13, push: 140, knock: true, sound: 'musht' },
  b2: { frames: [['kickw', 0.4], ['kick', 0.7]], hit: 0.42, range: 40, dmg: 11, push: 150, sound: 'tepish' },
};
const KINDS = {
  palvon: { name: 'Palvon', hp: 110, speed: 66, power: 1.25, move: '' },
  nilufar: { name: 'Nilufar', hp: 90, speed: 90, power: 0.95, move: '' },
  dushman: { name: 'Bezori', hp: 34, speed: 44, power: 1, move: 'e' },
  dushman2: { name: 'Polvonnamo', hp: 66, speed: 34, power: 1, move: 'e2' },
  bori: { name: 'Bo‘ri aka', hp: 330, speed: 46, power: 1, move: 'b1' },
};
type Kind = keyof typeof KINDS;

class Fighter {
  hp: number;
  max: number;
  vx = 0;
  vy = 0;
  vz = 0;
  z = 0;
  face = 1;
  state: State = 'free';
  t = 0;
  anim = Math.random() * 5;
  moving = false;
  move: Move | null = null;
  done = new Set<object>();
  chain = 0;
  chainT = 0;
  queued = false;
  club = 0;
  safe = 0;
  flash = 0;
  holds: Fighter | null = null;
  knees = 0;
  jumpKick = false;
  // dushman aqli
  token = false;
  think = 0;
  gx = 0;
  gy = 0;
  slot: number;
  downT = 0;
  score = 0;
  called = false;
  hits = 0;
  hitsT = 0;
  constructor(public kind: Kind, public x: number, public y: number, slot = -1) {
    this.slot = slot;
    this.hp = this.max = KINDS[kind].hp;
  }
  get player() {
    return this.slot >= 0;
  }
  get boss() {
    return this.kind === 'bori';
  }
  set(s: State) {
    this.state = s;
    this.t = 0;
  }
  get busy() {
    return this.state !== 'free';
  }
}
interface Prop { kind: 'quti' | 'kuza'; x: number; y: number; gift: 'non' | 'tayoq' | '' }
interface Item { kind: 'non' | 'tayoq'; x: number; y: number; z: number; vz: number; t: number }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; c: string; s: number }
interface Pop { x: number; y: number; t: number; s: string; c: string }

interface Part { title: string; kind: number; width: number; waves: { at: number; list: Kind[] }[]; props: [Prop['kind'], number, number, Prop['gift']][] }
const PARTS: Part[] = [
  {
    title: 'Kechki rastalar', kind: 0, width: 1180,
    waves: [{ at: 60, list: ['dushman', 'dushman'] }, { at: 380, list: ['dushman', 'dushman', 'dushman', 'dushman'] }, { at: 860, list: ['dushman2', 'dushman', 'dushman', 'dushman', 'dushman2'] }],
    props: [['quti', 250, 122, 'non'], ['kuza', 300, 160, ''], ['quti', 520, 124, 'tayoq'], ['kuza', 690, 126, 'non'], ['quti', 780, 162, ''], ['quti', 1040, 124, 'non'], ['kuza', 1100, 166, 'tayoq']],
  },
  {
    title: 'Ombor yo‘lagi', kind: 1, width: 1080,
    waves: [{ at: 90, list: ['dushman', 'dushman2', 'dushman'] }, { at: 420, list: ['dushman2', 'dushman2', 'dushman', 'dushman'] }, { at: 760, list: ['dushman', 'dushman', 'dushman2', 'dushman2', 'dushman', 'dushman'] }],
    props: [['quti', 180, 122, 'tayoq'], ['quti', 205, 122, ''], ['quti', 360, 166, 'non'], ['kuza', 480, 124, ''], ['quti', 640, 122, 'non'], ['quti', 664, 122, 'tayoq'], ['kuza', 900, 164, 'non'], ['quti', 960, 122, 'non']],
  },
  {
    title: 'Tungi maydon', kind: 2, width: 900,
    waves: [{ at: 110, list: ['dushman', 'dushman', 'dushman2', 'dushman'] }, { at: 580, list: ['bori'] }],
    props: [['kuza', 330, 124, 'non'], ['quti', 420, 164, 'tayoq'], ['quti', 640, 122, 'non'], ['kuza', 860, 124, 'non'], ['kuza', 700, 168, 'tayoq']],
  },
];
const INTRO = ['Kuz. Bo‘ri aka to‘dasi bozor', 'omboridagi butun hosilni olib ketdi.', 'Palvon va Nilufar uni qaytaradi.'];
const OUTRO = ['Hosil bozorga qaytdi.', 'Bo‘ri aka ertalab rastalarni supurdi.', 'Rahmat, do‘stlar!'];

/** Doira usuli, dutorsimon bas va kuy */
function music(s: Sound, mode: () => 'menu' | 'jang' | 'boshliq') {
  const D = 146.8;
  const scale = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16];
  const hz = (d: number, o = 1) => D * o * 2 ** (scale[Math.max(0, Math.min(9, d))] / 12);
  const kuy = [4, -1, 5, 4, 3, -1, 2, 3, 4, -1, 6, 5, 4, 3, 2, -1, 2, -1, 3, 4, 5, -1, 4, 3, 2, 1, 2, -1, 0, -1, -1, -1];
  const kuy2 = [7, -1, 7, 8, 7, 5, 4, -1, 5, -1, 6, 5, 4, -1, 3, -1, 4, 5, 6, 7, 8, -1, 7, 5, 4, -1, 3, 1, 0, -1, -1, -1];
  return s.loop(
    () => (mode() === 'boshliq' ? 0.105 : mode() === 'jang' ? 0.115 : 0.15),
    (i, at) => {
      const m = mode(), b = i % 8, out = s.music;
      const dum = b === 0 || b === 3 || (b === 6 && m !== 'menu');
      if (dum) s.tone({ f: 118, to: 58, len: 0.22, gain: 0.55, at }, out), s.burst({ f: 240, len: 0.05, gain: 0.2, at }, out);
      else if (b === 2 || b === 5 || b === 7) s.burst({ f: 2600, q: 2.5, len: 0.06, gain: b === 5 ? 0.3 : 0.17, at }, out), s.tone({ f: 420, to: 300, len: 0.05, gain: 0.12, at }, out);
      else if (m !== 'menu') s.burst({ f: 5200, q: 1, len: 0.03, gain: 0.07, at }, out);
      const bar = Math.floor(i / 32) % 4;
      if (b === 0 || b === 3 || b === 6) s.tone({ f: hz([0, 0, 3, 1][Math.floor(i / 8) % 4], 0.5), type: 'triangle', len: 0.2, gain: 0.26, at }, out);
      const n = (bar === 2 ? kuy2 : kuy)[i % 32];
      if (n >= 0 && (m !== 'menu' || bar % 2 === 0)) {
        const f = hz(n, m === 'boshliq' ? 1 : 2);
        s.tone({ f, type: 'sawtooth', len: 0.16, gain: 0.07, at, attack: 0.004 }, out);
        s.tone({ f: f * 1.004, type: 'square', len: 0.12, gain: 0.035, at }, out);
        if (m === 'boshliq') s.tone({ f: f * 1.5, type: 'square', len: 0.1, gain: 0.02, at }, out);
      }
    },
  );
}

export default function create(ctx: GameCtx): GameHandle {
  const { sound: S, pads, players: count, root } = ctx;
  const cv = document.createElement('canvas');
  cv.width = VW;
  cv.height = VH;
  cv.style.cssText = 'image-rendering:pixelated;position:absolute;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%)';
  root.append(cv);
  root.style.background = '#0d0a09';
  const g = cv.getContext('2d')!;
  const fit = () => {
    const d = devicePixelRatio || 1;
    const k = Math.max(1, Math.floor(Math.min((root.clientWidth * d) / VW, (root.clientHeight * d) / VH))) / d;
    cv.style.width = `${VW * k}px`;
    cv.style.height = `${VH * k}px`;
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(root);

  const sheets = Object.fromEntries((Object.keys(LOOKS) as Kind[]).map((k) => [k, sheet(LOOKS[k])])) as Record<Kind, Sheet>;
  const P = props();
  const white = new Map<HTMLCanvasElement, HTMLCanvasElement>();
  const flashOf = (c: HTMLCanvasElement) => {
    let w = white.get(c);
    if (!w) {
      w = document.createElement('canvas');
      w.width = c.width;
      w.height = c.height;
      const x = w.getContext('2d')!;
      x.drawImage(c, 0, 0);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = '#fff1d6';
      x.fillRect(0, 0, c.width, c.height);
      white.set(c, w);
    }
    return w;
  };

  let mode: 'tanlash' | 'hikoya' | 'jang' | 'otish' | 'yutqazdi' | 'oxir' = 'tanlash';
  let clock = 0;
  const opt = (() => {
    try {
      return JSON.parse(localStorage.getItem('bozor-sozlama') ?? '{}') as Record<string, number>;
    } catch {
      return {};
    }
  })();
  const pick: Kind[] = opt.q0 ? ['nilufar', 'palvon'] : ['palvon', 'nilufar'];
  const skill = opt.skill ?? 1;
  const keepPick = () => localStorage.setItem('bozor-sozlama', JSON.stringify({ ...opt, q0: +(pick[0] === 'nilufar'), q1: +(pick[0] === 'palvon') }));
  let part = 0;
  let scene: Backdrop = backdrop(0, 640);
  let heroes: Fighter[] = [];
  let foes: Fighter[] = [];
  let stuff: Prop[] = [];
  let items: Item[] = [];
  let bits: Bit[] = [];
  let pops: Pop[] = [];
  let cam = 0;
  let wave = 0;
  let locked = false;
  let queue: Kind[] = [];
  let spawnT = 0;
  let lives = 3;
  let time = 200;
  let total = 0;
  let freeze = 0;
  let quake = 0;
  let goT = 0;
  let partT = 0;
  let director = 0;
  let paused = false;

  S.unlock();
  const stopMusic = music(S, () => (mode !== 'jang' ? 'menu' : foes.some((f) => f.boss && f.state !== 'out') ? 'boshliq' : 'jang'));
  const sfx = {
    musht: () => (S.burst({ f: 900, to: 260, len: 0.09, gain: 0.7, q: 0.8 }), S.tone({ f: 190, to: 70, len: 0.11, gain: 0.5 })),
    tepish: () => (S.burst({ f: 520, to: 160, len: 0.13, gain: 0.8, q: 0.7 }), S.tone({ f: 140, to: 48, len: 0.17, gain: 0.65 })),
    tayoq: () => (S.burst({ f: 1700, to: 500, len: 0.08, gain: 0.6, q: 1.5 }), S.tone({ f: 310, to: 120, len: 0.1, gain: 0.45, type: 'triangle' })),
    havo: () => S.burst({ f: 700, to: 1700, len: 0.09, gain: 0.1, q: 1.2 }),
    quti: () => { for (let i = 0; i < 4; i++) S.burst({ f: 900 - i * 160, len: 0.09 + i * 0.03, gain: 0.45, q: 2, at: S.now + i * 0.025 }); S.tone({ f: 170, to: 60, len: 0.15, gain: 0.4 }); },
    kuza: () => { for (let i = 0; i < 6; i++) S.tone({ f: 1500 + Math.random() * 1800, len: 0.09, gain: 0.09, at: S.now + i * 0.018, type: 'triangle' }); S.burst({ f: 3500, len: 0.12, gain: 0.3 }); },
    yiqilish: () => (S.tone({ f: 95, to: 38, len: 0.25, gain: 0.7 }), S.burst({ f: 220, len: 0.16, gain: 0.45, type: 'lowpass' })),
    olish: () => [523, 659, 784].forEach((f, i) => S.tone({ f, len: 0.12, gain: 0.16, at: S.now + i * 0.06, type: 'square' })),
    yuring: () => [392, 523].forEach((f, i) => S.tone({ f, len: 0.13, gain: 0.14, at: S.now + i * 0.12, type: 'square' })),
    sakrash: () => S.tone({ f: 210, to: 420, len: 0.12, gain: 0.12, type: 'square' }),
  };

  const all = () => [...heroes, ...foes];
  const standing = (f: Fighter) => f.hp > 0 && f.state !== 'lie' && f.state !== 'fall' && f.state !== 'rise' && f.state !== 'out' && f.state !== 'held' && f.state !== 'enter';
  const pop = (x: number, y: number, s: string, c = '#f7d98c') => pops.push({ x, y, s, c, t: 0 });
  const spark = (x: number, y: number, z: number, n: number, cols: string[], power = 1) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (30 + Math.random() * 90) * power;
      bits.push({ x, y, z, vx: Math.cos(a) * v, vy: (Math.random() - 0.5) * 20, vz: Math.sin(a) * v + 40, t: 0.18 + Math.random() * 0.3 * power, c: cols[i % cols.length], s: Math.random() < 0.4 ? 2 : 1 });
    }
  };

  function load(n: number) {
    part = n;
    const p = PARTS[n];
    scene = backdrop(p.kind, p.width);
    foes = [];
    items = [];
    bits = [];
    pops = [];
    queue = [];
    stuff = p.props.map(([kind, x, y, gift]) => ({ kind, x, y, gift }));
    cam = 0;
    wave = 0;
    locked = false;
    partT = 2.6;
    time = 200;
    goT = 0;
    heroes.forEach((h, i) => {
      h.x = 40 + i * 6;
      h.y = 132 + i * 20;
      h.z = h.vx = h.vy = h.vz = 0;
      h.face = 1;
      h.holds = null;
      h.club = 0;
      h.safe = 1;
      if (h.hp <= 0) h.hp = h.max * 0.6;
      h.set('free');
    });
  }
  function begin() {
    heroes = Array.from({ length: count }, (_, i) => new Fighter(pick[i], 40, 140, i));
    lives = 3;
    total = 0;
    load(0);
    mode = 'jang';
    ctx.panel(null);
  }

  function hurt(v: Fighter, by: Fighter, dmg: number, push: number, knock: boolean, dir: number) {
    if (v.safe > 0 || v.state === 'fall' || v.state === 'lie' || v.state === 'rise' || v.state === 'out') return false;
    dmg = Math.round(v.player ? dmg * [0.65, 1, 1.35][skill] : dmg);
    v.hp = Math.max(0, v.hp - dmg);
    v.flash = 0.07;
    freeze = 0.06;
    quake = Math.max(quake, knock ? 0.2 : 0.09);
    spark(v.x - dir * 6, v.y, v.z + 40, knock ? 12 : 7, ['#fff1d6', '#f7c65a', '#e8793a'], knock ? 1.2 : 0.9);
    v.holds?.set('free');
    v.holds = null;
    if (v.club && knock) items.push({ kind: 'tayoq', x: v.x, y: v.y, z: 30, vz: 60, t: 0 }), (v.club = 0);
    if (by.player) {
      by.score += dmg * 10;
      total += dmg * 10;
      by.hits++;
      by.hitsT = 1.6;
      if (by.hits > 1) pop(v.x, v.y - v.z - 66, `x${by.hits}`);
      ctx.buzz(by.slot, [18]);
    }
    if (v.player) ctx.buzz(v.slot, knock ? [70, 30, 50] : [45]);
    // Boshliq har zarbada to'xtab qolmaydi
    if (v.boss && v.hp > 0 && !(knock && v.state === 'dizzy') && v.state !== 'dizzy') {
      if (v.state === 'free') v.vx = dir * push * 0.25;
      return true;
    }
    v.face = -dir;
    v.move = null;
    if (knock || v.hp <= 0 || v.z > 2) {
      v.set('fall');
      v.vx = dir * (push + 25);
      v.vz = 120;
      if (v.hp <= 0) {
        S.tone({ f: 300, to: 90, len: 0.4, gain: 0.2, type: 'sawtooth' });
        if (by.player && !v.player) {
          const pts = v.boss ? 5000 : v.kind === 'dushman2' ? 500 : 200;
          by.score += pts;
          total += pts;
          pop(v.x, v.y - 70, String(pts));
        }
      }
    } else {
      v.set('hurt');
      v.vx = dir * push;
    }
    return true;
  }
  function strike(f: Fighter, m: Move) {
    let landed = false;
    const power = KINDS[f.kind].power * (f.player ? 1 : count === 2 ? 1.1 : 0.95);
    const reach = m.range + (f.boss ? 4 : 0);
    for (const v of f.player ? foes : heroes) {
      if (f.done.has(v)) continue;
      const dx = (v.x - f.x) * f.face;
      if (dx < -6 || dx > reach || Math.abs(v.y - f.y) > 10 || Math.abs(v.z - f.z) > 34) continue;
      if (hurt(v, f, m.dmg * power, m.push, !!m.knock, f.face)) landed = true;
      f.done.add(v);
    }
    if (f.player)
      for (const p of stuff) {
        const dx = (p.x - f.x) * f.face;
        if (dx < -8 || dx > reach + 6 || Math.abs(p.y - f.y) > 14) continue;
        smash(p, f);
        landed = true;
      }
    if (landed) sfx[m.sound]();
    if (landed && f.club && m === MOVES.t && --f.club === 0) spark(f.x + f.face * 20, f.y, 44, 8, ['#9a6a3c', '#c4935c']);
  }
  function smash(p: Prop, by?: Fighter) {
    stuff = stuff.filter((q) => q !== p);
    freeze = Math.max(freeze, 0.04);
    quake = Math.max(quake, 0.1);
    (p.kind === 'quti' ? sfx.quti : sfx.kuza)();
    spark(p.x, p.y, 12, 16, p.kind === 'quti' ? ['#a5733f', '#d6a768', '#6d4726'] : ['#b5673c', '#d08a58', '#7b4022'], 1.3);
    if (p.gift) items.push({ kind: p.gift, x: p.x, y: p.y + 1, z: 10, vz: 90, t: 0 });
    if (by) total += 50;
  }
  const attack = (f: Fighter, m: Move) => {
    f.move = m;
    f.done.clear();
    f.set('atk');
    f.vx *= 0.2;
    f.vy = 0;
    sfx.havo();
  };

  function hero(f: Fighter, pad: Pad, dt: number) {
    const K = KINDS[f.kind];
    f.chainT -= dt;
    f.hitsT -= dt;
    if (f.hitsT < 0) f.hits = 0;
    const A = pad.hit(0), B = pad.hit(1), C = pad.hit(2), D = pad.hit(3);
    if (f.state === 'lie') {
      if (f.hp > 0) return void (f.t > 0.5 && f.set('rise'));
      f.downT += dt;
      const mate = heroes.find((h) => h !== f && h.hp > 0);
      if (f.downT > (mate ? 9 : 1.6)) {
        if (lives > 0) {
          lives--;
          f.hp = f.max;
          f.downT = 0;
          f.safe = 2.2;
          f.set('rise');
          pop(f.x, f.y - 40, 'Turdi!');
        } else if (!mate) mode = 'yutqazdi', (clock = 0), offer();
      }
      return;
    }
    if (f.state === 'free' || f.state === 'hold') {
      const slow = f.state === 'hold' ? 0.35 : 1;
      f.vx = pad.x * K.speed * slow;
      f.vy = pad.y * K.speed * 0.62 * slow;
      f.moving = Math.hypot(pad.x, pad.y) > 0.15;
      if (f.state === 'free' && Math.abs(pad.x) > 0.2) f.face = Math.sign(pad.x);
    }
    const near = foes.find((e) => e !== f.holds && !e.boss && standing(e) && e.z < 3 && (e.x - f.x) * f.face > -4 && (e.x - f.x) * f.face < 25 && Math.abs(e.y - f.y) < 10);
    const fallen = heroes.find((h) => h !== f && h.hp <= 0 && h.state === 'lie' && Math.hypot(h.x - f.x, h.y - f.y) < 26);
    const stick = items.find((i) => i.kind === 'tayoq' && Math.hypot(i.x - f.x, i.y - f.y) < 17 && i.z < 4);
    ctx.labels(f.slot, [f.club ? 'Tayoq' : 'Musht', 'Tepish', 'Sakrash', f.holds ? 'Otish' : fallen ? 'Turg‘azish' : stick && !f.club ? 'Olish' : 'Ushlash']);
    if (f.state === 'free') {
      if (D && fallen) {
        fallen.hp = Math.round(fallen.max * 0.5);
        fallen.downT = 0;
        fallen.safe = 1.6;
        fallen.set('rise');
        f.set('rise');
        sfx.olish();
        pop(fallen.x, fallen.y - 40, 'Tur, do‘stim!');
      } else if (D && stick && !f.club) {
        items = items.filter((i) => i !== stick);
        f.club = 7;
        sfx.olish();
      } else if (D && near) {
        f.holds = near;
        f.knees = 0;
        near.set('held');
        near.move = null;
        near.token = false;
        f.set('hold');
      } else if (C) {
        f.set('jump');
        f.vz = 215;
        f.jumpKick = false;
        f.done.clear();
        sfx.sakrash();
      } else if (B) attack(f, MOVES.k);
      else if (A) {
        if (f.club) attack(f, MOVES.t);
        else {
          f.chain = f.chainT > 0 ? (f.chain + 1) % 3 : 0;
          f.chainT = 0.6;
          attack(f, [MOVES.m1, MOVES.m2, MOVES.m3][f.chain]);
        }
      } else if (D) attack(f, MOVES.m1);
    } else if (f.state === 'atk') {
      if (A && f.move !== MOVES.k) f.queued = true;
    } else if (f.state === 'jump') {
      f.vx += (pad.x * K.speed * 1.15 - f.vx) * Math.min(1, dt * 5);
      if ((A || B) && !f.jumpKick) {
        f.jumpKick = true;
        if (Math.abs(f.vx) > 10) f.face = Math.sign(f.vx);
        // Nilufar uchib tepadi
        f.vx = f.face * (f.kind === 'nilufar' ? 170 : 110);
        if (f.kind === 'nilufar') f.vz = Math.max(f.vz, 60);
        sfx.havo();
      }
    } else if (f.state === 'hold' && f.holds) {
      const e = f.holds;
      if (e.state !== 'held' || f.t > 3.2) {
        if (e.state === 'held') e.set('free');
        f.holds = null;
        f.set('free');
      } else if (D || C) {
        f.set('throw');
        if (Math.abs(pad.x) > 0.3) f.face = Math.sign(pad.x);
        sfx.havo();
      } else if ((A || B) && f.knees < 3) {
        f.knees++;
        f.t = 0;
        e.hp = Math.max(1, e.hp - MOVES.knee.dmg * K.power);
        e.flash = 0.07;
        freeze = 0.06;
        quake = Math.max(quake, 0.08);
        f.move = MOVES.knee;
        spark(e.x, e.y, 34, 6, ['#fff1d6', '#f7c65a']);
        sfx.tepish();
        total += 80;
      }
    }
  }

  function foe(e: Fighter, dt: number) {
    const K = KINDS[e.kind];
    const target = heroes.filter((h) => h.hp > 0).sort((a, b) => Math.abs(a.x - e.x) + Math.abs(a.y - e.y) - Math.abs(b.x - e.x) - Math.abs(b.y - e.y))[0];
    if (e.state === 'lie') {
      if (e.hp <= 0) return void (e.t > 1.1 && e.set('out'));
      return void (e.t > 0.8 && e.set('rise'));
    }
    if (e.boss && e.hp < e.max / 2 && !e.called) {
      e.called = true;
      queue.push('dushman', 'dushman2');
      pop(e.x, e.y - 90, 'Yigitlar!', '#ffb08a');
      S.tone({ f: 220, to: 160, len: 0.5, gain: 0.3, type: 'sawtooth', vib: [7, 20] });
    }
    if (e.state !== 'free') return;
    e.moving = false;
    e.vx *= 0.8;
    e.vy *= 0.8;
    if (!target) return;
    const dx = target.x - e.x, dy = target.y - e.y, ax = Math.abs(dx);
    e.face = Math.sign(dx) || e.face;
    e.think -= dt;
    const m = MOVES[K.move];
    if (e.boss) {
      if (e.think < 0 && ax > 90 && Math.abs(dy) < 40) {
        // Yugurib urish: avval egiladi
        e.set('charge');
        e.think = e.hp < e.max / 2 ? 2.4 : 3.6;
        S.tone({ f: 90, to: 180, len: 0.6, gain: 0.3, type: 'sawtooth' });
        return;
      }
      if (ax < 34 && Math.abs(dy) < 9 && e.think < 2.6 && target.z < 20) {
        e.think = Math.max(e.think, 0.4) + 0.5;
        return attack(e, Math.random() < 0.5 ? MOVES.b1 : MOVES.b2);
      }
    } else if (e.token && ax < m.range - 4 && Math.abs(dy) < 8 && target.z < 20 && standing(target)) {
      e.token = false;
      director = 0.5;
      return attack(e, m);
    }
    if (e.token || e.boss) {
      e.gx = target.x - Math.sign(dx) * (m.range - 8);
      e.gy = target.y;
    } else if (e.think <= 0) {
      // Navbat kutayotganlar atrofda aylanadi
      e.think = 0.7 + Math.random() * 1.2;
      const side = Math.random() < 0.7 ? -Math.sign(dx) : Math.sign(dx);
      e.gx = target.x + side * (56 + Math.random() * 46);
      e.gy = TOP + 4 + Math.random() * (BOT - TOP - 8);
    }
    const mx = e.gx - e.x, my = e.gy - e.y, d = Math.hypot(mx, my * 1.4);
    if (d > 4) {
      const v = K.speed * (e.token || e.boss ? 1 : 0.7);
      e.vx = (mx / d) * v;
      e.vy = (my / d) * v * 0.8;
      e.moving = true;
    }
  }

  function step(f: Fighter, dt: number) {
    f.t += dt;
    f.anim += dt * (f.moving ? 1.25 * (KINDS[f.kind].speed / 60) : 1);
    f.safe = Math.max(0, f.safe - dt);
    f.flash = Math.max(0, f.flash - dt);
    const left = cam + 10, right = cam + VW - 10;
    switch (f.state) {
      case 'atk': {
        const m = f.move!;
        if (f.t >= m.hit && f.t < m.hit + 0.09) strike(f, m);
        if (f.t > m.frames[m.frames.length - 1][1]) {
          f.set('free');
          if (f.player && f.queued) pads[f.slot].press(0);
          f.queued = false;
        }
        f.vx *= 0.86;
        f.vy = 0;
        break;
      }
      case 'jump':
      case 'fall':
        f.z += f.vz * dt;
        f.vz -= 560 * dt;
        if (f.state === 'jump' && f.jumpKick) strike(f, { ...MOVES.k, dmg: f.kind === 'nilufar' ? 15 : 12, knock: true, push: 110, range: 26 });
        if (f.state === 'fall' && f.vx && Math.abs(f.vx) > 100 && !f.player)
          for (const o of foes) if (o !== f && standing(o) && !o.boss && Math.hypot(o.x - f.x, o.y - f.y) < 16) hurt(o, heroes[0], 8, 80, true, Math.sign(f.vx));
        if (f.z <= 0) {
          f.z = 0;
          if (f.state === 'jump') f.set('free');
          else if (f.vz < -90) {
            f.vz = -f.vz * 0.32;
            f.vx *= 0.5;
            f.z = 0.1;
            sfx.yiqilish();
            quake = Math.max(quake, f.boss ? 0.3 : 0.08);
            for (let i = 0; i < 6; i++) bits.push({ x: f.x + (i - 3) * 5, y: f.y, z: 1, vx: (i - 3) * 14, vy: 0, vz: 20, t: 0.35, c: '#c9b79a', s: 2 });
            // Otilgan dushman narsalarni ham sindiradi
            stuff.filter((p) => Math.hypot(p.x - f.x, p.y - f.y) < 20).forEach((p) => smash(p));
          } else {
            f.vx = f.vy = f.vz = 0;
            f.downT = 0;
            f.set('lie');
          }
        }
        break;
      case 'hurt':
        f.vx *= 0.88;
        f.vy = 0;
        if (f.t > 0.3) f.set('free');
        break;
      case 'rise':
        f.vx = f.vy = 0;
        if (f.t > 0.35) f.set('free'), (f.safe = Math.max(f.safe, f.player ? 0.8 : 0.3));
        break;
      case 'hold': {
        const e = f.holds;
        if (e) {
          e.x = f.x + f.face * 17;
          e.y = f.y - 0.5;
          e.face = -f.face;
        }
        if (f.t > 0.24) f.move = null;
        break;
      }
      case 'throw': {
        f.vx = f.vy = 0;
        const e = f.holds;
        if (e && f.t < 0.2) {
          e.x = f.x + f.face * (12 - f.t * 90);
          e.z = Math.min(34, f.t * 220);
        } else if (e) {
          f.holds = null;
          e.safe = 0;
          e.z = 34;
          hurt(e, f, (f.kind === 'palvon' ? 20 : 14) * 1, f.kind === 'palvon' ? 215 : 150, true, f.face);
          sfx.tepish();
        }
        if (f.t > 0.5) f.set('free');
        break;
      }
      case 'enter':
        f.moving = true;
        if (f.t > 1.6 || (Math.abs(f.gx - f.x) < 3 && Math.abs(f.gy - f.y) < 3)) f.set('free');
        break;
      case 'charge':
        if (f.t < 0.65) f.vx = 0;
        else {
          f.vx = f.face * 215;
          f.moving = true;
          f.anim += dt;
          for (const h of heroes) if (Math.abs(h.x - f.x) < 20 && Math.abs(h.y - f.y) < 11 && h.z < 26 && hurt(h, f, 17, 190, true, f.face)) sfx.tepish();
          stuff.filter((p) => Math.abs(p.x - f.x) < 16 && Math.abs(p.y - f.y) < 10).forEach((p) => smash(p));
          if (f.x <= left + 4 || f.x >= right - 4) {
            f.set('dizzy');
            f.vx = -f.face * 60;
            quake = 0.35;
            sfx.yiqilish();
          } else if (f.t > 2.2) f.set('free');
        }
        break;
      case 'dizzy':
        f.vx *= 0.9;
        if (f.t > 1.5) f.set('free');
        break;
    }
    if (f.state === 'held') return;
    f.x += f.vx * dt;
    f.y = Math.max(TOP, Math.min(BOT, f.y + f.vy * dt));
    if (f.player || (f.state !== 'enter' && foes.length)) f.x = Math.max(f.player ? left : cam - 4, Math.min(f.player ? right : cam + VW + 4, f.x));
    // Narsalar yo'lni to'sadi
    if (f.z < 8 && (f.state === 'free' || f.state === 'hold'))
      for (const p of stuff) {
        const dx = f.x - p.x, dy = f.y - p.y;
        if (Math.abs(dx) < 15 && Math.abs(dy) < 6) {
          if (Math.abs(dx) / 15 > Math.abs(dy) / 6) f.x = p.x + Math.sign(dx || 1) * 15;
          else f.y = Math.max(TOP, p.y + Math.sign(dy || 1) * 6);
        }
      }
  }

  function world(dt: number) {
    time -= dt;
    partT -= dt;
    if (time <= 0) {
      time = 120;
      const h = heroes.find((x) => x.hp > 0);
      if (h) hurt(h, foes[0] ?? h, 999, 60, true, -1);
    }
    const p = PARTS[part];
    heroes.forEach((h) => hero(h, pads[h.slot], dt));
    foes.forEach((e) => foe(e, dt));
    // Bir vaqtda 2 dushman hujum qiladi
    director -= dt;
    const ready = foes.filter((e) => !e.boss && e.state === 'free');
    if (director <= 0 && foes.filter((e) => e.token || (e.state === 'atk' && !e.boss)).length < 2 && ready.length) {
      const pool = ready.filter((e) => !e.token);
      if (pool.length) pool[Math.floor(Math.random() * pool.length)].token = true;
      director = 0.7;
    }
    foes.forEach((e) => e.token && e.state !== 'free' && e.state !== 'atk' && (e.token = false));
    all().forEach((f) => step(f, dt));
    // Dushmanlar bir-birining ustiga chiqib qolmaydi
    for (const a of foes) for (const b of foes) if (a !== b && a.state === 'free' && b.state === 'free') {
      const dx = a.x - b.x, dy = a.y - b.y;
      if (Math.abs(dx) < 15 && Math.abs(dy) < 7) (a.x += Math.sign(dx || 1) * 18 * dt), (a.y += Math.sign(dy || Math.random() - 0.5) * 14 * dt);
    }
    foes = foes.filter((e) => e.state !== 'out');

    const alive = heroes.filter((h) => h.hp > 0);
    const mid = (alive.length ? alive : heroes).reduce((s, h) => s + h.x, 0) / (alive.length || heroes.length);
    const w = p.waves[wave];
    if (!locked) {
      const goal = Math.max(cam, Math.min(p.width - VW, mid - VW * 0.45));
      cam += (goal - cam) * Math.min(1, dt * 5);
      if (w && cam >= w.at - 1) {
        locked = true;
        queue = [...w.list];
        if (count === 2 && w.list[0] !== 'bori') queue.push(...w.list.slice(0, 2));
        spawnT = 0.2;
      }
      goT += dt;
      if (!w && mid > p.width - 46) return next();
    } else {
      spawnT -= dt;
      if (queue.length && spawnT <= 0 && foes.length < 5) {
        const k = queue.shift()!;
        const e = new Fighter(k, 0, 0);
        e.hp = e.max = Math.round(e.max * [0.8, 1, 1.2][skill]);
        if (count === 2) e.hp = e.max = Math.round(e.max * (k === 'bori' ? 1.5 : 1.15));
        const from = k === 'bori' ? 1 : Math.floor(Math.random() * 3);
        // Chetdan yoki rasta ortidan
        if (from < 2) {
          e.x = from ? cam + VW + 26 : cam - 26;
          e.y = TOP + 8 + Math.random() * (BOT - TOP - 16);
          e.gx = from ? cam + VW - 34 : cam + 34;
          e.gy = e.y;
        } else {
          e.x = e.gx = cam + 50 + Math.random() * 220;
          e.y = TOP - 8;
          e.gy = TOP + 8;
        }
        e.set('enter');
        const sp = KINDS[k].speed * 1.3;
        const d = Math.hypot(e.gx - e.x, e.gy - e.y) || 1;
        e.vx = ((e.gx - e.x) / d) * sp;
        e.vy = ((e.gy - e.y) / d) * sp;
        e.face = Math.sign(cam + 160 - e.x) || 1;
        e.think = 1;
        foes.push(e);
        spawnT = 0.7;
      }
      if (!queue.length && !foes.length) {
        wave++;
        locked = false;
        goT = 0;
        sfx.yuring();
        if (part === 2 && wave >= p.waves.length) return next();
      }
    }
    for (const it of items) {
      it.t += dt;
      it.z = Math.max(0, it.z + it.vz * dt);
      it.vz -= 400 * dt;
      if (it.kind !== 'non' || it.t < 0.4) continue;
      const h = alive.find((x) => Math.hypot(x.x - it.x, x.y - it.y) < 14 && x.hp < x.max);
      if (h) {
        h.hp = Math.min(h.max, h.hp + 35);
        it.t = 99;
        sfx.olish();
        pop(h.x, h.y - 66, '+35', '#a8d98a');
      }
    }
    items = items.filter((i) => i.t < 25);
  }
  function next() {
    total += Math.round(time) * 10;
    if (part < 2) load(part + 1);
    else {
      mode = 'oxir';
      clock = 0;
      offer();
    }
  }
  function offer() {
    if (mode === 'yutqazdi') ctx.panel({ title: 'Yutqazdingiz', text: `Ochko: ${total}`, rows: [], buttons: [{ id: 'yana', label: 'Shu qismdan qayta', main: true }, { id: 'exit', label: 'Chiqish' }] });
    else if (mode === 'oxir') ctx.panel({ title: 'G‘alaba!', text: `Ochko: ${total}`, rows: [], buttons: [{ id: 'bosh', label: 'Boshidan', main: true }, { id: 'exit', label: 'Chiqish' }] });
  }
  function retry() {
    lives = 3;
    total = Math.floor(total / 2);
    heroes.forEach((h) => (h.hp = h.max));
    load(part);
    mode = 'jang';
    ctx.panel(null);
  }

  function frameOf(f: Fighter): string {
    const i6 = Math.floor(f.anim * 9) % 6;
    switch (f.state) {
      case 'atk': return (f.move!.frames.find(([, t]) => f.t <= t) ?? f.move!.frames[f.move!.frames.length - 1])[0];
      case 'jump': return f.jumpKick ? 'jkick' : 'jump';
      case 'hurt': case 'held': case 'dizzy': return 'hurt';
      case 'fall': return 'fall';
      case 'lie': return 'lie';
      case 'rise': return 'rise';
      case 'hold': return f.move === MOVES.knee ? 'knee' : 'hold';
      case 'throw': return f.t < 0.2 ? 'lift' : 'throw';
      case 'charge': return f.t < 0.65 ? (Math.floor(f.t * 10) % 2 ? 'upw' : 'rise') : `run${Math.floor(f.t * 14) % 6}`;
      case 'enter': return `walk${i6}`;
      default: return f.moving ? `walk${i6}` : Math.floor(f.anim * 2.4) % 2 ? 'idle1' : 'idle0';
    }
  }
  function drawFighter(f: Fighter, ox: number) {
    const key = frameOf(f), img = sheets[f.kind][key];
    const x = Math.round(f.x - ox), y = Math.round(f.y - f.z);
    if (f.state === 'lie' && f.hp <= 0 && !f.player && Math.floor(f.t * 12) % 2 && f.t > 0.5) return;
    if (f.safe > 0 && f.player && Math.floor(clock * 16) % 3 === 0) return;
    g.save();
    g.translate(x, y);
    if (f.face < 0) g.scale(-1, 1);
    const hand = f.club ? HAND[key] ?? [11, -38, -0.9] : null;
    if (hand && key !== 'swing') club(hand);
    g.drawImage(f.flash > 0 ? flashOf(img) : img, -FX, -FY);
    if (hand && key === 'swing') club(hand);
    g.restore();
    if (f.state === 'dizzy') for (let i = 0; i < 3; i++) g.fillStyle = '#f7d98c', g.fillRect(Math.round(x + Math.cos(clock * 6 + i * 2.1) * 12), Math.round(y - 82 + Math.sin(clock * 6 + i * 2.1) * 3), 2, 2);
    if (f.token && f.state === 'atk' && f.t < 0.3) text(g, '!', x, y - 74, '#ff9a6a', 0.5);
    if (f.player && f.hp <= 0 && f.state === 'lie' && count === 2) text(g, `Ushlash ${Math.ceil(9 - f.downT)}`, x, y - 26, '#ffd9a0', 0.5);
  }
  const club = ([hx, hy, a]: [number, number, number]) => {
    g.save();
    g.translate(hx, hy);
    g.rotate(a);
    g.drawImage(P.tayoq, -5, -2);
    g.restore();
  };
  const bar = (x: number, y: number, w: number, k: number, col: string, back = '#4a2a22') => {
    g.fillStyle = '#17100d';
    g.fillRect(x - 1, y - 1, w + 2, 7);
    g.fillStyle = back;
    g.fillRect(x, y, w, 5);
    g.fillStyle = col;
    g.fillRect(x, y, Math.round(w * Math.max(0, k)), 5);
    g.fillStyle = 'rgba(255,255,255,.25)';
    g.fillRect(x, y, Math.round(w * Math.max(0, k)), 1);
  };
  const face = (kind: Kind, x: number, y: number, flip = false) => {
    g.fillStyle = '#17100d';
    g.fillRect(x - 1, y - 1, 24, 22);
    g.fillStyle = kind === 'nilufar' ? '#5b7f86' : kind === 'palvon' ? '#8a5a3c' : '#4d2f35';
    g.fillRect(x, y, 22, 20);
    g.save();
    if (flip) g.translate(2 * x + 22, 0), g.scale(-1, 1);
    const L = LOOKS[kind], top = FY - 2 - 25 * L.tall - 19 * L.tall - 17;
    g.drawImage(sheets[kind].idle0, FX - 8, Math.round(top + 1), 22, 20, x, y, 22, 20);
    g.restore();
  };

  function draw() {
    const shake = quake > 0 ? Math.round((Math.random() - 0.5) * 10 * quake) : 0;
    const ox = Math.round(cam) + shake;
    g.drawImage(scene.far, -Math.round(ox * 0.3), 0);
    g.drawImage(scene.near, -ox, 0);
    for (const f of all()) if (f.state !== 'out') {
      const w = f.boss ? 40 : 30;
      g.globalAlpha = Math.max(0.35, 1 - f.z / 90);
      g.drawImage(P.soya, Math.round(f.x - ox - w / 2), Math.round(f.y - 4), w, 8);
      g.globalAlpha = 1;
    }
    const list: { y: number; d: () => void }[] = [
      ...all().filter((f) => f.state !== 'out').map((f) => ({ y: f.y + (f.state === 'held' ? -1 : 0), d: () => drawFighter(f, ox) })),
      ...stuff.map((p) => ({ y: p.y, d: () => g.drawImage(P[p.kind], Math.round(p.x - ox - P[p.kind].width / 2), Math.round(p.y - P[p.kind].height + 2)) })),
      ...items.map((i) => ({ y: i.y, d: () => { if (i.t < 21 || Math.floor(i.t * 8) % 2) g.drawImage(P[i.kind], Math.round(i.x - ox - P[i.kind].width / 2), Math.round(i.y - i.z - 9)); } })),
    ];
    list.sort((a, b) => a.y - b.y).forEach((o) => o.d());
    for (const b of bits) g.fillStyle = b.c, g.fillRect(Math.round(b.x - ox), Math.round(b.y - b.z), b.s, b.s);
    for (const p of pops) text(g, p.s, Math.round(p.x - ox), Math.round(p.y - p.t * 22), p.c, 0.5);
  }
  function hud() {
    heroes.forEach((h, i) => {
      const x = i ? VW - 6 : 6, d = i ? -1 : 1;
      face(h.kind, i ? x - 22 : x, 6, !!i);
      const bx = i ? x - 26 - 84 : x + 26;
      bar(bx, 8, 84, h.hp / h.max, h.hp > h.max * 0.3 ? '#d8a13a' : '#d2502f');
      text(g, KINDS[h.kind].name, i ? bx + 84 : bx, 17, '#f2e6d2', i ? 1 : 0);
      if (h.club) for (let k = 0; k < h.club; k++) g.fillStyle = '#c4935c', g.fillRect(bx + (i ? 82 - k * 4 : k * 4), 26, 3, 2);
      void d;
    });
    text(g, String(Math.max(0, Math.ceil(time))), VW / 2, 6, time < 30 ? '#ff9a6a' : '#f2e6d2', 0.5);
    text(g, String(total), count === 1 ? VW - 6 : VW / 2, count === 1 ? 6 : 16, '#f7d98c', count === 1 ? 1 : 0.5);
    text(g, `Urinish ${lives}`, count === 1 ? VW - 6 : VW / 2, count === 1 ? 16 : 26, '#cdbb9c', count === 1 ? 1 : 0.5);
    const boss = foes.find((f) => f.boss);
    if (boss) {
      face('bori', 60, 153, false);
      bar(88, 163, 172, boss.hp / boss.max, '#b8402c', '#2d1b1e');
      text(g, 'Bo‘ri aka', 88, 153);
    }
    if (partT > 0) text(g, `${part + 1}-qism`, VW / 2, 62, '#f7d98c', 0.5), text(g, PARTS[part].title, VW / 2, 74, '#f2e6d2', 0.5);
    if (!locked && wave > 0 && goT % 0.9 < 0.6 && mode === 'jang') text(g, 'Yuring >>', VW - 12, 60, '#f7d98c', 1);
  }
  const panelBox = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = '#17100d';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#e8b04a';
    g.fillRect(x + 2, y + 2, w - 4, 1);
    g.fillRect(x + 2, y + h - 3, w - 4, 1);
    g.fillRect(x + 2, y + 2, 1, h - 4);
    g.fillRect(x + w - 3, y + 2, 1, h - 4);
  };
  const typed = (lines: string[], y: number, speed = 26) => {
    let n = Math.floor(clock * speed);
    lines.forEach((l, i) => {
      const s = l.slice(0, Math.max(0, n));
      n -= l.length;
      text(g, s, VW / 2 - measure(l) / 2, y + i * 13);
    });
    return n > 0;
  };

  function menu(dt: number) {
    const any = (b: number) => pads.slice(0, count).some((p) => p.hit(b));
    if (mode === 'tanlash') {
      for (let i = 0; i < count; i++) {
        const x = pads[i].x;
        if (Math.abs(x) > 0.5 && !turned[i]) {
          turned[i] = true;
          if (count === 1) pick[0] = pick[0] === 'palvon' ? 'nilufar' : 'palvon';
          else pick.reverse();
          keepPick();
          S.tone({ f: 330, len: 0.06, gain: 0.12, type: 'square' });
        } else if (Math.abs(x) < 0.3) turned[i] = false;
        ctx.labels(i, ['Boshlash', 'Boshlash', 'Boshlash', 'Boshlash']);
      }
      if (any(0) || any(1) || any(2)) toStory();
    } else if (mode === 'hikoya') {
      if ((any(0) || any(1) || any(2)) && clock > 0.4) begin();
      else if (clock > 7) begin();
    } else if (mode === 'yutqazdi' && clock > 0.8 && any(0)) retry();
    else if (mode === 'oxir' && clock > 3 && any(0)) toMenu();
    void dt;
  }
  const turned = [false, false];
  const toStory = () => {
    mode = 'hikoya';
    clock = 0;
    sfx.olish();
  };
  const toMenu = () => {
    mode = 'tanlash';
    clock = 0;
    scene = backdrop(0, 640);
    cam = 0;
    heroes = [];
    foes = [];
    ctx.panel(null);
  };

  function paintMenu() {
    if (mode === 'tanlash' || mode === 'hikoya') {
      const ox = Math.round((Math.sin(clock * 0.1) + 1) * 90);
      g.drawImage(scene.far, -Math.round(ox * 0.3), 0);
      g.drawImage(scene.near, -ox, 0);
      g.fillStyle = 'rgba(18,10,8,.5)';
      g.fillRect(0, 0, VW, VH);
    }
    if (mode === 'tanlash') {
      g.save();
      g.scale(3, 3);
      text(g, 'Bozor', 53, 5, '#f7d98c', 0.5);
      text(g, 'jangi', 53, 14, '#e8793a', 0.5);
      g.restore();
      (['palvon', 'nilufar'] as Kind[]).forEach((k, i) => {
        const x = 96 + i * 128, on = count === 2 || pick[0] === k;
        panelBox(x - 40, 72, 80, 80);
        g.save();
        g.globalAlpha = on ? 1 : 0.4;
        g.beginPath();
        g.rect(x - 37, 75, 74, 74);
        g.clip();
        const fr = on ? sheets[k][k === 'palvon' ? (Math.floor(clock * 2.2) % 2 ? 'idle1' : 'idle0') : Math.floor(clock * 2.6) % 2 ? 'idle0' : 'idle1'] : sheets[k].idle0;
        g.drawImage(fr, x - FX, 146 - FY);
        g.restore();
        text(g, KINDS[k].name, x, 156, on ? '#f7d98c' : '#8d7a66', 0.5);
        if (on) text(g, count === 2 ? `${pick.indexOf(k) + 1}-o‘yinchi` : 'Siz', x, 77, i ? '#9fd0d4' : '#f0a184', 0.5);
      });
      if (clock % 1.2 < 0.85) text(g, count === 1 ? 'Chap-o‘ng: tanlash   Musht: boshlash' : 'Chap-o‘ng: almashish   Musht: boshlash', VW / 2, 170, '#f2e6d2', 0.5);
    } else if (mode === 'hikoya') typed(INTRO, 72);
    else {
      g.fillStyle = 'rgba(12,7,6,.6)';
      g.fillRect(0, 0, VW, VH);
      if (mode === 'yutqazdi') {
        panelBox(60, 56, 200, 70);
        text(g, 'Yutqazdingiz', VW / 2, 68, '#ff9a6a', 0.5);
        text(g, `Ochko ${total}`, VW / 2, 84, '#f2e6d2', 0.5);
        if (clock % 1.2 < 0.85) text(g, 'Musht: shu qismdan qayta', VW / 2, 104, '#f7d98c', 0.5);
      } else {
        panelBox(30, 40, 260, 104);
        typed(OUTRO, 54);
        text(g, `Ochko ${total}`, VW / 2, 104, '#f7d98c', 0.5);
        if (clock > 3 && clock % 1.2 < 0.85) text(g, 'Musht: menyu', VW / 2, 124, '#f2e6d2', 0.5);
      }
    }
  }

  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const real = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (paused) return;
    clock += real;
    if (mode === 'jang') {
      if (freeze > 0) freeze -= real;
      else world(real);
      quake = Math.max(0, quake - real);
      for (const b of bits) (b.t -= real), (b.x += b.vx * real), (b.y += b.vy * real), (b.z = Math.max(0, b.z + b.vz * real)), (b.vz -= 420 * real);
      bits = bits.filter((b) => b.t > 0);
      pops.forEach((p) => (p.t += real));
      pops = pops.filter((p) => p.t < 0.9);
    } else menu(real);
    if (heroes.length && mode !== 'tanlash' && mode !== 'hikoya') {
      draw();
      hud();
    }
    if (mode !== 'jang') paintMenu();
  };
  raf = requestAnimationFrame(loop);
  if (import.meta.env.DEV) Object.assign(window, { sinov: { get s() { return { mode, part, wave, locked, cam, lives, total, time, heroes, foes, queue }; }, load: (n: number) => { begin(); load(n); }, god: () => heroes.forEach((h) => (h.hp = h.max)), jump: (n: number) => { cam = PARTS[part].waves[n].at; wave = n; heroes.forEach((h) => (h.x = cam + 60)); } } });

  return {
    setPaused(on) {
      paused = on;
      if (!on) last = performance.now();
      if (S.ctx) void (on ? S.ctx.suspend() : S.ctx.resume());
    },
    dispose() {
      cancelAnimationFrame(raf);
      stopMusic();
      ro.disconnect();
      cv.remove();
    },
    onPanel(id) {
      if (id === 'exit') ctx.exit();
      else if (id === 'yana') retry();
      else if (id === 'bosh') toMenu();
    },
  };
}
