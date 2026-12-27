# Ish holati (PROMPT.md bo'yicha)

Davom ettirish: avval PROMPT.md ni, keyin shu faylni o'qi. Belgilar: [ ] qilinmagan, [~] boshlangan, [x] qilingan va tekshirilgan, [!] qilib bo'lmadi (sababi yonida).

Tartib: 0, 1, 2, 6, 4, 5, 3 (avval M3 GTR), 7, 8, 9, 10.

## Ish tartibi (foydalanuvchining oxirgi ko'rsatmasi, 2026-12-26)
- Tasdiq kutilmaydi, savol berilmaydi, hammasi oxirigacha qilinadi
- Garaj va tyuning tugagach: build, commit, push. Keyin M3 GTR (kamida 3 marta solishtirib tuzatish), sifati yaxshi bo'lsa keyingilari
- Qolgan mashinalar 5 tadan: har biri skrinshot bilan tekshiriladi, har 5 tasidan keyin build, commit, push va shu fayl yangilanadi
- Keyin ovozlar, to'liq tekshiruv, oxirgi push va deploy
- Biror joyda tiqilib qolinsa shu yerga yozib, keyingisiga o'tiladi, oxirida qaytiladi
- Foydalanuvchiga faqat hammasi tugagach yoziladi: Vercel silkasi, GitHub silkasi, nima to'liq chiqmagani (PROMPT.md 10-banddagi ovoz jadvali bilan)

## 0. Boshlashdan oldin
- [x] PROMPT.md ga matn to'liq saqlandi
- [x] PROGRESS.md ochildi
- [x] Kod to'liq o'qildi (mashinalar, model yuklash, fizika, ovoz, garaj, telefon ulanishi)
- [x] Chatdagi 2 ta rasm ko'rildi (mashina ijarasi sayti: och fonli kartalar; poyga o'yini garaji: g'ishtli garaj, strelkalar, bo'lakli ko'rsatkich, C/B/A/S). reference/ papkasi yo'q
- [x] Loyihadagi 3D fayllar topildi (jadval pastda)
- [x] Saqlanmagan ish alohida commit qilindi (bc88f9d)
- Blender kompyuterda yo'q, demak 27 ta mashina kodda yasaladi

### 3D fayllar
Asl fayllar public/models/original/ da, o'yin ishlatadigani public/models/<id>.glb. Jadval: scripts/models.config.mjs, tayyorlash: npm run optimize.

| Asl fayl | Muallif, litsenziya | O'yindagi id |
|---|---|---|
| bmw_m5_e60.glb (130 MB, git'ga sig'maydi) | stangaub, CC-BY-4.0 | m5 |
| bmw_m5_f10.glb | OUTPISTON, CC-BY-NC-SA-4.0 | m5f10 |
| ferrari.glb | faylda muallif yozilmagan | ferrari |
| bmw_s1000rr_2019.glb | VTX, CC-BY-NC-SA-4.0 | s1000rr |
| chevrolet_cobalt_ltz_2014.glb | Q.SARDOR, CC-BY-4.0 | cobalt |
| daewoo_nexia_2.glb | Q.SARDOR, CC-BY-4.0 | nexia |
| huracan_forged-eagletm.glb | SDC PERFORMANCE, CC-BY-NC-4.0 | lambo |
| nissan_skyline_gt500__www.vecarz.com.glb | vecarz, CC-BY-4.0 | skyline (yangi mashina) |
| toyota_chaser_kunnyz.glb | dmas, CC-BY-4.0 | chaser |
| toyota_mark_2_jzx100.glb | Quore, CC-BY-NC-4.0 | mark2 |

## 1. BMW M5 E60 oldi
- [x] Sababi topildi: ikkita. (a) eski siqish skripti modeldagi mayda qismlarni uchburchak soniga qarab o'chirib yuborgan: fara ichi, panjara qovurg'alari, emblema yo'q edi; (b) pachoqlanish kodi ketma-ket zarbalarni qo'shib boraverib, nosni g'ildirak orqasigacha surib yuborgan
- [x] Ildizidan tuzatildi: siqish endi 60+ tomondan ko'rinishga va millimetrdagi xatolikka qaraydi (scripts/visibility.mjs, optimize.mjs), zarba siljishi har mashinaning old/orqa osilmasiga qarab chegaralangan (src/model/patch.ts, uLimit)
- [x] Old, yon, orqadan skrinshot bilan tekshirildi, kuchli old zarbadan keyin ham bamper, kapot, faralar, panjara, qanotlar joyida
- [x] Boshqa mashinalar: F10 va Ferrari ham shu yangi usulda qayta tayyorlandi, zarba chegarasi hammasiga umumiy

