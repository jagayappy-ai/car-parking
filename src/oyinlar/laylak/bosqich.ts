/** Laylak uyi bosqichlari. Yo'l quruvchisi har platformani oldingisidan masofa bilan qo'yadi: o'tib bo'lmaydigan joy chiqmaydi. */
export type Kind = 'tom' | 'tosh' | 'taxta' | 'qayiq' | 'barg' | 'gisht' | 'kop' | 'moviy';
export type Good = 'chop' | 'latta' | 'ip';
export interface Plat {
  x: number; y: number; w: number; kind: Kind;
  /** to'liq devorli */
  solid: boolean;
  /** siljishi: [dx, dy, davr] */
  move?: [number, number, number];
  /** bosilganda cho'kadi yoki sinadi */
  weak?: 'botadi' | 'sinadi';
  /** arqon tortilganda ochiladi (0..1) */
  bridge?: number;
  px: number; py: number; t: number; seed: number;
}
export interface Wind { x: number; y: number; w: number; h: number; group: '' | 'A' | 'B' }
export interface Foe { kind: 'qarga' | 'mushuk' | 'quyun'; x: number; y: number; hx: number; hy: number; r: number; t: number; gone: number; face: number }
export interface Stage {
  name: string;
  rule: string;
  sky: number;
  plats: Plat[];
  winds: Wind[];
  goods: { x: number; y: number; k: Good; got: boolean }[];
  feathers: { x: number; y: number; got: boolean }[];
  foes: Foe[];
  springs: { x: number; y: number; w: number; t: number }[];
  marks: { x: number; y: number; on: boolean }[];
  ropes: { x: number; y: number; pull: number; bridge: Plat; side: number }[];
  bells: { x: number; y: number; t: number; group: 'A' | 'B' }[];
  notes: { x: number; y: number; s: string }[];
  end: { x: number; y: number };
  start: { x: number; y: number };
  /** shundan pastda yiqilgan hisoblanadi */
  floor: number;
  water: boolean;
  box: [x0: number, x1: number, top: number];
  way: [number, number][];
}

