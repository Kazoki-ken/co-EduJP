# Sensei AI — faqat ovozli suhbat

Web: `/chat`. Expo: bosh sahifadagi «Reja» o‘rnida «Sensei AI». Admin: `/admin/ai`. Eski `/api/chat` yopilgan (410). Yangi tizim `/api/ai` orqali ishlaydi; foydalanuvchi uchun matn yozish yoki oddiy chat interfeysi yo‘q.

## Foydalanuvchi oqimi

Foydalanuvchi hissiyotli oq origami tulki xarakterlarini surib tanlaydi. Oddiy suhbat hech qanday rozilik oynasisiz boshlanadi. Faqat ixtiyoriy 18+ hazil tanlanganda shartlarga rozilik va «Men 18 yoshdaman yoki undan kattaman» alohida belgilanadi. Shartlar `/ai-terms` sahifasida. Tug‘ilgan sana tekshirilmaydi. Rozilik versiyasi va sanasi serverda saqlanadi; foydalanuvchi uni bekor qilishi mumkin.

Suhbat ekranida oq tulki, ovoz holati, mikrofonni o‘chirish va suhbatni tugatish boshqaruvlari bor. Mikrofon nutqdan keyingi pauzani aniqlaydi, yozuvni avtomatik yuboradi, AI javobini ovozda ijro etadi va yana tinglashga qaytadi. Nutq aniqlanmasa yozuv Google’ga yuborilmaydi. Bir yozuv 58 soniyada yakunlanadi (server yuklash limiti: 8 MB). Gapirayotgan Sensei’ni tulkini bosish orqali to‘xtatib so‘z olish mumkin. Background/sahifadan chiqishda mikrofon va ovoz to‘xtaydi. Bu navbat bilan ovoz yuboriladigan suhbat; uzluksiz Gemini Live soketi emas.

## Google va TTS

Ovoz WebM/M4A multipart sifatida serverga keladi. Gemini audio kirishini bevosita tushunadi; transkripsiya va yaponcha javob matnini qaytaradi. Matn faqat server suhbat kontekstida saqlanadi, ekranda chat shaklida ko‘rsatilmaydi. Xom ovoz server diskiga yozilmaydi.

Javob matni alohida Google TTS orqali ovozga aylanadi. Standart suhbat modeli `gemini-2.5-flash`, TTS modeli `gemini-3.8-flash-lite-tts`. Kalit faqat serverda: mavjud `gemini_api_key` SiteConfiguration, keyin `GEMINI_API_KEY` muhiti. Eski `gemini_model`/`GEMINI_MODEL` yangi AI’ga ta’sir qilmaydi. Google TTS’ga `store:false` yuboriladi. Ovoz natijasi xotirada 15 daqiqa keshlanadi; foydalanuvchi egaligi va 18+ ruxsati har bir ovoz so‘rovida tekshiriladi. Bir xil parallel TTS so‘rovlari birlashtiriladi. Edge TTS admin uchun eski alternativ sifatida qolgan; haqiqiy sinovda 403 qaytargani uchun standart emas.

Admin xarakter prompti, o‘zbekcha iboralar, surish tartibi, rang, Google TTS ovozi va talaffuz uslubini sozlaydi. Yangi xarakter tasviri mavjud klassik oq tulkidan foydalanadi; standart to‘rtta hissiyotli rasm web va mobilga qo‘shilgan. Exact ImageGen promptlari `apps/expo-preview/assets/ai/README.md` da.

## Limitlar va saqlash

Bir hisobdan bir paytda bitta AI javobi generatsiya qilinadi (PostgreSQL lease). UUID requestId qayta yuborishlarda muvaffaqiyatli javobni qayta hisoblashdan himoya qiladi. Sessiya konteksti serverdan olinadi. Admin kunlik limit, suhbat daqiqasi, javob uzunligi, token hisob davri va individual limitni belgilaydi. Tarifdagi bepul/Premium AI limiti ham amal qiladi. Token limiti suhbat modeliga tegishli; kirish `countTokens` bilan sanaladi va qolgan byudjet chiqish limitiga qo‘llanadi. Muvaffaqiyatli saqlangan javobgina tarif hisobini oshiradi.

TTS tokenlari/xarajati alohida hisoblanadi, yangi ovoz yaratish mavjud dailyTts limitidan foydalanadi. Keshdan takroriy eshitish qayta generatsiya qilmaydi. Narxlar admin kiritgan qiymatlardan hisoblanadigan taxmin; Google billingidan olinmaydi. TTS narxlari standartda 0: amaldagi qiymatlarni admin kiritsin. Suhbat matnlari o‘chirilganda foydalanish hisoblari saqlanadi; hisob o‘chirilganda barcha AI yozuvlari cascade bilan o‘chadi.

## Ishga chiqarish va tekshiruv

Backend: `pnpm --filter backend db:migrate:deploy`, `pnpm --filter backend db:generate`, build/restart. Web build/restart. `/admin/ai` da kalit, model, ovoz va narx/limitlarni tekshiring. Expo `app.json` dagi `expo-audio` mikrofon ruxsati yoqilgan: avvalgi native build’da u o‘chirilgan bo‘lsa, yangi development/release build zarur. Web mikrofon HTTPS yoki localhost’da ishlaydi.

Adapter sinovlari: `pnpm --filter backend exec vitest run src/ai/gemini.test.ts`.

PostgreSQL HTTP sinovlari: `SENSEI_TEST_DATABASE_URL` faqat `127.0.0.1:5439/sensei_test_*` bazasiga beriladi, joriy sxema va AI migratsiyasi oldindan qo‘llanadi. `pnpm --filter backend exec vitest run src/ai/ai.integration.test.ts`. Google/TTS transporti mock, PostgreSQL va HTTP autentifikatsiyasi haqiqiy.

Haqiqiy smoke sinovida Google TTS yaponcha ovoz yaratdi, Gemini aynan shu ovozdagi gapni transkripsiya qildi va yaponcha javob berdi, javob yana Google TTS bilan WAV formatida yaratildi. Jismoniy telefon mikrofonidagi akustik sifat alohida qurilmada tekshirilishi kerak.
