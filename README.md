# Drift o'yini

Noutbuk — ekran, telefon — rul.

## Ishga tushirish

```bash
npm install
npm run dev
```

- Noutbukda: `https://localhost:5173/`
- Telefonda: ekrandagi QR-kodni oching (noutbuk va telefon bitta Wi-Fi'da bo'lsin).
- Sertifikat o'z-o'zidan imzolangan: brauzer ogohlantirsa "Advanced → Proceed" ni tanlang.
- Windows firewall so'rasa, Node.js'ga xususiy tarmoqda ruxsat bering.

Ulanish uchun internet kerak (PeerJS serveri).

## Modellar (GLB)

1. [sketchfab.com](https://sketchfab.com) da modelni qidiring, **Downloadable** filtrini yoqing, litsenziyasini tekshiring.
2. **Download → glTF Binary (.glb)** ni tanlang.
3. `public/models/` papkasiga shu nomlar bilan qo'ying: `bmw_m5_e60.glb`, `ferrari.glb`, `lamborghini.glb`, `nexia.glb`, `cobalt.glb`, `s1000rr.glb`.

Fayl bo'lmasa vaqtinchalik model chiqadi. Model teskari yoki yonlama tursa, `src/vehicles/specs.ts` da `modelYaw` ni `Math.PI` yoki `Math.PI / 2` qiling. G'ildiraklar nomida `wheel`, `tire` yoki `rim` bo'lgan qismlar aylanadi.

## HDRI

[polyhaven.com/hdris](https://polyhaven.com/hdris) dan 1K yoki 2K `.hdr` faylni yuklab, `public/env.hdr` nomi bilan qo'ying. Fayl bo'lmasa tayyor muhit ishlatiladi.

## Vercel'ga joylash

```bash
npx vercel login
npx vercel --prod
```

`vercel.json` `/pult` kabi manzillar to'g'ridan-to'g'ri ochilishini ta'minlaydi.

## Modellar va pult

- `npm run optimize` — `public/models/` ga qo‘yilgan yangi GLB fayllarni optimallashtiradi (aslilari `public/models/original/` ga o‘tadi). Qayta ishlash: `npm run optimize -- --force`.
- Telefon: pedal qancha pastdan bosilsa, shuncha kuchli; R/N/D, qo‘l tormozi, signal, kalibrlash, ovozni o‘chirish. iPhone brauzeri titrashni qo‘llamaydi — o‘rniga ekran va ovoz orqali bildiriladi.
