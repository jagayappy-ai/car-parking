/**
 * 3D model fayllarini o'yindagi mashinalarga bog'laydigan jadval (npm run optimize shu yerdan o'qiydi).
 *
 * Kalit — mashinaning id'si (src/vehicles/specs.ts dagi `id`), natija: public/models/<id>.glb
 *   from      asl fayl nomi (public/models/original/ ichida, .glb siz)
 *   match     public/models/ ga tashlangan yangi faylni nomidan tanish uchun
 *   length    haqiqiy uzunlik (metr); scale — uzunlik o'rniga aniq masshtab
 *   wheels    g'ildirak joylari (modelda alohida g'ildirak bo'lmasa)
 *   keyColor  teksturali kuzovda tyuning rangi almashtiradigan zavod rangi (chiziqli rgb)
 *   yaw       modelni oldi -Z ga qaratish uchun burilish (daraja)
 *   drop      keraksiz qismlar ("tugun|material" nomiga qarab)
 *   spin      aylanadigan g'ildirak qismlari; hub — aylanmaydigan, lekin g'ildirak bilan buriladigan (kaliper)
 *   kinds     material -> tur: paint, skin (teksturali kuzov), glass (oyna), lens (fara qopqog'i), redglass (qizil shaffof),
 *             head, tail, amber, rim, tire, disc, caliper, drop (olib tashlanadi)
 *   rules     [[/tugun|material/, tur]] — kinds dan oldin tekshiriladi, nomi bir xil materiallarni qismga qarab ajratish uchun
 *   doors     alohida eshik tugunlari bo'lsa
 *   steering  salondagi rul (telefon bilan birga aylanadi)
 *   look      material rangi va yaltirashini almashtirish: { color: [chiziqli rgb], mr: [metall, g'adir-budirlik] }
 *   keep      teksturasi saqlanadigan qismlar (qolganlarida tekstura nuqta rangiga o'tkaziladi)
 *   custom    geometriyaga qarab qo'shimcha ajratish: (part, tools) => part[]
 */
const F = (name) => `Ferrari_F8TributoRewardRecycled_2020${name}`;

