/** Laylak uyi: qog'oz qirqimidek platformali sarguzasht, 1-2 kishi. */
import type { GameCtx, GameHandle } from '../../hub/games';
import type { Sound } from '../../hub/sound';
import { STAGES, type Foe, type Good, type Plat, type Stage } from './bosqich';

const VH = 400;
const G = 1150, RUN = 172, JUMP = 432, FALL = 560, GLIDE = 74;
type C = CanvasRenderingContext2D;
type Pt = [number, number];

interface Theme { sky: string[]; far: string; mid: string; near: string; ink: string; sun: string; walls: string[]; roof: string; grass: string }
const THEMES: Theme[] = [
  { sky: ['#f7e3bd', '#f4d3a0', '#eebf8b'], far: '#dda074', mid: '#c98561', near: '#a8674c', ink: '#5a3a33', sun: '#fff3d6', walls: ['#e8c79a', '#d9a878', '#c98b66', '#e0b98b'], roof: '#8a5140', grass: '#8f9a5b' },
  { sky: ['#d9ead9', '#bcdccd', '#9fcabf'], far: '#7fb0a4', mid: '#5f9488', near: '#437468', ink: '#24433f', sun: '#fdf7d8', walls: ['#a9b77a', '#97a869', '#b8c08a', '#8b9c60'], roof: '#5f7d4a', grass: '#6f8f4e' },
  { sky: ['#dfe6ea', '#c3d2dc', '#a5bccb'], far: '#8ea7ba', mid: '#6f8aa1', near: '#4f6a82', ink: '#2c3c4c', sun: '#ffffff', walls: ['#8f8c88', '#a19c95', '#7f7e7e', '#96928b'], roof: '#f3f4f1', grass: '#f3f4f1' },
  { sky: ['#f3c9a8', '#dd9a86', '#a9707a'], far: '#8d5d6c', mid: '#6d4a5e', near: '#4c374d', ink: '#2c2235', sun: '#ffe9c4', walls: ['#d8a873', '#cc9a66', '#e0b681', '#c79060'], roof: '#3f8f94', grass: '#3f8f94' },
];
const FEATHERS = [
  { body: '#fbf7ee', shade: '#e4dccb', wing: '#2f2b33', beak: '#d2482f', cheek: '#f0b9a0' },
  { body: '#f6cdb4', shade: '#dfa98d', wing: '#6b3a4c', beak: '#c98a22', cheek: '#fbe6d8' },
  { body: '#e9c469', shade: '#c99f3f', wing: '#4a3a2c', beak: '#b5472f', cheek: '#f7e3ae' },
  { body: '#a9bdb4', shade: '#849b91', wing: '#2c3f40', beak: '#d07a2d', cheek: '#dfe8e0' },
];
const GOOD: Record<Good, { name: string; color: string }> = { chop: { name: 'cho‘p', color: '#8a5a35' }, latta: { name: 'latta', color: '#c8553d' }, ip: { name: 'ip', color: '#3f7f86' } };

class Bird {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  face = 1;
  ground: Plat | null = null;
  coyote = 0;
  buffer = 0;
  glide = false;
  jumping = false;
  peck = 0;
  phase = 0;
  hurt = 0;
  spin = 0;
  squash = 0;
  away = 0;
  bubble = 0;
  flap = 0;
  constructor(readonly slot: number) {}
}

interface Save { open: number; feathers: boolean[][]; goods: number[] }
const KEY = 'laylak-uyi';
const readSave = (): Save => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '') as Save;
    if (Array.isArray(s.feathers) && s.feathers.length === 4) return s;
  } catch {
    /* yangi o'yin */
  }
  return { open: 0, feathers: STAGES.map(() => [false, false, false]), goods: [0, 0, 0, 0] };
};

/** Nay va dutorga o'xshash sokin kuy */
function music(s: Sound, level: () => number) {
  const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  const roots = [196, 174.6, 164.8, 185];
  const hz = (d: number, o = 1) => roots[level()] * o * 2 ** (scale[d] / 12);
  const A: [number, number][] = [[4, 3], [5, 1], [4, 2], [2, 2], [3, 3], [2, 1], [1, 4], [2, 3], [4, 1], [6, 2], [5, 2], [4, 6], [-1, 2]];
  const B: [number, number][] = [[7, 4], [6, 2], [5, 2], [4, 3], [5, 1], [6, 4], [5, 2], [4, 2], [2, 2], [3, 2], [2, 4], [0, 4]];
  const flat = [...A, ...A, ...B, [-1, 8] as [number, number]].flatMap(([d, n]) => [[d, n] as [number, number], ...Array.from({ length: n - 1 }, () => null)]);
  const bas = [0, 4, 0, 4, 3, 0, 4, 1];
  return s.loop(() => 0.235, (i, at) => {
    const out = s.music, note = flat[i % flat.length];
    if (note && note[0] >= 0) {
      const f = hz(note[0], 2), len = note[1] * 0.235 * 0.97;
      s.tone({ f, len, gain: 0.13, attack: 0.06, at, vib: [5.2, f * 0.012] }, out);
      s.tone({ f: f * 2, len: len * 0.8, gain: 0.018, attack: 0.08, at }, out);
      s.burst({ f: f * 2, q: 6, len: Math.min(0.3, len), gain: 0.05, attack: 0.03, at }, out);
    }
    const b = i % 8;
    if (b === 0 || b === 3 || b === 4 || b === 6 || b === 7) {
      const d = bas[Math.floor(i / 8) % 8];
      const f = hz(d, b === 0 || b === 4 ? 0.5 : 1);
      for (const [k, dt] of [[1, 0], [1.5, 0.018]]) s.tone({ f: f * k, type: 'triangle', len: 0.34, gain: b % 4 ? 0.055 : 0.11, attack: 0.002, at: at + dt }, out);
      s.burst({ f: 2400, len: 0.02, gain: 0.03, at }, out);
    }
  });
}

