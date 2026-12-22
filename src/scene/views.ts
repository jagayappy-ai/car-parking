import type { Camera } from 'three';

/** Bo'lingan ekranda har bir ko'rinish chizilishidan oldin kameraga ergashishi kerak bo'lgan narsalar (osmon, soya, yomg'ir). */
export const viewFollowers = new Set<(camera: Camera) => void>();