export const CARS = {
  m5: {
    from: 'bmw_m5_e60', match: /e60/i, length: 4.855, yaw: 180,
    spin: /roues/, hub: /brembo/,
    kinds: {
      carosserie: 'paint', verre_noir: 'glass', verre: 'lens', feux: 'lens', lumiere_blanc: 'head', feu_orange: 'amber',
      feu_rouge: 'tail', traits_feux: 'tail', pneu_jante: 'wheel', brembo: 'caliper',
    },
    // Modeldagi dvigatel va tagi ko'rinmaydi: faqat tashqaridan ko'rinadigani qoladi
    drop: /^moteur/,
    rimRadius: 0.236, budget: 160_000,
  },
  m5f10: {
    from: 'bmw_m5_f10', match: /f10/i, length: 4.91, yaw: 180,
    tire: /wheel_tire.*\|tire$/, spin: /wheel_wheel_tire|rotor/, hub: /caliper/, steering: /steering_wheel/,
    kinds: {
      body: 'paint', body_2: 'paint', window: 'glass', black_glass: 'glass', glass: 'lens', lights_glass: 'lens', detail_glass_clear: 'lens',
      detail_glass_red: 'redglass', tail_light_lod0: 'tail', head_light: 'head', caliper: 'caliper',
      material_52: 'rim', outer_rim: 'rim', inner_rim: 'rim', tire: 'tire', rotor: 'disc',
    },
  },
  ferrari: {
    from: 'ferrari', match: /ferrari|f8/i, length: 4.611, yaw: 180,
    tire: /polySurface97_/, hub: /CalliperGloss/,
    kinds: {
      [F('Paint_Material')]: 'paint', [F('Window_Material')]: 'glass', [F('_Wheel1A_3D_3DWheel1A_Mater')]: 'wheel', [F('CalliperGloss_Material')]: 'caliper',
      bodyRED_GLASS: 'tail', Material: 'head', 'Material.001': 'head', 'Material.002': 'head',
    },
  },
  skyline: {
    from: 'nissan_skyline_gt500__www.vecarz.com', match: /skyline|gt500|r34/i, length: 4.6, yaw: 180,
    tire: /tyre_fx/, spin: /tyre_fx|rim-|wheel_black|rotor|^hub/, hub: /^(caliper|badge)-/, drop: /blur_lip/,
    kinds: {
      body: 'skin', glass: (p) => (p.box.max[2] < -1.7 ? 'lens' : 'glass'), detail_glass_red: 'redglass', tail_light_lod0: 'tail', detail_glass_amber: 'amber',
      head_light: 'head', tyre_fx: 'tire', material: 'rim', outer_rim: 'rim', inner_rim: 'rim', rotor: 'disc', caliper: 'caliper',
    },
    look: { material_0: { color: [0.8, 0.82, 0.85], mr: [1, 0.04] }, 'Material.001': { color: [0.012, 0.012, 0.013], mr: [0.2, 0.45] } },
    texture: 2048,
  },
  cobalt: {
    from: 'chevrolet_cobalt_ltz_2014', match: /cobalt/i, length: 4.479, yaw: 0,
    // Faylda har g'ildirak 3-5 marta ustma-ust qo'yilgan: bittadan (002, 004, 008, 012) qoldiriladi
    drop: /^roda(_|\.00[135679]_|\.01[01345]_)|^(interior_1|painel_interior|pedais)/,
    tire: /^roda\.\d+_roda\.\d+_0_bump/, spin: /^roda/,
    doors: { FL: /^door_lf/, FR: /^door_rf/, RL: /^door_lr/, RR: /^door_rr/ },
    steering: /^steering_ok/,
    rules: [
      [/^roda\.\d+_roda\.\d+_0_bump/, 'tire'], [/^roda.*roda\.026/, 'rim'], [/^roda.*roda\.043/, 'disc'], [/^roda.*escape/, 'rim'], [/^roda/, ''],
      [/^lanterna_glass\.002|^bump_front_ok\.004_glass\.001|^fara_fara\.4/, 'lens'], [/^Fender_l75_glass\.003/, 'amber'],
      [/^(ascende|luzdefreio)_.*rear.light/, 'tail'], [/front.light/, 'head'],
    ],
    kinds: { Realistic_Car_Paint: 'paint', Car_windshield_glass: 'glass' },
    look: {
      'escape.008': { color: [0.62, 0.63, 0.65], mr: [1, 0.12] }, 'bump_front_ok.014': { color: [0.012, 0.012, 0.013], mr: [0, 0.5] },
      'bancos.4': { color: [0.7, 0.55, 0.2], mr: [0.9, 0.25] }, 'painel.1': { color: [0.1, 0.1, 0.105], mr: [0, 0.6] },
    },
  },
  nexia: {
    from: 'daewoo_nexia_2', match: /nexia/i, length: 4.48, yaw: 180,
    tire: /TireProcedural/, spin: /^wheel_/,
    kinds: {
      Car_Paint_PL: 'paint', orangeglass: 'amber', redglass: 'tail', material: 'rim', TireProcedural: 'tire', brakedisk: 'disc',
    },
    look: {
      chrome: { color: [0.75, 0.76, 0.78], mr: [1, 0.1] }, mattemetal: { color: [0.5, 0.5, 0.52], mr: [0.8, 0.35] }, black: { color: [0.02, 0.02, 0.02], mr: [0.2, 0.5] },
      AR3DMat_Procedural_Realistic_Mirror: { color: [0.8, 0.82, 0.85], mr: [1, 0.03] },
    },
    // Bitta "oyna" materiali ham deraza, ham fara qopqog'i: balandligi bo'yicha ajratiladi
    custom: (parts, { extract, components, boundsOf }) =>
      parts.flatMap((p) => {
        if (p.mat !== 'Black_Opaque__Glass') return [p];
        const by = { glass: [], lens: [] };
        for (const tris of components(p)) {
          const b = boundsOf([extract(p, tris)]);
          by[b.center[1] > 0.93 && b.size[1] > 0.12 ? 'glass' : 'lens'].push(...tris);
        }
        return Object.entries(by).filter(([, l]) => l.length).map(([kind, l]) => ({ ...extract(p, l), kind }));
      }),
  },
  lambo: {
    from: 'huracan_forged-eagletm', match: /huracan|lambo/i, length: 4.549, yaw: 0,
    tire: /Material\.040/, hub: /Material\.046/, drop: /\|material_0$/,
    kinds: {
      'Material.001': 'paint', 'Material.003': 'glass', 'Material.004': 'glass', 'Material.017': 'lens', 'Material.040': 'tire', 'Material.044': 'tire',
      'Material.041': (p, key) => (key.startsWith('wheel') ? 'rim' : ''), 'Material.045': 'disc', 'Material.046': (p, key) => (key.startsWith('hub') ? 'caliper' : ''),
      'Material.008': 'tail', 'Material.058': 'tail', drlwhite: 'head', 'Material.061': 'head', xenonhead: 'head',
    },
    look: { Miroir: { color: [0.8, 0.82, 0.85], mr: [1, 0.03] } },
    keep: /Material\.(005|044|019)/,
  },
  chaser: {
    from: 'toyota_chaser_kunnyz', match: /chaser/i, length: 4.69, yaw: 0,
    tire: /b_tire/, hub: /b_cal/, keep: /./,
    kinds: {
      c_window: 'glass', takaha_05_b_flmg_d: 'lens', takaha_05_a_bd: 'skin', takaha_05_a_bn: 'skin', takaha_05_a_fb: 'skin', takaha_05_a_rb: 'skin', takaha_05_a_ss: 'skin',
      takaha_05_a_stk_a: 'skin', takaha_05_b_sm: 'skin', takaha_05_b_tire: 'tire', takaha_05_b_tlef: 'drop',
    },
    texture: 1024,
  },
  mark2: {
    // Fotogrammetriya (skaner): yer, tosh va g'ildiraklar bitta to'rga yopishgan. Yer kesiladi, g'ildirak o'rniga
    // aylanadigan toza g'ildirak qo'yiladi, oynalar alohida qorong'i materialga ajratiladi.
    from: 'toyota_mark_2_jzx100', match: /mark.?2|mark.?ii|jzx/i, scale: 3.97062, yaw: -89.025, body: /./, error: 0.0007, budget: 90_000,
    wheels: Object.fromEntries([['FL', -1, -1.512], ['FR', 1, -1.512], ['RL', -1, 1.218], ['RR', 1, 1.218]].map(([k, s, z]) => [k, { x: s * 0.815, y: 0.31, z, r: 0.31, w: 0.235, x0: s < 0 ? -0.94 : 0.69, x1: s < 0 ? -0.69 : 0.94 }])),
    custom: (parts, { cut, extract, box, arch, boundsOf, components }) => {
      const all = boundsOf(parts);
      // Tom balandligi 1.35 m bo'lishi kerak: yer notekis, shuning uchun balandlik tomdan o'lchanadi
      const dx = 0.105, dy = 1.35 - all.max[1], dz = -0.1726;
      const wheels = [[-1.512, 0.31], [1.218, 0.31]];
      const out = [];
      const side = [[-0.862, 0.907], [-0.35, 1.268], [0.194, 1.283], [0.613, 1.268], [0.874, 1.153], [1.114, 0.959], [0.172, 0.928]];
      const front = [[0.537, 1.258], [-0.588, 1.258], [-0.718, 0.905], [0.737, 0.905]];
      const rear = [[-0.55, 1.288], [0.587, 1.288], [0.81, 0.965], [-0.762, 0.965]];
      for (const p of parts) {
        for (let i = 0; i < p.pos.length; i += 3) { p.pos[i] += dx; p.pos[i + 1] += dy; p.pos[i + 2] += dz; }
        const keep = [];
        for (let t = 0; t < p.index.length / 3; t++) {
          let x = 0, y = 0, z = 0;
          for (let k = 0; k < 3; k++) { const o = p.index[t * 3 + k] * 3; x += p.pos[o] / 3; y += p.pos[o + 1] / 3; z += p.pos[o + 2] / 3; }
          const wide = Math.abs(x) > 0.975 && y < 0.75;
          if (y > 0.03 && !wide && Math.abs(z) < 2.42) keep.push(t);
        }
        // Yer tekis chiziq bo'ylab kesiladi: bamper va porog cheti toza chiqadi
        let [rest] = cut(extract(p, keep), (x, y, z) => [z, y], [[-3, 0.075], [3, 0.075], [3, 3], [-3, 3]]);
        for (const [z, y] of wheels) {
          const ring = Array.from({ length: 48 }, (_, i) => [z + Math.cos((i / 48) * Math.PI * 2) * 0.336, y + Math.sin((i / 48) * Math.PI * 2) * 0.336]);
          [, rest] = cut(rest, (x, yy, zz) => [zz, yy], ring, (x) => Math.abs(x) > 0.5);
        }
        const window = (poly, project, pick) => { const [a, b] = cut(rest, project, poly, pick); rest = b; if (a.index.length) out.push({ ...p, ...a, kind: '', bare: true, color: [0.008, 0.009, 0.011], mr: [0.25, 0.06] }); };
        // Yon oynalar: skanerdagi notekis ichki bo'laklar olib tashlanadi, o'rniga tekis oyna qo'yiladi (pastda)
        [, rest] = cut(rest, (x, y, z) => [z, y], side, (x) => Math.abs(x) > 0.2 && Math.abs(x) < 0.79);
        window(front, (x, y) => [x, y], (x, y, z, nx, ny, nz) => nz < -0.15 && z < 0.1 && z > -1.2);
        window(rear, (x, y) => [x, y], (x, y, z, nx, ny, nz) => nz > 0.1 && z > 0.7 && z < 1.6);
        const lamp = (poly, kind, pick) => { const [a, b] = cut(rest, (x, y) => [x, y], poly, pick); rest = b; if (a.index.length) out.push({ ...p, ...a, kind, keep: true }); };
        for (const [x0, x1] of [[-0.81, -0.147], [0.128, 0.81]]) lamp([[x0, 0.69], [x1, 0.69], [x1, 0.826], [x0, 0.826]], 'tail', (x, y, z) => z > 1.7);
        // Kesilgandan qolgan mayda parchalar (yer, tosh) olib tashlanadi
        const big = components(rest).filter((tris) => Math.max(...boundsOf([extract(rest, tris)]).size) > 0.3);
        if (big.length) out.push({ ...p, ...extract(rest, big.flat()), kind: 'skin' });
      }
      for (const s of [-1, 1]) {
        const at = ([z, y]) => [s * (0.7 - (y - 0.905) * 0.5 - 0.03 * (z - 0.1) ** 2), y, z];
        const pos = side.flatMap(at);
        const n = [s * 0.894, 0.447, 0];
        out.push({ ...parts[0], pos: Float32Array.from(pos), nor: Float32Array.from(side.flatMap(() => n)), uv: new Float32Array(side.length * 2), index: Uint32Array.from([0, 1, 2, 0, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6]), name: 'yon oyna', mat: 'oyna', kind: '', bare: true, color: [0.008, 0.009, 0.011], mr: [0.25, 0.06] });
      }
      const solid = (g) => out.push({ ...parts[0], ...g, name: 'ichki', mat: 'ichki', kind: '', bare: true, color: [0.012, 0.012, 0.013], mr: [0, 0.85] });
      solid(box(-0.55, 0.55, 0.07, 0.62, -2.05, 2.1));
      solid(box(-0.76, 0.76, 0.07, 0.6, -1.13, 0.84));
      for (const [z, y] of wheels) for (const s of [-1, 1]) solid(arch(s * 0.52, s * 0.86, y, z, 0.35));
      return out;
    },
    keyColor: [0.62, 0.58, 0.55], texture: 2048,
  },
  s1000rr: {
    from: 'bmw_s1000rr_2019', match: /s1000/i, length: 2.073, yaw: 0, bike: true, budget: 70_000,
    tire: /\|tire$/,
    kinds: { vehicle_generic_glasswindows2: 'lens', lights_f: 'head', light_t: 'tail', tire: 'tire', 'Material.009': 'skin', 'Material.003': 'skin', 'Material.006': 'skin' },
    keep: /Material\.(002|003|006|009|008|011|004)|bmws|ex_1|disk/, texture: 1024,
  },
};

/** Uchburchaklar byudjeti (yaqin ko'rinish) va uzoq ko'rinish */
export const BUDGET = 120_000;
export const FAR_BUDGET = 9_000;
