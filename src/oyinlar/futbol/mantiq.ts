/**
 * Futbol mantig'i: to'p fizikasi, futbolchilar, jamoa aqli va qoidalar. Ko'rinishga bog'liq emas.
 * Maydon: x uzunasiga (±52.5), z eniga (±34), y yuqoriga; metr va soniya.
 */
import { FORMS, type Attr, type Club, type Man } from './jamoalar';

export const L = 52.5, B = 34, GW = 3.66, GH = 2.44, R = 0.11, BOX = 16.5, BOXW = 20.16;
export type Act = '' | 'kick' | 'pass' | 'header' | 'tackle' | 'slide' | 'fall' | 'dive' | 'throw' | 'joy' | 'sad' | 'hold' | 'trap';
export type RestartKind = 'kickoff' | 'throw' | 'corner' | 'goalkick' | 'free' | 'penalty';
export interface V { x: number; y: number; z: number }

export interface P {
  id: number; team: 0 | 1; slot: number; man: Man; gk: boolean;
  x: number; z: number; vx: number; vz: number; y: number; h: number;
  energy: number; act: Act; at: number; dur: number; side: number; dz: number; dy: number;
  cd: number; cards: number; off: boolean;
  tx: number; tz: number; fast: number; // istalgan joy va tezlik 0..1
  run: number; think: number; mark: number; stun: number; held: number;
}
export interface Kick { kind: 'pass' | 'through' | 'long' | 'shot' | 'clear' | 'head' | 'throw'; vx: number; vy: number; vz: number; sx: number; sy: number; sz: number; to: number; fired: boolean }
export interface Pad { x: number; z: number; down: (i: number) => boolean; hit: (i: number) => boolean }
export interface Stats { shots: number; target: number; passes: number; good: number; hold: number; fouls: number; corners: number; offs: number; yellow: number; red: number }
export type Ev =
  | { t: 'goal'; team: 0 | 1; by: P; own: boolean } | { t: 'whistle'; n: number } | { t: 'kick'; v: number } | { t: 'post' } | { t: 'net' } | { t: 'save'; by: P; caught: boolean }
  | { t: 'card'; by: P; red: boolean } | { t: 'foul'; by: P; on: P } | { t: 'offside'; by: P } | { t: 'out'; kind: RestartKind; team: 0 | 1 } | { t: 'shot'; by: P } | { t: 'tackle'; by: P }
  | { t: 'half' } | { t: 'full' } | { t: 'sub'; off: Man; on: Man; team: 0 | 1 } | { t: 'pen'; team: 0 | 1; ok: boolean } | { t: 'bounce'; v: number };
