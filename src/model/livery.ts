/**
 * Nakleyka qatlami: zavod naqshi va foydalanuvchi nakleykalari bitta atlasga chiziladi, shader uni kuzovga
 * yon, ust, old va orqa tomondan tushiradi (patch.ts dagi LIVERY bilan bir xil joylashuv).
 */
import { CanvasTexture, LinearMipmapLinearFilter, NoColorSpace } from 'three';
import type { Decal, DecalSide, VehicleSpec } from '../vehicles/specs';

const S = 2048;
type Face = 'left' | 'right' | 'top' | 'front' | 'rear';

/** Atlasdagi to'rtburchaklar (piksel, yuqoridan) */
const AREA: Record<Face, [x: number, y: number, w: number, h: number]> = {
  right: [0, 0, S, S / 4],
  left: [0, S / 4, S, S / 4],
  top: [0, S / 2, S, S / 4],
  front: [0, (S * 3) / 4, S / 2, S / 4],
  rear: [S / 2, (S * 3) / 4, S / 2, S / 4],
};

export interface Pen {
  ctx: CanvasRenderingContext2D;
  /** Shu tomonning kengligi va balandligi (metr) */
  w: number;
  h: number;
}

const fonts = '800 100px "Saira Condensed", "Saira C", "Arial Narrow", sans-serif';

export class LiveryPainter {
  readonly canvas = document.createElement('canvas');
  readonly L: number;
  readonly W: number;
  readonly H: number;
  private ctx: CanvasRenderingContext2D;

  constructor(spec: Pick<VehicleSpec, 'length' | 'width' | 'height'>) {
    this.canvas.width = this.canvas.height = S;
    this.ctx = this.canvas.getContext('2d')!;
    this.L = spec.length;
    this.W = spec.width;
    this.H = spec.height;
  }

  clear() {
    this.ctx.clearRect(0, 0, S, S);
  }

  /**
   * Bitta tomonga chizish. Koordinata metrda, y pastga: yon tomonda x — old bamperdan orqaga (chap ham, o'ng ham),
   * y — tomdan pastga; ustida x — olddan orqaga, y — o'ngdan chapga. O'ng tomonda matn teskari chiqmaydi.
   */
  on(face: Face, draw: (p: Pen) => void, mirror = false) {
    const { ctx } = this;
    const [x, y, w, h] = AREA[face];
    const long = face === 'front' || face === 'rear' ? this.W : this.L;
    const tall = face === 'top' ? this.W : this.H;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(w / long, h / tall);
    // mirror: naqshlar uchun — o'ng tomon chapining ko'zgusi bo'ladi (x yana olddan boshlanadi)
    if (mirror) {
      ctx.translate(long, 0);
      ctx.scale(-1, 1);
    }
    draw({ ctx, w: long, h: tall });
    ctx.restore();
  }

  /** Ikkala yon tomonga bir xil naqsh: x — old bamperdan metr, y — yerdan metr. */
  sides(draw: (p: Pen, y: (up: number) => number) => void) {
    this.on('left', (p) => draw(p, (up) => p.h - up));
    this.on('right', (p) => draw(p, (up) => p.h - up), true);
  }

  /** Ko'pburchak: nuqtalar [old bamperdan, yerdan] metrda */
  shape(p: Pen, points: number[][], color: string, up: (v: number) => number = (v) => v) {
    p.ctx.fillStyle = color;
    p.ctx.beginPath();
    points.forEach(([x, y], i) => (i ? p.ctx.lineTo(x, up(y)) : p.ctx.moveTo(x, up(y))));
    p.ctx.closePath();
    p.ctx.fill();
  }

  /** Metrda berilgan balandlikdagi matn */
  text(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, outline = '', angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.scale(size / 72, size / 72);
    ctx.font = fonts;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (outline) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = 16;
      ctx.strokeStyle = outline;
      ctx.strokeText(text, 0, 5);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 5);
    ctx.restore();
  }
}

const images = new Map<string, HTMLImageElement>();

