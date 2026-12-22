/** Kun vaqti sozlamalari: osmon ranglari, quyosh/oy, yorug'lik va HDRI muhit xaritasi. */
import { Color } from 'three';

export type TimeId = 'day' | 'dawn' | 'dusk' | 'night';

export const TIME_OPTIONS = [
  ['day', 'Kunduz'],
  ['dawn', 'Tong'],
  ['dusk', 'Kech'],
  ['night', 'Tun'],
] as const;

/** Soyalar uchun yagona quyosh yo'nalishining gorizontal burchagi (atan2(z, x)). */
export const SUN_AZIMUTH = Math.atan2(28, 45);

export interface SkyPreset {
  /** public/env/<env>.hdr */
  env: TimeId;
  /** HDRI ichidagi quyosh (oy) azimuti: muhit xaritasi shunga qarab burilib, soya bilan mos tushadi */
  envAzimuth: number;
  /** Yorug'lik manbasi balandligi (daraja) */
  elevation: number;
  light: string;
  lightIntensity: number;
  top: string;
  horizon: string;
  /** Quyosh (oy) yaltirashi */
  glow: string;
  glowSize: number;
  disk: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envIntensity: number;
  stars: number;
  /** Ko'cha chiroqlari va faralar kerakligi (0..1) */
  night: number;
  /** Ko'rinish masofasi ko'paytuvchisi */
  visibility: number;
  cloud: number;
  cloudLit: string;
  cloudShade: string;
}

/** HDRI tahlili (quyosh azimuti) asosida; ranglar qo'lda sozlangan. */
export const SKY: Record<TimeId, SkyPreset> = {
  day: {
    env: 'day', envAzimuth: 0.598, elevation: 46, light: '#ffedd2', lightIntensity: 2.7,
    top: '#4d6f96', horizon: '#b4bcc2', glow: '#ffd9a0', glowSize: 1, disk: 9,
    hemiSky: '#c4d4e8', hemiGround: '#4a4636', hemiIntensity: 0.35, envIntensity: 1,
    stars: 0, night: 0, visibility: 1, cloud: 0.5, cloudLit: '#ffffff', cloudShade: '#9aa7b8',
  },
  dawn: {
    env: 'dawn', envAzimuth: 0.629, elevation: 13, light: '#ffb98a', lightIntensity: 2.2,
    top: '#4a6a9a', horizon: '#e7b895', glow: '#ff9c58', glowSize: 2.6, disk: 7,
    hemiSky: '#9db0d0', hemiGround: '#3d3730', hemiIntensity: 0.34, envIntensity: 0.9,
    stars: 0.08, night: 0.1, visibility: 0.8, cloud: 0.4, cloudLit: '#ffd7b8', cloudShade: '#76849e',
  },
  dusk: {
    env: 'dusk', envAzimuth: 0.629, elevation: 10, light: '#ff9a58', lightIntensity: 2.3,
    top: '#30487a', horizon: '#eaa06a', glow: '#ff8338', glowSize: 3.2, disk: 8,
    hemiSky: '#8392b8', hemiGround: '#3a3029', hemiIntensity: 0.32, envIntensity: 0.9,
    stars: 0.25, night: 0.45, visibility: 0.75, cloud: 0.45, cloudLit: '#ffc08c', cloudShade: '#5f6a8a',
  },
  night: {
    env: 'night', envAzimuth: 0.623, elevation: 26, light: '#9fb8ff', lightIntensity: 0.55,
    top: '#050912', horizon: '#18233f', glow: '#dfe8ff', glowSize: 0.7, disk: 3,
    hemiSky: '#2b3c68', hemiGround: '#0c0d12', hemiIntensity: 0.3, envIntensity: 0.4,
    stars: 1, night: 1, visibility: 0.55, cloud: 0.25, cloudLit: '#52618a', cloudShade: '#141a2c',
  },
};

/** Hozirgi (yumshoq o'tadigan) holat. Shaderlar shu obyektlarga qaraydi. */
export const sky = {
  top: new Color(SKY.day.top),
  horizon: new Color(SKY.day.horizon),
  glow: new Color(SKY.day.glow),
  light: new Color(SKY.day.light),
  hemiSky: new Color(SKY.day.hemiSky),
  hemiGround: new Color(SKY.day.hemiGround),
  cloudLit: new Color(SKY.day.cloudLit),
  cloudShade: new Color(SKY.day.cloudShade),
  fog: new Color(SKY.day.horizon),
  glowSize: SKY.day.glowSize,
  disk: SKY.day.disk,
  lightIntensity: SKY.day.lightIntensity,
  hemiIntensity: SKY.day.hemiIntensity,
  envIntensity: SKY.day.envIntensity,
  stars: 0,
  /** 0 = kunduz, 1 = to'liq qorong'i (faralar, chiroqlar uchun) */
  night: 0,
  visibility: 1,
  cloud: SKY.day.cloud,
  elevation: SKY.day.elevation,
  /** Yomg'ir ta'sirida ham yarim qorong'i bo'ladigan kunlar uchun */
  dark: 0,
};

const tint = new Color();
const greyTint = new Color();
const approach = (v: number, to: number, k: number) => v + (to - v) * k;

/** Holatni maqsadli kun vaqtiga qarab silliq siljitadi. */
export function stepSky(time: TimeId, wet: number, dt: number) {
  const p = SKY[time];
  const k = 1 - Math.exp(-dt * 1.8);
  // Yomg'irda ranglar kulrang tomon siljiydi (kechasi kamroq)
  const grey = wet * (1 - 0.6 * p.night);
  const mixTo = (cur: Color, hex: string, greyHex?: string) => {
    tint.set(hex);
    if (greyHex) tint.lerp(greyTint.set(greyHex), grey);
    cur.lerp(tint, k);
  };
  mixTo(sky.top, p.top, '#5d646c');
  mixTo(sky.horizon, p.horizon, '#8f989e');
  mixTo(sky.glow, p.glow);
  mixTo(sky.light, p.light);
  mixTo(sky.hemiSky, p.hemiSky);
  mixTo(sky.hemiGround, p.hemiGround);
  mixTo(sky.cloudLit, p.cloudLit, '#aeb4ba');
  mixTo(sky.cloudShade, p.cloudShade, '#6b727a');
  mixTo(sky.fog, p.horizon, '#8f989e');
  sky.glowSize = approach(sky.glowSize, p.glowSize, k);
  sky.disk = approach(sky.disk, p.disk, k);
  sky.lightIntensity = approach(sky.lightIntensity, p.lightIntensity * (1 - 0.72 * grey), k);
  sky.hemiIntensity = approach(sky.hemiIntensity, p.hemiIntensity + 0.15 * grey, k);
  sky.envIntensity = approach(sky.envIntensity, p.envIntensity * (1 - 0.45 * grey), k);
  sky.stars = approach(sky.stars, p.stars * (1 - wet), k);
  sky.night = approach(sky.night, p.night, k);
  sky.visibility = approach(sky.visibility, p.visibility * (1 - 0.45 * wet), k);
  sky.cloud = approach(sky.cloud, Math.min(1, p.cloud + wet * 0.7), k);
  sky.elevation = approach(sky.elevation, p.elevation, k);
}

/** Qaysi HDRI fayli kerak: yomg'irda (tundan tashqari) bulutli osmon. */
export function envFor(time: TimeId, rainy: boolean): TimeId | 'overcast' {
  if (rainy && time !== 'night') return 'overcast';
  return time;
}
