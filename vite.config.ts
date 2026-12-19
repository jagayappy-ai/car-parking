import { rmSync } from 'node:fs';
import { defineConfig } from 'vite';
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

export default defineConfig(({ command }) => ({
  // O'z-o'zidan imzolangan sertifikat faqat lokal serverga kerak.
  plugins: [
    react(),
    command === 'serve' && basicSsl(),
    // Asl (optimallashtirilmagan) modellar saytga chiqmaydi.
    { name: 'originals', apply: 'build' as const, closeBundle: () => rmSync('dist/models/original', { recursive: true, force: true }) },
  ],
  define: { __LAN_HOST__: JSON.stringify(command === 'serve' ? lanAddress() : '') },
  server: { host: true },
  preview: { host: true },
  build: { chunkSizeWarningLimit: 4000 },
}));