## 2. Foydalanuvchi modellari
- [x] S1000RR  - [x] Cobalt  - [x] Nexia  - [x] Huracan  - [x] Skyline GT500  - [x] Chaser  - [x] Mark II
- [x] Real o'lcham, yo'nalish, g'ildirak yerda; fizika g'ildirak joyini modeldan oladi (fitSpec)
- [x] G'ildirak aylanadi va buriladi (o'yinda rul burib ko'rildi)
- [x] Bo'yoq, oyna, fara, disk ajratilgan; rang faqat kuzovga. Skyline, Chaser, Mark II va S1000RR kuzovi suratli (tekstura): ularda zavod rangi almashtiriladi, yozuvlar qoladi
- [x] Siqilgan (Meshopt, WebP): 205 MB asl fayl o'rniga jami 16 MB, asli saqlangan
- Mark II skaner (fotogrammetriya): yer va toshlar kesildi, g'ildiraklari o'rniga aylanadigan g'ildirak qo'yildi. Salon va ochiladigan eshik yo'q

## 6. Ballon yemirilishi olib tashlash
- [x] Fizika  - [x] Ko'rsatkich  - [x] "Yangi ballonlar"  - [x] Kod (telefon titrashi, yorilish ovozi, saqlangan eski ma'lumot ham)
- [x] Tutun, shina izi, "Ta'mirlash" qolgan

