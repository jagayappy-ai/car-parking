VAZIFA: shu loyihaga (React va Three.js drift o'yini, telefon kod orqali rul bo'ladi) o'yinlar katalogi va 3 ta YANGI o'yin qo'sh: Bozor jangi, Laylak uyi, Vodiy Futbol. Kompyuterda faqat o'yin ko'rinadi, telefon QR orqali ulanib pult bo'ladi. Menga savol berma, ruxsat kutma, hammasini oxirigacha o'zing qil. Saytdagi hamma matn o'zbekcha.

MUHIM: o'yinlar original. Hech bir mavjud o'yinning nomi, qahramoni, logotipi, menyusi, xaritasi, musiqasi va ko'rinishini takrorlama, chatdagi yoki papkadagi bunday rasmlarni namuna qilma. Faqat shu matndagi tavsifga amal qil.

TOKEN TEJASH
- Shu matnni avval PROMPT-OYINLAR.md ga saqla (eskisi bo'lsa almashtir). PROGRESS-OYINLAR.md yurit. "davom et" desam, shu ikkisidan davom et.
- Avval faqat 3 narsani o'qi: package.json, routing/kirish fayli, telefon ulanish kodi. Drift o'yinining qolgan kodini o'qima va o'zgartirma.
- Mavjud telefon ulanishini qayta ishlat, yangi server yozma. Yangi kutubxona faqat QR uchun (kichik). Bozor jangi va Laylak uyi Canvas 2D da, futbol loyihadagi Three.js da.
- Fayllarni bir martada to'liq yoz, qayta-qayta o'qima. Uzun log chiqarma. Skrinshot: har o'yinga 1-2 ta.
- Boshlashdan oldin git status: saqlanmagan ishim bo'lsa alohida commit qil, hech narsani o'chirma.

1. KATALOG (sayt ochilganda birinchi ekran)
- Kategoriyalar: Hammasi, Jang, Sarguzasht, Sport, Poyga. Qidiruv. "Oxirgi o'ynalgan" qatori.
- Kartalar: Bozor jangi (Jang), Laylak uyi (Sarguzasht), Vodiy Futbol (Sport), Drift (Poyga, mavjud o'yin). Kartada o'yinning o'zidan olingan rasm, nomi, necha kishilik ekani. Sichqoncha ustiga kelsa, kadr jonlanadi.
- Bitta ro'yxat fayli: id, nom, kategoriya, rasm, o'yinchilar soni, pult turi, yuklash funksiyasi. Yangi o'yin shu yerga qo'shiladi. Har o'yin faqat tanlanganda yuklansin.
- Ko'rinish: tinch, odam qo'li bilan qilingandek. Iliq to'q fon, bitta urg'u rangi, bir xil o'lchamli toza kartalar. Neon, binafsha gradient, emoji, shisha effekt yo'q. Boshqa saytlar dizaynini ko'chirma. Har o'yinning ichki menyusi o'z uslubida bo'lsin.

2. OQIM
Karta bosiladi -> o'yin sahifasi: katta rasm, boshqaruv izohi, 1 yoki 2 o'yinchi -> QR va 4 xonali kod, har o'yinchiga joy: "1-o'yinchi ulandi" -> hamma ulangach "Boshlash" (telefondan ham bosiladi) -> o'yin to'liq ekranda.
- QR telefonni to'g'ridan-to'g'ri shu xonaga va shu o'yin pultiga olib kiradi. 2 telefon bitta QR bilan ulanadi, birinchisi 1-o'yinchi.
- Telefon uzilsa o'yin pauza bo'ladi, qayta ulansa o'z joyiga qaytadi. Boshqa o'yin tanlansa, telefon uzilmaydi, pulti o'zi almashadi.
- Telefonsiz ham o'ynasa bo'lsin: 1-o'yinchi WASD + F G H R T, 2-o'yinchi strelkalar + J K L I O.

3. PULTLAR (telefon yotiq, tugmalar katta, bir nechta barmoq birga ishlaydi, bosganda tebranadi, sahifa surilmaydi va kattalashmaydi)
- Umumiy: chapda joystik, tepada Pauza va Chiqish, o'yinchi raqami va rangi.
- Bozor jangi: MUSHT, TEPISH, SAKRASH, USHLASH.
- Laylak uyi: SAKRASH (havoda ushlab tursa suzadi), CHO'QISH.
- Vodiy Futbol, hujumda: PAS, BO'SH JOYGA PAS, UZUN PAS, ZARBA (ushlab tursa kuchayadi, joystik yo'nalish beradi), TEZLIK. Himoyada shu tugmalar: TO'P OLISH, SIRPANISH, O'YINCHI ALMASHTIRISH, BOSIM, TEZLIK. Yozuvi vaziyatga qarab o'zgaradi.
- Drift: mavjud rul o'zgarmaydi.
Tugma holati faqat o'zgarganda, joystik soniyasiga ko'pi bilan 30 marta yuborilsin.

4. BOZOR JANGI (piksel ko'cha jangi, 1-2 kishi)
- Tayyor rasmlar public/bozor/ da: palvon, nilufar, dushman, dushman2, bori-aka.png (har biri 14 kadr bir qatorda, 96x84), kadrlar.json, fon.png, fon-tun.png (320x180), quti, kuza, zarb, soya, yuz-*.png. Shularni ishlat, qayta chizma. Bo'lmasa, o'zing original piksel qahramonlar chiz.
- Ichki o'lcham 320x180, butun son bilan kattalashtir, piksellar tiniq tursin.
- Palvon: chopon va do'ppida, kuchli, sekin, yelkadan otadi. Nilufar: bozor kuryeri, tez, uchib tepadi.
- Hikoya: Bo'ri aka to'dasi bozor omboridagi hosilni olib ketgan, ikki do'st uni qaytaradi. Boshida va oxirida 2-3 qator matn.
- 3 qism: kechki rastalar, ombor yo'lagi (kod bilan chizilgan qutilar va devor), tungi maydon (fon-tun). Yuqoriga-pastga ham yuriladi, pastdagi oldinda chiziladi.
- Dushmanlar guruh bo'lib chetlardan va rasta ortidan chiqadi, hammasi yengilmaguncha ekran siljimaydi, keyin "YURING" belgisi. Bir vaqtda ko'pi bilan 5 ta, 2 tasi hujum qiladi, qolgani aylanib turadi.
- 3 talik musht zanjiri, tepish, sakrab tepish, ushlab otish. Quti va ko'za sinadi, ichidan non (jon) yoki tayoq (qurol) chiqadi. Zarba sezilsin: 60 ms to'xtash, orqaga surilish, uchqun, yengil silkinish.
- Oxirida Bo'ri aka: yugurib uradi, yarim jonda 2 yordamchi chaqiradi. Jon, ochko, vaqt, 3 ta urinish. Yiqilgan sherikni USHLASH bilan turg'azsa bo'ladi.

5. LAYLAK UYI (platformali sarguzasht, 1-2 kishi)
- Yosh laylak bahor oldidan minora tepasiga uya quradi. 2-o'yinchi: singlisi, boshqa rangli patli. Hammasini kod bilan chiz: qog'oz qirqimidek yassi shakllar, 3 qatlamli fon.
- Sakrab, qanotda suzadi, shamol oqimida ko'tariladi, tumshug'i bilan cho'p, latta, ip yig'adi va arqon tortib ko'prik ochadi. Dushman ustiga sakrash YO'Q: qarg'a, mushuk, chang quyunini cho'qib qochiradi yoki aylanib o'tadi.
- 4 bosqich: qishloq tomlari, daryo bo'yi, tog' shamoli, minora. Har birida 1 ta yangi qoida va 3 ta yashirin tilla pat. Yig'ilgan narsalar uyaga qo'shilib, uya kattalashadi.
- Chetdan keyin 100 ms sakrash imkoni, oldindan bosilgan sakrash hisobga olinadi. Yiqilsa oxirgi belgidan davom etadi.

6. VODIY FUTBOL (realistik 3D futbol simulyatori, 1-2 kishi)
Haqiqiy klub, liga, futbolchi nomi va gerblarini ishlatma.
Ko'rinish:
- 11 ga 11, maydon 105x68 m, yondan baland TV kamera to'pni silliq kuzatadi, yaqin va uzoq rejimi bor.
- Futbolchilar real proporsiyali, bo'g'inli skelet bilan: yugurish, burilish, pas, zarba, bosh bilan urish, sirpanish, yiqilish, darvozabon sakrashi. Harakatlar silliq o'tsin. Bo'yi, sochi, terisi har xil, orqasida raqam.
- Chiziqli o't, to'r tebranishi, tribuna va muxlislar (instancing), kunduz, kechki chiroq, yomg'ir.
O'yin:
- To'p alohida fizik jism: aylanish, egilib uchish, sakrash, ishqalanish. Oyoqqa yopishib qolmasin.
- Pas, bo'sh joyga pas, uzun pas, kuch shkalali va egik zarba, bosh bilan urish, dribling, to'p olish, sirpanish. Boshqarilayotgan o'yinchi ostida rangli belgi.
- Ko'rsatkichlar: tezlik, pas, zarba, himoya, chidamlilik. Charchoq sezilsin.
- Sxemalar: 4-3-3, 4-4-2, 3-5-2, 4-2-3-1. Jamoa chiziq bo'lib suriladi, hujumchi bo'sh joyga yuguradi, himoya odam ushlaydi, darvozabon burchakni yopadi.
- Aut, burchak, ofsayd, jarima zarbasi, penalti, sariq va qizil kartochka, 3 ta almashtirish, 2 bo'lim.
- 2 kishi bir-biriga qarshi yoki bir jamoada. 3 xil qiyinlik.
Menyu:
- Do'stona o'yin, 8 jamoali kubok (durangda penaltilar), mashg'ulot. Jamoa, forma, sxema, ob-havo, kun vaqti va davomiylik (4, 6, 10 daqiqa) telefondan ham tanlanadi.
- Jamoalar: Quvasoy Burgutlari, Chorsu, Registon, Farg'ona Ipagi, Xiva Qal'asi, Nukus Shamoli, Termiz Quyoshi, Buxoro Laylagi. Futbolchi ismlari o'ylab topilgan.
- Goldan keyin 2 burchakdan takror, oxirida statistika: to'p nazorati, zarbalar, paslar.

7. OVOZ (hammasini Web Audio da o'zing yarat, fayl yuklama, mashhur kuylarni takrorlama)
- Bozor jangi: doira ritmli tezkor kuy, musht, tepish, quti sinishi, yiqilish.
- Laylak uyi: nay va dutorga o'xshash yengil kuy, qanot, shamol, cho'qish.
- Vodiy Futbol: kuy faqat menyuda; zarba, to'r, ustun, hushtak, vaziyatga qarab ko'tariladigan muxlislar shovqini. Brauzerda o'zbekcha ovoz bo'lsa qisqa sharh, bo'lmasa matn.
- Musiqa va ovoz balandligi alohida, saqlanib tursin.

8. TARTIB
A) katalog, xona, QR, pult. B) Bozor jangi. C) Laylak uyi. D) Vodiy Futbol: avval maydon, 22 futbolchi, to'p, pas va zarba; keyin qoidalar va jamoa aqli; keyin menyu; oxirida ko'rinish va ovoz. E) sayqal.
Har bosqichdan keyin build, commit va push. Limit 85% dan oshsa, yangi ish boshlama: hozirgisini ishlaydigan holatga keltir, push qil, qolganini PROGRESS-OYINLAR.md ga yoz. Tugamagan o'yin katalogda "Tez orada" bo'lib tursin.

9. TEKSHIRISH VA PUSH
- npm run build xatosiz. Har o'yin katalogdan ochilib, brauzerda 2 ta telefon oynasi ulangan holda boshlansin, konsolda xato bo'lmasin. O'rta grafikada 60 FPS ga intil. Drift oldingidek ishlasin.
- Mavjud GitHub repoga o'zing push qil. Force push qilma, .env ni qo'shma. Vercel deploy tugashini kutib, ochilgan saytni tekshir.
- Oxirida qisqa yoz: Vercel silkasi, GitHub silkasi, nima ishlaydi, nima chala qoldi. Rostini yoz.
