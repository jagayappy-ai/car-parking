import type { Camera } from 'three';

/** Bo'lingan ekranda har bir ko'rinish chizilishidan oldin kameraga ergashishi kerak bo'lgan narsalar (osmon, soya, yomg'ir). */
/** Ikki mashina yaqin bo'lsa ikkala ko'rinish bitta soya xaritasidan foydalanadi (markazi — o'rtasi). */
export const sharedShadow = { on: false, off: false, x: 0, y: 0, z: 0 };

export const viewFollowers = new Set<(camera: Camera) => void>();