export interface TeamSet { club: Club; form: string; human: boolean }
export interface Setup { teams: [TeamSet, TeamSet]; users: (0 | 1)[]; skill: 0 | 1 | 2; minutes: number; wet: boolean; mode: 'match' | 'training'; shootout: boolean }
export interface User { team: 0 | 1; sel: number; charge: number; swap: number }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const hyp = Math.hypot;
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.82;
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class Match {
  players: P[] = [];
  bench: [Man[], Man[]] = [[], []];
  subsLeft: [number, number] = [3, 3];
  ball = { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
  /** to'pni oxirgi boshqargan o'yinchi (to'p unga yopishmaydi, u tegib boradi) */
  carrier: P | null = null;
  holder: P | null = null; // darvozabon qo'lida
  last: P | null = null;
  lastKick: { p: P; t: number } | null = null;
  score: [number, number] = [0, 0];
  half = 1;
  clock = 0; // o'yin soniyasi
  extra = 0;
  phase: 'restart' | 'play' | 'goal' | 'break' | 'over' | 'pens' = 'restart';
  phaseT = 0;
  restart: { kind: RestartKind; team: 0 | 1; x: number; z: number; taker: P; ready: boolean; t: number } | null = null;
  stats: [Stats, Stats];
  events: Ev[] = [];
  users: User[];
  scorers: { team: 0 | 1; name: string; min: number; own: boolean }[] = [];
  pens: { list: [boolean[], boolean[]]; turn: 0 | 1; live: boolean; t: number; winner: -1 | 0 | 1; aim: number; dive: number; kicked: boolean } | null = null;
  pending: { p: P; k: Kick } | null = null;
  private pass: { team: 0 | 1; from: P; to: number; offs: P[]; t: number } | null = null;
  private future: V[] = [];
  private futureT = 0;
  private aiT: [number, number] = [0, 0];
  private chaser: [P | null, P | null] = [null, null];
  private second: [P | null, P | null] = [null, null];
  private threat = { t: -1, z: 0, y: 0, react: 0 };
  private foulWait: { kind: RestartKind; team: 0 | 1; x: number; z: number; t: number } | null = null;
  private joyBy: P | null = null;
  private kickTeam: 0 | 1 = 0;
  time = 0;
  scale: number;

  constructor(public set: Setup) {
    const blank = (): Stats => ({ shots: 0, target: 0, passes: 0, good: 0, hold: 0, fouls: 0, corners: 0, offs: 0, yellow: 0, red: 0 });
    this.stats = [blank(), blank()];
    this.scale = 5400 / (set.minutes * 60);
    this.users = set.users.map((team) => ({ team, sel: -1, charge: -1, swap: 0 }));
    let id = 0;
    for (const t of [0, 1] as const) {
      const c = set.teams[t].club;
      this.bench[t] = c.squad.slice(11);
      for (let s = 0; s < 11; s++) {
        if (set.mode === 'training' && t === 1 && ![0, 2, 3, 6].includes(s)) continue;
        this.players.push({
          id: id++, team: t, slot: s, man: c.squad[s], gk: s === 0, x: 0, z: 0, vx: 0, vz: 0, y: 0, h: 0, energy: 1, act: '', at: 0, dur: 0, side: 1, dz: 0, dy: 0, cd: 0, cards: 0, off: false,
          tx: 0, tz: 0, fast: 0, run: 0, think: Math.random(), mark: -1, stun: 0, held: 0,
        });
      }
    }
    this.kickTeam = Math.random() < 0.5 ? 0 : 1;
    if (set.mode === 'training') this.kickTeam = 0;
    this.place(this.kickTeam);
    this.begin('kickoff', this.kickTeam, 0, 0);
    this.players.forEach((p) => ((p.x = p.tx), (p.z = p.tz)));
  }
  dir(t: number) {
    return (t === 0) === (this.half === 1) ? 1 : -1;
  }
  attr(p: P, k: keyof Attr) {
    return p.man.attr[k] * (0.86 + 0.14 * p.energy);
  }
  mates(t: number) {
    return this.players.filter((p) => p.team === t && !p.off);
  }
  keeper(t: number) {
    return this.players.find((p) => p.team === t && p.gk && !p.off) ?? this.mates(t)[0];
  }
  isHuman(t: number) {
    return this.users.some((u) => u.team === t);
  }
  userOf(p: P) {
    return this.users.find((u) => u.sel === p.id);
  }
  /** Kompyuter jamoasining kuchi: 0.75 oson, 1 o'rta, 1.2 qiyin */
  brain(t: number) {
    return this.isHuman(t) ? 1 : [0.72, 1, 1.22][this.set.skill];
  }
  attacking(t: number) {
    const o = this.holder ?? this.carrier ?? this.last;
    return this.restart ? this.restart.team === t : o ? o.team === t : false;
  }
  top(p: P) {
    return (6.1 + this.attr(p, 'pace') * 0.029) * (0.84 + 0.16 * p.energy) * (this.set.wet ? 0.97 : 1);
  }
  minute() {
    return Math.floor(this.clock / 60) + 1;
  }

  // -------------------------------------------------------------- to'xtashlar
  private stop() {
    const b = this.ball;
    b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
    this.carrier = this.holder = null;
    this.pending = null;
    this.pass = null;
    this.threat.t = -1;
    this.users.forEach((u) => (u.charge = -1));
  }
  begin(kind: RestartKind, team: 0 | 1, x: number, z: number) {
    this.stop();
    this.phase = 'restart';
    this.phaseT = 0;
    const d = this.dir(team);
    if (kind === 'corner') (x = d * (L - 0.4)), (z = Math.sign(z || 1) * (B - 0.4));
    if (kind === 'goalkick') (x = -d * (L - 5.5)), (z = Math.sign(z || 1) * 5);
    if (kind === 'penalty') (x = d * (L - 11)), (z = 0);
    if (kind === 'throw') (x = clamp(x, -L + 1, L - 1)), (z = Math.sign(z) * (B + 0.1));
    if (kind === 'free') (x = clamp(x, -L + 5.5, L - 5.5)), (z = clamp(z, -B + 1, B - 1));
    this.ball.x = x;
    this.ball.z = z;
    this.ball.y = R;
    const list = this.mates(team).filter((p) => kind === 'goalkick' || !p.gk);
    let taker = list[0];
    if (kind === 'goalkick') taker = this.keeper(team);
    else if (kind === 'penalty' || (kind === 'free' && hyp(d * L - x, z) < 30)) taker = list.reduce((a, q) => (q.man.attr.shot > a.man.attr.shot ? q : a));
    else if (kind === 'corner') taker = list.filter((p) => p.slot > 4).reduce((a, q) => (q.man.attr.pass > a.man.attr.pass ? q : a), list[list.length - 1]);
    else if (kind === 'kickoff') taker = list.find((p) => p.slot === 9) ?? list[list.length - 1];
    else taker = list.reduce((a, q) => (hyp(q.x - x, q.z - z) < hyp(a.x - x, a.z - z) ? q : a));
    this.restart = { kind, team, x, z, taker, ready: false, t: 0 };
    this.users.filter((u) => u.team === team).forEach((u, i) => (u.sel = i === 0 ? taker.id : (list.filter((p) => p !== taker).reduce((a, q) => (hyp(q.x - x, q.z - z) < hyp(a.x - x, a.z - z) ? q : a), list.find((p) => p !== taker)!).id)));
    this.spots();
  }
  /** Boshlang'ich joylar */
  private place(kick: 0 | 1) {
    for (const p of this.players) {
      if (p.off) continue;
      const [f, w] = FORMS[this.set.teams[p.team].form][p.slot], d = this.dir(p.team);
      p.tx = d * (p.gk ? -L + 2 : Math.min(-1.2, -L + 9 + f * 46));
      p.tz = w * 25 * d;
      if (p.team === kick && p.slot === 9) (p.tx = -d * 0.7), (p.tz = 0.4);
      if (p.team !== kick && hyp(p.tx, p.tz) < 9.6) p.tx = -d * 9.8;
      p.h = Math.atan2(d, 0);
    }
  }
  /** To'xtash paytidagi joylar */
  private spots() {
    const r = this.restart!;
    if (r.kind === 'kickoff') return this.place(r.team);
    const d = this.dir(r.team);
    this.shape(0);
    this.shape(1);
    const own = this.mates(r.team).filter((p) => p !== r.taker && !p.gk), opp = this.mates(1 - r.team).filter((p) => !p.gk);
    const gx = d * L;
    if (r.kind === 'corner') {
      const s = Math.sign(r.z);
      const at: [number, number][] = [[6, 1], [9.5, -3.5], [11, 4], [7, -6], [15, 0.5], [20, -8], [20, 9]];
      [...own].sort((a, b) => b.slot - a.slot).slice(0, 7).forEach((p, i) => ((p.tx = gx - d * at[i][0]), (p.tz = at[i][1] * s)));
      const df: [number, number][] = [[5, 1.5], [8.3, -3.2], [9.8, 4.2], [5.7, -5.6], [13.5, 1], [2, 3.4], [18, -4], [19, 8]];
      [...opp].sort((a, b) => a.slot - b.slot).slice(0, 8).forEach((p, i) => ((p.tx = gx - d * df[i][0]), (p.tz = df[i][1] * s)));
    } else if (r.kind === 'penalty') {
      [...own, ...opp].forEach((p, i) => ((p.tx = gx - d * (18.5 + (i % 3) * 1.6)), (p.tz = -15 + (i * 30) / 19)));
    } else if (r.kind === 'free' && hyp(gx - r.x, r.z) < 32) {
      // Devor
      const a = Math.atan2(-r.z, gx - r.x), wall = hyp(gx - r.x, r.z) < 26 ? 4 : 3;
      [...opp].sort((p, q) => hyp(p.x - r.x, p.z - r.z) - hyp(q.x - r.x, q.z - r.z)).slice(0, wall).forEach((p, i) => {
        const o = (i - (wall - 1) / 2) * 0.62 + 0.5 * Math.sign(r.z || 1);
        p.tx = r.x + Math.cos(a) * 9.2 - Math.sin(a) * o;
        p.tz = r.z + Math.sin(a) * 9.2 + Math.cos(a) * o;
        p.mark = -2;
      });
    }
    for (const p of opp) {
      const dx = p.tx - r.x, dz = p.tz - r.z, q = hyp(dx, dz), min = r.kind === 'throw' ? 3 : 9.3;
      if (q < min) (p.tx = r.x + (dx / (q || 1)) * min), (p.tz = r.z + (dz / (q || 1)) * min);
    }
    if (r.kind === 'throw') own.sort((a, b) => hyp(a.x - r.x, a.z - r.z) - hyp(b.x - r.x, b.z - r.z)).slice(0, 3).forEach((p, i) => ((p.tx = clamp(r.x + [d * 7, -d * 6, d * 1][i], -L, L)), (p.tz = r.z - Math.sign(r.z) * [5, 7, 12][i])));
    for (const t of [0, 1]) {
      const k = this.keeper(t);
      if (k !== r.taker) (k.tx = -this.dir(t) * (L - (r.kind === 'penalty' && t !== r.team ? 0.15 : 1.2))), (k.tz = r.kind === 'corner' && t !== r.team ? Math.sign(r.z) * 0.6 : 0);
    }
  }
  private stepRestart(dt: number, pads: Pad[]) {
    const r = this.restart!, b = this.ball, p = r.taker, d = this.dir(r.team);
    r.t += dt;
    const back = r.kind === 'kickoff' ? 0.55 : r.kind === 'throw' ? 0 : r.kind === 'penalty' || r.kind === 'free' ? 2.4 : 1.3;
    const ax = r.kind === 'corner' ? d : r.kind === 'goalkick' ? -d : r.kind === 'kickoff' ? -d : -d, az = r.kind === 'corner' ? Math.sign(r.z) * 0.8 : 0;
    if (!this.pending) (p.tx = r.x + ax * back * (r.kind === 'throw' ? 0 : 1)), (p.tz = r.z + az * back + (r.kind === 'throw' ? Math.sign(r.z) * 0.12 : 0));
    p.fast = 0.55;
    if (r.t > 3.2 && hyp(p.x - p.tx, p.z - p.tz) > 1.2) (p.x = p.tx), (p.z = p.tz), (p.vx = p.vz = 0);
    for (const q of this.players) if (q !== p && !q.off) {
      q.fast = r.t < 5 ? 0.62 : 0.3;
      if (r.kind === 'penalty' && r.t > 2 && hyp(q.x - q.tx, q.z - q.tz) > 2) (q.x = q.tx), (q.z = q.tz);
    }
    const there = hyp(p.x - p.tx, p.z - p.tz) < 0.7;
    if (there && !this.pending) {
      const want = r.kind === 'throw' ? Math.atan2(0, -Math.sign(r.z)) : Math.atan2(r.x - p.x || d * 0.01, r.z - p.z);
      p.h += angDiff(want, p.h) * Math.min(1, dt * 10);
    }
    if (r.kind === 'throw' && there) {
      p.act = 'hold';
      b.x = p.x;
      b.z = p.z - Math.sign(r.z) * 0.1;
      b.y = p.man.tall + 0.22;
    }
    r.ready = there && r.t > (r.kind === 'penalty' ? 2.3 : 0.9);
    if (!r.ready || this.pending) return;
    const ui = this.users.findIndex((u) => u.team === r.team), u = this.users[ui];
    if (u && r.t < 14) {
      u.sel = p.id;
      const pad = pads[ui];
      if (r.kind !== 'throw' && r.kind !== 'kickoff') {
        if (pad.hit(3)) u.charge = 0;
        if (u.charge >= 0) {
          u.charge = Math.min(1, u.charge + dt * 1.15);
          if (!pad.down(3) || u.charge >= 1) return this.shoot(p, u.charge, pad.x, pad.z), void (u.charge = -1);
          return;
        }
      }
      if (r.kind === 'penalty') return void (pad.hit(0), pad.hit(1), pad.hit(2));
      const dirA = hyp(pad.x, pad.z) > 0.3 ? Math.atan2(pad.x, pad.z) : r.kind === 'corner' ? Math.atan2(gxOf(d) - r.x, -r.z) : p.h;
      if (pad.hit(0)) this.passTo(p, dirA, 'pass');
      else if (pad.hit(1)) this.passTo(p, dirA, 'through');
      else if (pad.hit(2)) this.passTo(p, dirA, 'long');
      return;
    }
    const wait = { kickoff: 0.6, throw: 1.1, corner: 2.6, goalkick: 1.6, free: 2.2, penalty: 3.2 }[r.kind];
    if (r.t < wait) return;
    if (r.kind === 'penalty') return this.shoot(p, 0.45 + Math.random() * 0.3, 0, (Math.random() < 0.5 ? -1 : 1) * (0.55 + Math.random() * 0.4));
    if (r.kind === 'free' && hyp(d * L - r.x, r.z) < 28) return this.shoot(p, 0.5 + Math.random() * 0.2, 0, rnd(0.9));
    if (r.kind === 'corner') return this.passTo(p, Math.atan2(d * (L - 8) - r.x, rnd(5) - r.z), 'long');
    if (r.kind === 'goalkick' && Math.random() < 0.45) return this.passTo(p, Math.atan2(d, rnd(0.8)), 'long');
    this.aiPass(p, true) || this.passTo(p, Math.atan2(d, -Math.sign(r.z) * 0.8), 'pass');
  }
  private live() {
    this.phase = this.pens ? 'pens' : 'play';
    if (this.pens) this.pens.kicked = true;
    this.restart = null;
    this.phaseT = 0;
  }

  // -------------------------------------------------------------- zarba va paslar
  private kickOff(p: P, k: Kick, act: Act, dur: number) {
    p.act = act;
    p.at = 0;
    p.dur = dur;
    p.side = this.ball.x * Math.cos(p.h) - this.ball.z * Math.sin(p.h) > p.x * Math.cos(p.h) - p.z * Math.sin(p.h) ? 1 : -1;
    this.pending = { p, k };
    if (hyp(k.vx, k.vz) > 1) p.h += angDiff(Math.atan2(k.vx, k.vz), p.h) * 0.7;
  }
  private noise(p: P, skill: number) {
    const near = this.nearest(1 - p.team, p.x, p.z);
    const press = near ? clamp(1.8 - hyp(near.x - p.x, near.z - p.z), 0, 1.5) : 0;
    return ((104 - skill) / 100) * (1 + press * 0.55) * (1.25 - 0.25 * p.energy) * (this.isHuman(p.team) ? 0.85 : [1.35, 1, 0.8][this.set.skill]);
  }
  /** Yo'nalishdagi eng qulay sherik */
  private target(p: P, a: number, kind: Kick['kind']): P | null {
    let best: P | null = null, bs = 1e9;
    for (const q of this.mates(p.team)) {
      if (q === p) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz);
      if (d < 2.5 || d > (kind === 'long' ? 60 : 42)) continue;
      const off = Math.abs(angDiff(Math.atan2(dx, dz), a));
      if (off > 1.15) continue;
      const s = off * (kind === 'long' ? 26 : 22) + (kind === 'long' ? Math.abs(d - 30) * 0.35 : d * 0.32) + (q.gk ? 14 : 0);
      if (s < bs) (bs = s), (best = q);
    }
    return best;
  }
  passTo(p: P, a: number, kind: 'pass' | 'through' | 'long', q: P | null = this.target(p, a, kind)) {
    const b = this.ball, d0 = this.dir(p.team), thr = this.restart?.kind === 'throw';
    const roll = this.set.wet ? 2.3 : 3.1;
    let tx: number, tz: number;
    if (q) {
      let lead = clamp(hyp(q.x - p.x, q.z - p.z) / (kind === 'long' ? 17 : 13), 0.2, 2);
      if (kind === 'through') lead = lead * 1.1 + 0.55;
      tx = q.x + q.vx * lead * 0.9;
      tz = q.z + q.vz * lead * 0.9;
      if (kind === 'through') {
        const k = clamp((d0 * L - d0 * 5 - q.x) * d0, 0, 11);
        tx = q.x + d0 * k * 0.8 + q.vx * 0.5;
        tz = q.z + q.vz * 0.7 - Math.sign(q.z) * 1.2;
      }
    } else {
      const d = kind === 'long' ? 32 : 15;
      tx = p.x + Math.sin(a) * d;
      tz = p.z + Math.cos(a) * d;
    }
    tx = clamp(tx, -L + 1, L - 1);
    tz = clamp(tz, -B + 1, B - 1);
    const err = this.noise(p, this.attr(p, 'pass'));
    let dx = tx - b.x, dz = tz - b.z;
    const d = Math.max(1, hyp(dx, dz)), ang = Math.atan2(dx, dz) + gauss() * err * (kind === 'long' ? 0.11 : 0.085);
    dx = Math.sin(ang);
    dz = Math.cos(ang);
    const k: Kick = { kind: thr ? 'throw' : kind, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0, to: q ? q.id : -1, fired: false };
    if (thr) {
      const v = clamp(4.5 + d * 0.62, 6, 15) * (1 + gauss() * err * 0.1);
      (k.vx = dx * v), (k.vz = dz * v), (k.vy = 2.2 + d * 0.06);
    } else if (kind === 'long') {
      const th = d > 24 ? 0.62 : 0.75, v = Math.sqrt((9.8 * d) / Math.sin(2 * th)) * (1.05 + d * 0.0052) * (1 + gauss() * err * 0.12);
      (k.vx = dx * v * Math.cos(th)), (k.vz = dz * v * Math.cos(th)), (k.vy = v * Math.sin(th));
      (k.sx = -dz * 22), (k.sz = dx * 22);
    } else {
      const v = clamp(Math.sqrt((kind === 'through' ? 14 : 42) + 2 * roll * d) * 1.07, 6, 23) * (1 + gauss() * err * 0.12);
      (k.vx = dx * v), (k.vz = dz * v), (k.vy = 0.25);
    }
    this.kickOff(p, k, thr ? 'throw' : kind === 'long' ? 'kick' : 'pass', thr ? 0.55 : kind === 'long' ? 0.55 : 0.4);
  }
  /** Zarba: kuch 0..1, joystik burchakni ko'rsatadi, to'p shu tomonga egiladi */
  shoot(p: P, power: number, sx: number, sz: number) {
    const b = this.ball, d = this.dir(p.team), gx = d * L, far = hyp(gx - b.x, b.z);
    const err = this.noise(p, this.attr(p, 'shot')) * (1 + Math.max(0, power - 0.72) * 2.4);
    void sx;
    const auto = Math.abs(sz) < 0.2 ? (this.keeper(1 - p.team).z > 0 ? -0.55 : 0.55) : clamp(sz, -1, 1) * 0.86;
    let tz = auto * GW + gauss() * err * far * 0.155;
    let ty = 0.25 + power * 1.75 + Math.abs(gauss()) * err * far * 0.12 * power;
    const v = 15.5 + power * 13 + this.attr(p, 'shot') * 0.055;
    const curl = clamp(Math.abs(sz) < 0.2 ? gauss() * 0.4 : sz, -1, 1) * (this.restart ? 1.25 : 0.8) * clamp(far / 22, 0.2, 1.2);
    // Egilish oldindan hisobga olinadi: to'p tashqaridan burchakka qaytadi
    const t = far / (v * 0.88);
    const spin = curl * 34 * -d;
    const bend = 0.0042 * Math.abs(spin) * v * t * t * 0.5 * Math.sign(curl);
    tz -= bend * 0.9;
    ty += 4.9 * t * t * 0.86 + far * 0.006;
    const dx = gx - b.x, dz = tz - b.z, q = hyp(dx, dz) || 1;
    const vy = (ty - b.y) / t;
    this.kickOff(p, { kind: 'shot', vx: (dx / q) * v, vz: (dz / q) * v, vy: Math.max(0.3, vy), sx: 0, sy: spin, sz: 0, to: -1, fired: false }, 'kick', 0.62);
  }
  private header(p: P, k: 'goal' | 'clear' | 'mate') {
    const d = this.dir(p.team), b = this.ball;
    let tx = d * L, tz = rnd(3), v = 13.5, vy = -0.8;
    if (k === 'clear') (tx = p.x + d * 16), (tz = p.z + Math.sign(p.z || 1) * 10), (v = 12), (vy = 4.2);
    else if (k === 'mate') {
      const q = this.target(p, p.h, 'pass');
      (tx = q ? q.x : p.x + d * 8), (tz = q ? q.z : p.z), (v = 9.5), (vy = 2.4);
    }
    const a = Math.atan2(tx - b.x, tz - b.z) + gauss() * this.noise(p, this.attr(p, 'shot')) * 0.16;
    this.kickOff(p, { kind: k === 'goal' ? 'shot' : 'head', vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy, sx: 0, sy: 0, sz: 0, to: -1, fired: false }, 'header', 0.55);
  }
  private fire() {
    const { p, k } = this.pending!, b = this.ball;
    const at = p.act === 'throw' ? 0.32 : p.act === 'header' ? 0.16 : p.act === 'pass' ? 0.1 : 0.17;
    if (!this.restart && p.act !== 'kick' && p.act !== 'pass' && p.act !== 'header' && p.act !== 'throw') return void (this.pending = null);
    if (p.at < at) {
      if (this.restart && this.restart.kind !== 'throw') {
        // To'xtagan to'pga yugurib keladi
        p.vx = (b.x - p.x) * 5;
        p.vz = (b.z - p.z) * 5;
      }
      return;
    }
    this.pending = null;
    if (!this.restart && !this.holder && (hyp(b.x - p.x, b.z - p.z) > 1.45 || (p.act === 'header' ? b.y < 0.9 || b.y > 2.9 : b.y > 1.5))) return;
    const st = this.stats[p.team];
    const kind = this.restart?.kind;
    this.holder = null;
    (b.vx = k.vx), (b.vy = k.vy), (b.vz = k.vz), (b.wx = k.sx), (b.wy = k.sy), (b.wz = k.sz);
    if (p.act !== 'throw' && p.act !== 'header') b.y = Math.max(b.y, R + 0.02);
    this.last = p;
    this.carrier = null;
    this.lastKick = { p, t: this.time };
    p.cd = 0.45;
    this.events.push({ t: 'kick', v: hyp(k.vx, k.vy, k.vz) });
    if (k.kind === 'shot') {
      st.shots++;
      this.events.push({ t: 'shot', by: p });
      this.pass = null;
      this.shotBy = p;
    } else {
      if (k.kind !== 'clear' && k.kind !== 'head') st.passes++;
      this.pass = { team: p.team, from: p, to: k.to, offs: kind === 'throw' || kind === 'corner' || kind === 'goalkick' ? [] : this.offsides(p), t: this.time };
      const u = this.users.find((q) => q.team === p.team && (q.sel === p.id || this.users.filter((w) => w.team === p.team).length === 1));
      const q = this.players.find((w) => w.id === k.to);
      if (u && q && !q.gk && !this.users.some((w) => w !== u && w.sel === q.id)) u.sel = q.id;
    }
    if (this.restart) this.live();
    this.futureT = 0;
  }
  shotBy: P | null = null;
  private offLine(t: number) {
    // Raqibning oxiridan ikkinchi o'yinchisi
    const d = this.dir(t);
    const xs = this.mates(1 - t).map((p) => p.x * d).sort((a, b) => b - a);
    return Math.max(xs[1] ?? 0, this.ball.x * d, 0);
  }
  private offsides(from: P) {
    if (this.set.mode === 'training') return [];
    const d = this.dir(from.team), line = this.offLine(from.team);
    return this.mates(from.team).filter((p) => p !== from && p.x * d > line + 0.25);
  }
  private nearest(t: number, x: number, z: number, skip?: (p: P) => boolean) {
    let best: P | null = null, bd = 1e9;
    for (const p of this.players) {
      if (p.team !== t || p.off || skip?.(p)) continue;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) (bd = d), (best = p);
    }
    return best;
  }

  // -------------------------------------------------------------- jamoa aqli
  /** Chiziqlar to'pga qarab suriladi */
  private shape(t: 0 | 1) {
    const d = this.dir(t), b = this.ball, bx = (b.x * d) / L, att = this.attacking(t), form = FORMS[this.set.teams[t].form];
    const line = this.offLine(t) - 0.6;
    for (const p of this.mates(t)) {
      if (p.gk) continue;
      const [f, w] = form[p.slot];
      let x = (f - 0.42) * 105 * (att ? 0.6 : 0.5) + bx * L * (att ? 0.56 : 0.45) + (att ? 5 : -2);
      let z = w * (att ? 28 : 21) * d + b.z * (att ? 0.18 : 0.34);
      if (p.slot <= 4 && !att) x = Math.min(x, b.x * d - 2);
      if (p.run > 0 && att) (x = Math.max(x, line + 7)), (z = z * 0.72);
      else x = Math.min(x, Math.max(line, f * 20));
      p.tx = clamp(x, -L + 4, L - 3) * d;
      p.tz = clamp(z, -B + 2, B - 2);
      p.mark = -1;
    }
  }
  private plan(t: 0 | 1) {
    const d = this.dir(t), b = this.ball, me = this.mates(t), att = this.attacking(t), owner = this.holder ?? this.carrier;
    const smart = this.brain(t);
    this.shape(t);
    // To'pga eng tez yetadigan ikki kishi
    const times = me.filter((p) => !p.gk && p.stun <= 0).map((p) => ({ p, t: this.reach(p)[2] })).sort((a, q) => a.t - q.t);
    this.chaser[t] = times[0]?.p ?? null;
    this.second[t] = times[1]?.p ?? null;
    if (this.pass && this.pass.team === t && this.pass.to >= 0) {
      const q = me.find((p) => p.id === this.pass!.to);
      if (q && !q.gk && this.reach(q)[2] < (times[0]?.t ?? 0) + 0.8) this.chaser[t] = q;
    }
    const line = this.offLine(t);
    if (att) {
      for (const p of me) {
        if (p.gk || p === owner) continue;
        // Hujumchi himoya orqasiga yuguradi
        p.run -= 0.12;
        const f = FORMS[this.set.teams[t].form][p.slot][0];
        if (p.run < -1.2 && f > 0.5 && b.x * d > -22 && Math.random() < 0.17 * smart) p.run = 1.6 + Math.random();
        if (p.run < -2 && f > 0.35 && f <= 0.5 && b.x * d > 5 && Math.random() < 0.04) p.run = 1.4;
      }
      if (owner) {
        // Yaqin ikki sherik pas uchun ochiladi
        const help = me.filter((p) => p !== owner && !p.gk && p.run <= 0).sort((a, q) => hyp(a.x - b.x, a.z - b.z) - hyp(q.x - b.x, q.z - b.z)).slice(0, 3);
        help.forEach((p, i) => {
          const a = Math.atan2(d, 0) + [0.75, -0.85, 2.6][i] * (p.z > b.z ? -1 : 1) * d * -1, r = [12, 14, 11][i];
          const hx = b.x + Math.sin(a) * r, hz = clamp(b.z + Math.cos(a) * r, -B + 2, B - 2);
          p.tx = p.tx * 0.45 + hx * 0.55;
          p.tz = p.tz * 0.45 + hz * 0.55;
          const foe = this.nearest(1 - t, p.tx, p.tz);
          if (foe && hyp(foe.x - p.tx, foe.z - p.tz) < 3) (p.tx += (p.tx - foe.x) * 0.8), (p.tz += (p.tz - foe.z) * 0.8);
          if (p.tx * d > line) p.tx = (line - 0.4) * d;
        });
      }
    } else {
      // Odam ushlash: raqib bilan darvoza orasida turadi
      const opp = this.mates(1 - t).filter((p) => !p.gk && p !== owner).sort((a, q) => a.x * -d - q.x * -d).reverse();
      const free = me.filter((p) => !p.gk && p !== this.chaser[t]);
      for (const o of opp) {
        if (o.x * d > 14) continue;
        let best: P | null = null, bd = 15;
        for (const p of free) {
          if (p.mark >= 0) continue;
          const q = hyp(p.tx - o.x, p.tz - o.z);
          if (q < bd) (bd = q), (best = p);
        }
        if (!best) continue;
        best.mark = o.id;
        const gx = -d * L, dx = gx - o.x, dz = -o.z, q = hyp(dx, dz) || 1, gap = clamp(hyp(o.x - b.x, o.z - b.z) * 0.12, 1.1, 4) / Math.sqrt(smart);
        const k = clamp((o.x * -d + 20) / 40, 0.35, 0.9);
        best.tx = best.tx * (1 - k) + (o.x + (dx / q) * gap) * k;
        best.tz = best.tz * (1 - k) + (o.z + (dz / q) * gap) * k;
      }
    }
  }
  /** To'pni qayerda va qachon ushlab oladi */
  private reach(p: P): [number, number, number] {
    const v = this.top(p) * 0.95;
    for (let i = 0; i < this.future.length; i++) {
      const f = this.future[i], t = i * 0.1;
      if (f.y > 2.3) continue;
      const lead = 0.25;
      if (hyp(f.x - p.x - p.vx * lead, f.z - p.z - p.vz * lead) < v * Math.max(0, t - 0.1) + 0.7) return [f.x, f.z, t];
    }
    const f = this.future[this.future.length - 1] ?? this.ball;
    return [f.x, f.z, 3 + hyp(f.x - p.x, f.z - p.z) / v];
  }
  private laneSafe(ax: number, az: number, bx: number, bz: number, t: number, air = false) {
    // Pas yo'liga raqib qanchalik yaqin
    const dx = bx - ax, dz = bz - az, d = hyp(dx, dz) || 1;
    let m = 9;
    for (const o of this.players) {
      if (o.team === t || o.off) continue;
      const k = clamp(((o.x - ax) * dx + (o.z - az) * dz) / (d * d), 0.02, 1);
      if (air && k < 0.8) continue;
      const q = hyp(ax + dx * k - o.x, az + dz * k - o.z) - k * d * 0.16;
      if (q < m) m = q;
    }
    return m;
  }
  private aiPass(p: P, must = false): boolean {
    const d = this.dir(p.team), b = this.ball, line = this.offLine(p.team), smart = this.brain(p.team);
    let best: { q: P; kind: 'pass' | 'through' | 'long'; s: number } | null = null;
    for (const q of this.mates(p.team)) {
      if (q === p || (q.gk && !must && b.x * d > -25)) continue;
      const D = hyp(q.x - b.x, q.z - b.z);
      if (D < 4 || D > 48) continue;
      const off = q.x * d > line + 0.3;
      if (off && this.restart?.kind !== 'throw') continue;
      const foe = this.nearest(1 - p.team, q.x, q.z), open = foe ? clamp(hyp(foe.x - q.x, foe.z - q.z), 0, 8) : 8;
      const fwd = (q.x - b.x) * d;
      const up = clamp(fwd, -14, 22) * 0.095 + (q.x * d > 25 ? 0.8 : 0);
      const lane = this.laneSafe(b.x, b.z, q.x, q.z, p.team);
      const opts: { kind: 'pass' | 'through' | 'long'; s: number }[] = [];
      if (D < 34) opts.push({ kind: 'pass', s: up + clamp(lane, -1, 3) * 0.75 + open * 0.13 - D * 0.02 });
      if (q.run > 0 && D < 34 && q.x * d > line - 9 && line < 44) opts.push({ kind: 'through', s: 1.5 + clamp(this.laneSafe(b.x, b.z, q.x + d * 8, q.z, p.team), -1, 3) * 0.6 + up * 0.6 });
      if (D > 22) opts.push({ kind: 'long', s: up * 0.8 + open * 0.17 + clamp(this.laneSafe(b.x, b.z, q.x, q.z, p.team, true), -1, 2) * 0.3 - 0.4 });
      if (Math.abs(b.z) > 14 && b.x * d > 32 && q.x * d > 36 && Math.abs(q.z) < 12) opts.push({ kind: 'long', s: 2.4 + open * 0.1 });
      for (const o of opts) {
        const s = o.s + gauss() * (1.1 / smart);
        if (!best || s > best.s) best = { q, kind: o.kind, s };
      }
    }
    if (!best || (!must && best.s < 0.9)) return false;
    this.passTo(p, Math.atan2(best.q.x - p.x, best.q.z - p.z), best.kind, best.q);
    return true;
  }
  /** To'p bilan turgan kompyuter futbolchisi */
  private decide(p: P, dt: number) {
    const d = this.dir(p.team), b = this.ball, gx = d * L, far = hyp(gx - b.x, b.z), smart = this.brain(p.team);
    const foe = this.nearest(1 - p.team, p.x, p.z, (q) => q.gk), press = foe ? hyp(foe.x - p.x, foe.z - p.z) : 9;
    p.think -= dt;
    p.held += dt;
    // Yurish yo'nalishi: darvozaga, raqibdan qochib
    let bs = -1e9, ba = Math.atan2(d, 0);
    const goalA = Math.atan2(gx - p.x, -p.z * (far < 30 ? 1 : 0.25));
    for (let i = -4; i <= 4; i++) {
      const a = goalA + i * 0.38, x = p.x + Math.sin(a) * 6, z = p.z + Math.cos(a) * 6;
      let s = Math.cos(a - goalA) * 2.2;
      if (Math.abs(z) > B - 1.5 || Math.abs(x) > L - 1) s -= 5;
      for (const o of this.players) if (o.team !== p.team && !o.off) {
        const q = hyp(o.x + o.vx * 0.3 - x, o.z + o.vz * 0.3 - z), q2 = hyp(o.x - (p.x + Math.sin(a) * 2.5), o.z - (p.z + Math.cos(a) * 2.5));
        s -= Math.max(0, 5 - q) * 0.4 + Math.max(0, 2.2 - q2) * 1.2;
      }
      if (s > bs) (bs = s), (ba = a);
    }
    p.tx = p.x + Math.sin(ba) * 8;
    p.tz = p.z + Math.cos(ba) * 8;
    p.fast = bs > 0.9 && (press > 4 || (p.x * d > 5 && press > 2.2)) ? 1 : 0.66;
    if (p.think > 0 || p.act) return;
    p.think = (0.16 + Math.random() * 0.2) / smart;
    // Zarba
    if (far < 31) {
      const wide = Math.abs(Math.atan2(GW - b.z, Math.abs(gx - b.x)) - Math.atan2(-GW - b.z, Math.abs(gx - b.x)));
      const clear = this.laneSafe(b.x, b.z, gx, clamp(b.z, -2, 2), p.team) > -1.6 ? 1 : 0.55;
      const s = wide * 1.5 * clear * (0.7 + this.attr(p, 'shot') / 220) + (far < 12 ? 0.35 : 0);
      if (Math.random() < s * (far < 18 ? 1.9 : 0.85) * Math.sqrt(smart)) return this.shoot(p, clamp(0.3 + far * 0.017 + rnd(0.12), 0.25, 0.85), 0, (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5));
    }
    if (p.x * d < -30 && press < 2.2 && Math.random() < 0.35) return this.passTo(p, Math.atan2(d, Math.sign(p.z) * 0.6), 'long');
    const eager = press < 2.6 ? 0.75 : press < 5 ? 0.3 : 0.1 + p.held * 0.09;
    if (Math.random() < eager) this.aiPass(p, press < 1.7);
  }
  private keeperAi(k: P, dt: number) {
    const t = k.team, d = this.dir(t), b = this.ball, gx = -d * L;
    if (k.act === 'dive' || k.stun > 0) return;
    if (this.holder === k) {
      k.held += dt;
      k.tx = k.x;
      k.tz = k.z;
      const u = this.users.findIndex((q) => q.team === t);
      if (u >= 0 && k.held < 5) return;
      if (k.held > 1.4) {
        k.held = 0;
        if (Math.random() < 0.6 && this.aiPass(k, true)) return;
        this.passTo(k, Math.atan2(d, rnd(0.7)), 'long');
      }
      return;
    }
    // Burchakni yopish: to'p bilan darvoza o'rtasi chizig'ida
    const dx = b.x - gx, D = hyp(dx, b.z), out = clamp(D * 0.13, 0.6, this.attacking(t) ? 12 : 5.2);
    k.tx = gx + (dx / (D || 1)) * out;
    k.tz = clamp((b.z / (D || 1)) * out, -3.1, 3.1);
    k.fast = 0.75;
    // Jarima maydonidagi egasiz to'pga chiqadi
    const [rx, rz, rt] = this.reach(k);
    const inBox = Math.abs(rx - gx) < BOX - 1.5 && Math.abs(rz) < BOXW - 2;
    const foe = this.chaser[1 - t];
    if (inBox && !this.holder && this.threat.t < 0) {
      const ft = foe ? this.reach(foe)[2] : 9;
      const own = this.carrier?.team === t;
      if (!own && (rt < ft - 0.15 || (this.carrier && this.carrier.team !== t && hyp(this.carrier.x - gx, this.carrier.z) < 11 && D < 12))) (k.tx = rx), (k.tz = rz), (k.fast = 1);
    }
    // Zarbaga sakrash
    const th = this.threat;
    if (th.t >= 0) {
      th.react -= dt;
      const dz = th.z - k.z;
      if (th.react <= 0 && th.t < 0.62) {
        k.act = 'dive';
        k.at = 0;
        k.dur = Math.abs(dz) < 0.7 ? 0.6 : 1.15;
        k.dz = dz;
        k.dy = th.y;
        k.side = Math.sign(dz) || 1;
        const need = Math.max(0, Math.abs(dz) - 1.25) / Math.max(0.3, th.t);
        const can = 0.75 + this.attr(k, 'def') * 0.024;
        k.vz = Math.sign(dz) * Math.min(need, can);
        k.vx = 0;
        k.h = Math.atan2(d, 0);
      } else if (th.react <= 0.05) (k.tz = clamp(th.z, k.z - 0.5, k.z + 0.5)), (k.tx = k.x), (k.fast = 0.6);
    }
  }

  // -------------------------------------------------------------- to'pga tegish
  private pads: Pad[] = [];
  private ballTouch(dt: number) {
    const b = this.ball, v = hyp(b.vx, b.vz);
    // Darvozabon sakragan paytda
    for (const t of [0, 1] as const) {
      const k = this.keeper(t);
      if (!k || this.holder === k || (this.lastKick?.p === k && this.time - this.lastKick.t < 0.6)) continue;
      const d = this.dir(t), inBox = Math.abs(b.x + d * L) < BOX && Math.abs(b.z) < BOXW;
      if (!inBox) continue;
      const own = this.last?.team === t && this.pass && this.lastKick?.p.team === t && this.last !== k;
      let hit = false;
      if (k.act === 'dive' && k.at > 0.04 && k.at < 0.8) {
        const s = Math.min(1, k.at / 0.3), rz = k.side * (Math.abs(k.dz) < 0.7 ? 0.5 : 1.3 * s);
        const a = clamp((b.z - k.z) * Math.sign(rz || 1), 0, Math.abs(rz)) * Math.sign(rz || 1);
        const hy = Math.abs(k.dz) < 0.7 ? clamp(b.y, 0.2, 2.35) : 0.35 + (k.dy - 0.3) * Math.min(1, Math.abs(a) / 1.2) + 0.25;
        hit = Math.abs(b.x - k.x) < 0.65 && Math.abs(b.z - k.z - a) < 0.28 && Math.abs(b.y - clamp(hy, 0.15, 2.5)) < 0.46;
      } else if (!k.act && k.cd <= 0) hit = hyp(b.x - k.x, b.z - k.z) < 0.85 && b.y < 2.35;
      if (!hit || k.cd > 0) continue;
      if (own && v < 14) continue; // sherik pasi: oyoqda qabul qiladi
      const speed = hyp(b.vx, b.vy, b.vz), shot = this.shotBy && this.shotBy.team !== t;
      const caught = speed < 13 || Math.random() < 0.35 + (this.attr(k, 'def') - 60) * 0.009 - (speed - 20) * 0.04 - Math.abs(k.dz) * 0.09;
      if (shot && speed > 6) {
        this.stats[1 - t].target++;
        this.events.push({ t: 'save', by: k, caught });
      }
      this.shotBy = null;
      this.pass = null;
      this.threat.t = -1;
      this.last = k;
      if (caught) {
        this.holder = k;
        this.carrier = null;
        k.held = 0;
        b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
        if (this.users.some((u) => u.team === t)) this.users.find((u) => u.team === t)!.sel = k.id;
      } else {
        b.vx = d * (3 + Math.random() * 6);
        b.vz = (Math.sign(b.z - k.z) || 1) * (4 + Math.random() * 7);
        b.vy = 1.5 + Math.random() * 3;
        k.cd = 0.7;
      }
      return;
    }
    if (this.holder) return;
    // Futbolchilar
    let best: P | null = null, bd = 9;
    for (const p of this.players) {
      if (p.off || p.cd > 0 || p.stun > 0 || (p.act && p.act !== 'trap')) continue;
      const fx = p.x + Math.sin(p.h) * 0.3, fz = p.z + Math.cos(p.h) * 0.3, D = hyp(b.x - fx, b.z - fz);
      const r = b.y < 0.55 ? 0.78 : b.y < 1.5 ? 0.62 : 0;
      const head = b.y > 1.45 && b.y < p.man.tall + 0.72 && D < 0.85;
      if (D > r && !head) continue;
      const c = this.carrier;
      if (c && c !== p && c.team !== p.team && c.cd < 0.3 && hyp(b.x - c.x, b.z - c.z) < 1.15 && !head) continue;
      const s = D + (p === c ? -0.35 : 0);
      if (s < bd) (bd = s), (best = p);
    }
    // Tez uchgan to'p gavdaga urilib qaytadi
    if (!best) return;
    const p = best, u = this.userOf(p);
    if (this.pass) {
      if (this.pass.offs.includes(p)) return this.offside(p);
      if (p.team === this.pass.team && p !== this.pass.from) this.stats[p.team].good++;
      if (p !== this.pass.from) this.pass = null;
    }
    const d = this.dir(p.team);
    if (b.y > 1.45) {
      const near = Math.abs(d * L - b.x) < 15 && Math.abs(b.z) < 12;
      this.last = p;
      this.carrier = null;
      const defend = b.x * d < -30;
      if (this.pending) return;
      if (u && this.pads[this.users.indexOf(u)]?.down(3)) return this.header(p, near ? 'goal' : 'clear');
      return this.header(p, near && Math.random() < 0.85 ? 'goal' : defend ? 'clear' : 'mate');
    }
    const rel = hyp(b.vx - p.vx, b.vz - p.vz);
    if (rel > 21 && Math.random() < 0.6) {
      // Zarbani to'sdi
      this.last = p;
      p.cd = 0.4;
      const a = Math.atan2(-b.vx, -b.vz) + rnd(1.1);
      b.vx = Math.sin(a) * rel * 0.3;
      b.vz = Math.cos(a) * rel * 0.3;
      b.vy = 1 + Math.random() * 3;
      this.shotBy = null;
      return;
    }
    if (this.carrier !== p) {
      p.held = 0;
      p.think = 0.12 + Math.random() * 0.25;
      if (this.carrier && this.carrier.team !== p.team) p.think = 0.05;
      if (u === undefined && !p.gk) {
        const w = this.users.find((q) => q.team === p.team && !this.users.some((o) => o !== q && o.sel === p.id));
        const pair = this.users.filter((q) => q.team === p.team);
        if (w && pair.length === 1) w.sel = p.id;
        else if (pair.length > 1) pair.reduce((a, q) => (this.dist(q.sel, p) < this.dist(a.sel, p) ? q : a)).sel = p.id;
      }
    }
    this.last = this.carrier = p;
    if (this.shotBy && this.shotBy !== p) this.shotBy = null;
    // Keyingi qadamdagi oyoq oldiga suradi: to'p o'z fizikasi bilan yumalaydi
    const want = hyp(p.tx - p.x, p.tz - p.z), sp = hyp(p.vx, p.vz);
    const first = rel > 6;
    const T = sp > 6.5 ? 0.5 : sp > 3 ? 0.36 : 0.26;
    let ax = 0, az = 0;
    if (want > 0.4) {
      const m = Math.min(this.top(p) * (p.fast || 0.6) * 0.92, sp + 2.6);
      ax = ((p.tx - p.x) / want) * m;
      az = ((p.tz - p.z) / want) * m;
    }
    const mx = (p.vx + ax) / 2, mz = (p.vz + az) / 2, ml = hyp(mx, mz);
    const lead = ml > 0.6 ? 0.42 + ml * 0.055 : 0.42;
    const hx = ml > 0.6 ? mx / ml : Math.sin(p.h), hz = ml > 0.6 ? mz / ml : Math.cos(p.h);
    const err = first ? this.noise(p, this.attr(p, 'pass')) * rel * 0.05 : 0;
    const gx = p.x + mx * T + hx * lead + rnd(err), gz = p.z + mz * T + hz * lead + rnd(err);
    const roll = this.set.wet ? 1.1 : 1.45;
    b.vx = (gx - b.x) / T + hx * roll * T * 0.6;
    b.vz = (gz - b.z) / T + hz * roll * T * 0.6;
    if (b.y > 0.35) b.vy = Math.min(b.vy, -1.2);
    else if (b.vy > 0) b.vy *= 0.2;
    b.wx = b.vz / R;
    b.wz = -b.vx / R;
    b.wy = 0;
    p.cd = T * 0.72;
    if (first) this.events.push({ t: 'bounce', v: 2 });
    void dt;
  }
  private dist(id: number, p: P) {
    const q = this.players.find((w) => w.id === id);
    return q ? hyp(q.x - p.x, q.z - p.z) : 1e9;
  }
  private offside(p: P) {
    this.stats[p.team].offs++;
    this.events.push({ t: 'offside', by: p }, { t: 'whistle', n: 1 });
    this.wait('free', (1 - p.team) as 0 | 1, p.x, p.z, 1.1);
  }
  /** Hushtakdan keyin biroz kutib, to'xtash holatiga o'tadi */
  private wait(kind: RestartKind, team: 0 | 1, x: number, z: number, t: number) {
    this.foulWait = { kind, team, x, z, t };
    this.pass = null;
    this.shotBy = null;
  }
  private foul(by: P, on: P, hard: boolean) {
    const d = this.dir(on.team), t = on.team;
    this.stats[by.team].fouls++;
    on.act = 'fall';
    on.at = 0;
    on.dur = 1.7;
    on.stun = 1.7;
    this.events.push({ t: 'whistle', n: 1 }, { t: 'foul', by, on });
    const inBox = d * L - on.x * d < BOX * 1 && Math.abs(on.z) < BOXW && (d * L - on.x) * d < BOX;
    const r = Math.random(), last = (d * L - on.x) * d < 30 && this.mates(by.team).filter((p) => !p.gk && p.x * d > on.x * d).length === 0;
    if (last && r < 0.45) this.card(by, true);
    else if (r < (hard ? 0.38 : 0.12)) this.card(by, false);
    this.wait(inBox ? 'penalty' : 'free', t, on.x, on.z, 1.5);
  }
  private card(p: P, red: boolean) {
    p.cards++;
    if (!red) this.stats[p.team].yellow++;
    if (red || p.cards >= 2) {
      this.stats[p.team].red++;
      this.events.push({ t: 'card', by: p, red: true });
      if (this.mates(p.team).length > 7) {
        p.off = true;
        if (p.gk) {
          const q = this.mates(p.team).find((w) => w.slot === 9) ?? this.mates(p.team)[0];
          q.gk = true;
          q.slot = 0;
        }
        this.users.forEach((u) => u.sel === p.id && (u.sel = -1));
      }
    } else this.events.push({ t: 'card', by: p, red: false });
  }
  private tackles(dt: number) {
    const b = this.ball;
    for (const p of this.players) {
      if (p.off || (p.act !== 'tackle' && p.act !== 'slide')) continue;
      const slide = p.act === 'slide', c = this.carrier && this.carrier.team !== p.team ? this.carrier : null;
      if (p.at < (slide ? 0.08 : 0.1) || p.at > (slide ? 0.62 : 0.3) || p.held > 0) continue;
      const fx = p.x + Math.sin(p.h) * (slide ? 0.75 : 0.45), fz = p.z + Math.cos(p.h) * (slide ? 0.75 : 0.45);
      const ballNear = hyp(b.x - fx, b.z - fz) < (slide ? 0.8 : 0.85) && b.y < 0.7 && !this.holder;
      const foe = this.nearest(1 - p.team, fx, fz, (q) => q.act === 'fall' || q.act === 'dive'), body = foe && hyp(foe.x - fx, foe.z - fz) < (slide ? 0.62 : 0.4);
      const behind = c ? Math.cos(angDiff(p.h, c.h)) > 0.55 : false;
      if (ballNear) {
        p.held = 1;
        const skill = this.attr(p, 'def') - (c ? (this.attr(c, 'pass') + this.attr(c, 'pace')) / 2 : 40);
        const ok = Math.random() < (slide ? 0.74 : 0.56) + skill * 0.008 - (behind ? 0.28 : 0) + (this.isHuman(p.team) ? 0.08 : (this.brain(p.team) - 1) * 0.25);
        if (ok || !c) {
          if (c) (c.stun = slide ? 0.5 : 0.3), (c.cd = 0.6);
          this.last = p;
          this.pass = null;
          this.events.push({ t: 'tackle', by: p });
          const a = p.h + rnd(0.5), v = slide ? 7 : 3.4;
          b.vx = Math.sin(a) * v + p.vx * 0.3;
          b.vz = Math.cos(a) * v + p.vz * 0.3;
          b.vy = slide ? 0.8 : 0.1;
          this.carrier = slide ? null : p;
          p.cd = slide ? 0.5 : 0.12;
          continue;
        }
        if (c && Math.random() < (slide ? 0.4 : 0.07) + (behind ? 0.25 : 0)) return this.foul(p, c, slide);
        p.stun = slide ? 0 : 0.35;
      } else if (body && slide && foe && !this.foulWait) {
        p.held = 1;
        const mine = foe === c || hyp(foe.x - b.x, foe.z - b.z) < 3;
        if (Math.random() < 0.72) return this.foul(p, foe, mine);
      }
    }
    void dt;
  }

  // -------------------------------------------------------------- fizika
  private fly(b: { x: number; y: number; z: number; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number }, dt: number, real: boolean) {
    const v = hyp(b.vx, b.vy, b.vz), kd = 0.0118 * v, km = 0.0042;
    b.vx += (-kd * b.vx + km * (b.wy * b.vz - b.wz * b.vy)) * dt;
    b.vy += (-9.81 - kd * b.vy + km * (b.wz * b.vx - b.wx * b.vz)) * dt;
    b.vz += (-kd * b.vz + km * (b.wx * b.vy - b.wy * b.vx)) * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.y < R) {
      b.y = R;
      if (b.vy < -1.1) {
        if (real && b.vy < -2) this.events.push({ t: 'bounce', v: -b.vy });
        b.vy *= this.set.wet ? -0.5 : -0.6;
        const slip = 0.82;
        b.vx = b.vx * slip + b.wz * -R * (1 - slip) * -1 * -1;
        b.vz = b.vz * slip + b.wx * R * (1 - slip);
      } else {
        b.vy = 0;
        const s = hyp(b.vx, b.vz), roll = (this.set.wet ? 0.9 : 1.35) + s * 0.075;
        const k = s > 0 ? Math.max(0, s - roll * dt) / s : 0;
        b.vx *= k;
        b.vz *= k;
        b.wx = b.vz / R;
        b.wz = -b.vx / R;
      }
    }
    b.wy *= 1 - 0.25 * dt;
  }
  private physics(dt: number) {
    const b = this.ball;
    if (this.holder) {
      const k = this.holder;
      b.x = k.x + Math.sin(k.h) * 0.36;
      b.z = k.z + Math.cos(k.h) * 0.36;
      b.y = k.act === 'dive' ? Math.max(0.3, 0.9 - k.at) : 1.12;
      return;
    }
    if (this.restart) return;
    for (let i = 0; i < 2; i++) {
      const ox = b.x;
      this.fly(b, dt / 2, true);
      this.posts();
      this.lines(ox);
      if (this.phase === 'restart') return;
    }
  }
  private inGoal = 0;
  private posts() {
    const b = this.ball, r = 0.06 + R;
    for (const s of [-1, 1]) {
      const gx = s * L;
      if (Math.abs(b.x - gx) > 3) continue;
      const bounce = (nx: number, ny: number, nz: number, q: number) => {
        const vn = b.vx * nx + b.vy * ny + b.vz * nz;
        b.x += nx * (r - q);
        b.y += ny * (r - q);
        b.z += nz * (r - q);
        if (vn < 0) {
          b.vx -= 1.65 * vn * nx;
          b.vy -= 1.65 * vn * ny;
          b.vz -= 1.65 * vn * nz;
          if (vn < -3) this.events.push({ t: 'post' });
        }
      };
      for (const z of [-GW - 0.06, GW + 0.06]) {
        const dx = b.x - gx, dz = b.z - z, q = hyp(dx, dz);
        if (q < r && b.y < GH + 0.1) bounce(dx / q, 0, dz / q, q);
      }
      const dx = b.x - gx, dy = b.y - GH - 0.06, q = hyp(dx, dy);
      if (q < r && Math.abs(b.z) < GW + 0.1) bounce(dx / q, dy / q, 0, q);
      // To'r: yon, orqa va tepasi
      const deep = (b.x - gx) * s;
      if (this.inGoal === s) {
        const D = 2 - b.y * 0.35;
        let hit = false;
        if (deep > D) (b.x = gx + s * D), (b.vx *= -0.12), (hit = true);
        if (Math.abs(b.z) > GW - R) (b.z = Math.sign(b.z) * (GW - R)), (b.vz *= -0.12), (hit = true);
        if (b.y > GH - R) (b.y = GH - R), (b.vy = -Math.abs(b.vy) * 0.2), (hit = true);
        if (hit) (b.vx *= 0.6), (b.vz *= 0.6), (b.vy *= 0.8), this.events.push({ t: 'net' });
      } else if (deep > 0.15 && deep < 2.1 && Math.abs(b.z) < GW + 0.25 && b.y < GH + 0.1) {
        // Tashqaridan to'rga tegdi
        if (Math.abs(b.z) > GW - 0.2) (b.z = Math.sign(b.z) * (GW + 0.25)), (b.vz *= -0.1);
        this.events.push({ t: 'net' });
      }
    }
  }
  private lines(ox: number) {
    const b = this.ball;
    if (this.phase !== 'play' && this.phase !== 'pens') return;
    if (this.foulWait) {
      if (Math.abs(b.x) > L + 0.3 && Math.abs(b.z) < GW && b.y < GH) this.inGoal = Math.sign(b.x);
      return;
    }
    if (Math.abs(b.x) > L + R) {
      const s = Math.sign(b.x) as 1 | -1;
      if (Math.abs(ox) <= L + R && Math.abs(b.z) < GW && b.y < GH) {
        this.inGoal = s;
        return this.goal(s);
      }
      if (this.phase === 'pens') return;
      const def = (this.dir(0) === s ? 1 : 0) as 0 | 1, byDef = this.last?.team === def;
      if (byDef) this.stats[1 - def].corners++;
      const kind = byDef ? 'corner' : 'goalkick', team = (byDef ? 1 - def : def) as 0 | 1;
      this.shotBy = null;
      this.events.push({ t: 'out', kind, team });
      if (this.set.mode === 'training') return this.wait('kickoff', 0, 0, 0, 1);
      this.wait(kind, team, b.x, b.z, 0.9);
    } else if (Math.abs(b.z) > B + R && this.phase === 'play') {
      const team = (1 - (this.last?.team ?? 0)) as 0 | 1;
      this.events.push({ t: 'out', kind: 'throw', team });
      if (this.set.mode === 'training') return this.wait('throw', 0, b.x, b.z, 0.5);
      this.wait('throw', team, b.x, b.z, 0.5);
    }
  }
  private goal(s: number) {
    const team = (this.dir(0) === s ? 0 : 1) as 0 | 1;
    if (this.phase === 'pens') return void (this.pens!.live = false, this.penDone(true));
    const by = this.shotBy ?? this.last!;
    const own = by.team !== team;
    this.score[team]++;
    if (this.shotBy) this.stats[team].target++;
    this.scorers.push({ team, name: by.man.name, min: Math.min(this.minute(), this.half === 1 ? 45 : 90), own });
    this.events.push({ t: 'goal', team, by, own }, { t: 'net' }, { t: 'whistle', n: 1 });
    this.phase = 'goal';
    this.phaseT = 0;
    this.kickTeam = (1 - team) as 0 | 1;
    this.joyBy = own ? null : by;
    this.carrier = null;
    this.shotBy = null;
    this.pass = null;
    for (const p of this.players) if (!p.off && p.act !== 'dive') (p.act = p.team === team ? (p === by ? 'joy' : '') : Math.random() < 0.4 ? 'sad' : ''), (p.at = 0), (p.dur = 6);
  }

  private move(p: P, dt: number) {
    p.cd -= dt;
    p.stun = Math.max(0, p.stun - dt);
    if (p.act) {
      p.at += dt;
      if (p.at > p.dur && p.act !== 'hold') (p.act = ''), (p.at = 0), (p.held = 0);
    }
    let gx = 0, gz = 0;
    const max = this.top(p);
    const dx = p.tx - p.x, dz = p.tz - p.z, D = hyp(dx, dz);
    if (D > 0.12) {
      const s = Math.min(max * p.fast * (this.carrier === p ? 0.93 : 1), D * 3.4);
      gx = (dx / D) * s;
      gz = (dz / D) * s;
    }
    let acc = 5.6 + this.attr(p, 'pace') * 0.035;
    if (p.act === 'slide') (acc = 3.4), (gx = gz = 0);
    else if (p.act === 'dive') (acc = p.at < 0.35 ? 0 : 7), (gx = gz = 0);
    else if (p.act === 'fall') (acc = 6), (gx = gz = 0);
    else if (p.act === 'kick' || p.act === 'pass' || p.act === 'header' || p.act === 'throw') (gx *= 0.45), (gz *= 0.45);
    else if (p.act === 'tackle') (gx *= 0.7), (gz *= 0.7);
    if (p.stun > 0 && p.act !== 'slide') (gx *= 0.25), (gz *= 0.25);
    if (p.act === 'joy' && p.at < 3.4) (gx = this.dir(p.team) * 5 * (1 - p.at / 3.4)), (gz = (Math.sign(p.z) || 1) * 5.5 * (1 - p.at / 3.4));
    const ax = gx - p.vx, az = gz - p.vz, A = hyp(ax, az);
    // Tez yugurayotganda burilish qiyinroq
    const lim = acc * dt * (1.25 - Math.min(0.45, hyp(p.vx, p.vz) * 0.045));
    const k = A > lim ? lim / A : 1;
    p.vx += ax * k;
    p.vz += az * k;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.x = clamp(p.x, -L - 4, L + 4);
    p.z = clamp(p.z, -B - 4, B + 4);
    const sp = hyp(p.vx, p.vz);
    if (p.act !== 'dive' && p.act !== 'slide' && p.act !== 'fall') {
      const b = this.ball, face = sp > 1.4 && !(p.gk && sp < 4.5) ? Math.atan2(p.vx, p.vz) : Math.atan2(b.x - p.x, b.z - p.z);
      if (!this.restart || this.restart.taker !== p) p.h += clamp(angDiff(face, p.h), -9 * dt, 9 * dt);
    }
    // Charchoq: yugurishga va chidamlilikka qarab
    if (this.phase === 'play') p.energy = clamp(p.energy - ((dt * this.scale) / 5400) * (0.25 + (sp / 8) ** 2 * 1.35) * (1.5 - p.man.attr.stam / 125), 0.25, 1);
  }
  private crowd() {
    const a = this.players;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const p = a[i], q = a[j];
      if (p.off || q.off || p.act === 'slide' || q.act === 'slide' || p.act === 'fall' || q.act === 'fall') continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz);
      if (d < 0.68 && d > 0.001) {
        const k = (0.68 - d) / d / 2;
        p.x -= dx * k;
        p.z -= dz * k;
        q.x += dx * k;
        q.z += dz * k;
      }
    }
  }

  // -------------------------------------------------------------- boshqaruv
  private control(u: User, pad: Pad, dt: number) {
    let p = this.players.find((q) => q.id === u.sel && !q.off);
    const t = u.team, others = this.users.filter((w) => w !== u).map((w) => w.sel), b = this.ball;
    u.swap -= dt;
    const pickNear = () => this.mates(t).filter((q) => !q.gk && !others.includes(q.id)).sort((a, q) => this.reach(a)[2] + hyp(a.x - b.x, a.z - b.z) * 0.04 - this.reach(q)[2] - hyp(q.x - b.x, q.z - b.z) * 0.04)[0];
    if (!p || (p.gk && this.holder !== p && this.carrier !== p)) (p = pickNear()), (u.sel = p?.id ?? -1);
    if (!p) return;
    const att = this.attacking(t), m = hyp(pad.x, pad.z);
    const mine = this.carrier === p || this.holder === p;
    // To'p raqibda va tanlangan odam juda uzoqda qolsa o'zi almashadi
    if (!att && u.swap < -1.2 && hyp(p.x - b.x, p.z - b.z) > 22) {
      const q = pickNear();
      if (q && q !== p) (p = q), (u.sel = q.id), (u.swap = 0);
    }
    if (this.holder !== p) {
      p.tx = p.x + pad.x * 7;
      p.tz = p.z + pad.z * 7;
      p.fast = m < 0.12 ? 0 : clamp(m, 0.35, 1) * (pad.down(4) && p.energy > 0.27 ? 1 : 0.68);
      // Kelayotgan pasga joystik bo'sh bo'lsa o'zi yuradi
      if (m < 0.12 && this.chaser[t] === p && !this.carrier && att) {
        const [x, z] = this.reach(p);
        (p.tx = x), (p.tz = z), (p.fast = 0.9);
      }
    } else if (m > 0.3) p.h += clamp(angDiff(Math.atan2(pad.x, pad.z), p.h), -5 * dt, 5 * dt);
    const a = m > 0.25 ? Math.atan2(pad.x, pad.z) : p.h;
    const soon = !this.carrier && this.pass?.team === t && hyp(p.x - b.x, p.z - b.z) < 2.4;
    if (att && (mine || soon || u.charge >= 0)) {
      const can = !p.act && !this.pending && (mine || hyp(p.x - b.x, p.z - b.z) < 1.35);
      if (pad.hit(3)) u.charge = 0;
      if (u.charge >= 0) {
        u.charge = Math.min(1, u.charge + dt * 1.25);
        if (!pad.down(3) || u.charge >= 1) {
          if (can && b.y < 1.45) {
            if (this.holder === p) this.passTo(p, a, 'long');
            else this.shoot(p, u.charge, pad.x, pad.z);
            u.charge = -1;
          } else if (!mine && !soon) u.charge = -1;
          else if (u.charge >= 1) u.charge = 0.99;
        }
        return;
      }
      if (!can) return;
      if (pad.hit(0)) this.passTo(p, a, 'pass');
      else if (pad.hit(1)) this.passTo(p, a, 'through');
      else if (pad.hit(2)) this.passTo(p, a, 'long');
      return;
    }
    u.charge = -1;
    if (att) {
      // To'psiz hujumda: tugma bosilsa sherik pas beradi (bir jamoadagi ikki kishi)
      if (pad.hit(0) && this.carrier && !this.userOf(this.carrier) && !this.carrier.act) this.passTo(this.carrier, Math.atan2(p.x - this.carrier.x, p.z - this.carrier.z), 'pass', p);
      if (pad.hit(2)) {
        const q = pickNear();
        if (q) u.sel = q.id;
      }
      pad.hit(1);
      pad.hit(3);
      return;
    }
    if (pad.hit(2)) {
      const list = this.mates(t).filter((q) => !q.gk && !others.includes(q.id) && q !== p).sort((x, y) => hyp(x.x - b.x, x.z - b.z) - hyp(y.x - b.x, y.z - b.z));
      if (list[0]) (u.sel = list[0].id), (u.swap = 1.5);
      return;
    }
    if (!p.act && p.stun <= 0) {
      if (pad.hit(0)) (p.act = 'tackle'), (p.at = 0), (p.dur = 0.5), (p.held = 0), hyp(b.x - p.x, b.z - p.z) < 3 && (p.h += angDiff(Math.atan2(b.x - p.x, b.z - p.z), p.h) * 0.7);
      else if (pad.hit(1)) this.slideTackle(p);
    }
    pad.hit(3);
  }
  private slideTackle(p: P) {
    const b = this.ball;
    if (hyp(b.x - p.x, b.z - p.z) < 5) p.h += angDiff(Math.atan2(b.x + b.vx * 0.2 - p.x, b.z + b.vz * 0.2 - p.z), p.h) * 0.8;
    p.act = 'slide';
    p.at = 0;
    p.dur = 1.15;
    p.held = 0;
    const v = Math.max(6.4, hyp(p.vx, p.vz) + 0.8);
    p.vx = Math.sin(p.h) * v;
    p.vz = Math.cos(p.h) * v;
  }
  /** Kompyuter boshqaradigan futbolchilar */
  private drive(dt: number, pads: Pad[]) {
    const b = this.ball;
    for (const t of [0, 1] as const) {
      this.aiT[t] -= dt;
      if (this.aiT[t] <= 0) {
        this.plan(t);
        this.aiT[t] = 0.12;
      }
      const c = this.chaser[t], att = this.attacking(t), smart = this.brain(t);
      const foe = this.carrier && this.carrier.team !== t ? this.carrier : null;
      const pressing = this.users.some((u, i) => u.team === t && !att && pads[i].down(3));
      for (const p of this.mates(t)) {
        if (this.userOf(p) && !(p.gk && this.holder !== p)) continue;
        if (p.gk) {
          this.keeperAi(p, dt);
          continue;
        }
        if (this.carrier === p) {
          if (this.set.mode === 'training' && t === 1) p.fast = 0;
          else this.decide(p, dt);
          continue;
        }
        const D = hyp(p.tx - p.x, p.tz - p.z);
        p.fast = clamp(D / 9, 0.25, att && p.run > 0 ? 1 : 0.88);
        const go = p === c && !(this.carrier && this.carrier.team === t) && !this.holder;
        const also = p === this.second[t] && foe && (pressing || (smart > 1.1 && b.x * this.dir(t) < 10));
        const userChases = this.users.some((u) => u.team === t && u.sel === c?.id);
        if (go || also || (pressing && userChases && p === this.second[t])) {
          if (foe) {
            // Raqib bilan darvoza orasidan yaqinlashadi
            const gx = -this.dir(t) * L, dx = gx - foe.x, dz = -foe.z, q = hyp(dx, dz) || 1, near = hyp(p.x - b.x, p.z - b.z);
            const gap = near < 3 ? 0.2 : 1.5;
            p.tx = b.x + foe.vx * 0.25 + (dx / q) * gap;
            p.tz = b.z + foe.vz * 0.25 + (dz / q) * gap;
            p.fast = near > 5 ? 1 : 0.86;
            if (near < 1.45 && !p.act && p.stun <= 0 && p.cd <= 0 && Math.random() < dt * [1.1, 2.1, 3.3][this.isHuman(t) ? 1 : this.set.skill]) (p.act = 'tackle'), (p.at = 0), (p.dur = 0.5), (p.held = 0);
            else if (near < 3 && near > 1.5 && !p.act && Math.random() < dt * 0.11 * smart && hyp(foe.vx, foe.vz) > 4.5) this.slideTackle(p);
          } else {
            const [x, z] = this.reach(p);
            (p.tx = x), (p.tz = z), (p.fast = 1);
          }
        }
      }
    }
  }
  private watchShot() {
    // To'p darvoza chizig'ini qachon va qayerdan kesib o'tadi
    const b = this.ball, th = this.threat, s = Math.sign(b.vx);
    const was = th.t;
    th.t = -1;
    if (this.holder || Math.abs(b.vx) < 5 || Math.abs(b.x) > L) return;
    const t = (s * L - s * 0.5 - b.x) / b.vx;
    if (t < 0 || t > 1.5) return;
    const i = clamp(t * 10, 0, this.future.length - 1.01), f = this.future[Math.floor(i)], g = this.future[Math.ceil(i)] ?? f, k = i % 1;
    if (!f) return;
    const z = f.z + (g.z - f.z) * k, y = f.y + (g.y - f.y) * k;
    if (Math.abs(z) > GW + 0.9 || y > GH + 0.7) return;
    const def = this.dir(0) === s ? 1 : 0;
    if (this.last?.team === def && !this.shotBy) return;
    th.t = t;
    th.z = z;
    th.y = y;
    if (was < 0) th.react = (0.57 - this.attr(this.keeper(def), 'def') * 0.0017) / Math.sqrt(this.brain(def)) + Math.random() * 0.06;
  }

  // -------------------------------------------------------------- almashtirish va vaqt
  substitute(t: 0 | 1, offId: number, benchIdx: number) {
    const p = this.players.find((q) => q.id === offId && q.team === t && !q.off), m = this.bench[t][benchIdx];
    if (!p || !m || this.subsLeft[t] <= 0) return false;
    this.subsLeft[t]--;
    this.events.push({ t: 'sub', off: p.man, on: m, team: t });
    this.bench[t].splice(benchIdx, 1);
    p.man = m;
    p.energy = 1;
    p.cards = 0;
    return true;
  }
  private autoSubs() {
    for (const t of [0, 1] as const) {
      if (this.isHuman(t) || this.subsLeft[t] <= 0 || this.clock < 3300) continue;
      const tired = this.mates(t).filter((p) => !p.gk).sort((a, b) => a.energy - b.energy)[0];
      if (!tired || tired.energy > 0.66 || Math.random() < 0.4) continue;
      const role = tired.slot < 5 ? 'def' : tired.slot < 8 ? 'pass' : 'shot';
      let best = -1;
      this.bench[t].forEach((m, i) => m.num !== 12 && (best < 0 || m.attr[role] > this.bench[t][best].attr[role]) && (best = i));
      if (best >= 0) this.substitute(t, tired.id, best);
    }
  }
  startHalf() {
    this.half = 2;
    this.clock = 2700;
    this.extra = 0;
    this.kickTeam = (1 - this.firstKick) as 0 | 1;
    this.place(this.kickTeam);
    this.players.forEach((p) => {
      p.energy = Math.min(1, p.energy + 0.12);
      if (!p.off) (p.x = p.tx), (p.z = p.tz), (p.vx = p.vz = 0), (p.act = '');
    });
    this.inGoal = 0;
    this.begin('kickoff', this.kickTeam, 0, 0);
  }
  private firstKick: 0 | 1 = this.kickTeam;

  startPens() {
    this.pens = { list: [[], []], turn: 0, live: false, t: 0, winner: -1, aim: 0, dive: 0, kicked: false };
    this.half = 1;
    this.phase = 'pens';
    this.setPen();
  }
  private setPen() {
    const s = this.pens!;
    this.stop();
    this.inGoal = 0;
    s.live = false;
    s.t = 0;
    s.dive = 0;
    // Hammasi bitta (x+) darvozaga tepiladi
    this.half = s.turn === 0 ? 1 : 2;
    const list = this.mates(s.turn).filter((p) => !p.gk).sort((a, b) => b.man.attr.shot - a.man.attr.shot), taker = list[s.list[s.turn].length % list.length];
    this.players.forEach((p, i) => {
      (p.act = ''), (p.stun = 0), (p.vx = p.vz = 0), (p.cd = 0);
      (p.x = p.tx = 2 + (p.team ? 1.5 : -1.5)), (p.z = p.tz = -8 + (i % 11) * 1.6);
      p.h = Math.PI / 2;
    });
    const k = this.keeper(1 - s.turn), other = this.keeper(s.turn);
    (k.x = k.tx = L - 0.15), (k.z = k.tz = 0), (k.h = -Math.PI / 2);
    (other.x = other.tx = L - 6), (other.z = other.tz = 24);
    this.ball.x = L - 11;
    this.ball.z = 0;
    this.ball.y = R;
    (taker.x = taker.tx = L - 13.6), (taker.z = taker.tz = 0.5);
    this.restart = { kind: 'penalty', team: s.turn, x: L - 11, z: 0, taker, ready: false, t: 0 };
    this.users.forEach((u) => ((u.charge = -1), (u.sel = u.team === s.turn ? taker.id : k.id)));
  }
  private penDone(ok: boolean) {
    const s = this.pens!;
    s.list[s.turn].push(ok);
    s.t = 0;
    s.live = false;
    this.events.push({ t: 'pen', team: s.turn, ok });
    const [a, b] = s.list, ga = a.filter(Boolean).length, gb = b.filter(Boolean).length, ra = Math.max(0, 5 - a.length), rb = Math.max(0, 5 - b.length);
    if (a.length <= 5 && b.length <= 5 ? ga > gb + rb || gb > ga + ra : a.length === b.length && ga !== gb) s.winner = ga > gb ? 0 : 1;
    if (a.length >= 5 && a.length === b.length && ga !== gb) s.winner = ga > gb ? 0 : 1;
    s.turn = (1 - s.turn) as 0 | 1;
  }
  private stepPens(dt: number, pads: Pad[]) {
    const s = this.pens!;
    s.t += dt;
    if (this.restart) {
      this.stepRestart(dt, pads);
      // Himoyadagi kishi sakrash tomonini joystik bilan tanlaydi
      const ui = this.users.findIndex((u) => u.team !== s.turn);
      if (ui >= 0 && Math.abs(pads[ui].z) > 0.4) s.dive = Math.sign(pads[ui].z);
      return;
    }
    if (s.kicked) {
      s.kicked = false;
      s.live = true;
      s.t = 0;
      const k = this.keeper(1 - s.turn), ui = this.users.findIndex((u) => u.team !== s.turn);
      {
        const human = ui >= 0 ? s.dive : Math.random() < 0.5 ? -1 : 1;
        const guess = ui < 0 && Math.random() < 0.3 + 0.14 * this.set.skill ? Math.sign(this.ball.vz) || 1 : human;
        (k.act = 'dive'), (k.at = 0), (k.dur = 1.3), (k.side = guess || 1), (k.dz = guess * 2.4), (k.dy = 0.5 + Math.random() * 1.1), (k.vz = guess * (3.2 + this.attr(k, 'def') * 0.02)), (k.vx = 0);
      }
      return;
    }
    if (s.live) {
      if (this.holder || s.t > 2.4 || Math.abs(this.ball.x) > L + 0.6 || (this.last?.gk && s.t > 0.7)) this.penDone(false);
    } else if (s.t > 2.2) {
      if (s.winner >= 0) (this.phase = 'over'), this.events.push({ t: 'full' });
      else this.setPen();
    }
  }

  step(dt: number, pads: Pad[]) {
    this.time += dt;
    this.phaseT += dt;
    this.pads = pads;
    const b = this.ball;
    if (this.phase === 'over' || this.phase === 'break') return;
    // To'pning keyingi 3 soniyadagi yo'li
    this.futureT -= dt;
    if (this.futureT <= 0) {
      this.futureT = 0.05;
      const f = { ...b };
      this.future = [{ x: f.x, y: f.y, z: f.z }];
      if (this.holder) this.future.push({ x: b.x, y: 3, z: b.z });
      else for (let i = 1; i <= 30; i++) this.fly(f, 0.05, false), this.fly(f, 0.05, false), this.future.push({ x: clamp(f.x, -L - 1, L + 1), y: f.y, z: clamp(f.z, -B - 1, B + 1) });
      this.watchShot();
    } else if (this.threat.t >= 0) this.threat.t -= dt;

    if (this.phase === 'pens') this.stepPens(dt, pads);
    else if (this.phase === 'restart') this.stepRestart(dt, pads);
    else if (this.phase === 'goal') {
      if (this.phaseT > 5.2) {
        this.players.forEach((p) => (p.act = ''));
        this.inGoal = 0;
        this.place(this.kickTeam);
        this.begin('kickoff', this.kickTeam, 0, 0);
        this.autoSubs();
      } else
        for (const p of this.players) {
          p.fast = 0.45;
          if (this.joyBy && p.team === this.joyBy.team && !p.gk && p !== this.joyBy && hyp(p.x - this.joyBy.x, p.z - this.joyBy.z) > 1.8) (p.tx = this.joyBy.x), (p.tz = this.joyBy.z), (p.fast = 0.8);
        }
    } else {
      const secs = dt * this.scale;
      this.clock += secs;
      const own = this.holder ?? this.carrier;
      if (own) this.stats[own.team].hold += dt;
      if (this.foulWait) {
        this.foulWait.t -= dt;
        if (this.foulWait.t <= 0) {
          const f = this.foulWait;
          this.foulWait = null;
          this.inGoal = 0;
          this.players.forEach((p) => p.act !== 'dive' && p.act !== 'fall' && (p.act = ''));
          this.begin(f.kind, f.team, f.x, f.z);
          this.autoSubs();
        }
      } else {
        this.drive(dt, pads);
        this.users.forEach((u, i) => this.control(u, pads[i], dt));
      }
      // Bo'lim tugashi
      const end = this.half === 1 ? 2700 : 5400;
      if (!this.extra && this.clock > end) this.extra = 60 * (1 + Math.floor(Math.random() * 3));
      const danger = Math.abs(b.x) > 30 && this.threat.t >= 0;
      if (this.set.mode === 'match' && this.clock > end + this.extra && !danger && !this.shotBy && (this.phase as string) === 'play' && !(this.foulWait?.kind === 'penalty')) {
        this.events.push({ t: 'whistle', n: this.half === 1 ? 2 : 3 });
        this.stop();
        this.foulWait = null;
        if (this.half === 1) (this.phase = 'break'), this.events.push({ t: 'half' });
        else if (this.set.shootout && this.score[0] === this.score[1]) this.startPens();
        else (this.phase = 'over'), this.events.push({ t: 'full' });
        return;
      }
    }
    if (this.phase === 'restart' && !this.pending) for (const u of this.users) if (u.team !== this.restart?.team) {
      const p = this.players.find((q) => q.id === u.sel), i = this.users.indexOf(u);
      if (p && hyp(pads[i].x, pads[i].z) > 0.3 && this.restart!.kind !== 'penalty') (p.tx = p.x + pads[i].x * 4), (p.tz = p.z + pads[i].z * 4);
      if (pads[i].hit(2)) {
        const q = this.nearest(u.team, b.x, b.z, (w) => w.gk || w.id === u.sel);
        if (q) u.sel = q.id;
      }
    }
    for (const p of this.players) if (!p.off) this.move(p, dt);
    this.crowd();
    if (this.pending) this.fire();
    if ((this.phase === 'play' || this.phase === 'pens') && !this.restart && !this.foulWait) {
      if (this.phase === 'play') this.tackles(dt);
      if (!this.foulWait) this.ballTouch(dt);
    }
    if (this.carrier && (hyp(this.carrier.x - b.x, this.carrier.z - b.z) > 2.6 || this.carrier.stun > 0)) this.carrier = null;
    this.physics(dt);
  }
}
const gxOf = (d: number) => d * (L - 8);