export default function create(ctx: GameCtx): GameHandle {
  const { root, pads, sound: S, players: count } = ctx;
  let looks: Record<string, number> = {};
  try {
    looks = JSON.parse(localStorage.getItem('laylak-sozlama') ?? '{}') as Record<string, number>;
  } catch { /* boshlang'ich patlar */ }
  const coat = [FEATHERS[looks.r0 ?? 0], FEATHERS[looks.r1 ?? 1]];
  const cv = document.createElement('canvas');
  root.append(cv);
  const g = cv.getContext('2d')!;
  let W = 711, K = 1;
  const fit = () => {
    const d = Math.min(2, devicePixelRatio || 1) * Math.min(1, 1500 / root.clientWidth);
    cv.width = Math.round(root.clientWidth * d);
    cv.height = Math.round(root.clientHeight * d);
    K = cv.height / VH;
    W = cv.width / K;
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(root);
  // Qog'oz donasi
  const grain = document.createElement('canvas');
  grain.width = grain.height = 160;
  const gc = grain.getContext('2d')!;
  for (let i = 0; i < 5200; i++) gc.fillStyle = Math.random() < 0.5 ? 'rgba(60,40,30,.055)' : 'rgba(255,255,255,.07)', gc.fillRect(Math.random() * 160, Math.random() * 160, 1 + Math.random() * 2, 1);
  const paper = g.createPattern(grain, 'repeat')!;

  const save = readSave();
  let mode: 'menu' | 'oyin' | 'uya' | 'oxir' = 'menu';
  let pick = Math.min(3, save.open);
  let level = 0;
  let st: Stage = STAGES[0]();
  let birds: Bird[] = [];
  let bag: Record<Good, number> = { chop: 0, latta: 0, ip: 0 };
  let spawn: Pt = [60, 0];
  let camX = 0, camY = 0, zoom = 1;
  let clock = 0, t0 = 0;
  let group: 'A' | 'B' = 'A';
  let paused = false;
  let bits: { x: number; y: number; vx: number; vy: number; t: number; c: string; r: number; a: number }[] = [];
  let drops: { x: number; y: number; vx: number; vy: number; k: Good; t: number }[] = [];

  S.unlock();
  const stopMusic = music(S, () => level);
  const airBed = S.bed('bandpass', 700, 0.7);
  const sfx = {
    sakra: () => (S.tone({ f: 300, to: 520, len: 0.13, gain: 0.12 }), S.burst({ f: 900, len: 0.1, gain: 0.08 })),
    qanot: () => S.burst({ f: 420, to: 900, len: 0.16, gain: 0.2, attack: 0.05 }),
    choqi: () => [0, 0.045].forEach((d) => (S.burst({ f: 1900, q: 5, len: 0.03, gain: 0.45, at: S.now + d }), S.tone({ f: 900, to: 500, len: 0.04, gain: 0.14, at: S.now + d, type: 'triangle' }))),
    ol: (n: number) => [0, 4, 7].slice(0, n).forEach((k, i) => S.tone({ f: 587 * 2 ** (k / 12), len: 0.2, gain: 0.13, at: S.now + i * 0.06, type: 'triangle' })),
    dor: () => S.tone({ f: 160, to: 520, len: 0.22, gain: 0.25, type: 'triangle' }),
    uril: () => (S.tone({ f: 260, to: 110, len: 0.25, gain: 0.25, type: 'triangle' }), S.burst({ f: 500, len: 0.12, gain: 0.25 })),
    qong: () => [1, 2.02, 2.76, 4.1].forEach((m, i) => S.tone({ f: 440 * m, len: 1.4 / (i + 1), gain: 0.16 / (i + 1) })),
    arqon: () => (S.burst({ f: 300, q: 3, len: 0.2, gain: 0.35 }), S.tone({ f: 110, to: 90, len: 0.2, gain: 0.25, type: 'sawtooth' })),
    qoch: () => [0, 0.09].forEach((d) => S.tone({ f: 620, to: 380, len: 0.08, gain: 0.12, type: 'sawtooth', at: S.now + d })),
  };
  const puff = (x: number, y: number, n: number, c: string[], v = 70) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      bits.push({ x, y, vx: Math.cos(a) * v * Math.random(), vy: Math.sin(a) * v * Math.random() - 30, t: 0.5 + Math.random() * 0.4, c: c[i % c.length], r: 2 + Math.random() * 3, a });
    }
  };

  function start(n: number) {
    level = n;
    st = STAGES[n]();
    st.feathers.forEach((f, i) => (f.got = save.feathers[n][i]));
    spawn = [st.start.x, st.start.y];
    birds = Array.from({ length: count }, (_, i) => Object.assign(new Bird(i), { x: spawn[0] + i * 26, y: spawn[1] }));
    bag = { chop: 0, latta: 0, ip: 0 };
    group = 'A';
    drops = [];
    bits = [];
    camX = spawn[0];
    camY = spawn[1] - 90;
    zoom = 1;
    mode = 'oyin';
    t0 = clock;
    ctx.panel(null);
    for (let i = 0; i < count; i++) ctx.labels(i, ['Sakrash', 'Cho‘qish']);
  }

  const topOf = (p: Plat) => p.py + (p.weak === 'botadi' && p.t >= 0 ? Math.min(60, Math.max(0, p.t - 0.35) * 34) : 0);
  const usable = (p: Plat) => (p.bridge === undefined || p.bridge >= 1) && !(p.weak === 'sinadi' && p.t > 0.55);

  function lose(b: Bird) {
    b.away = 0;
    b.x = spawn[0] + b.slot * 22;
    b.y = spawn[1];
    b.vx = b.vy = 0;
    b.hurt = 0.7;
    b.bubble = 0;
    sfx.uril();
    ctx.buzz(b.slot, [40, 40, 40]);
    puff(b.x, b.y - 20, 10, [coat[b.slot].body, coat[b.slot].shade]);
  }
  function bump(b: Bird, dir: number, f: Foe) {
    if (b.hurt > 0) return;
    b.hurt = 1.1;
    b.vx = dir * 210;
    b.vy = -230;
    b.ground = null;
    sfx.uril();
    ctx.buzz(b.slot, [60]);
    puff(b.x, b.y - 24, 8, [coat[b.slot].body, coat[b.slot].wing]);
    // Ikkita narsa tushib qoladi, uni qaytarib olsa bo'ladi
    for (let i = 0; i < 2; i++) {
      const k = (Object.keys(bag) as Good[]).filter((q) => bag[q] > 0)[0];
      if (!k) break;
      bag[k]--;
      drops.push({ x: b.x, y: b.y - 30, vx: (i ? 1 : -1) * 60 + dir * 40, vy: -260, k, t: 0 });
    }
    void f;
  }

  function stepBird(b: Bird, dt: number) {
    const pad = pads[b.slot];
    b.hurt = Math.max(0, b.hurt - dt);
    b.peck = Math.max(0, b.peck - dt);
    b.squash *= 1 - Math.min(1, dt * 9);
    if (b.bubble > 0) {
      // Orqada qolgan qush sherigining yoniga uchib keladi
      const m = birds.find((q) => q !== b && q.bubble <= 0)!;
      b.bubble -= dt;
      b.x += (m.x - 24 * m.face - b.x) * Math.min(1, dt * 4);
      b.y += (m.y - 40 - b.y) * Math.min(1, dt * 4);
      b.flap += dt * 14;
      b.vx = b.vy = 0;
      if (b.bubble <= 0) b.vy = -60;
      return;
    }
    const J = pad.hit(0), P = pad.hit(1), hold = pad.down(0);
    b.coyote = b.ground ? 0.1 : b.coyote - dt;
    b.buffer = J ? 0.13 : b.buffer - dt;
    const ax = Math.abs(pad.x) > 0.15 ? pad.x : 0;
    const max = RUN * (b.glide ? 1.1 : 1);
    if (b.hurt < 0.75) b.vx += (ax * max - b.vx) * Math.min(1, dt * (b.ground ? 13 : 6));
    if (ax && b.peck <= 0) b.face = Math.sign(ax);
    if (b.buffer > 0 && b.coyote > 0) {
      b.vy = -JUMP;
      b.ground = null;
      b.coyote = b.buffer = 0;
      b.jumping = true;
      b.squash = -0.2;
      sfx.sakra();
    }
    if (b.jumping && !hold && b.vy < -170) b.vy = -170;
    if (b.vy >= 0) b.jumping = false;
    const wind = st.winds.find((w) => (!w.group || w.group === group) && b.x > w.x && b.x < w.x + w.w && b.y - 20 > w.y && b.y - 20 < w.y + w.h);
    const open = hold && !b.ground && (b.vy > -40 || (!!wind && !b.jumping));
    if (open && !b.glide) sfx.qanot();
    b.glide = open;
    if (open && wind) b.vy += (-205 - b.vy) * Math.min(1, dt * 5);
    else if (open) b.vy += (GLIDE - b.vy) * Math.min(1, dt * 9);
    else b.vy = Math.min(FALL, b.vy + G * dt);
    b.flap += dt * (wind && open ? 9 : 3.4);
    if (b.ground) {
      const p = b.ground;
      b.x += p.px - (p as Plat & { ox?: number }).ox!;
    }
    // Harakat va to'qnashuv
    const px = b.x, py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const was = b.ground;
    b.ground = null;
    for (const p of st.plats) {
      if (!usable(p)) continue;
      const top = topOf(p), inX = b.x > p.px - 8 && b.x < p.px + p.w + 8;
      if (p.solid && b.y > top + 12 && b.y - 38 < st.floor + 400 && b.x + 11 > p.px && b.x - 11 < p.px + p.w && py > top + 10) {
        // Devorga urildi
        if (px <= p.px - 9) (b.x = p.px - 11), (b.vx = Math.min(0, b.vx));
        else if (px >= p.px + p.w + 9) (b.x = p.px + p.w + 11), (b.vx = Math.max(0, b.vx));
        continue;
      }
      if (inX && b.vy >= 0 && py <= top + (was === p ? 14 : 5) && b.y >= top - (was === p ? 8 : 0)) {
        if (b.vy > 260 && was !== p) (b.squash = 0.25), puff(b.x, top, 4, ['#ffffff88', '#e8dcc6']);
        b.y = top;
        b.vy = 0;
        b.ground = p;
        if (p.weak && p.t < 0) p.t = 0;
      }
    }
    for (const s of st.springs) {
      if (b.vy > 0 && b.x > s.x && b.x < s.x + s.w && py <= s.y + 4 && b.y >= s.y - 4) {
        b.vy = -650;
        b.jumping = false;
        b.y = s.y - 6;
        s.t = 0;
        sfx.dor();
        ctx.buzz(b.slot, [20]);
      }
    }
    b.x = Math.max(st.box[0], Math.min(st.box[1], b.x));
    b.phase += Math.abs(b.vx) * dt * 0.075;
    if (P && b.peck <= 0) {
      b.peck = 0.26;
      sfx.choqi();
      const hx = b.x + b.face * 28, hy = b.y - 26;
      for (const f of st.foes)
        if (!f.gone && Math.abs(f.x - hx) < 32 && Math.abs(f.y - 18 - hy) < 36) {
          f.gone = 0.01;
          f.face = b.face;
          sfx.qoch();
          ctx.buzz(b.slot, [25]);
          puff(f.x, f.y - 18, 9, f.kind === 'quyun' ? ['#d9b98a', '#c39a68'] : ['#3d3540', '#6b5f66']);
        }
      for (const r of st.ropes)
        if (r.pull < 3 && Math.abs(r.x - b.x) < 52 && b.y > r.y && b.y < r.y + 110) {
          r.pull++;
          sfx.arqon();
          ctx.buzz(b.slot, [30]);
          if (r.pull === 3) sfx.ol(3);
        }
      for (const l of st.bells)
        if (Math.abs(l.x - b.x) < 52 && Math.abs(l.y - hy) < 60 && l.t > 0.5) {
          l.t = 0;
          group = l.group;
          sfx.qong();
        }
    }
    // Yig'ish
    for (const o of st.goods) if (!o.got && Math.hypot(o.x - b.x, o.y - (b.y - 22)) < 28) take(o.k, o.x, o.y), (o.got = true);
    drops = drops.filter((d) => !(d.t > 0.5 && Math.hypot(d.x - b.x, d.y - (b.y - 16)) < 26 && (take(d.k, d.x, d.y), true)));
    st.feathers.forEach((f, i) => {
      if (f.got || Math.hypot(f.x - b.x, f.y - (b.y - 22)) > 30) return;
      f.got = true;
      save.feathers[level][i] = true;
      localStorage.setItem(KEY, JSON.stringify(save));
      sfx.ol(3);
      sfx.qong();
      puff(f.x, f.y, 14, ['#e8b43c', '#f7dc8a'], 110);
      ctx.buzz(b.slot, [20, 30, 20]);
    });
    for (const m of st.marks) if (!m.on && Math.abs(m.x - b.x) < 24 && Math.abs(m.y - b.y) < 40) {
      st.marks.forEach((q) => (q.on = q === m || q.on));
      m.on = true;
      spawn = [m.x, m.y];
      S.tone({ f: 660, len: 0.25, gain: 0.12, type: 'triangle' });
      puff(m.x, m.y - 60, 6, ['#c8553d', '#f0d9a8']);
    }
    for (const f of st.foes) {
      if (f.gone || b.hurt > 0) continue;
      const dx = b.x - f.x, dy = b.y - 20 - (f.y - 16);
      if (Math.abs(dx) < 23 && Math.abs(dy) < 30) {
        if (f.kind === 'quyun') {
          b.vy = -380;
          b.vx = Math.sign(dx || 1) * 190;
          b.ground = null;
          b.spin = 0.7;
          b.hurt = 0.8;
          sfx.qanot();
        } else bump(b, Math.sign(dx || 1), f);
      }
    }
    b.spin = Math.max(0, b.spin - dt);
    if (b.y > Math.min(st.floor, spawn[1] + (level === 3 ? 340 : 620))) {
      if (st.water) puff(b.x, st.floor - 40, 14, ['#dff1ec', '#9fcabf'], 160);
      lose(b);
    }
    if (Math.abs(b.x - st.end.x) < 26 && Math.abs(b.y - st.end.y) < 40 && b.ground) finish();
  }
  function take(k: Good, x: number, y: number) {
    bag[k]++;
    sfx.ol(2);
    puff(x, y, 6, [GOOD[k].color, '#fff4dc']);
  }
  function finish() {
    save.goods[level] = Math.max(save.goods[level], bag.chop + bag.latta + bag.ip);
    save.open = Math.max(save.open, Math.min(3, level + 1));
    localStorage.setItem(KEY, JSON.stringify(save));
    mode = level === 3 ? 'oxir' : 'uya';
    t0 = clock;
    sfx.ol(3);
    for (let i = 0; i < count; i++) ctx.labels(i, ['Davom', 'Davom']);
  }

  function world(dt: number) {
    for (const p of st.plats) {
      const q = p as Plat & { ox?: number };
      q.ox = p.px;
      if (p.move) {
        const s = Math.sin(((clock - t0) / p.move[2]) * Math.PI * 2);
        p.px = p.x + p.move[0] * 0.5 * (1 + s) - p.move[0] * 0.5;
        p.py = p.y + p.move[1] * 0.5 * (1 + s);
      }
      if (p.t >= 0) {
        p.t += dt;
        const on = birds.some((b) => b.ground === p);
        if (p.weak === 'botadi' && !on) p.t = Math.min(p.t, 2.2) - dt * 2.6;
        if (p.weak === 'sinadi' && p.t > 0.55 && p.t - dt <= 0.55) puff(p.px + p.w / 2, p.py, 10, ['#8f8c88', '#c9c4ba']), S.burst({ f: 350, len: 0.2, gain: 0.3 });
        if (p.weak === 'sinadi' && p.t > 3) p.t = -1;
        if (p.t < 0) p.t = -1;
      }
    }
    for (const r of st.ropes) if (r.pull === 3 && r.bridge.bridge! < 1) r.bridge.bridge = Math.min(1, r.bridge.bridge! + dt * 1.3);
    st.springs.forEach((s) => (s.t += dt));
    st.bells.forEach((s) => (s.t += dt));
    for (const f of st.foes) {
      f.t += dt;
      if (f.gone) {
        f.gone += dt;
        f.x += f.face * dt * 260;
        f.y -= f.kind === 'mushuk' ? 0 : dt * 190;
        continue;
      }
      if (f.kind === 'qarga') {
        const n = birds.reduce((a, b) => (Math.hypot(a.x - f.x, a.y - f.y) < Math.hypot(b.x - f.x, b.y - f.y) ? a : b));
        const near = Math.hypot(n.x - f.hx, n.y - f.hy) < 190;
        const gx = near ? n.x : f.hx + Math.sin(f.t * 1.1) * f.r, gy = near ? n.y - 26 - 40 * Math.max(0, Math.sin(f.t * 1.7)) : f.hy + Math.sin(f.t * 2.2) * 14;
        const v = near ? 62 : 80, d = Math.hypot(gx - f.x, gy - f.y) || 1;
        f.x += ((gx - f.x) / d) * Math.min(d, v * dt);
        f.y += ((gy - f.y) / d) * Math.min(d, v * dt);
        f.face = Math.sign(gx - f.x) || f.face;
      } else {
        const ox = f.x;
        f.x = f.hx + Math.sin(f.t * (f.kind === 'mushuk' ? 0.9 : 1.3)) * f.r;
        f.face = Math.sign(f.x - ox) || f.face;
      }
    }
    for (const d of drops) {
      d.t += dt;
      d.vy += 700 * dt;
      const oy = d.y;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      for (const p of st.plats) if (d.vy > 0 && usable(p) && d.x > p.px && d.x < p.px + p.w && oy <= p.py - 6 && d.y >= p.py - 8) (d.y = p.py - 8), (d.vy = 0), (d.vx *= 0.8);
    }
    drops = drops.filter((d) => d.t < 7 && d.y < st.floor);
    birds.forEach((b) => mode === 'oyin' && stepBird(b, dt));
    // Kamera: ikkala qush ham ko'rinsin
    const xs = birds.map((b) => b.x), ys = birds.map((b) => b.y);
    const span = Math.max((Math.max(...xs) - Math.min(...xs) + 260) / W, (Math.max(...ys) - Math.min(...ys) + 200) / VH, 1);
    zoom += (1 / Math.min(1.45, span) - zoom) * Math.min(1, dt * 3);
    const lead = birds.reduce((a, b) => (level === 3 ? (a.y < b.y ? a : b) : a.x > b.x ? a : b));
    const mx = (Math.max(...xs) + Math.min(...xs)) / 2 + lead.face * 40, my = (Math.max(...ys) + Math.min(...ys)) / 2 - 50;
    camX += (mx - camX) * Math.min(1, dt * 3.5);
    camY += (my - camY) * Math.min(1, dt * 3.5);
    const hw = W / 2 / zoom, hh = VH / 2 / zoom;
    camX = st.box[1] - st.box[0] < hw * 2 ? (st.box[0] + st.box[1]) / 2 : Math.max(st.box[0] + hw, Math.min(st.box[1] - hw, camX));
    camY = Math.max(st.box[2] + hh, Math.min(st.floor + 30 - hh, camY));
    if (count === 2)
      for (const b of birds) {
        const out = Math.abs(b.x - camX) > hw + 10 || Math.abs(b.y - 20 - camY) > hh + 20;
        b.away = out && b !== lead ? b.away + dt : 0;
        if (b.away > 1.1) (b.bubble = 1.1), (b.away = 0);
      }
    const windy = birds.some((b) => st.winds.some((w) => (!w.group || w.group === group) && Math.abs(b.x - w.x - w.w / 2) < 150 && b.y > w.y - 50 && b.y < w.y + w.h + 50));
    airBed.set(windy ? 0.13 : birds.some((b) => b.glide) ? 0.05 : 0.012, 0.25);
  }

  // ---------------------------------------------------------------- chizish
  const poly = (c: C, pts: Pt[], fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  };
  /** Qirqilgan qog'oz: ostida yumshoq soya */
  const cut = (c: C, pts: Pt[], fill: string, d = 3) => {
    poly(c, pts.map(([x, y]) => [x + d, y + d * 1.2]), 'rgba(40,24,30,.2)');
    poly(c, pts, fill);
  };
  const oval = (c: C, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, rot, 0, 7);
    c.fill();
  };
  const h1 = (n: number) => {
    const s = Math.sin(n * 127.1) * 43758.5;
    return s - Math.floor(s);
  };
  const tone = (c: string, k: number) => {
    const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).map((q) => Math.max(0, Math.min(255, Math.round(k > 0 ? q + (255 - q) * k : q * (1 + k)))));
    return `rgb(${v.join()})`;
  };

  function hill(par: number, base: number, amp: number, col: string, kind: number) {
    const step = 90, ox = camX * par, x0 = Math.floor((ox - W / 2) / step) - 1, n = Math.ceil(W / step) + 3;
    const oy = VH * base - camY * par * 0.3;
    const pts: Pt[] = [[-20, VH + 20]];
    for (let i = 0; i <= n; i++) {
      const k = x0 + i, x = k * step - ox + W / 2, h = h1(k * 1.7 + kind * 31);
      if (kind === 2) pts.push([x, oy - h * amp * 1.5], [x + step * 0.5, oy + amp * 0.35]);
      else pts.push([x, oy - h * amp], [x + step * 0.45, oy - h1(k + 9.3 + kind) * amp * 0.75]);
    }
    pts.push([W + 60, VH + 20]);
    cut(g, pts, col, 5);
    for (let i = 0; i <= n; i++) {
      const k = x0 + i, x = k * step - ox + W / 2, h = h1(k * 1.7 + kind * 31), r = h1(k * 3.3 + kind);
      if (kind === 2 && par < 0.3) poly(g, [[x, oy - h * amp * 1.5], [x - 13, oy - h * amp * 1.5 + 22], [x - 3, oy - h * amp * 1.5 + 17], [x + 5, oy - h * amp * 1.5 + 25], [x + 14, oy - h * amp * 1.5 + 20]], '#f3f4f1');
      if (kind !== 2 && par > 0.15 && r < 0.6) {
        const bx = x + 40, by = oy - amp * 0.2;
        if (kind === 0 || kind === 3) {
          // Uzoqdagi uylar va gumbazlar
          poly(g, [[bx, by + 40], [bx, by - 26 - r * 24], [bx + 44, by - 26 - r * 24], [bx + 44, by + 40]], tone(col, -0.09));
          if (r < 0.25) oval(g, bx + 22, by - 26 - r * 24, 19, 21, tone(col, -0.09));
          for (let q = 0; q < 2; q++) poly(g, [[bx + 9 + q * 17, by - 12], [bx + 9 + q * 17, by - 24], [bx + 17 + q * 17, by - 24], [bx + 17 + q * 17, by - 12]], tone(col, 0.18));
        } else for (let q = 0; q < 3; q++) oval(g, bx + q * 15, by - 14 - (q % 2) * 12, 15, 21, tone(col, -0.08));
      }
    }
  }
  function drawPlat(p: Plat, th: Theme) {
    const x = p.px, y = topOf(p), w = p.w, s = p.seed;
    if (p.bridge !== undefined) {
      const k = p.bridge, a = (1 - k) * -1.35;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      cut(g, [[0, 0], [w, 0], [w, 9], [0, 9]], '#9a6a42');
      g.fillStyle = '#7b5030';
      for (let i = 14; i < w; i += 22) g.fillRect(i, 0, 3, 9);
      g.restore();
      return;
    }
    if (p.weak === 'sinadi' && p.t > 0.55) return;
    const jit = p.weak === 'sinadi' && p.t >= 0 ? Math.sin(clock * 60) * 1.6 : 0;
    const e = (i: number) => (h1(s * 9 + i) - 0.5) * 5;
    switch (p.kind) {
      case 'tom': {
        const wall = th.walls[s % 4], bot = st.floor + 260;
        cut(g, [[x + 8, y + 12], [x + w - 8, y + 12], [x + w - 8, bot], [x + 8, bot]], wall, 6);
        for (let i = 0; i < Math.floor(w / 58); i++) {
          const wx = x + 26 + i * 56, wy = y + 40 + (i % 2) * 8;
          if (h1(s + i * 3) < 0.25) {
            poly(g, [[wx, wy + 88], [wx, wy], [wx + 13, wy - 11], [wx + 26, wy], [wx + 26, wy + 88]], tone(wall, -0.35));
            poly(g, [[wx + 3, wy + 88], [wx + 3, wy + 3], [wx + 12, wy - 5], [wx + 12, wy + 88]], '#5f8f8f');
          } else {
            poly(g, [[wx, wy], [wx + 24, wy], [wx + 24, wy + 27], [wx, wy + 27]], tone(wall, -0.32));
            poly(g, [[wx + 3, wy + 3], [wx + 21, wy + 3], [wx + 21, wy + 24], [wx + 3, wy + 24]], h1(s * 2 + i) < 0.5 ? '#f3d98e' : '#6f8f97');
            g.fillStyle = tone(wall, -0.32);
            g.fillRect(wx + 11, wy, 2, 27);
          }
        }
        cut(g, [[x - 5, y + 1], [x + w + 5, y], [x + w + 3, y + 15], [x - 3, y + 16]], th.roof, 4);
        g.fillStyle = tone(th.roof, -0.25);
        for (let i = 10; i < w; i += 26) oval(g, x + i, y + 15, 3.4, 3.4, tone(th.roof, -0.25));
        if (s % 3 === 0) cut(g, [[x + w - 44, y], [x + w - 42, y - 24], [x + w - 26, y - 25], [x + w - 24, y]], tone(wall, -0.18));
        break;
      }
      case 'tosh': case 'gisht': {
        const bot = p.kind === 'gisht' && level === 3 && p.y < 0 ? y + 26 : st.floor + 260, wall = th.walls[s % 4];
        if (p.kind === 'gisht') {
          cut(g, [[x, y], [x + w, y], [x + w - 4, bot], [x + 4, bot]], wall, 5);
          poly(g, [[x, y], [x + w, y], [x + w, y + 8], [x, y + 8]], th.roof);
          g.fillStyle = tone(wall, -0.2);
          for (let j = 0; j < Math.min(6, (bot - y) / 16); j++) for (let i = j % 2 ? 10 : 24; i < w - 14; i += 30) g.fillRect(x + i, y + 12 + j * 13, 18, 2);
        } else {
          cut(g, [[x - 2, y + 2], [x + w * 0.5, y - 1], [x + w + 2, y + 2], [x + w - 5 + e(1), y + 70], [x + w + e(2) * 2, y + 150], [x + w - 8, bot], [x + 8, bot], [x + e(3) * 2, y + 140], [x + 5 + e(4), y + 66]], wall, 6);
          for (let i = 0; i < w / 46; i++) poly(g, [[x + 18 + i * 44, y + 40 + e(i) * 5], [x + 38 + i * 44, y + 34 + e(i) * 5], [x + 44 + i * 44, y + 52 + e(i) * 5], [x + 26 + i * 44, y + 58 + e(i) * 5]], tone(wall, i % 2 ? -0.14 : 0.12));
          const pts: Pt[] = [[x - 6, y]];
          for (let i = 0; i <= w + 10; i += 13) pts.push([x - 4 + i, y + 11 + h1(s + i) * 9], [x + 2 + i, y + 7]);
          pts.push([x + w + 6, y]);
          poly(g, pts, th.grass);
        }
        break;
      }
      case 'moviy': cut(g, [[x + jit, y], [x + w + jit, y + 1], [x + w - 9 + jit, y + 17], [x + w * 0.55 + jit, y + 24], [x + 10 + jit, y + 16]], '#a8b9c4'); g.strokeStyle = '#6d8391'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + w * 0.4 + jit, y + 1); g.lineTo(x + w * 0.5 + jit, y + 9); g.lineTo(x + w * 0.42 + jit, y + 18); g.stroke(); break;
      case 'barg': cut(g, [[x, y + 3], [x + w * 0.2, y - 1], [x + w * 0.8, y - 1], [x + w, y + 3], [x + w * 0.75, y + 10], [x + w * 0.25, y + 10]], '#6f9a4c'); poly(g, [[x + 6, y + 3], [x + w - 6, y + 2], [x + w - 6, y + 4]], '#a9c97b'); break;
      case 'qayiq': cut(g, [[x - 6, y - 2], [x + w + 6, y - 2], [x + w - 10, y + 22], [x + 10, y + 22]], '#a2643f'); poly(g, [[x - 6, y - 2], [x + w + 6, y - 2], [x + w + 3, y + 5], [x - 3, y + 5]], '#c98b5a'); break;
      default: cut(g, [[x, y], [x + w, y + 1], [x + w - 2, y + 10], [x + 2, y + 9]], '#9a6a42'); g.fillStyle = '#7b5030'; for (let i = 16; i < w; i += 30) g.fillRect(x + i, y, 3, 9); g.fillRect(x + 12, y + 9, 5, 26); g.fillRect(x + w - 17, y + 9, 5, 26);
    }
  }
  function goodIcon(k: Good, x: number, y: number, s = 1) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    if (k === 'chop') {
      g.rotate(-0.5);
      cut(g, [[-15, -2], [15, -3], [16, 1], [4, 2], [8, 8], [5, 9], [-1, 3], [-15, 3]], GOOD.chop.color, 2);
    } else if (k === 'latta') {
      cut(g, [[-11, -9], [10, -11], [12, 8], [4, 5], [-2, 11], [-12, 8]], GOOD.latta.color, 2);
      for (const [a, b] of [[-5, -3], [4, -4], [-3, 4]]) oval(g, a, b, 2, 2, '#f3dcae');
    } else {
      oval(g, 2, 2.4, 11, 11, 'rgba(40,24,30,.2)');
      oval(g, 0, 0, 11, 11, GOOD.ip.color);
      g.strokeStyle = '#a9d3d3';
      g.lineWidth = 1.7;
      for (let i = 0; i < 3; i++) g.beginPath(), g.arc(-4 + i * 4, 0, 8, -1 + i * 0.2, 1 - i * 0.2), g.stroke();
      g.beginPath();
      g.moveTo(9, 6);
      g.quadraticCurveTo(16, 12, 12, 16);
      g.stroke();
    }
    g.restore();
  }
  const feather = (x: number, y: number, on: boolean, s = 1) => {
    g.save();
    g.translate(x, y);
    g.rotate(0.5 + (on ? Math.sin(clock * 2 + x) * 0.12 : 0));
    g.scale(s, s);
    const pts: Pt[] = [[0, -17], [6, -8], [7, 2], [3, 11], [0, 14], [-3, 11], [-7, 2], [-5, -9]];
    if (on) cut(g, pts, '#e8b43c', 2), poly(g, [[-0.8, -13], [0.8, -13], [0.8, 19], [-0.8, 19]], '#b9811f');
    else poly(g, pts, 'rgba(60,40,50,.22)');
    g.restore();
  };

  function drawBird(b: { x: number; y: number; face: number; phase: number; glide: boolean; vy: number; peck: number; squash: number; flap: number; ground: unknown; vx: number; spin: number; hurt: number; bubble: number }, who: number, scale = 1) {
    const f = coat[who];
    if (b.hurt > 0 && b.bubble <= 0 && Math.floor(clock * 14) % 3 === 0) return;
    g.save();
    g.translate(b.x, b.y);
    g.scale(b.face * scale, scale);
    if (b.spin > 0) g.translate(0, -24), g.rotate(b.spin * 9), g.translate(0, 24);
    g.scale(1 + b.squash * 0.5, 1 - b.squash * 0.5);
    const run = b.ground ? Math.min(1, Math.abs(b.vx) / 120) : 0, air = !b.ground;
    const tilt = b.glide ? 0.12 : air ? Math.max(-0.3, Math.min(0.35, b.vy / 1100)) : 0.05 * run;
    const bob = run * Math.abs(Math.sin(b.phase * 2)) * -2.5;
    // Oyoqlar
    g.strokeStyle = f.beak;
    g.lineWidth = 2.6;
    g.lineCap = g.lineJoin = 'round';
    for (const s of [0, Math.PI]) {
      const a = Math.sin(b.phase * 2 + s) * 0.75 * run, k = Math.max(0, Math.cos(b.phase * 2 + s)) * run;
      g.beginPath();
      g.moveTo(-2, -17 + bob);
      if (air) {
        g.lineTo(-11 - (s ? 3 : 0), -10);
        g.lineTo(-22, -7 + (s ? 3 : 0));
      } else {
        const kx = -2 + Math.sin(a) * 9, ky = -9 - k * 3, fx = -2 + Math.sin(a) * 17, fy = -k * 7;
        g.lineTo(kx, ky);
        g.lineTo(fx, fy);
        g.lineTo(fx + 6, fy);
      }
      g.stroke();
    }
    g.translate(0, bob);
    g.rotate(tilt);
    // Dum va gavda
    cut(g, [[-14, -26], [-31, -24], [-28, -19], [-32, -16], [-12, -16]], f.wing, 2);
    g.fillStyle = 'rgba(40,24,30,.18)';
    g.beginPath();
    g.ellipse(2, -20, 19, 11.5, 0.12, 0, 7);
    g.fill();
    oval(g, 0, -22, 19, 11.5, f.body, 0.12);
    // Bo'yin va bosh
    const p = b.peck > 0 ? Math.sin((1 - b.peck / 0.26) * Math.PI) : 0;
    const nx = 19 + p * 14 + (b.glide ? 7 : 0), ny = -47 + p * 19 + (b.glide ? 9 : 0);
    g.strokeStyle = f.body;
    g.lineWidth = 8.5;
    g.beginPath();
    g.moveTo(10, -26);
    g.quadraticCurveTo(20 + p * 8, -32, nx - 3, ny + 3);
    g.stroke();
    poly(g, [[nx + 3, ny - 4], [nx + 27, ny + 1.5 + p * 4], [nx + 3, ny + 1.4]], f.beak);
    poly(g, [[nx + 3, ny + 1], [nx + 25, ny + 2 + p * 4], [nx + 2, ny + 4.6]], tone(f.beak, -0.2));
    oval(g, nx, ny, 7.4, 6.8, f.body);
    oval(g, nx + 1.5, ny + 2.5, 2.4, 1.8, f.cheek);
    oval(g, nx + 2.6, ny - 1.2, 1.7, 1.9, '#241c22');
    if (who) poly(g, [[nx - 3, ny - 6], [nx - 10, ny - 13], [nx - 2, ny - 11], [nx - 3, ny - 17], [nx + 2, ny - 7]], '#c8553d');
    // Qanot
    if (b.glide || b.bubble > 0) {
      const w = Math.sin(b.flap * 2) * 5;
      for (const [k, sh] of [[-1, true], [1, false]] as const) {
        const col = sh ? f.shade : f.body;
        const tip: Pt = [-18 + k * 4, -60 - w + (sh ? 6 : 0)];
        cut(g, [[8, -26], [6 + k * 5, -44 - w * 0.6], [tip[0] + 14, tip[1] + 3], tip, [-23 + k * 4, -46 - w * 0.5], [-14, -25]], col, 2);
        poly(g, [[tip[0] + 14, tip[1] + 3], tip, [tip[0] - 14, tip[1] + 3], [-31 + k * 4, -49 - w * 0.4], [-23 + k * 4, -46 - w * 0.5], [-8 + k * 4, -50 - w * 0.5]], f.wing);
      }
    } else {
      const up = air ? -0.5 : 0;
      g.save();
      g.translate(6, -27);
      g.rotate(up + Math.sin(b.phase * 4) * 0.06 * run);
      cut(g, [[2, -2], [-10, -4], [-24, 3], [-20, 9], [-6, 11], [4, 6]], f.shade, 2);
      poly(g, [[-12, 0], [-31, 6], [-25, 9], [-29, 12], [-10, 11]], f.wing);
      g.restore();
    }
    g.restore();
    if (b.bubble > 0) (g.strokeStyle = 'rgba(255,255,255,.8)'), (g.lineWidth = 2), g.beginPath(), g.arc(b.x, b.y - 28, 40, 0, 7), g.stroke();
  }
  function drawFoe(f: Foe, th: Theme) {
    if (f.gone > 1.6) return;
    g.save();
    g.globalAlpha = f.gone ? Math.max(0, 1 - f.gone / 1.6) : 1;
    g.translate(f.x, f.y);
    g.scale(f.face, 1);
    if (f.kind === 'qarga') {
      const w = Math.sin(f.t * 11) * 13;
      cut(g, [[-26, -14], [-12, -20], [8, -21], [17, -15], [8, -9], [-10, -9]], '#39323c', 2);
      poly(g, [[15, -18], [28, -14], [15, -12]], '#c9a24a');
      oval(g, 11, -16.5, 1.8, 1.8, '#f7e9c8');
      cut(g, [[4, -18], [-2, -30 - w], [-17, -26 - w], [-10, -15]], '#544a56', 2);
    } else if (f.kind === 'mushuk') {
      const l = Math.sin(f.t * 9) * 4;
      g.strokeStyle = '#7b5a48';
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-18, -14);
      g.quadraticCurveTo(-34, -16, -30, -34 + Math.sin(f.t * 3) * 4);
      g.stroke();
      for (const [x, s] of [[-13, 1], [-7, -1], [9, 1], [14, -1]]) cut(g, [[x, -10], [x + 5, -10], [x + 4 + l * s, 0], [x - 1 + l * s, 0]], '#6d4e3e', 1);
      cut(g, [[-20, -19], [14, -21], [18, -10], [-18, -8]], '#8f6a54', 2);
      cut(g, [[8, -20], [8, -34], [14, -29], [20, -29], [26, -34], [27, -20], [18, -14]], '#8f6a54', 2);
      for (const x of [-10, -2, 6]) poly(g, [[x, -20], [x + 4, -20], [x + 2, -10]], '#6d4e3e');
      oval(g, 14, -23, 1.7, 2.2, '#f0d560');
      oval(g, 22, -23, 1.7, 2.2, '#f0d560');
    } else
      for (let i = 0; i < 6; i++) {
        const y = -i * 9 - 3, r = 7 + i * 4;
        oval(g, Math.sin(f.t * 9 + i * 0.9) * (3 + i), y, r, 5, i % 2 ? '#d9b98a' : '#c39a68');
      }
    g.restore();
    void th;
  }

  const font = (px: number, bold = false) => `${bold ? 800 : 600} ${px}px 'Saira ${bold ? 'C' : 'S'}', sans-serif`;
  function label(s: string, x: number, y: number, px: number, col: string, align: CanvasTextAlign = 'center', bold = false) {
    g.font = font(px, bold);
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = col;
    g.fillText(s, x, y);
  }
  function backdrop(th: Theme) {
    const n = th.sky.length;
    th.sky.forEach((c, i) => {
      const y = (VH * i * 0.62) / n - camY * 0.02;
      const pts: Pt[] = [[-10, i ? y : -10]];
      if (i) for (let x = -20; x < W + 60; x += 60) pts.push([x, y + Math.sin(x * 0.013 + i * 2 + camX * 0.0004) * 13]);
      pts.push([W + 60, i ? y : -10], [W + 60, VH + 10], [-10, VH + 10]);
      poly(g, pts, c);
    });
    oval(g, W * 0.76 - camX * 0.012, 86, 40, 40, tone(th.sky[0], 0.35));
    oval(g, W * 0.76 - camX * 0.012, 86, 30, 30, th.sun);
    for (let i = 0; i < 5; i++) {
      const x = ((((i * 257 + clock * 5 - camX * 0.06) % (W + 240)) + W + 240) % (W + 240)) - 120, y = 40 + i * 33;
      cut(g, [[x, y + 14], [x + 12, y + 3], [x + 34, y], [x + 52, y - 9], [x + 76, y - 3], [x + 96, y + 5], [x + 108, y + 14]], tone(th.sky[0], 0.5), 2);
    }
    hill(0.12, 0.72, 74, th.far, level === 2 ? 2 : 1);
    hill(0.26, 0.86, 56, th.mid, level === 2 ? 2 : level);
    hill(0.45, 1.0, 46, th.near, level === 2 ? 2 : level);
  }
  function drawWorld() {
    const th = THEMES[st.sky];
    g.setTransform(K, 0, 0, K, 0, 0);
    backdrop(th);
    g.save();
    g.translate(W / 2, VH / 2);
    g.scale(zoom, zoom);
    g.translate(-camX, -camY);
    const L = camX - W / 2 / zoom - 60, R = camX + W / 2 / zoom + 60, T = camY - VH / 2 / zoom - 80, B = camY + VH / 2 / zoom + 80;
    if (level === 3) {
      // Minora tanasi
      cut(g, [[60, 300], [90, st.box[2] + 470], [560, st.box[2] + 470], [590, 300]], '#c08a62', 8);
      for (let y = 0; y > -2040; y -= 170) {
        if (y > B || y < T - 170) continue;
        poly(g, [[74, y], [576, y], [576, y + 16], [74, y + 16]], '#3f8f94');
        for (let x = 84; x < 570; x += 28) poly(g, [[x, y + 8], [x + 9, y + 2], [x + 18, y + 8], [x + 9, y + 14]], '#f0d9a8');
        for (const x of [170, 325, 480]) poly(g, [[x - 20, y - 44], [x - 20, y - 88], [x, y - 108], [x + 20, y - 88], [x + 20, y - 44]], '#8a5c48');
      }
    }
    for (const w of st.winds) {
      const on = !w.group || w.group === group;
      if (w.x > R || w.x + w.w < L) continue;
      g.fillStyle = on ? 'rgba(255,255,255,.17)' : 'rgba(255,255,255,.05)';
      g.fillRect(w.x, w.y, w.w, w.h);
      if (on)
        for (let i = 0; i < w.h / 26; i++) {
          const y = w.y + w.h - ((i * 47 + clock * 190) % w.h), x = w.x + 9 + h1(i + w.x) * (w.w - 18), s = Math.sin(clock * 5 + i) * 5;
          poly(g, [[x + s, y], [x + s + 4, y + 13], [x + s - 1, y + 24], [x + s - 4, y + 12]], 'rgba(255,255,255,.62)');
        }
    }
    for (const p of st.plats) if (p.px < R && p.px + p.w > L && p.py < B) drawPlat(p, th);
    for (const s of st.springs) {
      const dip = Math.exp(-s.t * 5) * Math.cos(s.t * 26) * 24;
      cut(g, [[s.x - 5, s.y - 20], [s.x, s.y - 20], [s.x, st.floor + 100], [s.x - 5, st.floor + 100]], '#7b5030', 2);
      cut(g, [[s.x + s.w, s.y - 20], [s.x + s.w + 5, s.y - 20], [s.x + s.w + 5, st.floor + 100], [s.x + s.w, st.floor + 100]], '#7b5030', 2);
      g.strokeStyle = '#f5ead2';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(s.x, s.y - 6);
      g.quadraticCurveTo(s.x + s.w / 2, s.y + 10 + dip, s.x + s.w, s.y - 6);
      g.stroke();
      ['#c8553d', '#f3dcae', '#3f7f86'].forEach((c, i) => {
        const x = s.x + s.w * (0.14 + i * 0.27), y = s.y + 1 + dip * 0.5;
        cut(g, [[x, y], [x + s.w * 0.19, y + 1], [x + s.w * 0.18, y + 30], [x + s.w * 0.02, y + 28]], c, 2);
      });
    }
    for (const r of st.ropes) {
      const len = 46 + r.pull * 9;
      cut(g, [[r.x - 24, r.y + 74], [r.x - 20, r.y - 26], [r.x - 14, r.y - 26], [r.x - 12, r.y + 74]], '#7b5030', 2);
      cut(g, [[r.x - 22, r.y - 26], [r.x + 8, r.y - 26], [r.x + 8, r.y - 20], [r.x - 22, r.y - 20]], '#7b5030', 2);
      g.strokeStyle = '#d9b98a';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(r.x + 4, r.y - 20);
      g.quadraticCurveTo(r.x + 9 + Math.sin(clock * 2) * 3, r.y, r.x + 4, r.y - 20 + len);
      g.stroke();
      oval(g, r.x + 4, r.y - 18 + len, 5, 6, '#c8553d');
      for (let i = 0; i < 3; i++) oval(g, r.x - 12 + i * 9, r.y - 40, 3, 3, i < r.pull ? '#c8553d' : 'rgba(60,40,50,.25)');
    }
    for (const b of st.bells) {
      const a = Math.exp(-b.t * 2.4) * Math.sin(b.t * 16) * 0.6;
      cut(g, [[b.x - 24, b.y + 58], [b.x - 21, b.y - 34], [b.x - 16, b.y - 34], [b.x - 15, b.y + 58]], '#7b5030', 2);
      cut(g, [[b.x - 21, b.y - 34], [b.x + 8, b.y - 34], [b.x + 8, b.y - 29], [b.x - 21, b.y - 29]], '#7b5030', 2);
      g.save();
      g.translate(b.x + 1, b.y - 28);
      g.rotate(a);
      cut(g, [[-5, 0], [5, 0], [10, 17], [14, 24], [-14, 24], [-10, 17]], '#e0a83a', 2);
      oval(g, 0, 27, 4, 4, '#8a5a1f');
      g.restore();
    }
    for (const m of st.marks) {
      cut(g, [[m.x - 2, m.y], [m.x - 2, m.y - 74], [m.x + 2, m.y - 74], [m.x + 2, m.y]], '#7b5030', 2);
      const f = m.on ? Math.sin(clock * 4) * 3 : 0;
      cut(g, m.on ? [[m.x + 2, m.y - 74], [m.x + 32, m.y - 66 + f], [m.x + 2, m.y - 54]] : [[m.x + 2, m.y - 32], [m.x + 13, m.y - 22], [m.x + 2, m.y - 12]], m.on ? '#c8553d' : '#b9a78c', 2);
    }
    // Bosqich oxiri: laylak uchib o'tadigan bayroqli ustun yoki uya joyi
    if (level === 3) nest(st.end.x, st.end.y, totalGoods() + bag.chop + bag.latta + bag.ip, 0.9);
    else {
      const e = st.end;
      cut(g, [[e.x - 4, e.y], [e.x - 3, e.y - 150], [e.x + 3, e.y - 150], [e.x + 4, e.y]], '#7b5030', 3);
      for (let i = 0; i < 4; i++) cut(g, [[e.x + 3, e.y - 148 + i * 20], [e.x + 40 + Math.sin(clock * 3 + i) * 5, e.y - 142 + i * 20], [e.x + 3, e.y - 132 + i * 20]], ['#c8553d', '#f3dcae', '#3f7f86', '#e0a83a'][i], 2);
    }
    for (const o of st.goods) if (!o.got && o.x > L && o.x < R) goodIcon(o.k, o.x, o.y + Math.sin(clock * 2.4 + o.x) * 3);
    for (const d of drops) if (d.t < 5 || Math.floor(d.t * 8) % 2) goodIcon(d.k, d.x, d.y, 0.85);
    for (const f of st.feathers) if (!f.got) feather(f.x, f.y + Math.sin(clock * 2 + f.x) * 4, true);
    st.foes.forEach((f) => drawFoe(f, th));
    birds.forEach((b) => drawBird(b, b.slot));
    for (const b of bits) poly(g, [[b.x, b.y - b.r], [b.x + b.r, b.y], [b.x, b.y + b.r], [b.x - b.r * 0.6, b.y]], b.c);
    if (st.water) {
      const y = st.floor - 34;
      for (let k = 0; k < 2; k++) {
        const pts: Pt[] = [[L, B + 60]];
        for (let x = Math.floor(L / 30) * 30; x < R + 30; x += 15) pts.push([x, y + k * 14 + Math.sin(x * 0.05 + clock * (1.6 - k * 0.6) + k) * 4]);
        pts.push([R, B + 60]);
        poly(g, pts, k ? 'rgba(52,112,110,.92)' : 'rgba(112,170,160,.82)');
      }
    }
    for (const n of st.notes) {
      if (n.x < L - 100 || n.x > R + 100) continue;
      g.font = font(13);
      const w = g.measureText(n.s).width / 2 + 12;
      cut(g, [[n.x - w, n.y - 13], [n.x + w, n.y - 15], [n.x + w - 3, n.y + 13], [n.x - w + 3, n.y + 12]], '#fbf2dc', 2);
      label(n.s, n.x, n.y, 13, '#4a3540');
    }
    g.restore();
  }
  const totalGoods = () => save.goods.slice(0, 3).reduce((a, b) => a + b, 0);
  /** Uya: yig'ilgan narsalar soniga qarab kattalashadi */
  function nest(x: number, y: number, n: number, s: number) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    const w = 34 + Math.min(60, n) * 1.15, rows = 2 + Math.floor(n / 9);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 11; i++) {
        const q = h1(i * 3.1 + j * 17), a = (q - 0.5) * 0.7, cx = ((i - 5) / 5.5) * (w * (0.62 + j * 0.09)), cy = -5 - j * 7, l = 15 + q * 12;
        const dx = Math.cos(a) * l, dy = Math.sin(a) * l, k = i * 7 + j * 3;
        const col = k % 9 === 4 ? '#c8553d' : k % 11 === 5 ? '#3f7f86' : ['#8a5a35', '#a4714a', '#74492b'][k % 3];
        cut(g, [[cx - dx, cy - dy - 2.4], [cx + dx, cy + dy - 2.4], [cx + dx, cy + dy + 2.4], [cx - dx, cy - dy + 2.4]], col, 1.5);
      }
    g.restore();
  }
  function hud() {
    const n = (Object.keys(bag) as Good[]);
    cut(g, [[12, 12], [206, 10], [204, 46], [14, 48]], '#fbf2dc', 3);
    n.forEach((k, i) => (goodIcon(k, 34 + i * 62, 29, 0.72), label(String(bag[k]), 52 + i * 62, 30, 17, '#4a3540', 'left')));
    cut(g, [[W - 96, 11], [W - 12, 12], [W - 14, 48], [W - 94, 46]], '#fbf2dc', 3);
    st.feathers.forEach((f, i) => feather(W - 76 + i * 23, 28, f.got, 0.75));
    const t = clock - t0;
    if (t < 5) {
      g.globalAlpha = Math.min(1, (5 - t) * 1.5);
      cut(g, [[W / 2 - 190, 66], [W / 2 + 186, 62], [W / 2 + 190, 130], [W / 2 - 186, 134]], '#fbf2dc', 4);
      label(`${level + 1}. ${st.name}`, W / 2, 85, 25, '#c8553d', 'center', true);
      label(st.rule, W / 2, 114, 13, '#4a3540');
      g.globalAlpha = 1;
    }
  }
  function scenes() {
    g.setTransform(K, 0, 0, K, 0, 0);
    const T = clock - t0;
    if (mode === 'menu') {
      level = 0;
      camX = clock * 14;
      camY = 0;
      backdrop(THEMES[pick]);
      cut(g, [[W * 0.5 - 200, 34], [W * 0.5 + 204, 26], [W * 0.5 + 196, 122], [W * 0.5 - 194, 126]], '#fbf2dc', 6);
      label('Laylak uyi', W / 2, 66, 52, '#c8553d', 'center', true);
      label('Bahorgacha uyani bitir', W / 2, 105, 16, '#4a3540');
      STAGES.forEach((_, i) => {
        const x = W / 2 + (i - 1.5) * 138, open = i <= save.open, on = i === pick, y = 196 + (on ? -8 : 0);
        g.globalAlpha = open ? 1 : 0.45;
        cut(g, [[x - 60, y - 38], [x + 58, y - 42], [x + 61, y + 62], [x - 57, y + 66]], on ? '#fff9e9' : '#efe0c2', on ? 7 : 3);
        poly(g, [[x - 50, y - 29], [x + 49, y - 32], [x + 50, y + 18], [x - 49, y + 20]], THEMES[i].sky[1]);
        poly(g, [[x - 49, y + 20], [x - 28, y - 4], [x - 4, y + 10], [x + 20, y - 12], [x + 50, y + 18]], THEMES[i].mid);
        label(names[i], x, y + 34, 13, on ? '#c8553d' : '#4a3540');
        if (open) for (let k = 0; k < 3; k++) feather(x - 16 + k * 16, y + 51, save.feathers[i][k], 0.42);
        else label('yopiq', x, y + 51, 12, '#4a3540');
        g.globalAlpha = 1;
      });
      const y = 384;
      for (let i = 0; i < count; i++) drawBird({ x: W / 2 - 60 + i * 120, y, face: i ? -1 : 1, phase: 0, glide: Math.sin(clock * 0.8 + i * 2) > 0.8, vy: 0, peck: Math.max(0, Math.sin(clock * 1.3 + i * 3) - 0.92) * 3, squash: 0, flap: clock * 3, ground: true, vx: 0, spin: 0, hurt: 0, bubble: 0 }, i, 1.5);
      label('Chap-o‘ng: bosqich    Sakrash: boshlash', W / 2, 282, 15, '#4a2c28');
    } else {
      camX = 200;
      camY = 0;
      const keep = level;
      backdrop(THEMES[mode === 'oxir' ? 0 : 3]);
      level = keep;
      const all = mode === 'oxir' ? totalGoods() + save.goods[3] : save.goods.slice(0, level + 1).reduce((a, b) => a + b, 0);
      const X = W * 0.68;
      cut(g, [[X - 60, VH + 10], [X - 46, 262], [X + 46, 262], [X + 60, VH + 10]], '#d8a873', 6);
      cut(g, [[X - 66, 250], [X + 66, 250], [X + 60, 268], [X - 60, 268]], '#3f8f94', 4);
      const prev = mode === 'oxir' ? totalGoods() : save.goods.slice(0, level).reduce((a, b) => a + b, 0);
      nest(X, 252, Math.round(prev + (all - prev) * Math.min(1, T / 1.6)), 1.15);
      for (let i = 0; i < count; i++) drawBird({ x: X - 26 + i * 52, y: 230 - Math.min(30, all * 0.6), face: i ? -1 : 1, phase: 0, glide: mode === 'oxir', vy: 0, peck: Math.max(0, Math.sin(clock * 2 + i * 2) - 0.8), squash: 0, flap: clock * 3, ground: true, vx: 0, spin: 0, hurt: 0, bubble: 0 }, i, 1.25);
      cut(g, [[30, 86], [W * 0.46, 78], [W * 0.455, 312], [36, 318]], '#fbf2dc', 6);
      const cx = W * 0.24 + 4;
      label(mode === 'oxir' ? 'Uya bitdi' : 'Uya o‘smoqda', cx, 122, 32, '#c8553d', 'center', true);
      const lines = mode === 'oxir' ? ['Bahor keldi. Butun qishloq', 'laylaklarni kutib oldi.'] : [`${names[level]} o‘tildi.`, 'Keyingi manzil: ' + names[level + 1]];
      lines.forEach((s, i) => label(s, cx, 160 + i * 21, 15, '#4a3540'));
      label(`Yig‘ildi: ${bag.chop + bag.latta + bag.ip}   Uyada: ${all}`, cx, 218, 15, '#4a3540');
      const f = mode === 'oxir' ? save.feathers.flat() : save.feathers[level];
      f.forEach((on, i) => feather(cx + (i - (f.length - 1) / 2) * (f.length > 3 ? 18 : 28), 252, on, f.length > 3 ? 0.6 : 0.9));
      if (T > 1.2) label('Sakrash: davom etish', cx, 292, 15, '#c8553d');
    }
  }
  const names = ['Qishloq tomlari', 'Daryo bo‘yi', 'Tog‘ shamoli', 'Minora'];
  const turned = [false, false];
  function menu() {
    for (let i = 0; i < count; i++) {
      const x = pads[i].x, go = pads[i].hit(0) || pads[i].hit(1);
      if (mode === 'menu') {
        ctx.labels(i, ['Boshlash', 'Boshlash']);
        if (Math.abs(x) > 0.5 && !turned[i]) {
          turned[i] = true;
          pick = Math.max(0, Math.min(save.open, pick + Math.sign(x)));
          S.tone({ f: 440, len: 0.1, gain: 0.1, type: 'triangle' });
        } else if (Math.abs(x) < 0.3) turned[i] = false;
        if (go) return start(pick);
      } else if (go && clock - t0 > 1.2) {
        if (mode === 'uya') return start(level + 1);
        mode = 'menu';
        pick = 0;
        return;
      }
    }
  }

  let raf = 0, last = performance.now(), rest = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (paused) return;
    if (mode === 'oyin') {
      // Fizika bir xil qadamda: sekin ekranda ham sakrash balandligi o'zgarmaydi
      rest += dt;
      while (rest >= 1 / 120 && mode === 'oyin') {
        rest -= 1 / 120;
        clock += 1 / 120;
        world(1 / 120);
      }
      for (const b of bits) (b.t -= dt), (b.x += b.vx * dt), (b.y += b.vy * dt), (b.vy += 160 * dt);
      bits = bits.filter((b) => b.t > 0);
      drawWorld();
      hud();
    } else {
      clock += dt;
      airBed.set(0.01);
      menu();
      if ((mode as string) !== 'oyin') scenes();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = paper;
    g.fillRect(0, 0, cv.width, cv.height);
  };
  raf = requestAnimationFrame(loop);
  if (import.meta.env.DEV) Object.assign(window, { sinov: { get s() { return { mode, st, birds, bag, group, level, clock, t0 }; }, start, unlock: () => (save.open = 3) } });

  return {
    setPaused(on) {
      paused = on;
      last = performance.now();
      if (S.ctx) void (on ? S.ctx.suspend() : S.ctx.resume());
    },
    dispose() {
      cancelAnimationFrame(raf);
      stopMusic();
      ro.disconnect();
      cv.remove();
    },
  };
}
