# EduJP Course Studio

2026-10-15: kurs tizimi asosiy serverga joylandi. N5 — 5 bosqich, 25 qoralama dars. Hali hech qanday kurs nashr qilinmagan.

## Kirish

- Admin uchun alohida kirish: https://edujp.uz/course-workspace/operator/login
- Tekshiruvchi uchun alohida kirish: https://edujp.uz/course-workspace/reviewer/login

Ajratilgan loginlar: admin uchun `reiwa_admin`, tekshiruvchi uchun `reiwa_tekshiruvchi`. Avvalgi parollar saqlangan; login nomi almashishi foydalanuvchi IDsi, vakolatlari va saqlangan ishlarini o‘zgartirmaydi.

Login va parolni kiriting: vakolat tekshirilgach tegishli panel avtomatik ochiladi. Kurs admini akkaunti tekshiruvchi kirishidan foydalansa vakolat yetishmasligi ko‘rsatiladi. «Boshqa akkaunt bilan kirish» orqali tegishli akkauntni tanlash mumkin. Oddiy panel havolasi ham chiqilgan holatda shu kirish oynasini ko‘rsatadi.

EduJP shaxsiy akkauntingiz bilan kiring. Mavjud `kazokiADMIN` akkauntiga N5 uchun OWNER vakolati berildi. Har xodim o‘z akkauntidan foydalanadi. Umumiy ADMIN vakolati kerak emas. Parollar bu qo‘llanmada saqlanmaydi.

Yagona faol sessiya yoqildi. Yangilanishdan oldingi sessiya qayta kirishni talab qilishi mumkin; boshqa qurilmada yangi login avvalgi faol sessiyani yopadi.

## Birinchi darsni tayyorlash

1. Admin panelida N5 va 1-darsni tanlang. Dars nomi va tavsifini kiriting.
2. Vokabulyar, Grammatika va Misollar bo‘limlariga tegishli videoni yuklang. Katta video to‘g‘ridan-to‘g‘ri Bunny’ga yuboriladi.
3. Ko‘p fayl uchun «Video yuklash navbati»dan foydalaning. Har faylga dars va bo‘lim tanlang; tayyor fayllarni qoralamalarga biriktiring. Bu nashr qilish emas.
4. Yuklash uzilsa, o‘sha faylni qayta tanlang. Oldingi yuklash ma’lumoti saqlangan bo‘lsa, davom ettiriladi. READY video qayta yuborilmaydi.

Rasm uchun PNG/JPG/WebP (10 MB gacha), PDF va MP3/M4A/WAV/OGG audio uchun 30 MB gacha fayllar qabul qilinadi. Yuklash foizi ko‘rinadi; katta fayllar uchun kutish muddati uzaytirilgan. Video yuklangani va strimingga tayyorligi alohida bosqichlar: Bunny qayta ishlayotgan videoning holati ochiq darsda har 20 soniyada avtomatik tekshiriladi.
5. Video qayta ishlangach «Video tayyorligini tekshirish», so‘ng «Videoni ko‘rish» bilan ko‘ring.
6. Vokabulyarga serverdagi mavjud kitob mavzusini bog‘lang. Xodim bu paneldan yangi lug‘at kitobi yaratmaydi.
7. Zarur matn, rasm va yopiq PDF bloklarini qo‘shing. Faylni o‘zgartirish qoralamaga ta’sir qiladi; nashrdagi nusxa alohida saqlanadi.
8. Imtihonga savollarni yozing yoki Excel shablonidan import qiling. Importdan oldin preview va xato satrlarni tekshiring. Vaqt odatda 30 daqiqa.
9. «Saqlandi» holatini kuting va tekshiruvga yuboring. Boshqa oynada tahrirlangan nusxa ustiga yozilmaydi; konflikt bo‘lsa yangi nusxani oching.
10. Tekshiruvchi videolar, mavzu, savol va javoblarni ko‘rib tasdiqlaydi yoki izoh bilan qaytaradi. Barcha 25 dars tasdiqlanib tayyor bo‘lgach kurs paket sifatida nashr qilinadi.

## Xodim va o‘quvchi ruxsatlari

«Kurs boshqaruvi»dan foydalanuvchini qidiring. OWNER xodimga kurs admini yoki tekshiruvchi vakolatini beradi va qaytarib oladi. Kurs admini — kontentni boshqaruvchi OPERATOR rolining ko‘rinadigan nomi; bu umumiy sayt ADMIN vakolatini bermaydi. Faqat haqiqiy xodimning shaxsiy akkauntini tanlang.

