/**
 * Modelning qaysi uchburchaklari tashqaridan ko'rinishini aniqlaydi (kompyuter protsessorida oddiy z-bufer).
 * Natija har qism uchun Uint8Array: 2 — tashqaridan, 1 — oyna orqali yoki eshik ochilganda, 0 — hech qayerdan.
 */
const W = 900;
const H = 520;
const MIN = 3;

/** Mashina atrofidagi qarash yo'nalishlari: tik burchaklar bo'yicha halqalar va tepa. */
function directions() {
  const list = [];
  for (const [elevation, steps] of [[-6, 16], [8, 20], [26, 16], [48, 10], [72, 6]]) {
    for (let i = 0; i < steps; i++) {
      const a = ((i + (elevation % 4 ? 0.5 : 0)) / steps) * Math.PI * 2;
      const e = (elevation * Math.PI) / 180;
      list.push([Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)]);
    }
  }
  list.push([0.01, 1, 0.01]);
  return list;
}

function rasterize(z, sx, sy, sz, index, skip) {
  for (let i = 0; i + 2 < index.length; i += 3) {
    if (skip && skip[i / 3]) continue;
    const a = index[i], b = index[i + 1], c = index[i + 2];
    const ax = sx[a], ay = sy[a], bx = sx[b], by = sy[b], cx = sx[c], cy = sy[c];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area === 0) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
    if (x0 > x1 || y0 > y1) continue;
    const inv = 1 / area;
    const az = sz[a], bz = sz[b], cz = sz[c];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const w1 = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) * inv;
        const w2 = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) * inv;
        if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
        const d = az + (bz - az) * w1 + (cz - az) * w2;
        const o = y * W + x;
        if (d < z[o]) z[o] = d;
      }
    }
  }
}

/**
 * parts: { pos, index, clear (1 — oyna: ichi 'salon' hisoblanadi, 2 — fara qopqog'i: ichi tashqi detal), door (alohida eshik) }[]
 * doors: [z0, z1] — alohida eshik tuguni bo'lmasa, eshik joylashgan oraliq (ochiq eshikdan salon ko'rinadi)
 */
export function visibility(parts, { doors } = {}) {
  const min = [9, 9, 9], max = [-9, -9, -9];
  for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) {
    const v = p.pos[i + k];
    if (v < min[k]) min[k] = v;
    if (v > max[k]) max[k] = v;
  }
  const mid = min.map((v, k) => (v + max[k]) / 2);
  const span = Math.hypot(...max.map((v, k) => v - min[k]));
  const scale = Math.min(W / span, H / Math.min(span, 3.1));
  // Necha tomondan ko'ringani: tasodifiy (siluet chetidagi) urilishlar hisobga olinmasligi uchun kamida MIN tomon kerak
  const outside = parts.map((p) => new Uint8Array(p.pos.length / 3));
  const inside = parts.map((p) => new Uint8Array(p.pos.length / 3));
  const sx = parts.map((p) => new Float32Array(p.pos.length / 3));
  const sy = parts.map((p) => new Float32Array(p.pos.length / 3));
  const sz = parts.map((p) => new Float32Array(p.pos.length / 3));
  const zone = doors ?? [min[2] + (max[2] - min[2]) * 0.33, min[2] + (max[2] - min[2]) * 0.72];
  const half = (max[0] - min[0]) / 2;
  const height = max[1] - min[1];
  // Eshik hududidagi uchburchaklar: yon tomondan qaralganda "ochiq" deb hisoblanadi
  const doorMask = parts.map((p) => {
    const mask = new Uint8Array(p.index.length / 3);
    if (p.door) return mask.fill(1);
    for (let t = 0; t < mask.length; t++) {
      const o = p.index[t * 3] * 3;
      const x = p.pos[o] - mid[0], y = p.pos[o + 1], z = p.pos[o + 2];
      if (Math.abs(x) > half * 0.66 && y > height * 0.17 && z > zone[0] && z < zone[1]) mask[t] = 1;
    }
    return mask;
  });
  const z = new Float32Array(W * H);
  const zc = new Float32Array(W * H);

  const test = (depth, hits, eps) => {
    parts.forEach((p, k) => {
      const lv = hits[k], px = sx[k], py = sy[k], pz = sz[k];
      for (let v = 0; v < lv.length; v++) {
        if (lv[v] >= MIN) continue;
        const x = Math.round(px[v]), y = Math.round(py[v]);
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        if (pz[v] <= depth[y * W + x] + eps) lv[v]++;
      }
    });
  };

  for (const dir of directions()) {
    const [dx, dy, dz] = dir;
    const rl = Math.hypot(dx, dz) || 1;
    const rx = dz / rl, rz = -dx / rl;
    const ux = dy * rz - 0 * dz, uy = dz * rx - dx * rz, uz = 0 * dx - dy * rx;
    parts.forEach((p, k) => {
      const px = sx[k], py = sy[k], pz = sz[k], a = p.pos;
      for (let v = 0, o = 0; v < px.length; v++, o += 3) {
        const x = a[o] - mid[0], y = a[o + 1] - mid[1], zz = a[o + 2] - mid[2];
        px[v] = W / 2 + (x * rx + zz * rz) * scale;
        py[v] = H / 2 - (x * ux + y * uy + zz * uz) * scale;
        pz[v] = -(x * dx + y * dy + zz * dz);
      }
    });
    z.fill(1e9);
    parts.forEach((p, k) => !p.clear && rasterize(z, sx[k], sy[k], sz[k], p.index));
    zc.set(z);
    parts.forEach((p, k) => p.clear === 1 && rasterize(zc, sx[k], sy[k], sz[k], p.index));
    test(zc, outside, 0.004);
    test(z, inside, 0.004);
    // Eshiklar ochiq holat: yon tomondan qaraganda eshik qatlami olib tashlanadi
    if (Math.abs(dx) > 0.55 && dy < 0.6) {
      z.fill(1e9);
      parts.forEach((p, k) => !p.clear && rasterize(z, sx[k], sy[k], sz[k], p.index, doorMask[k]));
      test(z, inside, 0.004);
    }
  }
  return parts.map((p, k) => {
    const out = new Uint8Array(p.index.length / 3);
    for (let t = 0; t < out.length; t++) {
      const [a, b, c] = [p.index[t * 3], p.index[t * 3 + 1], p.index[t * 3 + 2]];
      if (Math.max(outside[k][a], outside[k][b], outside[k][c]) >= MIN) out[t] = 2;
      else if (Math.max(inside[k][a], inside[k][b], inside[k][c]) >= MIN) out[t] = 1;
    }
    return out;
  });
}
