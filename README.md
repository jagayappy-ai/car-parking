# O'yinlar

## Katalog

Bosh sahifada (`/`) to'rtta o'yin: Bozor jangi, Laylak uyi, Vodiy Futbol va Drift. O'yin tanlanadi, telefon QR kod yoki 4 xonali kod bilan `/telefon` sahifasidan pult bo'lib ulanadi. Telefonsiz klaviatura: 1-o'yinchi WASD + F G H R T, 2-o'yinchi strelkalar + J K L I O.

Katalog kodi `src/hub/`, yangi o'yinlar `src/oyinlar/` ichida. Yangi o'yin qo'shish: `src/hub/games.ts` ro'yxatiga yozuv va `GameFactory` moduli.

## Drift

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

## Mashinalar

38 ta mashina: 10 tasi GLB model, 28 tasi kod bilan yasalgan (`src/model/build/`). O'z modelingiz yoki ovozingizni qo'yish: `public/models/MODELLAR.txt`.

- Yangi mashina: `src/vehicles/bmw.ts` ga jadval, `src/model/build/plans.ts` ga reja, `src/game/voices.ts` ga ovoz qo'shiladi, keyin `npm run cards` (ro'yxat rasmlari, `npm run dev` ishlab turganda).
- Tekshirish sahifasi: `npm run dev` da `/studio.html`.

## Vercel'ga joylash

```bash
npx vercel login
npx vercel --prod
```

`vercel.json` `/pult` kabi manzillar to'g'ridan-to'g'ri ochilishini ta'minlaydi.

## Modellar va pult

- `npm run optimize` — `public/models/` ga qo‘yilgan yangi GLB fayllarni optimallashtiradi (aslilari `public/models/original/` ga o‘tadi). Qayta ishlash: `npm run optimize -- --force`.
- Telefon: pedal qancha pastdan bosilsa, shuncha kuchli; R/N/D, qo‘l tormozi, signal, kalibrlash, ovozni o‘chirish. iPhone brauzeri titrashni qo‘llamaydi — o‘rniga ekran va ovoz orqali bildiriladi.

## Mualliflar

Modellar, yozuvlar, teksturalar va litsenziyalar: [CREDITS.md](CREDITS.md).
