# VocabJP mobile

Expo ishlatmaydigan Capacitor klienti. Hozirgi birinchi bo‘lak: webning telefon ko‘rinishiga mos ommaviy lug‘at qidiruvi va talaffuz tugmasi.

## Ishga tushirish

1. Repo ildizida `pnpm install`.
2. Backendni `pnpm dev:backend` bilan ishga tushiring.
3. `pnpm dev:mobile` — brauzer preview; Vite `/api` so‘rovlarini `localhost:4000` ga yo‘naltiradi.

Native build uchun `apps/mobile/.env` ichida qurilma kira oladigan HTTPS API manzilini (`VITE_API_URL=https://example.com/api`) belgilang. So‘ng `pnpm --filter mobile sync` va `pnpm --filter mobile android` yoki `pnpm --filter mobile ios` ni ishlating. iOS build macOS/Xcode talab qiladi.

Hozir kirish, sessiya, boshqa bo‘limlar va do‘kon to‘lovlari tayyor emas. Ish tartibi: [mobil ilova rejasi](../../MOBILE_APP_PLAN.md).
