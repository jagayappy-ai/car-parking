/** Vodiy Futbol: menyu, kubok, kamera, ko'rsatkichlar, takror. Mantiq mantiq.ts da, ko'rinish futbolchi.ts va stadion.ts da. */
import { ACESFilmicToneMapping, CanvasTexture, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, Quaternion, RingGeometry, SRGBColorSpace, SphereGeometry, Vector3, WebGLRenderer } from 'three';
import type { GameCtx, GameHandle } from '../../hub/games';
import { COLORS, type Panel } from '../../hub/protocol';
import { Figure, POSE } from './futbolchi';
import { CLUBS, FORM_NAMES, KEEPER_KITS, REFEREE, type Club, type Kit, type Man } from './jamoalar';
import { L, Match, type P, type Pad, type Setup } from './mantiq';
import { sounds } from './ovoz';
import { stadium, type Stadium, type Time } from './stadion';

const CSS = `
.fb{position:absolute;inset:0;font-family:'Saira S',sans-serif;color:#f1ecdc;user-select:none;pointer-events:none}
.fb canvas{pointer-events:none}
.fb button{pointer-events:auto}
.fb-top{position:absolute;left:1.6rem;top:1.4rem;display:flex;align-items:stretch;font:800 1.35rem/2.4rem 'Saira C',sans-serif;background:#10211b}
.fb-top>*{padding:0 .85rem}.fb-top i{width:.42rem;padding:0}.fb-top .n{background:#f1ecdc;color:#10211b;min-width:3.9rem;text-align:center}.fb-top .m{color:#d8c48a;font-size:1.1rem;min-width:4.4rem;text-align:center}
.fb-say{position:absolute;left:1.6rem;top:4.3rem;max-width:24rem;background:#10211bdd;padding:.45rem .85rem;font-size:1rem;border-left:.3rem solid #d8b44a}
.fb-say:empty{display:none}
.fb-who{position:absolute;bottom:1.5rem;width:15rem}.fb-who.l{left:1.6rem}.fb-who.r{right:1.6rem;text-align:right}
.fb-who b{display:block;font-weight:600;font-size:1.05rem;text-shadow:0 1px 3px #000}
.fb-bar{height:.42rem;background:#0c1713cc;margin-top:.3rem}.fb-bar i{display:block;height:100%;background:#a9c77c}
.fb-bar.p{height:.7rem;opacity:0}.fb-bar.p i{background:linear-gradient(90deg,#e9e4d2 0 60%,#e0a83a 60% 82%,#d2502f 82%);background-size:15rem 100%}.fb-who.r .fb-bar i{margin-left:auto}
.fb-map{position:absolute;bottom:1.3rem;left:50%;transform:translateX(-50%);opacity:.86}
.fb-big{position:absolute;left:0;right:0;top:33%;text-align:center;font:800 5rem/1 'Saira C',sans-serif;text-shadow:0 .15rem .8rem #000b}
.fb-big small{display:block;font:600 1.5rem/1.6 'Saira S',sans-serif}
.fb-rep{position:absolute;right:1.6rem;top:1.4rem;background:#c9432f;padding:.35rem .9rem;font-weight:600}
.fb-menu{position:absolute;inset:0;display:grid;grid-template-columns:minmax(26rem,33rem) 1fr;background:linear-gradient(90deg,#0d1b16f2 0 33rem,#0d1b1600 52rem)}
.fb-menu>div{padding:2.6rem 1.6rem 2rem 3.4rem;display:flex;flex-direction:column;gap:.28rem;min-height:0;overflow:auto;pointer-events:auto}
.fb-menu h1{font-size:3.4rem;text-transform:none;border-bottom:.32rem solid #d8b44a;padding-bottom:.5rem;margin-bottom:.8rem}
.fb-menu p{color:#c6c8b4;line-height:1.45;margin-bottom:.6rem;white-space:pre-line}
.fb-row{display:grid;grid-template-columns:9.2rem 2.2rem 1fr 2.2rem;align-items:center;min-height:2.35rem;padding-left:.7rem;color:#b9bfa9}
.fb-row b{color:#f1ecdc;font-weight:600;text-align:center}.fb-row button{height:2.1rem;color:#d8b44a;font:800 1.2rem 'Saira C'}
.fb-row.on,.fb-act.on{background:#d8b44a;color:#13211b}.fb-row.on b,.fb-row.on button{color:#13211b}
.fb-act{text-align:left;padding:.65rem .9rem;font-weight:600;font-size:1.1rem;background:#f1ecdc12;margin-top:.25rem}
.fb-act:hover{background:#f1ecdc26}.fb-act.on:hover{background:#d8b44a}
.fb-st{display:grid;grid-template-columns:4rem 1fr 4rem;gap:.15rem 1rem;text-align:center;margin:.3rem 0 .9rem;font-size:1.05rem}.fb-st b{font-weight:600}.fb-st span{color:#b9bfa9}
.fb-kits{position:absolute;right:4rem;bottom:3rem;display:flex;gap:1.6rem;font:800 1.6rem 'Saira C',sans-serif;text-shadow:0 1px 6px #000}
`;
const el = (cls: string, html = '') => {
  const d = document.createElement('div');
  d.className = cls;
  d.innerHTML = html;
  return d;
};
const esc = (s: string) => s.replace(/[<>&]/g, '');

interface Menu extends Panel { html?: string }
type Screen = 'bosh' | 'sozlash' | 'kubok' | 'oyin' | 'tanaffus' | 'yakun' | 'almash';
type Mode = 'dostona' | 'kubok' | 'mashq';
interface CupMatch { a: number; b: number; sa: number; sb: number; pen: string; done: boolean }

function ballTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!, im = g.createImageData(512, 256), phi = (1 + Math.sqrt(5)) / 2;
  const v = [[0, 1, phi], [0, -1, phi], [0, 1, -phi], [0, -1, -phi], [1, phi, 0], [-1, phi, 0], [1, -phi, 0], [-1, -phi, 0], [phi, 0, 1], [phi, 0, -1], [-phi, 0, 1], [-phi, 0, -1]].map((q) => q.map((k) => k / Math.hypot(1, phi)));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
    const t = (y / 256) * Math.PI, p = (x / 512) * Math.PI * 2, d = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)];
    const s = v.map((q) => q[0] * d[0] + q[1] * d[1] + q[2] * d[2]).sort((a, b) => b - a);
    const i = (y * 512 + x) * 4, dark = s[0] > 0.925, seam = Math.abs(s[0] - 0.925) < 0.008 || (s[0] < 0.925 && s[0] - s[1] < 0.02);
    const col = dark ? [38, 74, 70] : seam ? [120, 116, 104] : [246, 243, 234];
    im.data.set([...col, 255], i);
  }
  g.putImageData(im, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export default function create(ctx: GameCtx): GameHandle {
  const { root, players: count, pads } = ctx;
  const A = sounds(ctx.sound);
  const gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 0.92;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, 1.25);
  root.append(gl.domElement);
  const ui = el('fb'), css = document.createElement('style');
  css.textContent = CSS;
  root.append(css, ui);
  const cam = new PerspectiveCamera(30, 16 / 9, 0.5, 600);
  const fit = () => {
    gl.setPixelRatio(ratio);
    gl.setSize(root.clientWidth, root.clientHeight, false);
    gl.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    cam.aspect = root.clientWidth / root.clientHeight;
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(fit);
  ro.observe(root);
  fit();

  // ------------------------------------------------------------ sozlamalar
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem('vodiy-futbol') ?? '{}') as Record<string, number>;
    } catch {
      return {};
    }
  })();
  const S = { a: 0, b: 1, ka: 0, kb: 0, fa: 0, fb: 1, rain: 0, time: 0, len: 1, skill: 1, side: 0, zoom: 0, ...saved };
  const keep = () => localStorage.setItem('vodiy-futbol', JSON.stringify(S));
  const LEN = [4, 6, 10];
  let mode: Mode = 'dostona';
  let screen = 'bosh' as Screen;
  let back = 'oyin' as Screen;
  let cup: { team: number; round: number; rounds: CupMatch[][] } | null = null;
  const sub = { team: 0 as 0 | 1, off: 0, on: 0 };

  let match: Match | null = null;
  let field: Stadium | null = null;
  let figs: Figure[] = [];
  let men: Man[] = [];
  let ref: Figure | null = null;
  const refP = { x: 0, z: -6, vx: 0, vz: 0, y: 0, h: 0, act: '', at: 0, dur: 0, side: 1, dz: 0, dy: 0, gk: false, id: 99 } as unknown as P;
  const ballMesh = new Mesh(new SphereGeometry(0.125, 24, 16), new MeshStandardMaterial({ map: ballTexture(), roughness: 0.45 }));
  ballMesh.castShadow = true;
  const rings = [0, 1].map((i) => {
    const m = new Mesh(new RingGeometry(0.42, 0.55, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: COLORS[i], transparent: true, opacity: 0.95, depthWrite: false }));
    const cone = new Mesh(new RingGeometry(0, 0.19, 3, 1, -Math.PI / 2 + Math.PI), new MeshBasicMaterial({ color: COLORS[i], depthTest: false }));
    cone.position.y = 2.25;
    m.add(cone);
    m.renderOrder = 2;
    return m;
  });
  const kitOf = (t: 0 | 1): Kit => (t ? CLUBS[S.b].kits[S.kb] : CLUBS[S.a].kits[S.ka]);

  function build(setup: Setup) {
    figs.forEach((f) => f.dispose());
    ref?.dispose();
    field?.dispose();
    field = stadium({ time: (S.time ? 'kech' : 'kun') as Time, rain: !!S.rain, colors: [kitOf(0).shirt, kitOf(1).shirt], light: false });
    match = new Match(setup);
    figs = match.players.map((p) => new Figure(p.gk ? KEEPER_KITS[p.team] : kitOf(p.team), p.man));
    men = match.players.map((p) => p.man);
    ref = new Figure(REFEREE, { name: '', num: 0, attr: CLUBS[0].squad[0].attr, tall: 1.8, skin: 1, hair: 0, hairKind: 0 });
    field.scene.add(...figs.map((f) => f.root), ref.root, ballMesh, ...rings);
    tape.length = 0;
    focus.set(0, 0, 0);
    gl.shadowMap.needsUpdate = true;
  }
  const setupOf = (human: boolean): Setup => {
    const users: (0 | 1)[] = !human ? [] : count === 1 ? [0] : mode === 'kubok' || mode === 'mashq' || S.side === 1 ? [0, 0] : [0, 1];
    return {
      teams: [{ club: CLUBS[S.a], form: FORM_NAMES[S.fa], human }, { club: CLUBS[S.b], form: FORM_NAMES[S.fb], human: users.includes(1) }],
      users, skill: S.skill as 0 | 1 | 2, minutes: human ? LEN[S.len] : 10, wet: !!S.rain, mode: mode === 'mashq' && human ? 'training' : 'match', shootout: mode === 'kubok',
    };
  };
  function demo() {
    if (S.a === S.b) S.b = (S.b + 1) % 8;
    build(setupOf(false));
    match!.step(0.01, view(true));
  }

  // ------------------------------------------------------------ takror
  const FIG = POSE + 4, tape: Float32Array[] = [];
  let tapeT = 0;
  let replay: { t: number; shot: number; frames: Float32Array[] } | null = null;
  function record() {
    const f = new Float32Array(figs.length * FIG + 7), b = ballMesh;
    figs.forEach((q, i) => {
      const o = i * FIG;
      f[o] = q.root.position.x;
      f[o + 1] = q.root.position.y;
      f[o + 2] = q.root.position.z;
      f[o + 3] = q.root.rotation.y;
      f.set(q.pose, o + 4);
    });
    f.set([b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], figs.length * FIG);
    tape.push(f);
    if (tape.length > 230) tape.shift();
  }
  function showFrame(a: Float32Array, b: Float32Array, k: number) {
    figs.forEach((q, i) => {
      const o = i * FIG;
      const m = (j: number) => a[o + j] + (b[o + j] - a[o + j]) * k;
      const dh = Math.atan2(Math.sin(b[o + 3] - a[o + 3]), Math.cos(b[o + 3] - a[o + 3]));
      for (let j = 0; j < POSE; j++) q.pose[j] = m(4 + j);
      q.place(m(0), m(1), m(2), a[o + 3] + dh * k);
    });
    const o = figs.length * FIG;
    ballMesh.position.set(a[o] + (b[o] - a[o]) * k, a[o + 1] + (b[o + 1] - a[o + 1]) * k, a[o + 2] + (b[o + 2] - a[o + 2]) * k);
    ballMesh.quaternion.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]).slerp(new Quaternion(b[o + 3], b[o + 4], b[o + 5], b[o + 6]), k);
  }

  // ------------------------------------------------------------ ko'rsatkichlar
  const top = el('fb-top'), say = el('fb-say'), big = el('fb-big'), rep = el('fb-rep', 'Takror'), whoL = el('fb-who l'), whoR = el('fb-who r'), menuEl = el('fb-menu');
  const map = document.createElement('canvas');
  map.width = 210;
  map.height = 136;
  map.className = 'fb-map';
  map.style.width = '11rem';
  const mg = map.getContext('2d')!;
  ui.append(top, say, whoL, whoR, map, big, rep, menuEl);
  let sayT = 0, bigT = 0;
  const comment = (t: string, urgent = false, long = 3.4) => {
    say.textContent = t;
    sayT = long;
    A.say(t, urgent);
  };
  const banner = (t: string, s = '', long = 2.4) => {
    big.innerHTML = `${esc(t)}<small>${esc(s)}</small>`;
    bigT = long;
  };
  const last = (m: Man) => m.name.split(' ')[1];
  const clock = () => {
    const m = match!, end = m.half === 1 ? 45 : 90, min = Math.floor(m.clock / 60);
    if (m.pens) return 'Penalti';
    if (m.set.mode === 'training') return 'Mashq';
    return min >= end ? `${end}+${min - end + 1}` : `${String(min).padStart(2, '0')}:${String(Math.floor(m.clock % 60)).padStart(2, '0')}`;
  };
  let hudKey = '';
  function hud() {
    const m = match!, t = m.set.teams;
    const pen = m.pens ? m.pens.list.map((l) => l.filter(Boolean).length) : null;
    const key = `${m.score}${clock()}${pen}`;
    if (key !== hudKey) {
      hudKey = key;
      const chip = (i: 0 | 1) => `<i style="background:${kitOf(i).shirt}"></i><span>${t[i].club.short}</span>`;
      top.innerHTML = `${chip(0)}<span class="n">${m.score[0]} : ${m.score[1]}${pen ? ` (${pen[0]}:${pen[1]})` : ''}</span><span>${t[1].club.short}</span><i style="background:${kitOf(1).shirt}"></i><span class="m">${clock()}</span>`;
    }
    [whoL, whoR].forEach((w, i) => {
      const u = m.users[i], p = u && m.players.find((q) => q.id === u.sel);
      w.style.display = p ? '' : 'none';
      if (!p) return;
      const k = `${p.man.num} ${p.man.name}`;
      if (w.dataset.k !== k) (w.dataset.k = k), (w.innerHTML = `<b style="color:${i ? '#9fd0d4' : '#f0a184'}">${p.man.num}  ${p.man.name}</b><div class="fb-bar"><i></i></div><div class="fb-bar p"><i></i></div>`);
      const [e, c] = w.querySelectorAll<HTMLElement>('.fb-bar');
      (e.firstChild as HTMLElement).style.width = `${p.energy * 100}%`;
      c.style.opacity = u.charge >= 0 ? '1' : '0';
      (c.firstChild as HTMLElement).style.width = `${Math.max(0, u.charge) * 100}%`;
    });
    mg.clearRect(0, 0, 210, 136);
    mg.fillStyle = '#0f1f1acc';
    mg.fillRect(0, 0, 210, 136);
    mg.strokeStyle = '#f1ecdc55';
    mg.strokeRect(1, 1, 208, 134);
    mg.beginPath(), mg.moveTo(105, 1), mg.lineTo(105, 135), mg.stroke();
    for (const p of m.players) {
      if (p.off) continue;
      const ui2 = m.users.findIndex((u) => u.sel === p.id);
      mg.fillStyle = ui2 >= 0 ? COLORS[ui2] : p.gk ? KEEPER_KITS[p.team].shirt : kitOf(p.team).shirt;
      mg.beginPath(), mg.arc(105 + p.x * 1.98, 68 + p.z * 1.98, ui2 >= 0 ? 5 : 3.6, 0, 7), mg.fill();
      mg.strokeStyle = '#0009', mg.stroke();
    }
    mg.fillStyle = '#fff';
    mg.beginPath(), mg.arc(105 + m.ball.x * 1.98, 68 + m.ball.z * 1.98, 2.6, 0, 7), mg.fill();
  }
  const ATT = ['Pas', 'Bo‘sh joyga pas', 'Uzun pas', 'Zarba', 'Tezlik'], DEF = ['To‘p olish', 'Sirpanish', 'O‘yinchi almash', 'Bosim', 'Tezlik'];
  function labels() {
    const m = match!;
    m.users.forEach((u, i) => {
      const r = m.restart;
      ctx.labels(i, m.pens && u.team !== (r?.team ?? m.pens.turn) ? ['Sakrash', 'Sakrash', 'Sakrash', 'Sakrash', 'Tezlik'] : m.attacking(u.team) ? (r?.kind === 'throw' ? ['Tashlash', 'Oldinga', 'Uzoqqa', 'Zarba', 'Tezlik'] : ATT) : DEF);
    });
  }

  // ------------------------------------------------------------ menyu
  let cur = -1;
  const flip = (v: number, d: number, n: number) => (v + d + n) % n;
  const kitName = (c: Club, k: number) => (k ? 'Mehmon' : 'Uy') + ` (${c.short})`;
  const roundName = ['Chorak final', 'Yarim final', 'Final'];
  function statsHtml() {
    const m = match!, [a, b] = m.stats, sum = a.hold + b.hold || 1;
    const rows: [string, string | number, string | number][] = [
      ['To‘p nazorati', `${Math.round((a.hold / sum) * 100)}%`, `${Math.round((b.hold / sum) * 100)}%`], ['Zarbalar', a.shots, b.shots], ['Darvozaga', a.target, b.target],
      ['Paslar', a.passes, b.passes], ['Aniq paslar', `${Math.round((a.good / (a.passes || 1)) * 100)}%`, `${Math.round((b.good / (b.passes || 1)) * 100)}%`],
      ['Burchak', a.corners, b.corners], ['Qoidabuzarlik', a.fouls, b.fouls], ['Ofsayd', a.offs, b.offs], ['Sariq / qizil', `${a.yellow}/${a.red}`, `${b.yellow}/${b.red}`],
    ];
    return `<div class="fb-st">${rows.map(([n, x, y]) => `<b>${x}</b><span>${n}</span><b>${y}</b>`).join('')}</div>`;
  }
  const scoreLine = () => {
    const m = match!, t = m.set.teams, p = m.pens ? ` (${m.pens.list.map((l) => l.filter(Boolean).length).join(':')})` : '';
    const g = m.scorers.map((s) => `${s.min}′ ${last({ name: s.name } as Man)}${s.own ? ' (o‘z darvozasiga)' : ''}`).join(', ');
    return `${t[0].club.name} ${m.score[0]} : ${m.score[1]}${p} ${t[1].club.name}${g ? `\n${g}` : ''}`;
  };
  function menu(): Menu | null {
    const row = (id: string, label: string, value: string) => ({ id, label, value });
    const common = [row('form', 'Sxemangiz', FORM_NAMES[S.fa]), row('rain', 'Ob-havo', S.rain ? 'Yomg‘ir' : 'Ochiq'), row('time', 'Kun vaqti', S.time ? 'Kechki chiroq' : 'Kunduz'), row('len', 'Davomiylik', `${LEN[S.len]} daqiqa`), row('skill', 'Qiyinlik', ['Oson', 'O‘rta', 'Qiyin'][S.skill])];
    switch (screen) {
      case 'bosh':
        return { title: 'Vodiy Futbol', rows: [row('zoom', 'Kamera', S.zoom ? 'Yaqin' : 'Uzoq')], buttons: [{ id: 'dostona', label: 'Do‘stona o‘yin', main: true }, { id: 'kubok', label: 'Vodiy kubogi' }, { id: 'mashq', label: 'Mashg‘ulot' }, { id: 'chiq', label: 'Katalogga' }] };
      case 'sozlash': {
        const vs = mode === 'dostona';
        return {
          title: { dostona: 'Do‘stona o‘yin', kubok: 'Vodiy kubogi', mashq: 'Mashg‘ulot' }[mode],
          text: mode === 'kubok' ? 'Sakkiz jamoa, uch bosqich. Durang bo‘lsa penaltilar.' + (count === 2 ? ' Ikki o‘yinchi bir jamoada.' : '') : mode === 'mashq' ? 'Vaqt cheklanmagan: pas, zarba va egik to‘plarni mashq qiling.' : undefined,
          rows: [
            row('a', vs && count === 2 && !S.side ? '1-o‘yinchi' : 'Jamoangiz', CLUBS[S.a].name), row('ka', 'Forma', kitName(CLUBS[S.a], S.ka)),
            ...(vs ? [row('b', count === 2 && !S.side ? '2-o‘yinchi' : 'Raqib', CLUBS[S.b].name), row('kb', 'Raqib formasi', kitName(CLUBS[S.b], S.kb)), row('fb', 'Raqib sxemasi', FORM_NAMES[S.fb])] : []),
            ...(vs && count === 2 ? [row('side', 'Ikki o‘yinchi', S.side ? 'Bir jamoada' : 'Bir-biriga qarshi')] : []),
            ...common.filter((r) => mode !== 'mashq' || (r.id !== 'len' && r.id !== 'skill')),
          ],
          buttons: [{ id: 'boshla', label: mode === 'kubok' ? 'Kubokni boshlash' : 'O‘yinni boshlash', main: true }, { id: 'orqa', label: 'Orqaga' }],
        };
      }
      case 'kubok': {
        const c = cup!, out = lostCup(), won = c.round >= 3;
        const list = c.rounds.map((r, i) => `${roundName[i]}\n` + r.map((g) => `${CLUBS[g.a].name} ${g.done ? `${g.sa}:${g.sb}${g.pen}` : '–'} ${CLUBS[g.b].name}`).join('\n')).join('\n\n');
        return { title: won ? 'Kubok sizniki!' : out ? 'Kubok tugadi' : 'Vodiy kubogi', text: list, rows: won || out ? [] : [row('form', 'Sxemangiz', FORM_NAMES[S.fa]), row('len', 'Davomiylik', `${LEN[S.len]} daqiqa`)], buttons: won || out ? [{ id: 'bosh', label: 'Bosh menyu', main: true }] : [{ id: 'keyingi', label: 'Maydonga chiqish', main: true }, { id: 'bosh', label: 'Kubokni tashlash' }] };
      }
      case 'tanaffus': return { title: 'Tanaffus', text: scoreLine(), html: statsHtml(), rows: [], buttons: [{ id: 'ikkinchi', label: '2-bo‘limni boshlash', main: true }, { id: 'almash', label: 'Almashtirish va sxema' }] };
      case 'yakun': return { title: 'O‘yin tugadi', text: scoreLine(), html: statsHtml(), rows: [], buttons: mode === 'kubok' ? [{ id: 'jadval', label: 'Kubok jadvali', main: true }] : [{ id: 'yana', label: 'Yana o‘ynash', main: true }, { id: 'sozla', label: 'Jamoalarni almashtirish' }, { id: 'bosh', label: 'Bosh menyu' }] };
      case 'almash': {
        const m = match!, t = sub.team, on = m.mates(t).sort((a, b) => a.slot - b.slot), bn = m.bench[t];
        const p = on[sub.off % on.length], q = bn[sub.on % (bn.length || 1)];
        const both = m.isHuman(0) && m.isHuman(1);
        return {
          title: 'Almashtirish', text: `Qolgan almashtirish: ${m.subsLeft[t]}`,
          rows: [...(both ? [row('st', 'Jamoa', m.set.teams[t].club.name)] : []), row('off', 'Chiqadi', `${p.man.num} ${last(p.man)}, kuchi ${Math.round(p.energy * 100)}%`), row('on', 'Kiradi', q ? `${q.num} ${last(q)}, tezlik ${q.attr.pace}, zarba ${q.attr.shot}, himoya ${q.attr.def}` : 'zaxira yo‘q'), row('sf', 'Sxema', m.set.teams[t].form)],
          buttons: [...(m.subsLeft[t] > 0 && q ? [{ id: 'dosub', label: 'Almashtirish' }] : []), { id: 'tayyor', label: 'Tayyor', main: true }],
        };
      }
      default: return null;
    }
  }
  const lostCup = () => {
    const c = cup!, g = c.rounds[c.round - 1]?.find((q) => q.a === c.team || q.b === c.team);
    return !!g && g.done && c.round < 3 && !c.rounds[c.round]?.some((q) => q.a === c.team || q.b === c.team);
  };
  function show(next: Screen = screen) {
    if (next !== screen) cur = -1;
    screen = next;
    const m = menu();
    menuEl.style.display = m ? '' : 'none';
    const playing = screen === 'oyin';
    top.style.display = map.style.display = playing ? '' : 'none';
    if (!playing) (whoL.style.display = whoR.style.display = 'none'), (say.textContent = ''), (big.innerHTML = ''), (rep.style.display = 'none');
    A.tune(screen === 'bosh' || screen === 'sozlash' || screen === 'kubok');
    ctx.panel(m ? { title: m.title, text: m.text, rows: m.rows, buttons: m.buttons } : null);
    if (!m) return;
    if (cur < 0) cur = m.rows.length + Math.max(0, m.buttons.findIndex((b) => b.main));
    cur = Math.min(cur, m.rows.length + m.buttons.length - 1);
    const box = document.createElement('div');
    box.innerHTML = `<h1>${esc(m.title)}</h1>${m.text ? `<p>${esc(m.text)}</p>` : ''}${m.html ?? ''}` +
      m.rows.map((r, i) => `<div class="fb-row${i === cur ? ' on' : ''}"><span>${esc(r.label)}</span><button data-r="${r.id}" data-d="-1">‹</button><b>${esc(r.value)}</b><button data-r="${r.id}" data-d="1">›</button></div>`).join('') +
      m.buttons.map((b, i) => `<button class="fb-act${i + m.rows.length === cur ? ' on' : ''}" data-r="${b.id}" data-d="1">${esc(b.label)}</button>`).join('');
    menuEl.replaceChildren(box);
  }
  menuEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]');
    if (b) act(b.dataset.r!, +b.dataset.d!);
  });
  function newCup() {
    const rest = CLUBS.map((c) => c.id).filter((i) => i !== S.a).sort(() => Math.random() - 0.5), all = [S.a, ...rest];
    const pair = (l: number[]) => Array.from({ length: l.length / 2 }, (_, i): CupMatch => ({ a: l[i * 2], b: l[i * 2 + 1], sa: 0, sb: 0, pen: '', done: false }));
    cup = { team: S.a, round: 0, rounds: [pair(all)] };
  }
  function cupResult() {
    const c = cup!, m = match!;
    const goals = (p: number) => Array.from({ length: 5 }, () => Math.random() < p).filter(Boolean).length;
    const win = c.rounds[c.round].map((g) => {
      if (g.a === c.team || g.b === c.team) {
        [g.sa, g.sb] = m.score;
        if (m.pens) g.pen = ` (${m.pens.list.map((l) => l.filter(Boolean).length).join(':')})`;
        g.done = true;
        return m.pens ? (m.pens.winner === 0 ? g.a : g.b) : g.sa > g.sb ? g.a : g.b;
      }
      const d = (CLUBS[g.a].power - CLUBS[g.b].power) * 0.015;
      (g.sa = goals(0.26 + d)), (g.sb = goals(0.26 - d)), (g.done = true);
      if (g.sa !== g.sb) return g.sa > g.sb ? g.a : g.b;
      const a = Math.random() < 0.5 + d;
      g.pen = a ? ' (4:3)' : ' (3:4)';
      return a ? g.a : g.b;
    });
    c.round++;
    if (win.length > 1) {
      // Foydalanuvchi jamoasi har doim birinchi turadi
      const l = [...win];
      const i = l.indexOf(c.team);
      if (i > 0) [l[i - (i % 2)], l[i]] = [l[i], l[i - (i % 2)]];
      c.rounds.push(Array.from({ length: l.length / 2 }, (_, k) => ({ a: l[k * 2], b: l[k * 2 + 1], sa: 0, sb: 0, pen: '', done: false })));
    }
  }
  function kickoff() {
    if (mode === 'kubok') {
      const g = cup!.rounds[cup!.round].find((q) => q.a === cup!.team || q.b === cup!.team)!;
      if (g.b === cup!.team) [g.a, g.b] = [g.b, g.a];
      (S.a = g.a), (S.b = g.b), (S.fb = Math.floor(Math.random() * 4)), (S.kb = 1);
    } else if (mode === 'mashq' && S.b === S.a) S.b = (S.a + 1) % 8;
    if (S.a === S.b) S.kb = 1 - S.ka;
    keep();
    build(setupOf(true));
    replay = null;
    show('oyin');
    pads.forEach((p) => p.clear());
    const t = match!.set.teams;
    banner(`${t[0].club.short} – ${t[1].club.short}`, mode === 'kubok' ? roundName[cup!.round] : mode === 'mashq' ? 'Mashg‘ulot' : 'Do‘stona o‘yin', 3);
    comment(`${t[0].club.name} maydonda. Omad!`);
    A.whistle(1);
    A.roar(0.6);
  }
  function act(id: string, d: number) {
    const m = match;
    ctx.sound.tone({ f: 520, len: 0.05, gain: 0.06, type: 'triangle' });
    const re = () => (keep(), demo());
    switch (id) {
      case 'chiq': return ctx.exit();
      case 'zoom': S.zoom = 1 - S.zoom; keep(); break;
      case 'dostona': case 'kubok': case 'mashq': mode = id; cur = -1; return show('sozlash');
      case 'orqa': case 'bosh': cup = null; match?.phase === 'over' && demo(); return show('bosh');
      case 'a': S.a = flip(S.a, d, 8); if (S.a === S.b) S.b = flip(S.b, 1, 8); re(); break;
      case 'b': S.b = flip(S.b, d, 8); if (S.a === S.b) S.b = flip(S.b, d, 8); re(); break;
      case 'ka': S.ka = 1 - S.ka; re(); break;
      case 'kb': S.kb = 1 - S.kb; re(); break;
      case 'fb': S.fb = flip(S.fb, d, 4); break;
      case 'form': S.fa = flip(S.fa, d, 4); break;
      case 'side': S.side = 1 - S.side; break;
      case 'rain': S.rain = 1 - S.rain; re(); break;
      case 'time': S.time = 1 - S.time; re(); break;
      case 'len': S.len = flip(S.len, d, 3); break;
      case 'skill': S.skill = flip(S.skill, d, 3); break;
      case 'boshla': if (mode === 'kubok') return newCup(), show('kubok'); return kickoff();
      case 'keyingi': case 'yana': return kickoff();
      case 'jadval': cupResult(); if (cup!.round >= 3) A.roar(1); return show('kubok');
      case 'sozla': return show('sozlash');
      case 'ikkinchi': m!.startHalf(); A.whistle(1); return show('oyin');
      case 'almash': back = screen; sub.team = m!.isHuman(0) ? 0 : 1; sub.off = sub.on = 0; return show('almash');
      case 'st': sub.team = (1 - sub.team) as 0 | 1; sub.off = sub.on = 0; break;
      case 'off': sub.off = flip(sub.off, d, m!.mates(sub.team).length); break;
      case 'on': sub.on = flip(sub.on, d, m!.bench[sub.team].length || 1); break;
      case 'sf': m!.set.teams[sub.team].form = FORM_NAMES[flip(FORM_NAMES.indexOf(m!.set.teams[sub.team].form), d, 4)]; break;
      case 'dosub': { const on = m!.mates(sub.team).sort((a, b) => a.slot - b.slot); m!.substitute(sub.team, on[sub.off % on.length].id, sub.on % m!.bench[sub.team].length); sub.on = 0; break; }
      case 'tayyor': return show(back);
    }
    show();
  }
  const held = [0, 0];
  function navigate(dt: number) {
    const m = menu();
    if (!m) return;
    const n = m.rows.length + m.buttons.length;
    for (let i = 0; i < count; i++) {
      const p = pads[i];
      held[i] -= dt;
      const y = Math.abs(p.y) > 0.55 ? Math.sign(p.y) : 0, x = Math.abs(p.x) > 0.55 ? Math.sign(p.x) : 0;
      if (!x && !y) held[i] = 0;
      else if (held[i] <= 0) {
        held[i] = 0.2;
        if (y) (cur = (cur + y + n) % n), show();
        else if (x && cur < m.rows.length) return act(m.rows[cur].id, x);
      }
      if (p.hit(0) || p.hit(3)) return act(cur < m.rows.length ? m.rows[cur].id : m.buttons[cur - m.rows.length].id, 1);
      p.hit(1), p.hit(2);
    }
  }

  // ------------------------------------------------------------ voqealar
  const pickOf = (l: string[]) => l[Math.floor(Math.random() * l.length)];
  function events() {
    const m = match!, live = screen === 'oyin';
    for (const e of m.events.splice(0)) {
      if (e.t === 'net') {
        const b = m.ball;
        field!.hitNet(Math.sign(b.x), b.x, b.y, b.z, 1);
        if (live) A.net();
      }
      if (!live) continue;
      switch (e.t) {
        case 'kick': A.kick(e.v); break;
        case 'bounce': A.bounce(e.v); break;
        case 'post': A.post(); A.roar(0.7); comment(pickOf(['Ustun!', 'Ustun qutqardi!']), true); break;
        case 'whistle': A.whistle(e.n); break;
        case 'tackle': A.tackle(); m.userOf(e.by) && ctx.buzz(m.users.indexOf(m.userOf(e.by)!), [30]); break;
        case 'shot': A.roar(0.35); if (Math.random() < 0.6) comment(pickOf([`${last(e.by.man)} zarba berdi`, `Zarba! ${last(e.by.man)}`])); break;
        case 'save': A.roar(0.55); comment(e.caught ? pickOf([`${last(e.by.man)} to‘pni ushladi`, 'Darvozabon joyida']) : pickOf([`Zo‘r sakradi, ${last(e.by.man)}!`, 'Darvozabon qaytardi!'])); break;
        case 'goal': {
          A.roar(1.4);
          const t = m.set.teams[e.team].club;
          banner('GOL!', `${e.own ? 'O‘z darvozasiga: ' : ''}${e.by.man.name}  ${m.score[0]} : ${m.score[1]}`, 2.6);
          comment(e.own ? `O‘z darvozasiga gol. ${t.name} hisobni o‘zgartirdi` : `Gol! ${e.by.man.name}, ${t.name}!`, true, 5);
          m.users.forEach((u, i) => ctx.buzz(i, u.team === e.team ? [80, 60, 80, 60, 200] : [250]));
          break;
        }
        case 'foul': comment(pickOf([`Qoida buzildi. ${last(e.on.man)} yiqildi`, `${last(e.by.man)} qo‘pol o‘ynadi`])); break;
        case 'card': comment(`${e.red ? 'Qizil' : 'Sariq'} kartochka: ${e.by.man.name}`, true); banner(e.red ? 'Qizil kartochka' : 'Sariq kartochka', e.by.man.name, 1.8); break;
        case 'offside': comment(`Ofsayd: ${last(e.by.man)}`); break;
        case 'out': if (e.kind === 'corner') comment(`Burchak to‘pi: ${m.set.teams[e.team].club.name}`); break;
        case 'pen': A.roar(e.ok ? 1 : 0.6); banner(e.ok ? 'GOL!' : 'Kirmadi', '', 1.6); break;
        case 'sub': comment(`Almashtirish: ${last(e.on)} kirdi, ${last(e.off)} chiqdi`); break;
        case 'half': A.roar(0.5); show('tanaffus'); break;
        case 'full': A.roar(1); show('yakun'); break;
      }
    }
    // Almashtirilgan futbolchi yangi qiyofa oladi, chetlatilgani maydondan ketadi
    m.players.forEach((p, i) => {
      if (men[i] !== p.man) (men[i] = p.man), figs[i].dress(p.gk ? KEEPER_KITS[p.team] : kitOf(p.team), p.man);
      figs[i].root.visible = !p.off;
    });
  }

  // ------------------------------------------------------------ kamera va kadr
  const focus = new Vector3(), look = new Vector3(), eye = new Vector3(), v3 = new Vector3(), spin = new Quaternion(), ax = new Vector3();
  let fov = 30;
  function tv(dt: number) {
    const m = match!, b = m.ball, close = !!S.zoom;
    const k = Math.min(1, dt * 2.6);
    v3.set(Math.max(-44, Math.min(44, b.x + b.vx * 0.45)), 0, Math.max(-24, Math.min(26, b.z + b.vz * 0.25)));
    focus.lerp(v3, k);
    if (m.pens || m.restart?.kind === 'penalty') {
      const d = Math.sign(m.ball.x) || 1;
      eye.set(d * (L - 27), 5.4, 2.6);
      look.set(d * L, 1.1, 0);
      fov += (30 - fov) * k;
    } else {
      eye.set(focus.x * 0.88, close ? 14.5 : 20, focus.z * 0.6 + (close ? 33 : 42));
      look.set(focus.x, 0, focus.z * 0.96 - 1 + Math.max(0, focus.z) * 0.1);
      fov += ((close ? 21 : 25) - fov) * k;
    }
    cam.position.lerp(eye, m.pens || m.restart?.kind === 'penalty' ? Math.min(1, dt * 2) : Math.min(1, dt * 6));
    aim(look, dt * 7);
  }
  const lookNow = new Vector3();
  function aim(p: Vector3, k: number) {
    lookNow.lerp(p, Math.min(1, k));
    cam.lookAt(lookNow);
    if (Math.abs(cam.fov - fov) > 0.01) (cam.fov = fov), cam.updateProjectionMatrix();
  }
  function replayStep(dt: number) {
    const r = replay!, n = r.frames.length;
    r.t += dt * (r.shot ? 0.45 : 0.6) * 30;
    const s = Math.sign(r.frames[n - 1][figs.length * FIG]) || 1;
    if (r.t >= n - 1.01 || pads.slice(0, count).some((p) => p.hit(0) || p.hit(3))) {
      if (r.shot === 0) (r.shot = 1), (r.t = Math.max(0, n - 75));
      else {
        replay = null;
        rep.style.display = 'none';
        match!.phaseT = 5.1;
        return;
      }
    }
    const i = Math.floor(r.t), a = r.frames[i], b = r.frames[Math.min(n - 1, i + 1)];
    showFrame(a, b, r.t - i);
    const bp = ballMesh.position;
    if (r.shot === 0) {
      eye.set(s * (L + 7.5), 4.2, bp.z * 0.25 + 5.5);
      look.set(bp.x * 0.75 + s * 8, 0.9, bp.z * 0.8);
      fov = 38;
    } else {
      eye.set(s * (L - 20), 1.7, 17 * (bp.z > 0 ? 1 : -1));
      look.set(bp.x, Math.max(0.8, bp.y), bp.z);
      fov = 27;
    }
    if (r.t < dt * 40 + (r.shot ? Math.max(0, n - 75) : 0)) cam.position.copy(eye), lookNow.copy(look);
    cam.position.lerp(eye, Math.min(1, dt * 3));
    aim(look, dt * 8);
  }
  const view = (none = false): Pad[] => [0, 1].map((i) => (none ? { x: 0, z: 0, down: () => false, hit: () => false } : { x: pads[i].x, z: pads[i].y, down: (k: number) => pads[i].down(k), hit: (k: number) => pads[i].hit(k) }));

  let raf = 0, prev = performance.now(), rest = 0, paused = false, t = 0, slow = 0, frames = 0, spanT = 0;
  function tick(dt: number) {
    const m = match!, live = screen === 'oyin', b = m.ball;
    t += dt;
    if (!live) navigate(dt);
    if (replay) replayStep(dt);
    else if (live || screen === 'bosh' || screen === 'sozlash' || screen === 'kubok') {
      rest += dt;
      const input = view(!live);
      for (let i = 0; i < 4 && rest >= 1 / 60; i++) {
        rest -= 1 / 60;
        m.step(1 / 60, input);
        ax.set(b.wx, b.wy, b.wz);
        const w = ax.length();
        if (w > 0.01) ballMesh.quaternion.premultiply(spin.setFromAxisAngle(ax.divideScalar(w), w / 60));
        if (!live && (m.phase === 'break' || m.phase === 'over')) m.phase === 'break' ? m.startHalf() : demo();
        if (m !== match) return;
      }
      if (rest > 0.1) rest = 0;
      ballMesh.position.set(b.x, b.y, b.z);
      m.players.forEach((p, i) => !p.off && figs[i].update(p, dt, { ball: b, holding: m.holder === p, time: t }));
      // Hakam o'yinni kuzatib yuradi
      const gx = b.x - Math.sign(b.x || 1) * 7, gz = Math.max(-26, Math.min(26, b.z + (b.z > 0 ? -9 : 9))), d = Math.hypot(gx - refP.x, gz - refP.z), v = Math.min(6.2, d > 2 ? d * 0.9 : 0);
      refP.vx += (((gx - refP.x) / (d || 1)) * v - refP.vx) * Math.min(1, dt * 3);
      refP.vz += (((gz - refP.z) / (d || 1)) * v - refP.vz) * Math.min(1, dt * 3);
      refP.x += refP.vx * dt;
      refP.z += refP.vz * dt;
      const face = v > 1 ? Math.atan2(refP.vx, refP.vz) : Math.atan2(b.x - refP.x, b.z - refP.z);
      refP.h += Math.atan2(Math.sin(face - refP.h), Math.cos(face - refP.h)) * Math.min(1, dt * 7);
      ref!.update(refP, dt, { ball: b, holding: false, time: t });
      if (live) {
        tapeT += dt;
        if (tapeT > 1 / 30) (tapeT %= 1 / 30), record();
      }
      events();
      if (live && m.phase === 'goal' && m.phaseT > 2.5 && m.phaseT < 5 && tape.length > 60 && match === m) {
        replay = { t: Math.max(0, tape.length - 165), shot: 0, frames: tape.slice(0, tape.length - 30) };
        rep.style.display = '';
        big.innerHTML = '';
      }
      if (live) tv(dt);
    }
    if (!live && !replay) {
      // Menyu fonida kamera stadionni aylanadi
      const a = t * 0.045 + 0.6;
      cam.position.set(Math.sin(a) * 46 + 6, 13 + Math.sin(t * 0.1) * 3, Math.cos(a) * 34 + 4);
      focus.lerp(v3.set(b.x * 0.4 - 12, 0, b.z * 0.3), Math.min(1, dt));
      fov = 44;
      lookNow.copy(focus);
      aim(focus, 1);
    }
    if (match !== m) return;
    rings.forEach((r, i) => {
      const u = m.users[i], p = u && m.players.find((q) => q.id === u.sel);
      r.visible = !!p && live && !replay && !p.off;
      if (p) r.position.set(p.x, 0.03, p.z), r.children[0].quaternion.copy(cam.quaternion);
    });
    field!.update(dt, replay ? ballMesh.position : focus);
    const danger = live ? Math.max(0, Math.min(1, (Math.abs(b.x) - 18) / 30)) : 0.1;
    A.crowd(danger, live, !!S.rain, dt);
    field!.setNoise(m.phase === 'goal' || replay ? 0.85 : 0.05 + danger * 0.22);
    if (live) {
      if (!replay) hud(), labels();
      if ((sayT -= dt) < 0) say.textContent = '';
      if ((bigT -= dt) < 0 && big.innerHTML) big.innerHTML = '';
    }
    gl.render(field!.scene, cam);
  }
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (paused || document.hidden) return;
    tick(Math.min(0.066, dt));
    // Sekin kompyuterda avval tiniqlik, keyin soya sifati pasayadi
    frames++;
    spanT += dt;
    if (spanT > 2) {
      const fps = frames / spanT;
      slow = fps < 50 ? slow + 1 : Math.max(0, slow - 1);
      frames = spanT = 0;
      if (slow >= 2 && ratio > 0.72) (ratio -= 0.14), (slow = 0), fit();
      else if (slow >= 2 && field && field.sun.shadow.mapSize.x > 1024) (slow = 0), field.sun.shadow.mapSize.set(1024, 1024), field.sun.shadow.map?.dispose(), (field.sun.shadow.map = null);
    }
  };
  rep.style.display = 'none';
  demo();
  show('bosh');
  raf = requestAnimationFrame(loop);
  if (import.meta.env.DEV) Object.assign(window, { sinov: { get s() { return { match, screen, replay: !!replay, ratio, S, cup, calls: gl.info.render.calls, tris: gl.info.render.triangles }; }, act, cam: (e: number[], l: number[], f = 30) => { paused = true; cam.position.set(e[0], e[1], e[2]); cam.fov = f; cam.updateProjectionMatrix(); cam.lookAt(l[0], l[1], l[2]); gl.render(field!.scene, cam); }, tick, pause: (v: boolean) => { paused = v; prev = performance.now(); } } });

  return {
    setPaused(on) {
      paused = on;
      prev = performance.now();
      if (ctx.sound.ctx) void (on ? ctx.sound.ctx.suspend() : ctx.sound.ctx.resume());
    },
    extra: { label: 'Almashtirish va sxema', open: () => {
      if (screen !== 'oyin' || replay) return;
      back = 'oyin';
      sub.team = match!.isHuman(0) ? 0 : 1;
      sub.off = sub.on = 0;
      show('almash');
    } },
    dispose() {
      cancelAnimationFrame(raf);
      A.stop();
      ro.disconnect();
      figs.forEach((f) => f.dispose());
      ref?.dispose();
      field?.dispose();
      gl.dispose();
      gl.forceContextLoss();
      gl.domElement.remove();
      ui.remove();
      css.remove();
    },
    onPanel: (id, d) => act(id, d),
  };
}
