/** Jamoalar, sxemalar va o'ylab topilgan futbolchilar. */
export interface Attr { pace: number; pass: number; shot: number; def: number; stam: number }
export interface Man { name: string; num: number; attr: Attr; tall: number; skin: number; hair: number; hairKind: number }
export type Pattern = 0 | 1 | 2 | 3 | 4; // tekis, tik chiziq, yotiq chiziq, qiya lenta, ikki rang
export interface Kit { shirt: string; second: string; shorts: string; socks: string; num: string; pattern: Pattern }
export interface Club { id: number; name: string; short: string; power: number; style: [number, number, number, number]; kits: [Kit, Kit]; squad: Man[] }

const FIRST = ['Sarvar', 'Diyor', 'Bekzod', 'Jahongir', 'Otabek', 'Shoxrux', 'Asad', 'Temur', 'Ravshan', 'Ulug‘', 'Kamron', 'Farrux', 'Behruz', 'Doston', 'Muzaffar', 'Nodir', 'Siroj', 'Islom', 'Azamat', 'Lochin', 'Botir', 'Elyor', 'Hamid', 'Yusuf', 'Zafar', 'Murod', 'Orzu', 'Parviz', 'Qobil', 'Rustam'];
const LAST = ['Olmazor', 'Chinorli', 'Toshbuloq', 'Qirmizov', 'Anjirzoda', 'Shamolov', 'Yulduzbek', 'Dalaboy', 'Soyboshi', 'Terakzor', 'Bulutov', 'Qayraqov', 'Lolazor', 'Tongotar', 'Buloqboshi', 'Yongoqli', 'Gilosov', 'Ariqboyi', 'Kamalakov', 'Paxtazor', 'Navbahorli', 'Oqtepa', 'Uzumzor', 'Zarafshonli', 'Tolzor', 'Qoratog‘li', 'Sadaqayrag‘och', 'Behizor', 'Mirishkor', 'Kuzgi'];