Sinov kirishi va darsni qo‘lda ochish sabab bilan auditga yoziladi. Darsni qo‘lda ochish 100% natija bermaydi. Click orqali sotish alohida integratsiya bo‘lib qoladi.

Vokabulyar: darsga bog‘langan aralashmadan 60%. Grammatika va Misollar: videoning 90% nuqtasiga yetish. Imtihon: barcha savollardan kamida 80%. Har bo‘lim 25%; to‘rttasi tugaganda 100%.

## Hozirgi tekshiruv chegarasi

### Admin va tekshiruvchi uchun ilovadagi dars sinovi

Paneldagi **Ilovada sinash ↗** tugmasi yoki https://edujp.uz/course-workspace/preview sahifasi Expo ilovasining haqiqiy dars ekranlarini alohida oynada ochadi. Kursni tanlab **Sinovni boshlash**ni bosing. Uchta tayyor video, lug‘at mavzusi va imtihon savollari mavjud kamida bitta qoralama bilan sinash mumkin; kursni haqiqiy foydalanuvchilarga nashr qilish talab etilmaydi.

Xarita, dars oynasi, video, lug‘atni saqlash, mashq, imtihon, bo‘lim foizlari va keyingi dars ochilishi asl o‘quvchi xizmatlari orqali ishlaydi. Materialni asosiy panelda o‘zgartirgach **Yangidan sinash**ni bosing: yangi qoralama olinadi va eski sinov natijalari o‘chadi.

**Sinovni yopish va natijalarni tozalash** tugmasi sinov foydalanuvchisi va unga tegishli natijalarni o‘chiradi. Oyna yopilganda ham tozalash so‘rovi yuboriladi; aloqa uzilsa sessiya ikki soatda tugab, har besh daqiqalik tozalashda o‘chiriladi. Faol sinovlar qolmagach ko‘chirilgan dars metadata va lug‘at nusxalari ham o‘chadi. Haqiqiy videolar yoki fayllar ko‘chirilmaydi va o‘chirilmaydi.

Sinov `edujp_course_preview` bazasi va faqat shu bazaga yozadigan `edujp_preview` roli bilan ishlaydi. Alohida worker localhost:7510 manzilida, 512 MB xotira chegarasi bilan ishlaydi; unda bildirishnoma, billing va bot ishlarini boshlovchi asosiy runner yo‘q. Asosiy Expo manbalari, APK, foydalanuvchi natijalari va kurs nashr holati o‘zgarmaydi. Panelda haqiqiy kurs vakolati va faol kirish sessiyasi har so‘rovda qayta tekshiriladi.

Web video ijrosi va haqiqiy upload tekshirildi. Android development/preview APK va iOS simulator paketi tayyor; telefon/iPhone/iPad’da video, ekran yozuvi va push qabul sinovi hali o‘tkazilmagan. Push jo‘natish shu sabab serverda o‘chiq.

Bunny API/CDN va haqiqiy HTTPS webhook ulangan; texnik video 4 soniyalik READY holatiga yetdi va 9 callback qabul qilindi. Paneldagi «Video tayyorligini tekshirish» ham ishlaydi. Oddiy Bunny balans email’lari yoqilgan.

OWNER panelida «Bunny · sarf nazorati» kartasi bor. Alohida server xizmati har 5 daqiqada Bunny billing API’sini o‘qiydi. $15 va $20 chegaralari uchun bir oyda bittadan ogohlantirish saqlanadi va shu kartada ko‘rinadi. Bu tashqi email jo‘natmasi emas. API ishlamasa oxirgi natija eskirgan deb belgilanadi; mavjud bo‘lmagan ma’lumot $0 ga aylantirilmaydi. Oy xarajati va mavjud bo‘lsa kupon sarfi provider qaytargan qiymatlardir; Bunny trial krediti alohida.

Hisob kalitini ulashga alohida rozilik olindi. U asosiy backend yoki mobil ilovaga berilmadi: faqat alohida billing xizmati o‘qiydigan root-only sozlamada. Monitor faqat GET `/billing` yuboradi. To‘lov, auto-recharge yoki videoni avtomatik to‘xtatish amali yo‘q.

Haqiqiy N5 kontenti hali kiritilmagan. Texnik test videolari real dars sifatida nashr qilinmagan.