function picture(src: string, onLoad: () => void) {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.onload = onLoad;
    img.src = src;
    images.set(src, img);
    if (images.size > 24) images.delete(images.keys().next().value!);
  }
  return img;
}

/** Poyga to'plamlari: ikki rangli tayyor naqshlar */
export const SETS = {
  shards: 'Parcha',
  waves: 'To‘lqin',
  checks: 'Shaxmat',
  brush: 'Mo‘yqalam',
  flames: 'Alanga',
  halves: 'Ikki rang',
} as const;
export type SetId = keyof typeof SETS;

export const STRIPES = { double: 'Juft', single: 'Yakka', triple: 'Uchta', wedge: 'Uchli' } as const;
export const PLATES = { plain: 'Fonsiz', circle: 'Doira', box: 'To‘rtburchak' } as const;

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) % 10000) / 10000;

/** s — kattalik (1 = standart), x0 — boshlanish joyi 0..1 */
function drawSet(p: LiveryPainter, id: SetId, a: string, b: string, x0: number, y0: number, s: number) {
  seed = 41;
  const { L, W, H } = p;
  p.sides((pen, up) => {
    const { ctx } = pen;
    const X = (v: number) => x0 * L + (v - 0.5) * L * s;
    const Y = (v: number) => up(H * (y0 + (v - 0.5) * s));
    const poly = (pts: number[][], c: string) => p.shape(pen, pts.map(([x, y]) => [X(x), Y(y)]), c);
    if (id === 'shards') {
      for (let i = 0; i < 9; i++) {
        const x = 0.32 + i * 0.085;
        const t = 0.04 + rnd() * 0.05;
        poly([[x, 0.02], [x + t, 0.02], [x + t + 0.13 + rnd() * 0.06, 0.78], [x + 0.17 + rnd() * 0.04, 0.6]], i % 3 === 1 ? b : a);
      }
    } else if (id === 'waves') {
      [a, b, a].forEach((c, k) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) ctx.lineTo(X(i / 40), Y(0.36 + k * 0.1 + 0.09 * Math.sin((i / 40) * 5.2 + 0.4)));
        for (let i = 40; i >= 0; i--) ctx.lineTo(X(i / 40), Y(0.36 + k * 0.1 + (0.045 + 0.05 * (i / 40)) + 0.09 * Math.sin((i / 40) * 5.2 + 0.4)));
        ctx.fill();
      });
    } else if (id === 'checks') {
      const c = 0.05;
      for (let i = 0; i < 13; i++) for (let j = 0; j < 11; j++) {
        if ((i + j) % 2 || rnd() > (i / 12) ** 0.8 + 0.12) continue;
        const h = (c * L) / H;
        poly([[0.36 + i * c, 0.03 + j * h * 0.62], [0.36 + i * c + c, 0.03 + j * h * 0.62], [0.36 + i * c + c, 0.03 + (j + 1) * h * 0.62], [0.36 + i * c, 0.03 + (j + 1) * h * 0.62]], (i + j) % 4 ? a : b);
      }
    } else if (id === 'brush') {
      for (let k = 0; k < 30; k++) {
        const y = 0.18 + rnd() * 0.42;
        const x = 0.16 + rnd() * 0.16;
        const len = 0.42 + rnd() * 0.36;
        const t = 0.012 + rnd() * 0.035;
        poly([[x, y], [x + len, y + 0.05], [x + len + 0.03, y + 0.05 + t * 0.2], [x + 0.02, y + t]], k % 5 ? a : b);
      }
    } else if (id === 'flames') {
      for (const [c, k] of [[b, 1], [a, 0.72]] as const) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(X(-0.02), Y(0.08));
        const tips = [[0.62, 0.2], [0.72, 0.36], [0.6, 0.5], [0.44, 0.6]];
        let last = [-0.02, 0.08];
        tips.forEach(([tx, ty], i) => {
          const ex = 0.2 + 0.03 * i;
          const ey = ty + 0.07;
          ctx.bezierCurveTo(X(tx * 0.5 * k), Y(last[1] - 0.03), X(tx * 0.7 * k), Y(ty - 0.06), X(tx * k), Y(ty));
          ctx.bezierCurveTo(X(tx * 0.72 * k), Y(ty + 0.0), X(ex * k * 1.3), Y(ty + 0.01), X(ex * k), Y(ey));
          last = [ex, ey];
        });
        ctx.lineTo(X(-0.02), Y(0.66));
        ctx.fill();
      }
    } else {
      poly([[0.44, -0.2], [1.2, -0.2], [1.2, 1.2], [0.72, 1.2]], a);
      poly([[0.41, -0.2], [0.432, -0.2], [0.712, 1.2], [0.69, 1.2]], b);
    }
  });
  p.on('top', (pen) => {
    const { ctx } = pen;
    const poly = (pts: number[][], c: string) => p.shape(pen, pts, c);
    if (id === 'halves') {
      poly([[L * 0.72, 0], [L, 0], [L, W], [L * 0.72, W]], a);
      poly([[L * 0.69, 0], [L * 0.712, 0], [L * 0.712, W], [L * 0.69, W]], b);
    } else if (id === 'flames') {
      for (const [c, k] of [[b, 1], [a, 0.7]] as const) {
        ctx.fillStyle = c;
        for (let i = 0; i < 6; i++) {
          const y = W * (0.12 + i * 0.152);
          ctx.beginPath();
          ctx.moveTo(0, y - 0.13);
          ctx.quadraticCurveTo(L * 0.14 * k, y - 0.06, L * (0.2 + 0.07 * (i % 2)) * k, y);
          ctx.quadraticCurveTo(L * 0.14 * k, y + 0.05, 0, y + 0.13);
          ctx.fill();
        }
      }
    } else if (id === 'checks') {
      for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2 === 0 && rnd() < 1 - i / 9) poly([[i * 0.13, j * 0.16], [i * 0.13 + 0.13, j * 0.16], [i * 0.13 + 0.13, j * 0.16 + 0.16], [i * 0.13, j * 0.16 + 0.16]], j % 4 ? a : b);
    } else {
      const n = id === 'shards' ? 5 : 3;
      for (let i = 0; i < n; i++) poly([[0, W * (0.26 + i * 0.1)], [0, W * (0.31 + i * 0.1)], [L * 0.34, W * (0.38 + i * 0.055)], [L * 0.34, W * (0.35 + i * 0.055)]], i % 2 ? b : a);
    }
  });
}