class Path {
  s: Stage;
  x = 0;
  y = 0;
  last!: Plat;
  constructor(name: string, rule: string, sky: number, water = false) {
    this.s = { name, rule, sky, plats: [], winds: [], goods: [], feathers: [], foes: [], springs: [], marks: [], ropes: [], bells: [], notes: [], end: { x: 0, y: 0 }, start: { x: 60, y: 0 }, floor: 420, water, box: [0, 0, 0], way: [] };
  }
  put(x: number, y: number, w: number, kind: Kind, more: Partial<Plat> = {}) {
    const p: Plat = { x, y, w, kind, solid: kind === 'tom' || kind === 'tosh' || kind === 'gisht', px: x, py: y, t: -1, seed: this.s.plats.length + 1, ...more };
    this.s.plats.push(p);
    return p;
  }
  /** Keyingi platforma: oraliq, balandlik farqi (manfiy — yuqoriga), kengligi */
  go(gap: number, dy: number, w: number, kind: Kind, more: Partial<Plat> = {}) {
    const p = this.put(this.x + gap, this.y + dy, w, kind, more);
    this.x += gap + w;
    this.y += dy;
    this.last = p;
    this.s.way.push([p.x + Math.min(26, w / 2), p.y], [p.x + Math.max(w - 12, w / 2), p.y]);
    return this;
  }
  item(k: Good, at = 0.5, up = 26) {
    this.s.goods.push({ x: this.last.x + this.last.w * at, y: this.last.y - up, k, got: false });
    return this;
  }
  items(k: Good, n: number, up = 26) {
    for (let i = 0; i < n; i++) this.item(k, (i + 1) / (n + 1), up);
    return this;
  }
  pat(dx: number, dy: number) {
    this.s.feathers.push({ x: this.last.x + dx, y: this.last.y + dy, got: false });
    return this;
  }
  mark(at = 0.15) {
    this.s.marks.push({ x: this.last.x + this.last.w * at, y: this.last.y, on: false });
    return this;
  }
  foe(kind: Foe['kind'], at = 0.6, r = 50, up = 0) {
    const x = this.last.x + this.last.w * at, y = this.last.y - up;
    this.s.foes.push({ kind, x, y, hx: x, hy: y, r, t: at * 7, gone: 0, face: -1 });
    return this;
  }
  note(s: string, up = 96, at = 0.5) {
    this.s.notes.push({ x: this.last.x + this.last.w * at, y: this.last.y - up, s });
    return this;
  }
  /** Kir dori: platforma oldidagi bo'shliqda */
  dor(dx: number, dy: number, w: number) {
    this.s.springs.push({ x: this.x + dx, y: this.y + dy, w, t: 9 });
    this.s.way.push([this.x + dx + w / 2, this.y + dy]);
    return this;
  }
  wind(dx: number, w: number, h: number, group: Wind['group'] = '', dy = 260) {
    this.s.winds.push({ x: this.x + dx, y: this.y + dy - h - 70, w, h: h + 70, group });
    this.s.way.push([this.x + dx + w / 2, this.y - 1000]);
    return this;
  }
  /** Arqon va u ochadigan ko'prik */
  rope(gap: number, w: number) {
    const bridge = this.put(this.x + 4, this.y, gap - 8, 'taxta', { bridge: 0 });
    this.s.ropes.push({ x: this.x - 34, y: this.y - 74, pull: 0, bridge, side: 1 });
    this.s.way.push([this.x - 44, this.y - 2000]);
    return this.go(gap, 0, w, this.last.kind);
  }
  finish(up = 0) {
    const s = this.s;
    s.end = { x: this.last.x + this.last.w * 0.72, y: this.last.y - up };
    const ys = s.plats.map((p) => p.y);
    s.floor = Math.max(...ys) + (s.water ? 70 : 260);
    s.box = [Math.min(...s.plats.map((p) => p.x)) - 40, Math.max(...s.plats.map((p) => p.x + p.w)) + 60, Math.min(...ys) - 420];
    return s;
  }
}