const rng = (s: number) => () => ((s = (s * 48271) % 2147483647) % 100000) / 100000;
/** 11 asosiy + 7 zaxira. style: [tezlik, pas, zarba, himoya] ustunligi */
function squad(id: number, power: number, style: number[]): Man[] {
  const r = rng(991 + id * 7717);
  const used = new Set<string>();
  const NUM = [1, 2, 4, 5, 3, 6, 8, 10, 7, 9, 11, 12, 13, 14, 15, 17, 19, 21];
  // rol: 0 darvozabon, 1 himoya, 2 yarim himoya, 3 hujum
  const ROLE = [0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0, 1, 1, 2, 2, 3, 3];
  return ROLE.map((role, i) => {
    let name = '';
    do name = `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
    while (used.has(name.split(' ')[1]));
    used.add(name.split(' ')[1]);
    const base = power - (i > 10 ? 5 : 0);
    const v = (k: number) => Math.round(Math.max(35, Math.min(95, base + k + (r() - 0.5) * 12)));
    const [p, a, s, d] = style;
    const attr: Attr = { pace: v([-14, 0, 0, 7][role] + p), pass: v([-8, -5, 7, 0][role] + a), shot: v([-35, -16, -2, 9][role] + s), def: v([5, 9, 0, -20][role] + d), stam: v([5, 2, 6, 0][role]) };
    return { name, num: NUM[i], attr, tall: (role === 0 ? 1.87 : role === 1 ? 1.8 : 1.74) + r() * 0.1, skin: Math.floor(r() * 5), hair: Math.floor(r() * 5), hairKind: Math.floor(r() * 5) };
  });
}
const kit = (shirt: string, second: string, shorts: string, socks: string, num: string, pattern: Pattern = 0): Kit => ({ shirt, second, shorts, socks, num, pattern });
const club = (id: number, name: string, short: string, power: number, style: Club['style'], kits: Club['kits']): Club => ({ id, name, short, power, style, kits, squad: squad(id, power, style) });

export const CLUBS: Club[] = [
  club(0, 'Quvasoy Burgutlari', 'QUV', 76, [4, -2, 3, 0], [kit('#9c2f28', '#e9d9b4', '#1f2430', '#9c2f28', '#f4ead0', 3), kit('#ece6d8', '#9c2f28', '#ece6d8', '#ece6d8', '#9c2f28')]),
  club(1, 'Chorsu', 'CHO', 78, [0, 4, 0, 1], [kit('#1f6f78', '#f1e3b8', '#1f6f78', '#f1e3b8', '#f1e3b8', 1), kit('#e0a83a', '#1f6f78', '#1f2f3a', '#e0a83a', '#1f2f3a')]),
  club(2, 'Registon', 'REG', 80, [-1, 4, 2, 2], [kit('#1d3f8a', '#d8b44a', '#1d3f8a', '#1d3f8a', '#f0dc9a', 4), kit('#f0ede4', '#1d3f8a', '#1d3f8a', '#f0ede4', '#1d3f8a', 2)]),
  club(3, 'Farg‘ona Ipagi', 'FAR', 77, [2, 3, 1, -2], [kit('#d07a2d', '#7a2436', '#7a2436', '#d07a2d', '#fff2da', 1), kit('#3f4a56', '#d07a2d', '#3f4a56', '#3f4a56', '#f2d7ac')]),
  club(4, 'Xiva Qal‘asi', 'XIV', 75, [-3, 0, 0, 6], [kit('#c9a878', '#2f5d62', '#2f5d62', '#c9a878', '#24393c', 2), kit('#2f5d62', '#c9a878', '#2f5d62', '#2f5d62', '#f0e2c4')]),
  club(5, 'Nukus Shamoli', 'NUK', 73, [7, -2, 0, -1], [kit('#7fb3cf', '#ffffff', '#ffffff', '#7fb3cf', '#1f3a4d', 0), kit('#1f3a4d', '#7fb3cf', '#1f3a4d', '#1f3a4d', '#e6f2f8', 3)]),
  club(6, 'Termiz Quyoshi', 'TER', 74, [2, -1, 5, -1], [kit('#e5bd36', '#a5321f', '#a5321f', '#e5bd36', '#5c1c12', 0), kit('#a5321f', '#e5bd36', '#a5321f', '#a5321f', '#f7e3a0')]),
  club(7, 'Buxoro Laylagi', 'BUX', 76, [0, 2, -1, 3], [kit('#f2efe8', '#26262b', '#26262b', '#f2efe8', '#b3322a', 1), kit('#4b6b43', '#f2efe8', '#f2efe8', '#4b6b43', '#f2efe8')]),
];
export const KEEPER_KITS = [kit('#4d8f5a', '#2f5a3a', '#1d2a22', '#4d8f5a', '#f0f0e8'), kit('#b35b8c', '#6d3355', '#2a1c26', '#b35b8c', '#f6e6ef')];
export const REFEREE: Kit = kit('#17181b', '#17181b', '#17181b', '#17181b', '#17181b');

/** [oldinga 0..1, yonga -1..1] */
export const FORMS: Record<string, [number, number][]> = {
  '4-3-3': [[0, 0], [0.2, -0.82], [0.14, -0.28], [0.14, 0.28], [0.2, 0.82], [0.4, -0.45], [0.32, 0.02], [0.42, 0.45], [0.7, -0.78], [0.78, 0], [0.7, 0.78]],
  '4-4-2': [[0, 0], [0.2, -0.82], [0.14, -0.28], [0.14, 0.28], [0.2, 0.82], [0.44, -0.8], [0.36, -0.26], [0.38, 0.26], [0.76, -0.24], [0.44, 0.8], [0.74, 0.26]],
  '3-5-2': [[0, 0], [0.15, -0.5], [0.13, 0], [0.15, 0.5], [0.4, 0.86], [0.4, -0.86], [0.34, -0.3], [0.46, 0.04], [0.74, -0.24], [0.76, 0.24], [0.36, 0.34]],
  '4-2-3-1': [[0, 0], [0.2, -0.82], [0.14, -0.28], [0.14, 0.28], [0.2, 0.82], [0.32, -0.28], [0.32, 0.28], [0.54, 0.02], [0.56, -0.76], [0.78, 0], [0.56, 0.76]],
};
export const FORM_NAMES = Object.keys(FORMS);