const facesOf = (side: DecalSide): Face[] => (side === 'both' ? ['left', 'right'] : [side]);

function drawDecal(p: LiveryPainter, d: Decal, redraw: () => void) {
  if (d.kind === 'set') {
    drawSet(p, (d.text in SETS ? d.text : 'shards') as SetId, d.color, d.color2 || '#17161a', d.x, d.y, d.size / 0.5);
    return;
  }
  for (const face of facesOf(d.side)) {
    p.on(face, ({ ctx, w, h }) => {
      // Yon tomonda x olddan orqaga: o'ng tomon atlasda teskari turadi
      const cx = (face === 'right' ? 1 - d.x : d.x) * w;
      const cy = (1 - d.y) * h;
      const size = d.size * h;
      const turn = face === 'right' ? -d.angle : d.angle;
      if (d.kind === 'number' || d.kind === 'text') {
        const text = d.text || (d.kind === 'number' ? '7' : 'DRIFT');
        if (d.kind === 'text') {
          p.text(ctx, text, cx, cy, size, d.color, d.color2, turn);
          return;
        }
        // Raqam: fon turi color2 bilan, "plain|7" ko'rinishida saqlanadi
        const [plate, digits] = text.includes('|') ? text.split('|') : ['plain', text];
        if (plate !== 'plain') {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((turn * Math.PI) / 180);
          ctx.fillStyle = d.color2 || '#ece7db';
          ctx.beginPath();
          if (plate === 'circle') ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
          else ctx.rect(-size * 0.38 * Math.max(1.4, digits.length), -size * 0.62, size * 0.76 * Math.max(1.4, digits.length), size * 1.24);
          ctx.fill();
          ctx.restore();
        }
        p.text(ctx, digits || '7', cx, cy, size, d.color, plate === 'plain' ? d.color2 : '', turn);
        return;
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((turn * Math.PI) / 180);
      if (d.kind === 'image' && d.image) {
        const img = picture(d.image, redraw);
        if (img.complete && img.naturalWidth) ctx.drawImage(img, (-size * img.naturalWidth) / img.naturalHeight / 2, -size / 2, (size * img.naturalWidth) / img.naturalHeight, size);
      } else {
        const len = w * 1.6;
        const bar = (y: number, t: number, c: string) => {
          ctx.fillStyle = c;
          ctx.fillRect(-len, y - t / 2, len * 2, t);
        };
        const second = d.color2 || d.color;
        if (d.text === 'single') bar(0, size, d.color);
        else if (d.text === 'triple') {
          bar(-size * 0.42, size * 0.2, d.color);
          bar(0, size * 0.34, second);
          bar(size * 0.42, size * 0.2, d.color);
        } else if (d.text === 'wedge') {
          const dir = face === 'right' ? -1 : 1;
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.moveTo(-dir * w * 0.3, 0);
          ctx.lineTo(dir * w * 0.45, -size / 2);
          ctx.lineTo(dir * w * 0.45, size / 2);
          ctx.fill();
        } else {
          bar(-size * 0.29, size * 0.42, d.color);
          bar(size * 0.29, size * 0.42, second);
        }
      }
      ctx.restore();
    });
  }
}

export type FactoryLivery = (p: LiveryPainter) => void;

/** Bitta mashinaning nakleyka teksturasi. */
export class Livery {
  readonly texture: CanvasTexture;
  private painter: LiveryPainter;
  private frame = 0;
  private decals: Decal[] = [];
  private base: FactoryLivery | null;

  constructor(spec: Pick<VehicleSpec, 'length' | 'width' | 'height'>, base: FactoryLivery | null) {
    this.painter = new LiveryPainter(spec);
    this.base = base;
    this.texture = new CanvasTexture(this.painter.canvas);
    // Chetlari toza bo'lishi uchun ko'paytirilgan alfa bilan, rang o'girish shaderda
    this.texture.colorSpace = NoColorSpace;
    this.texture.premultiplyAlpha = true;
    this.texture.anisotropy = 8;
    this.texture.minFilter = LinearMipmapLinearFilter;
  }

  /** Bir kadrda ko'pi bilan bir marta chiziladi: slayder surilganda ham silliq. */
  set(decals: Decal[]) {
    this.decals = decals;
    if (!this.frame) this.frame = requestAnimationFrame(() => this.draw());
  }

  draw = () => {
    this.frame = 0;
    this.painter.clear();
    this.base?.(this.painter);
    for (const d of this.decals) drawDecal(this.painter, d, () => this.set(this.decals));
    this.texture.needsUpdate = true;
  };

  dispose() {
    cancelAnimationFrame(this.frame);
    this.texture.dispose();
  }
}

/** Shrift yuklanib bo'lgach nakleykalar qayta chiziladi (yozuv boshqa shriftda qolib ketmasin). */
export const fontReady = typeof document === 'undefined' ? Promise.resolve() : document.fonts.load('800 40px "Saira Condensed"').then(() => undefined, () => undefined);

/** Yuklangan rasmni kichraytiradi: saqlashga sig'ishi kerak. */
export async function shrinkImage(file: File, max = 320): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bitmap.width * k));
  c.height = Math.max(1, Math.round(bitmap.height * k));
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  for (const q of [0.85, 0.7, 0.5]) {
    const url = c.toDataURL('image/webp', q);
    if (url.length < 90_000) return url;
  }
  return max > 160 ? shrinkImage(file, max * 0.7) : c.toDataURL('image/webp', 0.4);
}