## 4. Yangi dizayn
- [x] 3D garaj (src/scene/garage/): g'isht devor, plitka pol, tokchalar, dastgoh, asboblar, shinalar, tom chiroqlari, polda aks; sichqoncha bilan aylanadi, g'ildirakchasi bilan yaqinlashadi
- [x] Strelkalar va klaviatura (chap/o'ng, Enter — boshlash, Esc — yopish)
- [x] Bo'lakli ko'rsatkichlar: src/vehicles/setup.ts dagi hisobdan (0-100 simulyatsiya bilan solishtirilgan)
- [x] C/B/A/S filtri, SOZLASH, KO'RINISH
- [x] Rejim kartalari: Drift, Erkin, Do'st bilan (rasmlari o'yinning o'zidan: public/ui/)
- [x] Tepada: nom, telefon holati (kod shu yerda ham ochiladi), sozlamalar, "Ovozini eshitish"
- [x] Hamma mashinalar ekrani: och kartalar, qidiruv, klass/yuritma/marka filtri, rasmlar 3D modeldan (npm run cards)
- [x] Telefon rul ekrani, kirish oynasi, pauza, HUD shu uslubda
- [x] 1366x768 va 1920x1080 da kesilmaydi (o'lchamlar rem da, ikkala ekranda bir xil nisbat)
- Shaderlar orqa fonda yig'iladi: o'yin boshlanishi 19 s dan 3.5 s ga tushdi, o'rta grafikada 51-57 FPS

## 5. Tyuning
- [x] Disk 12+ xil, rang, o'lcham, kenglik, chuqurlik
- [x] Ballon 5 xil, profil, yon yozuv
- [x] Old/orqa bamper, porog, kapot, arka: 3+ xil
- [x] Spoyler, GT qanot, ducktail, diffuzor, glushitel
- [x] Rang: metallik, matoviy, xrom, xameleon, karbon
- [x] Nakleykalar: chiziq, raqam, to'plam, matn, rasm; joy, o'lcham, burchak, rang
- [x] Oyna qoraligi, fara rangi, balandlik, qiyalik
- [x] Texnik slayderlar (fizikaga ta'sir qiladi)
- [x] Drift tutuni: rang, quyuqlik, kattalik, garajda ko'rish
- [x] Har mashinaga alohida saqlanadi, "Zavod holatiga qaytarish"
- Kuzov qismlari src/model/kit.ts da, har mashinaning o'z konturiga moslashadi (src/model/hull.ts). Nakleyka: src/model/livery.ts
- Huracan, Chaser, Skyline zavod qanoti yechiladi. Garajda sinaldi: ko'rinadi, sahifa yangilansa saqlanadi, zavod holatiga qaytadi

## 3. 27 ta yangi mashina
- [x] 1 M3 GTR E46 (avval shu, 3 marta solishtirib tuzatish)
- [x] 2 M4 GT3  - [x] 3 M2 G87  - [x] 4 M8 GTE qizil  - [x] 5 3.0 CSL Hommage  - [x] 6 M3 E30
- [x] 7 M8 F92 wb  - [x] 8 i8  - [x] 9 M6 F13  - [x] 10 M2 F87 oq  - [x] 11 M1 Procar
- [x] 12 Z4 GT3  - [x] 13 E38  - [x] 14 M4 F82  - [x] 15 M3 G80  - [x] 16 M4 G82 xrom
- [x] 17 M8 Competition  - [x] 18 M2 F87 turbo  - [x] 19 M4 G82 yashil  - [x] 20 M3 E46 wb
- [x] 21 M8 GTE qora  - [x] 22 M3 E92  - [x] 23 M5 G90  - [x] 24 M5 E34  - [x] 25 3.0 CSL E9
- [x] 26 M Hybrid V8  - [x] 27 X6 E71
- [x] public/models/<id>.glb avtomatik ulanadi, LOD, faqat tanlanganda yuklanadi
- [x] Eski mashinalar sifati ko'tarildi

- Quruvchi: src/model/build/ (car.ts kuzov, details.ts detallar, bmw/ rejalar). S13 ham shu usulda qayta yasaldi
- Hammasi garajda ko'rindi va haydaldi; ro'yxatda 38 ta mashina

## 7. Ovozlar
- [x] Haqiqiy yozuvlar qidirildi, litsenziya CREDITS.md da
- [x] Har mashinaga o'z ovozi, bir xil dvigatellilar ham farqli
- [x] Salt, past/o'rta/yuqori, gaz qo'yish, uzatma, turbina, otish; salonda bo'g'iq
- [x] public/sounds/<id>/ avtomatik
- [x] Shina, tormoz, shamol, to'qnashuv, ovoz balandligi

- 6 ta haqiqiy yozuv (public/sounds/_rec/), har mashina pasporti src/game/voices.ts. Originali faqat Huracan (past oborot), qolgani o'xshash dvigatel yoki sintez

## 8. Buzilmasin
- [x] Telefon rul va kod  - [x] tebranish  - [x] 2-o'yinchi  - [x] yomg'ir  - [x] kun vaqti
- [x] eshik  - [x] salon  - [x] pachoqlanish  - [x] grafika darajalari  - [x] 60 FPS ga intilish

## 9. Tekshirish
- [x] npm run build xatosiz
- [x] Har mashina garajda va haydab ko'rildi, konsol toza
- [x] Tyuning, saqlanish, tutun rangi, ovoz, telefon tekshirildi
- [x] PROMPT.md boshidan qayta o'qildi

## 10. GitHub va Vercel
- [x] Push (force emas)  - [x] Deploy  - [x] Ochilgan sayt tekshirildi  - [x] Yakuniy hisobot va ovoz jadvali

## Qarorlar va eslatmalar
- 2026-12-26: API uzilgandan keyin foydalanuvchi so'radi: ishni kichik bo'laklarga bo'lib, har bo'lakdan keyin commit qilish
- Mening serverlarim: 4390 (vite preview), 4391 (vite dev, /studio.html — modellarni tekshirish sahifasi), 4392 (asl modellar). 4173 portda boshqa loyiha (cassa) ishlaydi, unga tegilmaydi
- Sinov skriptlari: C:/Users/User/AppData/Local/Temp/claude/s/377746158063/scratchpad (two.mjs, shot.mjs, stress2.mjs, game-all.mjs, cycle.mjs, dmg.mjs; yangilari: studio.mjs <tag> <mashina> <burchaklar>, play.mjs <tag> <mashinalar> — telefon ulab haydaydi, ortho.mjs — metrli to'r bilan)

## Ikkinchi tuzatish raundi (2026-12-27)
- [x] Ta'mirlash: telefon tugmasi (pachoq bo'lsa chiqadi), telefon va noutbuk pauzasi, garaj; "Mashinani tiklash" ham ta'mirlaydi
- [x] To'liq yuritma driftda kuchni orqaga o'tkazadi; [~] X6 og'ir va baland, drifti baribir qisqa
- [x] Ovoz: Supra dino (Mark II, Chaser), tyuning BMW (G8x, F82), drift poyga mashinasi (Skyline). Faqat i8 to'liq sintez
- [x] Tezlik: ikki kishilik ~60 FPS, yuqori grafika 47-60 FPS
- [x] Kuzov yon ko'rinishi va oynalari har bazada alohida; Mark II, M5 E60, Huracan saloniga rul va asboblar
- [!] Haqiqiy telefonda sinash va Ferrari modeli muallifini topish: bu yerdan qilib bo'lmaydi