const tomlar = () => {
  const p = new Path('Qishloq tomlari', 'Yangi: kir dori. Ustiga tushsang, yuqoriga otadi.', 0);
  p.go(0, 0, 300, 'tom').note('Sakra. Havoda ushlab tursang, suzasan').items('chop', 2);
  p.go(60, -24, 180, 'tom').item('chop');
  p.go(76, -36, 170, 'tom').item('latta');
  p.go(90, 40, 250, 'tom').mark().foe('mushuk', 0.6, 70).note('Mushukni cho‘qib qochir yoki ustidan suzib o‘t', 110).item('ip', 0.9);
  p.dor(50, 34, 130).go(230, -128, 170, 'tom').item('chop', 0.5).pat(-100, -150);
  p.go(210, 70, 210, 'tom').mark().items('latta', 2).note('Uzoq joyga qanot ochib uch', 100, 0.1);
  p.go(80, -40, 130, 'taxta').foe('qarga', 0.6, 60, 70);
  p.go(90, -44, 120, 'taxta').item('ip').pat(60, 170);
  p.s.plats.push({ x: p.last.x + 10, y: p.last.y + 214, w: 110, kind: 'taxta', solid: false, px: p.last.x + 10, py: p.last.y + 214, t: -1, seed: 3 });
  p.s.winds.push({ x: p.last.x - 52, y: p.last.y - 60, w: 56, h: 280, group: '' });
  p.go(190, 90, 260, 'tom').mark().foe('mushuk', 0.35, 50).foe('mushuk', 0.8, 40).item('chop', 0.55);
  p.dor(60, 40, 110).go(230, -120, 90, 'taxta').item('latta');
  p.dor(50, 30, 110).go(220, -120, 150, 'tom').item('ip').pat(75, -170);
  p.go(220, 130, 200, 'tom').mark().foe('qarga', 0.5, 80, 60).items('chop', 2);
  p.go(90, -30, 140, 'tom').item('latta');
  p.go(80, 20, 320, 'tom').item('ip', 0.3);
  return p.finish();
};
const daryo = () => {
  const p = new Path('Daryo bo‘yi', 'Yangi: arqon. Tumshug‘ing bilan uch marta tort, ko‘prik ochiladi.', 1, true);
  p.go(0, 0, 280, 'tosh').items('chop', 2);
  p.go(70, 10, 90, 'barg', { weak: 'botadi' }).note('Barg cho‘kadi, uzoq turma');
  p.go(60, 0, 90, 'barg', { weak: 'botadi' }).item('latta');
  p.go(60, -20, 200, 'tosh').mark().note('Arqonni cho‘qi', 120, 0.8).item('ip', 0.4);
  p.rope(390, 190).foe('qarga', 0.4, 70, 70).item('chop');
  p.go(110, 14, 110, 'qayiq', { move: [120, 0, 6] }).item('latta');
  p.go(210, 0, 180, 'tosh').mark().foe('mushuk', 0.6, 50).pat(90, -200);
  p.s.springs.push({ x: p.last.x - 92, y: p.last.y + 20, w: 74, t: 9 });
  p.go(70, 14, 80, 'barg', { weak: 'botadi' });
  p.go(70, -4, 100, 'qayiq', { move: [0, -50, 4] }).item('ip', 0.5, 60);
  p.go(90, -40, 160, 'tosh').mark().items('chop', 2);
  p.rope(400, 170).foe('mushuk', 0.6, 40).foe('qarga', 0.2, 90, 90).pat(-200, 34);
  p.s.plats.push({ x: p.last.x - 250, y: p.last.y + 62, w: 90, kind: 'qayiq', solid: false, px: p.last.x - 250, py: p.last.y + 62, t: -1, seed: 5 });
  p.go(100, 20, 90, 'qayiq', { move: [90, 0, 5] }).item('latta');
  p.go(190, 0, 90, 'qayiq', { move: [90, 0, 5.6] });
  p.go(200, -30, 170, 'tosh').mark().item('ip');
  p.go(60, 30, 80, 'barg', { weak: 'botadi' }).item('chop');
  p.go(55, 0, 80, 'barg', { weak: 'botadi' }).pat(40, -190);
  p.s.winds.push({ x: p.last.x + 10, y: p.last.y - 230, w: 60, h: 210, group: '' });
  p.go(55, 0, 80, 'barg', { weak: 'botadi' }).item('latta');
  p.go(70, -20, 330, 'tosh').item('ip', 0.3);
  return p.finish();
};
const tog = () => {
  const p = new Path('Tog‘ shamoli', 'Yangi: shamol oqimi. Qanotingni och, u ko‘tarib chiqadi.', 2);
  p.go(0, 0, 260, 'tosh').items('chop', 2);
  p.wind(24, 90, 420).go(140, -170, 160, 'tosh').note('Shamol ichida sakrashni ushlab tur', 90, 0.1).item('latta');
  p.go(70, 0, 66, 'moviy', { weak: 'sinadi' }).note('Yoriq tosh sinadi', 80);
  p.go(60, -14, 66, 'moviy', { weak: 'sinadi' }).item('ip');
  p.go(60, -14, 200, 'tosh').mark().foe('quyun', 0.6, 60).item('chop', 0.5, 40);
  p.wind(30, 90, 520).go(150, -240, 120, 'tosh').item('latta').pat(-90, -110);
  p.go(230, 60, 180, 'tosh').mark().foe('qarga', 0.4, 90, 80).foe('quyun', 0.7, 40);
  p.go(80, -20, 60, 'moviy', { weak: 'sinadi' });
  p.wind(40, 100, 460).go(170, -200, 60, 'moviy', { weak: 'sinadi' }).item('chop', 0.5, 40);
  p.go(80, -20, 170, 'tosh').mark().items('ip', 2).pat(80, 190);
  p.s.plats.push({ x: p.last.x + 30, y: p.last.y + 236, w: 100, kind: 'taxta', solid: false, px: p.last.x + 30, py: p.last.y + 236, t: -1, seed: 5 });
  p.s.winds.push({ x: p.last.x + 178, y: p.last.y - 70, w: 70, h: 330, group: '' });
  p.go(260, 90, 140, 'tosh').foe('mushuk', 0.6, 36).item('latta');
  p.wind(26, 80, 520).go(130, -230, 90, 'taxta', { move: [80, 0, 5] });
  p.go(190, 0, 70, 'moviy', { weak: 'sinadi' }).item('chop');
  p.go(60, -20, 180, 'tosh').mark().foe('quyun', 0.4, 50).foe('qarga', 0.8, 70, 80);
  p.wind(30, 80, 430).go(140, -160, 70, 'moviy', { weak: 'sinadi' }).pat(35, -220);
  p.wind(20, 70, 480).go(110, -130, 320, 'tosh').items('chop', 2).item('ip', 0.2, 60);
  return p.finish();
};
const minora = () => {
  const p = new Path('Minora', 'Yangi: qo‘ng‘iroq. Cho‘qisang, shamol boshqa tomonga o‘tadi.', 3);
  const s = p.s;
  const step = (x: number, y: number, w: number, kind: Kind = 'gisht', more: Partial<Plat> = {}) => {
    const q = p.put(x, y, w, kind, { solid: false, ...more });
    p.last = q;
    p.x = x + w;
    p.y = y;
    s.way.push([x + w / 2, y]);
    return p;
  };
  const wind = (x: number, y: number, h: number, group: Wind['group'], w = 84) => {
    s.winds.push({ x, y: y - h, w, h, group });
    s.way.push([x + w / 2, y - h * 0.5]);
  };
  const bell = (at: number) => {
    const b = { x: p.last.x + p.last.w * at, y: p.last.y - 58, t: 9, group: (s.bells.length % 2 ? 'A' : 'B') as 'A' | 'B' };
    s.bells.push(b);
    s.way.push([b.x - 8, -9000]);
  };
  p.put(-20, 0, 660, 'gisht');
  p.last = s.plats[0];
  s.way.push([200, 0]);
  p.items('chop', 2);
  step(300, -66, 130).item('latta');
  step(480, -128, 130);
  step(310, -190, 110).item('ip');
  step(120, -250, 140).mark(0.5).foe('mushuk', 0.6, 40);
  bell(0.2);
  p.note('Qo‘ng‘iroqni cho‘qi', 110, 0.35);
  wind(280, -240, 340, 'B');
  step(390, -500, 160).item('chop').pat(130, -160);
  step(560, -560, 70, 'taxta', { move: [0, -70, 5] });
  step(400, -690, 110).mark(0.5).foe('qarga', 0.5, 90, 80);
  bell(0.75);
  wind(270, -690, 380, 'A');
  step(100, -960, 140).items('latta', 2);
  step(10, -1030, 70, 'moviy', { weak: 'sinadi' }).pat(-10, -120);
  step(110, -1096, 70, 'moviy', { weak: 'sinadi' });
  step(220, -1160, 160).mark(0.5).foe('quyun', 0.5, 50).item('ip', 0.8, 50);
  bell(0.15);
  wind(410, -1150, 330, 'B');
  step(520, -1410, 110).item('chop');
  step(370, -1470, 90, 'taxta', { move: [-110, 0, 5] });
  step(120, -1530, 130).mark(0.5).foe('mushuk', 0.7, 34);
  bell(0.2);
  wind(20, -1540, 360, 'A', 78);
  step(130, -1830, 110).item('latta').pat(-90, -110);
  step(290, -1890, 80, 'moviy', { weak: 'sinadi' }).foe('qarga', 0.5, 90, 70);
  step(420, -1950, 120).item('ip');
  step(200, -2010, 220, 'gisht').items('chop', 2);
  const out = p.finish();
  out.box = [-60, 700, -2500];
  out.end = { x: 310, y: -2010 };
  return out;
};
export const STAGES = [tomlar, daryo, tog, minora];
