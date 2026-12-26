Sen tajribali o'yin dizayneri, 3D modelchi, ovoz dizayneri va Three.js dasturchisisan. Shu papkadagi React loyiha brauzerdagi 3D drift o'yini: o'yin noutbukda, telefon kod orqali ulanib rul bo'ladi. Sayt: https://oyin-three-drab.vercel.app
Vazifa: o'yinni to'liq yangilash. Savol berib to'xtama, eng mantiqiy yechimni tanla va oxirida ayt. Men bilan ham, saytda ham hamma matn o'zbekcha bo'lsin.

=== 0. BOSHLASHDAN OLDIN ===
- Shu matnni birinchi bo'lib PROMPT.md ga to'liq saqla (eskisi bo'lsa almashtir). PROGRESS.md och, har bandni belgilab bor. Limit tugasa yoki "davom et" desam, shu ikki fayldan davom et.
- Kodni to'liq o'qi: mashinalar, model yuklash, fizika, ovoz, garaj, telefon ulanishi.
- Chatdagi va reference/ papkasidagi rasmlar bo'lsa, hammasini ko'r. Bo'lmasa, pastdagi tasvirlarga tayan.
- Loyihadagi hamma 3D faylni top (.glb, .gltf, .fbx, .obj). Ularni men qo'yganman. Qaysi biri ulangan, qaysi biri yo'qligini chiqar.
- git status ni tekshir, saqlanmagan ishimni alohida commit qil, hech narsamni o'chirma.

=== 1. BMW M5 E60 OLDINI TUZATISH (birinchi ish) ===
Old qismi yo'qolib qolgan. Sababini top (mesh, material, normallar, scale, pachoqlanish kodi) va ildizidan tuzat. Old bamper, kapot, faralar, panjara, qanotlar joyida bo'lsin. Old, yon, orqadan skrinshot bilan tekshir. Boshqa mashinalarda ham shu xato bormi, qara.

=== 2. MEN QO'YGAN 3D MODELLAR ===
Har birini o'yinga ula: real o'lcham, to'g'ri yo'nalish, g'ildirak yerga tegsin, aylansin va burilsin. Bo'yoq, oyna, fara, disk materiallari ajratilsin, rang faqat kuzovga ta'sir qilsin. Og'ir faylni siq (Draco/Meshopt, WebP), aslini saqla. Mening modelim bor mashinada o'sha ishlatilsin.

=== 3. 27 TA YANGI MASHINA ===
Har birining 3D modelini O'ZING yarat, real mashinaga va tasvirga maksimal o'xshat. O'lcham: uzunlik / kenglik / balandlik / g'ildirak bazasi, metrda, taxminiy zavod o'lchami; widebody bo'lsa, arkalari kengroq. Quvvat ham taxminiy.

1. BMW M3 GTR E46 (4.49/1.78/1.37/2.73)
Ko'rinish: 2 eshikli kupe. Kumush kuzov, old va orqa arkalari to'q ko'k, eshigidan orqaga qiyshiq o'tkir ko'k-kumush chiziqlar. Shishgan arkalar, qanotida gorizontal havo tirqishi, chuqur kumush old bamper va yassi splitter, yonidan chiqqan glushitel, orqada baland GT qanot. Ko'p juft kegayli yirik kumush disk.
Ovoz: 4.0 V8 atmosfera, poyga, ~450 o.k. Metall jarangli, quruq, juda o'tkir; yuqori oborotda chinqiradi, uzatma tishlarining g'uvillashi eshitiladi. Turbina ovozi yo'q.

2. BMW M4 GT3 G82 (5.02/2.04/1.25/2.92)
Ko'rinish: butunlay qora karbon poyga mashinasi. Qizil yonadigan faralar, baland ikki bo'lakli vertikal panjara, kapotda havo teshiklari, juda keng arkalar, yerga tekkan splitter, bo'yinsimon ustunli ulkan qanot, qora poyga diski, salonda karkas.
Ovoz: 3.0 qatorli 6 biturbo, ~590 o.k. Past, xom, qattiq guvullash; turbina hushtagi, uzatmada keskin zarba, gaz qo'yganda qarsillash.

3. BMW M2 G87 widebody (4.58/1.89/1.40/2.75)
Ko'rinish: yorqin binafsha metallik kalta kupe. Kvadratroq panjara ichida X shaklidagi to'siq, bitta halqali ingichka fara, qora old lab va porog, orqa arkasi oldida vertikal qora havo teshigi, kichik qora spoyler, chuqur qora to'rsimon disk.
Ovoz: S58 3.0 qatorli 6 biturbo, ~480 o.k. Zich, bo'g'iq bas, yuqorida metall ohang, qisqa turbina pufagi, yengil otish.

4. BMW M8 GTE, qizil (4.98/2.05/1.21/2.88)
Ko'rinish: to'q olcha rang, juda past va keng Le Mans kuzovi. Birlashgan keng panjara, bamper yonida katakli havo teshigi, porogda yon glushitel, arkadan ko'rinib turgan yirik kumush ingichka kegayli disk, bo'yinsimon ustunli keng qanot.
Ovoz: 4.0 V8 biturbo, ~600 o.k. Chuqur, og'ir, baland poyga guvullashi; turbina bosimi, uzatmada qattiq "tap".

5. BMW 3.0 CSL Hommage (~4.7/1.95/1.30/2.75)
Ko'rinish: zumrad yashil konsept kupe. Uzun kapot, baland tor ikki panjara, panjaraga qarab cho'zilgan LED faralar, qanotida gorizontal tirqishlar, xrom oyna ramkasi, karbon porog va lab, bo'rtgan orqa arka, tomi va bagajida spoyler, ko'p kegayli kumush disk.
Ovoz: qatorli 6 turbo, ~400 o.k. Silliq, boy, klassik BMW oltiligi, ohista turbina shovqini.

6. BMW M3 E30 widebody (4.35/1.68/1.37/2.56)
Ko'rinish: oq, kvadrat klassik kupe. Bolt bilan qotirilgan keng arkalar, 4 dumaloq fara, kichik panjara va M3 belgisi, bamperida ingichka qizil chiziq, chuqur old lab, bagajida spoyler, to'q kulrang to'rsimon chuqur disk.
Ovoz: S14 2.3 qatorli 4 atmosfera, ~200 o.k. Quruq, xirildoq, drossel so'rishi yaqqol; 7000 atrofida chinqiradi. Turbina yo'q.

7. BMW M8 F92 widebody (4.87/1.91/1.36/2.83)
Ko'rinish: to'yingan ko'k metallik katta kupe. Keng oltiburchakka yaqin panjara, ingichka LED fara, bamper yonida qavat-qavat qora havo teshiklari, silliq keng arkalar, porog qanotchalari, baland GT qanot, qora ko'p kegayli chuqur disk.
Ovoz: S63 4.4 V8 biturbo, ~625 o.k. Yo'g'on bas, bo'g'iq gumburlash, tez-tez qarsillash, yumshoq turbina hushtagi.

8. BMW i8 widebody (4.69/1.94/1.29/2.80)
Ko'rinish: to'q sariq-qizil, ponasimon futuristik sportkar, tomi va oynalari qora. Yassi ikki panjara, ingichka U shaklidagi fara, yuqoriga ochiladigan eshik, orqa ustunda uchib turgan kuzov qirrasi, keng arkalar, qora ko'p kegayli disk, uzun lab.
Ovoz: 1.5 uch silindr turbo va elektromotor, ~370 o.k. Past, tishli uch silindr xirillashi, elektromotorning ingichka g'uvillashi; sekinda deyarli faqat elektr ovozi.

9. BMW M6 F13 widebody (4.90/1.90/1.37/2.85)
Ko'rinish: och ko'kdan binafshaga o'zgaradigan xameleon. Uzun kapot, vertikal qovurg'ali panjara, bamperda ikkitadan dumaloq chiroq, katta to'rli havo teshigi, juda keng silliq arkalar, chuqur yaltiroq qora disk.
Ovoz: S63 4.4 V8 biturbo, ~560 o.k. M8 dan xomroq va balandroq, ochiq glushitel, og'ir gumburlash.

10. BMW M2 F87 widebody, oq (4.47/1.85/1.41/2.69)
Ko'rinish: oq, kalta va mushakdor kupe. Qora panjara, burchakli LED fara, eshikdan orqa arkaga egri qora havo yo'lagi, chuqur old bamper, kichik ko'tarilgan spoyler, qora Y kegayli disk.
Ovoz: N55 3.0 qatorli 6, bitta turbo, ~370 o.k. Yumshoqroq, toza oltilik ohangi, gaz qo'yganda qisqa otish.

11. BMW M1 Procar (4.36/1.82/1.14/2.56)
Ko'rinish: to'q ko'k, juda past yassi pona. O'rtada mittigina ikki panjara, yopiq turadigan faralar, to'q sariq burilish chiroqlari, bamperda dumaloq havo teshiklari, qutisimon keng arkalar, orqa oynada jalyuzi, baland qanot, tilla to'rsimon chuqur disk, ballonida sariq yozuv.
Ovoz: M88/1 3.5 qatorli 6 atmosfera, ~470 o.k., 9000 oborotgacha. Juda baland, tiniq chinqiriq, alohida drossel so'rishi, orqadan keladi.

12. BMW Z4 GT3 E89 (4.39/2.01/1.21/2.51)
Ko'rinish: binafsha-pushti-bronza ko'zgudek xameleon xrom. Uzun kapot, orqaga surilgan kichik kabina, oq halqali dumaloq faralar, katta old teshik, kapotda havo tirqishlari, kumush poyga diski, katta qanot.
Ovoz: 4.4 V8 atmosfera, ~515 o.k. Eng jarangdorlaridan biri: baland, quruq, 9000 ga yaqin yorib chiqadigan qichqiriq. Turbina yo'q.

13. BMW 7-seriya E38 loyiha mashinasi (4.98/1.86/1.44/2.93)
Ko'rinish: to'q yashil uzun 4 eshikli sedan, yerga yopishgan. Farasi o'rnida qora panelda oq yonadigan X va O, tor ikki panjara, old tomonda ochiq quvurli qora splitter, yonida yashil yorug' chiziq, uch qalin kegayli disk, keng arkalar.
Ovoz: M62 4.4 V8 atmosfera, ~290 o.k. Past, silliq, og'ir g'uldirash, chinqirmaydi.

14. BMW M4 F82 (4.67/1.87/1.38/2.81)
Ko'rinish: och ko'k yarim matoviy metallik kupe. Sariq fara halqalari, qora qo'sh qovurg'ali panjara, uch bo'lakli old bamper, karbon lab va porog, orqa qanot, tilla rang ko'p kegayli disk.
Ovoz: S55 3.0 qatorli 6 biturbo, ~430 o.k. Metalldek, biroz burundan chiqadigan xirillash, uzatmada baland "brap".

15. BMW M3 G80 widebody (4.79/1.90/1.43/2.86)
Ko'rinish: kumush-qora naqshli 4 eshikli sedan. To'q sariq yonadigan faralar, bampergacha tushgan ulkan panjara, tajovuzkor burchakli karbon bamper, tomida havo olgich, bir necha qavatli splitter, yulduzsimon kumush disk.
Ovoz: S58 3.0 qatorli 6 biturbo, ~510 o.k. M2 G87 dan og'irroq va xomroq, bosim chiqarish pufagi aniq.

16. BMW M4 G82 widebody, xrom (4.79/1.89/1.39/2.86)
Ko'rinish: kuzovi ko'zgudek xrom, oldi yaltiroq qora. Faralari qoraytirilgan, ulkan panjara, bolt arkalar, karbon kapot, kuzovdan kengroq GT qanot, chuqur xrom chetli to'rsimon disk.
Ovoz: S58 tyuning, ~650 o.k. Ochiq trubali qattiq guvullash, kuchli turbina hushtagi, olovli otish.

17. BMW M8 Competition F92, kumush (4.87/1.91/1.36/2.83)
Ko'rinish: kumush kuzov, arka kengaytmalari qora. Qora vertikal qovurg'ali keng panjara, bamperda katta qora teshiklar, qora yulduzsimon disk, orqa qanoti yo'q, faqat kichik lab.
Ovoz: S63 V8 biturbo, ~625 o.k. Zavod glushiteli: 7-raqamdan bosiqroq va silliqroq.

18. BMW M2 F87 turbo (4.47/1.85/1.41/2.69)
Ko'rinish: zaytun-kulrang metallik. Kapotidan katta turbina va truba chiqib turadi, bamperda yirik kumush interkuler, old oynada yozuv lentasi, keng bolt arkalar, qiya (camber) g'ildirak, chuqur kumush disk.
Ovoz: qatorli 6, bitta ulkan turbina, ~700 o.k. Kechikib uyg'onadi, keyin baland hushtak; gaz qo'yganda "stututu", kuchli otish.

19. BMW M4 G82, yashil (4.79/1.89/1.39/2.86)
Ko'rinish: och yashil atlas metallik. Oq LED fara, trapetsiya qora panjara, bamper yonida gorizontal qovurg'ali teshiklar, ko'p bo'lakli porog va yon qanotchalar, orqa qanot, qora ingichka kegayli disk.
Ovoz: S58, ~530 o.k. Titan glushitel: jarangliroq, yupqaroq metall ohang.

20. BMW M3 E46 widebody (4.49/1.78/1.37/2.73)
Ko'rinish: to'q ko'k klassik kupe. Ikki halqali faralar, dumaloq tumanli chiroq, kapotda bo'rtma, qanotida tirqish, keng arkalar, tutqichli splitter, kichik ducktail, yaltiroq chetli chuqur to'rsimon disk.
Ovoz: S54 3.2 qatorli 6 atmosfera, ~340 o.k., 8000 oborot. Mashhur metall "arra" ovozi, drossel so'rishi kuchli. Turbina yo'q.

21. BMW M8 GTE, qora (4.98/2.05/1.21/2.88)
Ko'rinish: 4-raqamning kuzovi, lekin yaltiroq qora, qirralari bo'ylab feruza chiziqlar, bronza disk, tomida antenna, katta qanot.
Ovoz: 4.0 V8 biturbo, ~600 o.k. 4-raqam dvigateli, glushitel ohangi balandroq va o'tkirroq sozlansin.

22. BMW M3 E92 (4.62/1.80/1.42/2.76)
Ko'rinish: yorqin ko'k metallik, tomi qora karbon. Ikki halqali fara, kapotda bo'rtma, uzun old lab va qanotchalar, baland ingichka GT qanot, to'q kulrang 10 kegayli disk. O'yindagi E92 ni shunga keltir, takror qilma.
Ovoz: S65 4.0 V8 atmosfera, ~420 o.k., 8400 oborot. Pastda yumshoq, yuqorida toza, uzluksiz chinqiriq. Turbina yo'q.

23. BMW M5 G90 (5.10/1.97/1.51/3.01)
Ko'rinish: kulrang metallik katta 4 eshikli sedan. Yassi keng qora panjara, ingichka qoraytirilgan fara, burchakli katta bamper, bo'rtgan arkalar, ko'p qirrali ikki rangli disk, kichik bagaj labi.
Ovoz: S68 4.4 V8 biturbo gibrid, ~720 o.k. Bosiq, chuqur bas, ustiga yengil elektr g'uvillashi; sekinda jim.

24. BMW M5 E34 (4.72/1.75/1.39/2.76)
Ko'rinish: to'yingan ko'k klassik sedan. Qora ramkada 4 dumaloq fara, kichik tik panjara, qora moldingli bamper, pastki qismi kulrang, juda past, yaltiroq xrom to'rsimon disk.
Ovoz: S38 qatorli 6 atmosfera, ~320 o.k. Iliq, yo'g'on klassik oltilik, drossel so'rishi, yuqorida mayin qichqiriq. Turbina yo'q.

25. BMW 3.0 CSL E9 (4.63/1.75/1.37/2.63)
Ko'rinish: oq 70-yillar poyga kupesi, yonida, kapotida va bamperida och ko'k, to'q ko'k, qizil chiziqlar. "Akula burun", qora panelda 4 dumaloq fara, tik ikki panjara, chuqur oq old lab, orqa arkada havo teshigi, tomi va bagajida spoyler, chuqur kumush to'rsimon disk.
Ovoz: qatorli 6 atmosfera poyga, ~400 o.k. Eski maktab: xom, titroq, past oborotda notekis, yuqorida baland karnaydek.

26. BMW M Hybrid V8 (4.99/1.99/1.18/3.15)
Ko'rinish: yopiq kabinali Le Mans prototipi. Oq-ko'k-binafsha-qizil, 25 raqami. Oldida ulkan ikki panjara konturi, yopiq g'ildirak arkalari, tomida havo olgich, o'rtadan orqaga baland suzgich, to'liq kenglikdagi orqa qanot, qora disk.
Ovoz: 4.0 V8 biturbo gibrid, ~670 o.k. Tekis, baland poyga guvullashi, to'g'ri tishli uzatma chiyillashi, juda tez uzatma almashishi. Pitda elektr rejimi jim.

27. BMW X6 E71 off-road (4.88/1.98/1.69+/2.93)
Ko'rinish: ko'k-oq kuzov, yorqin yashil detallar, eshigida katta yashil 70. Baland ko'tarilgan osma, ulkan tishli loy shinalari, yashil disk, qora arkalar, tomida 4 yirik dumaloq chiroq, old ustun yonida snorkel, bamper himoya trubasi va qo'shimcha chiroqlar.
Ovoz: 4.4 V8 biturbo, ~555 o.k. Og'ir, past gumburlash, snorkeldan havo so'rishi, loy shinalarining yo'lda guvillashi.

Modellash usuli:
- Hozirgi Cobalt kabi shishgan, sovunga o'xshash kuzov QABUL QILINMAYDI.
- Umumiy mashina quruvchi yarat: kuzov yon profil va ko'ndalang kesimlardan silliq qurilsin; panel tirqishlari, arka, oyna, fara ichi, panjara, ko'zgu, porog, diffuzor alohida mesh bo'lsin. Bir xil bazali mashinalarda ham bamper, arka, disk, rang har birida o'ziniki bo'lsin. Xameleon uchun MeshPhysicalMaterial iridescence.
- Kompyuterda Blender bo'lsa, Python skript bilan .glb chiqar, bo'lmasa kodda yarat.
- AVVAL faqat M3 GTR ni oxirigacha yetkaz: old-yon burchakdan skrinshot ol, tasvir va rasm bilan solishtir, farqlarni kamida 3 marta tuzat. Keyin qolganlarini shu sifatda qil va har birini shunday tekshir. Bittasini ham tashlab ketma.
- public/models/<id>.glb qo'ysam, avtomatik o'sha ishlasin. Uzoqda sodda ko'rinish (LOD), model faqat tanlanganda yuklansin.
- Eski mashinalar qolsin va sifati ko'tarilsin: M5 E60, M5 F10, M3 E92, Mark II, Chaser, Nissan S13, Ferrari F8, Huracán, Nexia, Cobalt, S1000RR.

=== 4. YANGI DIZAYN ===
Eski GARAJ ro'yxati, SOZLASH paneli va oq scrollbarli ekranni to'liq almashtir. Saytga kirganda yangi garaj ochilsin.
Garaj:
- Butun ekran haqiqiy 3D garaj: g'isht devor, plitka pol, tokchalar, asboblar, shinalar, tomdan yorug'lik. Mashina o'rtada, polda aksi bor, sichqoncha bilan aylanadi.
- Chap va o'ngda katta strelkalar, klaviatura ham ishlasin.
- Chap tepada bo'lakli ko'rsatkichlar: Tezlik, Boshqaruv, Tezlanish, Tormoz, Drift, real sozlamadan hisoblansin.
- Chap pastda C, B, A, S klass filtri, ostida katta SOZLASH va KO'RINISH tugmalari.
- O'ng pastda rasmli rejim kartalari: Drift, Erkin, Do'st bilan (2-o'yinchi).
- Tepada mashina nomi, telefon holati, sozlamalar, "Ovozini eshitish" tugmasi.
- Soxta tanga, olmos, reklama va ishlamaydigan tugma qo'yma.
Hamma mashinalar ekrani: och fonli kartalar, har birida nom, model, foni yo'q rasm, orqada xira yirik marka yozuvi, quvvat, klass; tepada qidiruv va filtr. Rasmlar 3D modelning o'zidan render qilinsin.
Uslub: chotka, jiddiy poyga o'yini, odam qo'li bilan qilingandek, AI yasagandek emas. Neon, binafsha gradient, shisha effekt, emoji, ortiqcha porlash yo'q. Bitta urg'u rangi, kuchli shrift, qiya kesilgan tugmalar. Boshqa o'yin yoki saytning rasm, logotip, ikonkalarini ko'chirma. 1366x768 va 1920x1080 da hech narsa kesilmasin. Telefon rul ekrani ham shu uslubda bo'lsin.

=== 5. TYUNING ===
Hammasi 3D da darhol ko'rinsin, har mashinaga alohida saqlansin, "Zavod holatiga qaytarish" bo'lsin.
Ko'rinish:
- Disk: kamida 12 xil, rangi, o'lchami, kengligi, chuqurligi
- Ballon: oddiy, sport, slik, drift, off-road; profili, yon yozuvi
- Old bamper, orqa bamper, porog, kapot, arka: har biri kamida 3 xil
- Orqaga: spoylerlar, GT qanot, ducktail, diffuzor, glushitel uchlari
- Rang: istalgan rang, metallik, matoviy, xrom, xameleon, karbon
- Nakleykalar: chiziqlar, raqamlar, poyga to'plamlari, o'z matnim, o'z rasmim; joyi, o'lchami, burchagi, rangi o'zgarsin
- Oyna qoraligi, fara rangi, balandlik, g'ildirak qiyaligi
Texnik (slayder va raqam):
- Maksimal tezlik, quvvat, tezlanish
- Tormoz kuchi, old/orqa taqsimoti, qo'l tormozi
- Rul sezgirligi, burilish burchagi, ballon ushlashi old/orqa
- Osma, uzatmalar, yuritma (old, orqa, to'liq), differensial, drift yordami
Drift tutuni: rangi, quyuqligi, kattaligi, garajda ko'rib olish tugmasi. Shina izi qolsin.
Avval mashina tanlanadi, hammasi sozlanadi, KEYIN "Boshlash" bosiladi. Sozlamalar fizikaga haqiqatan ta'sir qilsin.

=== 6. BALON YEMIRILISHI ===
Yemirilish va yorilishni butunlay olib tashla: fizika, ko'rsatkich, "Yangi ballonlar" tugmasi, kod. Tutun, shina izi, "Ta'mirlash" qolsin.

=== 7. HAR MASHINANING O'Z ORIGINAL OVOZI ===
- 3-bo'limdagi ovoz tasviri har mashina uchun majburiy. Eskilar: E60 S85 V10 (8000 oborotda Formula kabi chinqiriq), F10 S63 V8 biturbo, Mark II va Chaser 1JZ-GTE (qatorli 6, turbina "stututu"), Nissan S13 to'rt silindr turbo, Ferrari F8 V8 biturbo, Huracán V10 atmosfera, Nexia va Cobalt oddiy 1.5 to'rt silindr, S1000RR 999 sm3 mototsikl (13000+ oborot).
- Avval aynan o'sha modelning haqiqiy yozuvini qidir, topilmasa xuddi shu dvigatelli mashinanikini. Faqat litsenziyasi ruxsat berganini ol, manbasini CREDITS.md ga yoz. Sintez oxirgi chora: Web Audio da silindr soni, yonish tartibi va tasvirga moslab qil.
- Bitta ovozni tezligini o'zgartirib hammaga qo'yib chiqma. Dvigateli bir xil mashinalar ham bir-biridan farq qilsin.
- Har birida: salt yurish, past/o'rta/yuqori oborot, gaz qo'yish, uzatma almashish, bor bo'lsa turbina va glushitel otishi. Oborotga silliq moslashsin. Salon ichida bo'g'iqroq eshitilsin.
- public/sounds/<id>/ ga yozuv qo'ysam, o'sha ishlasin.
- Shina g'ijirlashi, tormoz, shamol, to'qnashuv ovozi, ovoz balandligi sozlamasi.

=== 8. BUZILMASIN ===
Telefon rul va kod, tebranish, 2-o'yinchi, yomg'ir, kun vaqti, eshik, salon, pachoqlanish, grafika darajalari. O'rta grafikada oddiy noutbukda 60 FPS ga intil.

=== 9. TEKSHIRISH ===
npm run build xatosiz o'tsin. Brauzerda har mashinani garajda va haydab ko'r, konsolda xato bo'lmasin. Tyuning, saqlanish, tutun rangi, ovoz, telefon ulanishini tekshir. Shu matnni boshidan qayta o'qib, har bandni belgila. Bajarilmagani bo'lsa, tugadi dema.

=== 10. GITHUB VA VERCEL ===
- Har bosqichdan keyin commit qil. .env va kalitlarni commit qilma, 100 MB dan katta fayl qo'yma.
- Tekshirilgach, mavjud GitHub repoga o'zing push qil, force push qilma.
- Vercel deploy tugashini kut. Repo ulanmagan bo'lsa, npx vercel --prod ishlat, login kerak bo'lsa ayt.
- Ochilgan saytni tekshir va menga ber: Vercel silkasi, GitHub silkasi, nima qilingani, nima to'liq chiqmagani, va jadval: mashina, dvigateli, ovozi original, o'xshash dvigatelniki yoki sintez. Rostini yoz.

TARTIB: 0, 1, 2, 6, 4, 5, 3 (avval M3 GTR), 7, 8, 9, 10. Hozir boshla.
