import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { networkInterfaces } from 'node:os';

/** QR-kod telefon ochadigan manzilga ishora qilishi uchun lokal tarmoq IP'si. */
function lanAddress(): string {
  const virtual = /virtual|vmware|vbox|vethernet|hyper-v|wsl|docker|loopback|tailscale|zerotier/i;
  const list = Object.entries(networkInterfaces())
    .filter(([name]) => !virtual.test(name))
    .flatMap(([, addrs]) => addrs ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal);
  const best = list.find((a) => a.address.startsWith('192.168.')) ?? list.find((a) => a.address.startsWith('10.')) ?? list[0];
  return best?.address ?? '';
}

const VIRTUAL = 'virtual:drift-assets';

/** GLB ichidagi muallif va litsenziya ma'lumoti (Sketchfab fayllarida bo'ladi). */
function glbCredit(file: string) {
  try {
    const b = readFileSync(file);
    if (b.readUInt32LE(0) !== 0x46546c67) return null;
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { asset?: { extras?: Record<string, string> } };
    const e = json.asset?.extras;
    if (!e?.author) return null;
    const clean = (s = '') => s.replace(/\s*\(https?:.*\)\s*$/, '');
    return { title: e.title ?? '', author: clean(e.author), license: clean(e.license), source: e.source ?? '' };
  } catch {
    return null;
  }
}

/**
 * public/models/<id>.glb va public/sounds/<id>/ da nima borligini yig'ish paytida aniqlaydi:
 * o'yin yo'q faylni so'ramaydi (konsolda 404 bo'lmaydi), yangi fayl qo'yilsa o'zi ishlaydi.
 */
function assets(): Plugin {
  const build = () => {
    const models = existsSync('public/models') ? readdirSync('public/models').filter((f) => /\.glb$/i.test(f)) : [];
    const sounds: Record<string, string[]> = {};
    if (existsSync('public/sounds')) {
      for (const d of readdirSync('public/sounds')) {
        if (statSync(`public/sounds/${d}`).isDirectory()) sounds[d] = readdirSync(`public/sounds/${d}`).filter((f) => /\.(ogg|mp3|wav|m4a|webm|json)$/i.test(f));
      }
    }
    const credits = Object.fromEntries(models.map((f) => [f.slice(0, -4), glbCredit(`public/models/${f}`)]).filter(([, c]) => c));
    return `export const MODELS = ${JSON.stringify(models)};\nexport const SOUNDS = ${JSON.stringify(sounds)};\nexport const CREDITS = ${JSON.stringify(credits)};`;
  };
  return {
    name: 'drift-assets',
    resolveId: (id) => (id === VIRTUAL ? `\0${VIRTUAL}` : null),
    load: (id) => (id === `\0${VIRTUAL}` ? build() : null),
    configureServer(server) {
      const refresh = (file: string) => {
        if (!/public[\\/](models|sounds)[\\/]/.test(file) || /original/.test(file)) return;
        const mod = server.moduleGraph.getModuleById(`\0${VIRTUAL}`);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', refresh).on('unlink', refresh);
    },
  };
}

export default defineConfig(({ command }) => ({
  // O'z-o'zidan imzolangan sertifikat faqat lokal serverga kerak.
  plugins: [
    react(),
    assets(),
    command === 'serve' && basicSsl(),
    // Asl (optimallashtirilmagan) modellar saytga chiqmaydi.
    { name: 'originals', apply: 'build' as const, closeBundle: () => rmSync('dist/models/original', { recursive: true, force: true }) },
  ],
  define: { __LAN_HOST__: JSON.stringify(command === 'serve' ? lanAddress() : '') },
  server: { host: true },
  preview: { host: true },
  build: { chunkSizeWarningLimit: 4000 },
}));
