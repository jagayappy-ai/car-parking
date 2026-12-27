# O'yinlar katalogi: ish holati (PROMPT-OYINLAR.md bo'yicha)

- [x] A. Katalog, xona, QR, pult: src/hub/ (games.ts ro'yxat, room.ts xona, pads.ts boshqaruv, Hub.tsx noutbuk, Phone.tsx telefon, sound.ts ovoz). Telefon manzili /telefon?x=KOD, Drift /drift
- [x] B. Bozor jangi: src/oyinlar/bozor/ (rasm.ts rasmlar, index.ts o'yin). public/bozor/ papkasi yo'q edi, qahramonlar kod bilan chizildi
- [x] C. Laylak uyi: src/oyinlar/laylak/ (bosqich.ts bosqichlar, index.ts o‘yin). 4 bosqich botda sinaldi
- [x] D. Vodiy Futbol: src/oyinlar/futbol/ (mantiq.ts qoidalar va jamoa aqli, futbolchi.ts, stadion.ts, ovoz.ts, index.ts). Do'stona, kubok, mashg'ulot; 1 va 2 kishi
- [x] E. Sayqal, sayt tekshiruvi: to'rtala o'yin ochilgan saytda 2 ta (brauzerdagi) telefon bilan sinaldi

Sinov: dev server 4391, skriptlar scratchpad'da (hub.mjs <oyin> 2 telefon oqimi, bz.mjs bot).
Karta rasmlari: public/oyinlar/<id>.webp va <id>-kadr.webp (12 kadr), o'yinning o'zidan olinadi.
- [x] F. Har o'yinchiga alohida QR (/telefon?x=KOD&o=1|2), chipta ko'rinishidagi o'yin sahifasi, games.ts dagi options orqali sozlamalar, Minora 4-bosqichi botda to'liq o'tildi, ovoz signali o'lchandi
