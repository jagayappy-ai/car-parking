/**
 * npm run cards [-- m5 cobalt]   — "Hamma mashinalar" kartalari uchun rasmlar 3D modelning o'zidan olinadi.
 * Kerak: `npm run dev` ishlab turishi (yoki BASE=https://localhost:PORT), Chrome va playwright-core
 * (npm i --no-save playwright-core). Natija: public/cards/<id>.webp, foni shaffof.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import sharp from 'sharp';

const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright-core');
const base = process.env.BASE ?? 'https://localhost:5173';
const only = process.argv.slice(2);
mkdirSync('public/cards', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
const page = await (await browser.newContext({ viewport: { width: 1120, height: 560 }, ignoreHTTPSErrors: true })).newPage();
page.on('pageerror', (e) => console.error('xato:', e.message));
await page.goto(`${base}/studio.html`);
await page.waitForFunction(() => !!window.studio, null, { timeout: 60000 });
await page.evaluate(() => window.studio.background('none'));
for (const id of only.length ? only : await page.evaluate(() => window.studio.ids())) {
  const spec = await page.evaluate((x) => window.studio.spec(x), id);
  await page.evaluate((x) => window.studio.load(x), id);
  const bike = spec.kind === 'bike';
  await page.evaluate((v) => window.studio.view(v), { yaw: 40, pitch: 8, fov: 17, dist: bike ? 8.6 : 2.4 + spec.length * 1.72, at: [0, bike ? 0.78 : spec.height * 0.46, 0] });
  const shot = await page.screenshot({ type: 'png', omitBackground: true });
  // Chetlari kesilib, hamma mashina kartada bir xil masshtabda turadi
  await sharp(shot).resize(720, 360, { fit: 'inside' }).webp({ quality: 84, alphaQuality: 90 }).toFile(`public/cards/${id}.webp`);
  console.log(id);
}
await browser.close();
