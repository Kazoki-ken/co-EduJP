# EduJP — inventarizatsiya qilingan fayllar daraxti

Sana: 2026-10-07. ✅ — manba/config/kontent tuzilishi o‘rganilgan; asosiy oqimlar batafsil kuzatilgan. 📦 — metadata yoki tashqi/generatsiya/binar/maxfiy toifa. Manba fayllarida bu belgi structural/import/function/API tekshiruvini anglatadi; har bir satrning barcha runtime holatlari sinovdan o‘tdi degani emas.

1488 loyiha/media fayli inventarizatsiya qilindi, shundan 1424 tasi quyida alohida berilgan. Artifacts ichidagi 56 va uploads ichidagi 8 media fayl JSON inventarining agregat hisobida. Dependency/cache/build/Git/SDK papkalari ildizlari ko‘rsatildi, ichki fayllari kengaytirilmadi. Keshlarning eski source nusxalari faol manba sifatida olinmadi. Maxfiy konfiguratsiya qiymatlari va shaxsiy SQL yozuvlari berilmagan.

```text
co/
├── 📁 .agents/
│   └── 📁 skills/
│       └── 📁 jlpt-savol/
│           └── ✅ SKILL.md — 102 qator
├── 📦 .backend-stderr.log — 2461 bayt metadata
├── 📦 .backend-stdout.log — 2481050 bayt metadata
├── 📁 .claude/
│   ├── ✅ launch.json — 18 qator
│   ├── ✅ settings.local.json — 37 qator
│   └── 📁 skills/
│       └── 📁 jlpt-savol/
│           └── ✅ SKILL.md — 102 qator
├── ✅ .easignore — 74 qator
├── 📦 .env.deploy — maxfiy, faqat metadata
├── 📦 .env.deploy.example — 396 bayt metadata
├── 📦 .env.play-review — maxfiy, faqat metadata
├── 📦 .expo-launch-stderr.log — 166 bayt metadata
├── 📦 .expo-launch-stdout.log — 5133 bayt metadata
├── 📦 .expo-stderr.log — 166 bayt metadata
├── 📦 .expo-stdout.log — 21139 bayt metadata
├── 📦 .frontend-qa-stderr.log — 47208 bayt metadata
├── 📦 .frontend-qa-stdout.log — 54947 bayt metadata
├── 📦 .frontend-stderr.log — 11591 bayt metadata
├── 📦 .frontend-stdout.log — 9598 bayt metadata
├── 📦 .git — git-internal; ichki fayllar kengaytirilmagan
├── ✅ .gitignore — 41 qator
├── 📦 .ngrok-launch-stderr.log — 399 bayt metadata
├── 📦 .ngrok-launch-stdout.log — 2504 bayt metadata
├── 📦 .ngrok-stderr.log — 0 bayt metadata
├── 📦 .ngrok-stdout.log — 76235 bayt metadata
├── 📦 .npm-cache — .npm-cache; ichki fayllar kengaytirilmagan
├── ✅ .npmrc — 12 qator
├── 📦 .pnpm-store — .pnpm-store; ichki fayllar kengaytirilmagan
├── 📦 .tmp — .tmp; ichki fayllar kengaytirilmagan
├── 📁 .vscode/
│   ├── ✅ extensions.json — 2 qator
│   └── ✅ settings.json — 1 qator
├── 📁 apps/
│   ├── 📁 backend/
│   │   ├── 📦 .backend-err.log — 397161 bayt metadata
│   │   ├── 📦 .backend-out.log — 445440 bayt metadata
│   │   ├── 📦 .env — maxfiy, faqat metadata
│   │   ├── 📦 .env.example — 2479 bayt metadata
│   │   ├── ✅ check_users.js — 15 qator
│   │   ├── ✅ core-50.json — 72 qator
│   │   ├── ✅ deploy.sh — 86 qator
│   │   ├── 📦 dist — generated-build; ichki fayllar kengaytirilmagan
│   │   ├── ✅ generate-vocab.js — 331 qator
│   │   ├── 📦 node_modules — dependencies; ichki fayllar kengaytirilmagan
│   │   ├── ✅ package.json — 65 qator
│   │   ├── 📁 prisma/
│   │   │   ├── 📁 jlpt-gen/
│   │   │   │   ├── ✅ check-csv.ts — 249 qator
│   │   │   │   ├── 📁 csv/
│   │   │   │   │   ├── ✅ MOJI_GOI-03.csv — 23 qator
│   │   │   │   │   └── ✅ README.txt — 3 qator
│   │   │   │   ├── ✅ generate.ts — 430 qator
│   │   │   │   ├── ✅ import.ts — 157 qator
│   │   │   │   ├── ✅ lib.ts — 371 qator
│   │   │   │   ├── 📁 out/
│   │   │   │   │   ├── ✅ BUNPOU-02.json — 289 qator
│   │   │   │   │   ├── ✅ BUNPOU-03.json — 169 qator
│   │   │   │   │   ├── ✅ DOKKAI-02.json — 120 qator
│   │   │   │   │   └── ✅ DOKKAI-03.json — 100 qator
│   │   │   │   ├── ✅ PROMPT-moji-goi.md — 218 qator
│   │   │   │   ├── ✅ prompts.ts — 471 qator
│   │   │   │   ├── ✅ README.md — 144 qator
│   │   │   │   ├── ✅ report.ts — 121 qator
│   │   │   │   ├── ✅ validate.ts — 216 qator
│   │   │   │   └── ✅ verify.ts — 158 qator
│   │   │   ├── 📁 migrations/
│   │   │   │   ├── 📁 20260507081135_init/
│   │   │   │   │   └── ✅ migration.sql — 246 qator
│   │   │   │   ├── 📁 20260620000000_add_extended_word_fields/
│   │   │   │   │   └── ✅ migration.sql — 51 qator
│   │   │   │   ├── 📁 20260801000000_sync_auth_schema_and_refresh_tokens/
│   │   │   │   │   └── ✅ migration.sql — 83 qator
│   │   │   │   ├── 📁 20260803000000_user_created_library/
│   │   │   │   │   └── ✅ migration.sql — 49 qator
│   │   │   │   ├── 📁 20260803120000_add_blocks_game_type/
│   │   │   │   │   └── ✅ migration.sql — 8 qator
│   │   │   │   ├── 📁 20260805000000_add_mixed_game_type/
│   │   │   │   │   └── ✅ migration.sql — 8 qator
│   │   │   │   ├── 📁 20260805120000_add_premium_tier/
│   │   │   │   │   └── ✅ migration.sql — 56 qator
│   │   │   │   ├── 📁 20260805170000_add_payment_requests/
│   │   │   │   │   └── ✅ migration.sql — 50 qator
│   │   │   │   ├── 📁 20260806200000_performance_indexes/
│   │   │   │   │   └── ✅ migration.sql — 49 qator
│   │   │   │   ├── 📁 20260810130000_word_topic_sort_order/
│   │   │   │   │   └── ✅ migration.sql — 36 qator
│   │   │   │   ├── 📁 20260814100000_add_jlpt_tests/
│   │   │   │   │   └── ✅ migration.sql — 175 qator
│   │   │   │   ├── 📁 20260814140000_add_question_transcript/
│   │   │   │   │   └── ✅ migration.sql — 4 qator
│   │   │   │   ├── 📁 20260915060000_sync_saved_words_srs_review/
│   │   │   │   │   └── ✅ migration.sql — 12 qator
│   │   │   │   ├── 📁 20260915070000_unique_league_week/
│   │   │   │   │   └── ✅ migration.sql — 10 qator
│   │   │   │   ├── 📁 20260915080000_idempotent_game_completion/
│   │   │   │   │   └── ✅ migration.sql — 50 qator
│   │   │   │   ├── 📁 20260915090000_atomic_daily_quota_timezone/
│   │   │   │   │   └── ✅ migration.sql — 16 qator
│   │   │   │   ├── 📁 20260916090000_add_onboarding_profile/
│   │   │   │   │   └── ✅ migration.sql — 13 qator
│   │   │   │   ├── 📁 20260917090000_add_app_tour_completion/
│   │   │   │   │   └── ✅ migration.sql — 3 qator
│   │   │   │   ├── 📁 20260917170000_add_section_tour_progress/
│   │   │   │   │   └── ✅ migration.sql — 3 qator
│   │   │   │   ├── 📁 20260919090000_add_library_card_media/
│   │   │   │   │   └── ✅ migration.sql — 3 qator
│   │   │   │   ├── 📁 20260921160000_add_flashcard_game/
│   │   │   │   │   └── ✅ migration.sql — 2 qator
│   │   │   │   ├── 📁 20260926090000_jlpt_rewards_and_user_word_equality/
│   │   │   │   │   └── ✅ migration.sql — 21 qator
│   │   │   │   ├── 📁 20260928120000_profile_cover/
│   │   │   │   │   └── ✅ migration.sql — 2 qator
│   │   │   │   ├── 📁 20260928150000_profile_gif_permission/
│   │   │   │   │   └── ✅ migration.sql — 14 qator
│   │   │   │   ├── 📁 20260930100000_play_subscriptions/
│   │   │   │   │   └── ✅ migration.sql — 22 qator
│   │   │   │   ├── 📁 20261004090000_google_profile_pending/
│   │   │   │   │   └── ✅ migration.sql — 8 qator
│   │   │   │   └── ✅ migration_lock.toml — 3 qator
│   │   │   ├── 📦 schema.prisma — 32641 bayt metadata
│   │   │   ├── ✅ seed-jlpt-n5.ts — 568 qator
│   │   │   └── ✅ seed.ts — 227 qator
│   │   ├── ✅ seed-book-lesson.js — 137 qator
│   │   ├── ✅ seed-json.js — 110 qator
│   │   ├── ✅ seed-topic-1.js — 385 qator
│   │   ├── 📁 src/
│   │   │   ├── ✅ app.ts — 169 qator
│   │   │   ├── 📁 controllers/
│   │   │   │   ├── ✅ admin.controller.ts — 252 qator
│   │   │   │   ├── ✅ auth.controller.ts — 356 qator
│   │   │   │   ├── ✅ community.controller.ts — 68 qator
│   │   │   │   ├── ✅ game.controller.ts — 136 qator
│   │   │   │   ├── ✅ jlpt.controller.ts — 164 qator
│   │   │   │   ├── ✅ jlptAdmin.controller.ts — 204 qator
│   │   │   │   ├── ✅ library.controller.ts — 149 qator
│   │   │   │   ├── ✅ onboarding.controller.ts — 91 qator
│   │   │   │   ├── ✅ premium.controller.ts — 257 qator
│   │   │   │   ├── ✅ utility.controller.ts — 288 qator
│   │   │   │   └── ✅ vocabulary.controller.ts — 254 qator
│   │   │   ├── ✅ index.ts — 39 qator
│   │   │   ├── 📁 jobs/
│   │   │   │   ├── ✅ cleanup.job.ts — 61 qator
│   │   │   │   ├── ✅ leagueReset.job.test.ts — 115 qator
│   │   │   │   └── ✅ leagueReset.job.ts — 294 qator
│   │   │   ├── 📁 lib/
│   │   │   │   └── ✅ prisma.ts — 21 qator
│   │   │   ├── 📁 middleware/
│   │   │   │   ├── ✅ admin.middleware.ts — 21 qator
│   │   │   │   ├── ✅ auth.middleware.ts — 106 qator
│   │   │   │   ├── ✅ error.middleware.ts — 42 qator
│   │   │   │   ├── ✅ maintenance.middleware.ts — 130 qator
│   │   │   │   ├── ✅ premium.middleware.ts — 39 qator
│   │   │   │   └── ✅ rateLimiter.middleware.ts — 58 qator
│   │   │   ├── 📁 routes/
│   │   │   │   ├── ✅ admin.routes.ts — 163 qator
│   │   │   │   ├── ✅ auth.routes.ts — 118 qator
│   │   │   │   ├── ✅ community.routes.ts — 29 qator
│   │   │   │   ├── ✅ game.routes.ts — 32 qator
│   │   │   │   ├── ✅ health.routes.ts — 26 qator
│   │   │   │   ├── ✅ jlpt.routes.ts — 40 qator
│   │   │   │   ├── ✅ jlptAdmin.routes.ts — 120 qator
│   │   │   │   ├── ✅ library.routes.ts — 137 qator
│   │   │   │   ├── ✅ premium.routes.ts — 49 qator
│   │   │   │   ├── ✅ profile-gif-admin.routes.ts — 16 qator
│   │   │   │   ├── ✅ profile.images.test.ts — 155 qator
│   │   │   │   ├── ✅ profile.routes.ts — 88 qator
│   │   │   │   ├── ✅ utility.routes.ts — 104 qator
│   │   │   │   └── ✅ vocabulary.routes.ts — 124 qator
│   │   │   ├── 📁 services/
│   │   │   │   ├── ✅ admin.service.ts — 756 qator
│   │   │   │   ├── ✅ auth.google.test.ts — 102 qator
│   │   │   │   ├── ✅ auth.password.test.ts — 100 qator
│   │   │   │   ├── ✅ auth.service.ts — 729 qator
│   │   │   │   ├── ✅ bot.service.ts — 354 qator
│   │   │   │   ├── ✅ community.service.ts — 290 qator
│   │   │   │   ├── ✅ entitlement.quota.integration.test.ts — 60 qator
│   │   │   │   ├── ✅ entitlement.quota.test.ts — 127 qator
│   │   │   │   ├── ✅ entitlement.service.ts — 655 qator
│   │   │   │   ├── ✅ game-access.service.ts — 11 qator
│   │   │   │   ├── ✅ game-access.test.ts — 62 qator
│   │   │   │   ├── ✅ game.service.ts — 1016 qator
│   │   │   │   ├── ✅ game.session-generation.test.ts — 187 qator
│   │   │   │   ├── ✅ game.submit-idempotency.test.ts — 267 qator
│   │   │   │   ├── ✅ gemini.service.ts — 301 qator
│   │   │   │   ├── ✅ googleIdentity.service.ts — 68 qator
│   │   │   │   ├── ✅ googleIdentity.test.ts — 73 qator
│   │   │   │   ├── ✅ jlpt.attempt.test.ts — 258 qator
│   │   │   │   ├── ✅ jlpt.service.ts — 822 qator
│   │   │   │   ├── ✅ jlptAdmin.service.ts — 334 qator
│   │   │   │   ├── ✅ learningPool.service.test.ts — 53 qator
│   │   │   │   ├── ✅ learningPool.service.ts — 49 qator
│   │   │   │   ├── ✅ library.service.ts — 400 qator
│   │   │   │   ├── ✅ library.word-study.test.ts — 98 qator
│   │   │   │   ├── ✅ onboarding.service.ts — 213 qator
│   │   │   │   ├── ✅ payment.service.test.ts — 79 qator
│   │   │   │   ├── ✅ payment.service.ts — 297 qator
│   │   │   │   ├── ✅ paymentBot.service.ts — 274 qator
│   │   │   │   ├── ✅ playSubscription.service.ts — 160 qator
│   │   │   │   ├── ✅ profile-gif.service.ts — 26 qator
│   │   │   │   ├── ✅ profile-image.service.ts — 117 qator
│   │   │   │   ├── ✅ streak.service.ts — 106 qator
│   │   │   │   ├── ✅ tts.service.ts — 339 qator
│   │   │   │   ├── ✅ vocabulary.book-study.test.ts — 60 qator
│   │   │   │   ├── ✅ vocabulary.progress.test.ts — 109 qator
│   │   │   │   ├── ✅ vocabulary.saved.test.ts — 163 qator
│   │   │   │   └── ✅ vocabulary.service.ts — 909 qator
│   │   │   └── 📁 utils/
│   │   │       ├── ✅ answerCheck.test.ts — 118 qator
│   │   │       ├── ✅ answerCheck.ts — 131 qator
│   │   │       ├── ✅ mixedPlan.legacy.ts — 196 qator
│   │   │       ├── ✅ mixedPlan.test.ts — 139 qator
│   │   │       ├── ✅ mixedPlan.ts — 220 qator
│   │   │       ├── ✅ mixedPlan.v2.ts — 203 qator
│   │   │       ├── ✅ mixedPlan.v3.ts — 215 qator
│   │   │       ├── ✅ mixedScoring.test.ts — 74 qator
│   │   │       └── ✅ mixedScoring.ts — 56 qator
│   │   ├── ✅ testdb.js — 7 qator
│   │   ├── 📁 tests/
│   │   │   └── ✅ mobile-game-answer-stats.test.ts — 37 qator
│   │   ├── ✅ tsconfig.json — 24 qator
│   │   ├── ✅ update-server.sh — 123 qator
│   │   └── ✅ vitest.config.ts — 13 qator
│   ├── 📁 expo-preview/
│   │   ├── 📁 .claude/
│   │   │   └── ✅ settings.json — 6 qator
│   │   ├── 📦 .env.example — 223 bayt metadata
│   │   ├── 📦 .env.local — maxfiy, faqat metadata
│   │   ├── 📦 .expo — generated-build; ichki fayllar kengaytirilmagan
│   │   ├── ✅ .gitignore — 45 qator
│   │   ├── ✅ AGENTS.md — 42 qator
│   │   ├── 📁 android/
│   │   │   ├── ✅ .gitignore — 20 qator
│   │   │   ├── 📦 .gradle — generated-build; ichki fayllar kengaytirilmagan
│   │   │   ├── 📁 app/
│   │   │   │   ├── 📦 build — generated-build; ichki fayllar kengaytirilmagan
│   │   │   │   ├── ✅ build.gradle — 181 qator
│   │   │   │   ├── 📦 debug.keystore — maxfiy, faqat metadata
│   │   │   │   ├── 📦 proguard-rules.pro — 562 bayt metadata
│   │   │   │   └── 📁 src/
│   │   │   │       ├── 📁 debug/
│   │   │   │       │   └── ✅ AndroidManifest.xml — 8 qator
│   │   │   │       ├── 📁 debugOptimized/
│   │   │   │       │   └── ✅ AndroidManifest.xml — 8 qator
│   │   │   │       └── 📁 main/
│   │   │   │           ├── ✅ AndroidManifest.xml — 35 qator
│   │   │   │           ├── 📁 java/
│   │   │   │           │   └── 📁 uz/
│   │   │   │           │       └── 📁 edujp/
│   │   │   │           │           └── 📁 app/
│   │   │   │           │               ├── ✅ MainActivity.kt — 62 qator
│   │   │   │           │               └── ✅ MainApplication.kt — 46 qator
│   │   │   │           └── 📁 res/
│   │   │   │               ├── 📁 drawable/
│   │   │   │               │   ├── ✅ ic_launcher_background.xml — 6 qator
│   │   │   │               │   └── ✅ rn_edit_text_material.xml — 38 qator
│   │   │   │               ├── 📁 drawable-hdpi/
│   │   │   │               │   └── 📦 splashscreen_logo.png — 20754 bayt metadata
│   │   │   │               ├── 📁 drawable-mdpi/
│   │   │   │               │   └── 📦 splashscreen_logo.png — 12863 bayt metadata
│   │   │   │               ├── 📁 drawable-xhdpi/
│   │   │   │               │   └── 📦 splashscreen_logo.png — 29081 bayt metadata
│   │   │   │               ├── 📁 drawable-xxhdpi/
│   │   │   │               │   └── 📦 splashscreen_logo.png — 47123 bayt metadata
│   │   │   │               ├── 📁 drawable-xxxhdpi/
│   │   │   │               │   └── 📦 splashscreen_logo.png — 66529 bayt metadata
│   │   │   │               ├── 📁 mipmap-anydpi-v26/
│   │   │   │               │   ├── ✅ ic_launcher_round.xml — 5 qator
│   │   │   │               │   └── ✅ ic_launcher.xml — 5 qator
│   │   │   │               ├── 📁 mipmap-hdpi/
│   │   │   │               │   ├── 📦 ic_launcher_foreground.webp — 17232 bayt metadata
│   │   │   │               │   ├── 📦 ic_launcher_round.webp — 4893 bayt metadata
│   │   │   │               │   └── 📦 ic_launcher.webp — 4424 bayt metadata
│   │   │   │               ├── 📁 mipmap-mdpi/
│   │   │   │               │   ├── 📦 ic_launcher_foreground.webp — 7650 bayt metadata
│   │   │   │               │   ├── 📦 ic_launcher_round.webp — 2523 bayt metadata
│   │   │   │               │   └── 📦 ic_launcher.webp — 2213 bayt metadata
│   │   │   │               ├── 📁 mipmap-xhdpi/
│   │   │   │               │   ├── 📦 ic_launcher_foreground.webp — 31099 bayt metadata
│   │   │   │               │   ├── 📦 ic_launcher_round.webp — 8299 bayt metadata
│   │   │   │               │   └── 📦 ic_launcher.webp — 7665 bayt metadata
│   │   │   │               ├── 📁 mipmap-xxhdpi/
│   │   │   │               │   ├── 📦 ic_launcher_foreground.webp — 71409 bayt metadata
│   │   │   │               │   ├── 📦 ic_launcher_round.webp — 17961 bayt metadata
│   │   │   │               │   └── 📦 ic_launcher.webp — 17065 bayt metadata
│   │   │   │               ├── 📁 mipmap-xxxhdpi/
│   │   │   │               │   ├── 📦 ic_launcher_foreground.webp — 124348 bayt metadata
│   │   │   │               │   ├── 📦 ic_launcher_round.webp — 31802 bayt metadata
│   │   │   │               │   └── 📦 ic_launcher.webp — 30641 bayt metadata
│   │   │   │               ├── 📁 values/
│   │   │   │               │   ├── ✅ colors.xml — 5 qator
│   │   │   │               │   ├── ✅ strings.xml — 3 qator
│   │   │   │               │   └── ✅ styles.xml — 11 qator
│   │   │   │               └── 📁 values-night/
│   │   │   │                   └── ✅ colors.xml — 1 qator
│   │   │   ├── 📦 build — generated-build; ichki fayllar kengaytirilmagan
│   │   │   ├── ✅ build.gradle — 25 qator
│   │   │   ├── 📁 gradle/
│   │   │   │   └── 📁 wrapper/
│   │   │   │       ├── 📦 gradle-wrapper.jar — 46175 bayt metadata
│   │   │   │       └── ✅ gradle-wrapper.properties — 8 qator
│   │   │   ├── ✅ gradle.properties — 63 qator
│   │   │   ├── ✅ gradlew — 249 qator
│   │   │   ├── ✅ gradlew.bat — 99 qator
│   │   │   └── ✅ settings.gradle — 40 qator
│   │   ├── ✅ app.config.ts — 17 qator
│   │   ├── ✅ app.json — 65 qator
│   │   ├── 📁 assets/
│   │   │   ├── 📦 android-icon-background.png — 6494 bayt metadata
│   │   │   ├── 📦 android-icon-foreground.png — 41218 bayt metadata
│   │   │   ├── 📦 android-icon-monochrome.png — 13032 bayt metadata
│   │   │   ├── 📦 edujp-app-icon.png — 914709 bayt metadata
│   │   │   ├── 📦 edujp-mark.png — 869281 bayt metadata
│   │   │   ├── 📦 favicon.png — 3021 bayt metadata
│   │   │   ├── ✅ GOOGLE_SIGNIN_ASSET.md — 7 qator
│   │   │   ├── 📦 google-signin-icon.png — 4900 bayt metadata
│   │   │   ├── 📦 icon.png — 41160 bayt metadata
│   │   │   ├── 📁 marketing/
│   │   │   │   ├── 📦 feature-background.png — 1500744 bayt metadata
│   │   │   │   ├── 📁 phone-screenshots/
│   │   │   │   │   ├── 📦 01-bosh-sahifa.png — 126362 bayt metadata
│   │   │   │   │   ├── 📦 02-lugat.png — 217702 bayt metadata
│   │   │   │   │   ├── 📦 03-oyinlar.png — 193791 bayt metadata
│   │   │   │   │   ├── 📦 04-jlpt.png — 129231 bayt metadata
│   │   │   │   │   ├── 📦 05-blok-oyini.png — 148075 bayt metadata
│   │   │   │   │   └── 📦 preview-all-five.jpg — 111416 bayt metadata
│   │   │   │   └── 📦 play-store-feature-graphic-1024x500.png — 485040 bayt metadata
│   │   │   ├── 📦 play-store-feature-graphic-1024x500.png — 133033 bayt metadata
│   │   │   ├── 📦 play-store-icon-512.png — 17315 bayt metadata
│   │   │   ├── 📦 premium-star.svg — 524 bayt metadata
│   │   │   ├── 📁 sounds/
│   │   │   │   ├── 📁 blocks/
│   │   │   │   │   ├── 📦 clear.wav — 25402 bayt metadata
│   │   │   │   │   ├── 📦 correct.wav — 20330 bayt metadata
│   │   │   │   │   ├── 📦 denied.wav — 12394 bayt metadata
│   │   │   │   │   ├── 📦 over.wav — 36206 bayt metadata
│   │   │   │   │   ├── 📦 pick.wav — 4896 bayt metadata
│   │   │   │   │   └── 📦 place.wav — 5778 bayt metadata
│   │   │   │   └── 📁 games/
│   │   │   │       ├── 📦 complete.wav — 202008 bayt metadata
│   │   │   │       ├── 📦 correct.wav — 47584 bayt metadata
│   │   │   │       ├── ✅ LICENSE-Interface.txt — 22 qator
│   │   │   │       ├── ✅ LICENSE-Jingles.txt — 21 qator
│   │   │   │       ├── ✅ README.md — 21 qator
│   │   │   │       └── 📦 wrong.wav — 29072 bayt metadata
│   │   │   └── 📦 splash-icon.png — 41218 bayt metadata
│   │   ├── ✅ babel.config.js — 11 qator
│   │   ├── ✅ CLAUDE.md — 2 qator
│   │   ├── 📁 credentials/
│   │   │   └── 📁 android/
│   │   │       └── 📦 keystore.jks — maxfiy, faqat metadata
│   │   ├── 📦 credentials.json — maxfiy, faqat metadata
│   │   ├── 📦 dist — generated-build; ichki fayllar kengaytirilmagan
│   │   ├── ✅ eas.json — 25 qator
│   │   ├── 📦 edujp-play-1.0.0.aab — 82255873 bayt metadata
│   │   ├── ✅ eslint.config.js — 23 qator
│   │   ├── 📦 expo-env.d.ts — 3 qator
│   │   ├── 📦 icon.png — 41160 bayt metadata
│   │   ├── ✅ LICENSE — 22 qator
│   │   ├── ✅ metro.config.js — 33 qator
│   │   ├── 📦 node_modules — dependencies; ichki fayllar kengaytirilmagan
│   │   ├── 📦 package-lock.json — 11913 qator
│   │   ├── ✅ package.json — 53 qator
│   │   ├── ✅ README.md — 140 qator
│   │   ├── 📁 scripts/
│   │   │   ├── ✅ account-entry.test.cjs — 42 qator
│   │   │   ├── ✅ blocks-answers.test.cjs — 36 qator
│   │   │   ├── ✅ blocks-engine.test.cjs — 39 qator
│   │   │   ├── ✅ blocks-record.test.cjs — 42 qator
│   │   │   ├── ✅ build-local-android.cjs — 108 qator
│   │   │   ├── ✅ create-feature-graphic.cjs — 37 qator
│   │   │   ├── ✅ create-icons.py — 58 qator
│   │   │   ├── ✅ create-play-feature.cjs — 45 qator
│   │   │   ├── ✅ create-play-screenshots.cjs — 189 qator
│   │   │   ├── ✅ generate-block-sounds.cjs — 38 qator
│   │   │   └── ✅ google-signin.test.cjs — 89 qator
│   │   ├── 📁 src/
│   │   │   ├── 📁 app/
│   │   │   │   ├── ✅ _layout.tsx — 70 qator
│   │   │   │   ├── 📁 (tabs)/
│   │   │   │   │   ├── ✅ _layout.tsx — 143 qator
│   │   │   │   │   ├── ✅ actions.tsx — 4 qator
│   │   │   │   │   ├── ✅ dictionary.tsx — 152 qator
│   │   │   │   │   ├── ✅ games.tsx — 128 qator
│   │   │   │   │   ├── ✅ index.tsx — 243 qator
│   │   │   │   │   └── ✅ library.tsx — 125 qator
│   │   │   │   ├── ✅ admin-profile-gif.tsx — 63 qator
│   │   │   │   ├── 📁 book/
│   │   │   │   │   └── ✅ [id].tsx — 50 qator
│   │   │   │   ├── ✅ change-password.tsx — 48 qator
│   │   │   │   ├── ✅ chat.tsx — 106 qator
│   │   │   │   ├── 📁 community-book/
│   │   │   │   │   └── ✅ [id].tsx — 55 qator
│   │   │   │   ├── 📁 community-topic/
│   │   │   │   │   └── ✅ [id].tsx — 60 qator
│   │   │   │   ├── 📁 community-user/
│   │   │   │   │   └── ✅ [username].tsx — 71 qator
│   │   │   │   ├── ✅ complete-google-profile.tsx — 45 qator
│   │   │   │   ├── ✅ delete-account.tsx — 63 qator
│   │   │   │   ├── ✅ first-lesson.tsx — 73 qator
│   │   │   │   ├── 📁 game/
│   │   │   │   │   └── ✅ [type].tsx — 182 qator
│   │   │   │   ├── ✅ index.tsx — 22 qator
│   │   │   │   ├── 📁 jlpt-review/
│   │   │   │   │   └── ✅ [id].tsx — 53 qator
│   │   │   │   ├── 📁 jlpt-test/
│   │   │   │   │   └── ✅ [id].tsx — 137 qator
│   │   │   │   ├── ✅ jlpt.tsx — 48 qator
│   │   │   │   ├── ✅ leaderboard.tsx — 39 qator
│   │   │   │   ├── 📁 my-book/
│   │   │   │   │   └── ✅ [id].tsx — 86 qator
│   │   │   │   ├── 📁 my-topic/
│   │   │   │   │   └── ✅ [id].tsx — 171 qator
│   │   │   │   ├── ✅ new-topic.tsx — 2 qator
│   │   │   │   ├── ✅ onboarding.tsx — 70 qator
│   │   │   │   ├── ✅ premium.tsx — 143 qator
│   │   │   │   ├── ✅ profile-appearance.tsx — 108 qator
│   │   │   │   ├── ✅ profile.tsx — 81 qator
│   │   │   │   ├── ✅ register-phone.tsx — 69 qator
│   │   │   │   ├── ✅ saved-words.tsx — 34 qator
│   │   │   │   ├── ✅ search.tsx — 155 qator
│   │   │   │   ├── 📁 tools/
│   │   │   │   │   ├── ✅ kana.tsx — 26 qator
│   │   │   │   │   └── ✅ pomodoro.tsx — 40 qator
│   │   │   │   ├── ✅ tools.tsx — 25 qator
│   │   │   │   ├── 📁 topic/
│   │   │   │   │   └── ✅ [id].tsx — 78 qator
│   │   │   │   ├── ✅ welcome.tsx — 81 qator
│   │   │   │   └── 📁 word/
│   │   │   │       └── ✅ [id].tsx — 73 qator
│   │   │   ├── 📁 components/
│   │   │   │   ├── ✅ app-background.tsx — 36 qator
│   │   │   │   ├── ✅ app-tour.tsx — 82 qator
│   │   │   │   ├── ✅ auth-entry.tsx — 169 qator
│   │   │   │   ├── ✅ back-header.tsx — 21 qator
│   │   │   │   ├── ✅ brand-mark.tsx — 12 qator
│   │   │   │   ├── ✅ card-image.tsx — 55 qator
│   │   │   │   ├── ✅ game-premium-offer.tsx — 40 qator
│   │   │   │   ├── 📁 games/
│   │   │   │   │   ├── ✅ blocks-game.tsx — 256 qator
│   │   │   │   │   ├── ✅ flashcard-game.tsx — 161 qator
│   │   │   │   │   ├── ✅ game-progress-bar.tsx — 36 qator
│   │   │   │   │   ├── ✅ match-game.tsx — 95 qator
│   │   │   │   │   ├── ✅ mixed-game.tsx — 32 qator
│   │   │   │   │   ├── ✅ quiz-game.tsx — 99 qator
│   │   │   │   │   ├── ✅ shooter-game.tsx — 114 qator
│   │   │   │   │   └── ✅ wrong-answer-sheet.tsx — 54 qator
│   │   │   │   ├── ✅ keyboard-sheet.tsx — 47 qator
│   │   │   │   ├── ✅ mastery-stats.tsx — 67 qator
│   │   │   │   ├── ✅ play-premium-sheet.android.tsx — 152 qator
│   │   │   │   ├── ✅ play-premium-sheet.tsx — 2 qator
│   │   │   │   ├── ✅ premium-icon.tsx — 10 qator
│   │   │   │   ├── ✅ premium-plan-sheet.tsx — 210 qator
│   │   │   │   ├── ✅ privacy-consent.tsx — 40 qator
│   │   │   │   ├── ✅ profile-avatar.tsx — 16 qator
│   │   │   │   ├── ✅ profile-cover.tsx — 33 qator
│   │   │   │   ├── ✅ profile-header.tsx — 62 qator
│   │   │   │   ├── ✅ topic-editor.tsx — 217 qator
│   │   │   │   ├── ✅ topic-study.tsx — 153 qator
│   │   │   │   └── ✅ ui.tsx — 134 qator
│   │   │   └── 📁 lib/
│   │   │       ├── ✅ account-entry.ts — 17 qator
│   │   │       ├── ✅ answer-check.ts — 26 qator
│   │   │       ├── ✅ api.ts — 141 qator
│   │   │       ├── ✅ auth.tsx — 128 qator
│   │   │       ├── ✅ block-sounds.ts — 31 qator
│   │   │       ├── ✅ blocks-engine.ts — 60 qator
│   │   │       ├── ✅ blocks-record-storage.ts — 12 qator
│   │   │       ├── ✅ blocks-record.ts — 41 qator
│   │   │       ├── ✅ game-answer-stats.ts — 17 qator
│   │   │       ├── ✅ game-sounds.ts — 77 qator
│   │   │       ├── ✅ games.ts — 48 qator
│   │   │       ├── ✅ google-signin.ts — 49 qator
│   │   │       ├── ✅ premium-theme.ts — 61 qator
│   │   │       ├── ✅ premium.ts — 38 qator
│   │   │       ├── ✅ profile-image-focus.ts — 13 qator
│   │   │       ├── ✅ profile-images.ts — 46 qator
│   │   │       ├── ✅ pronunciation.ts — 79 qator
│   │   │       ├── ✅ search-history.ts — 66 qator
│   │   │       ├── ✅ sound-playback.ts — 56 qator
│   │   │       ├── ✅ theme-provider.tsx — 51 qator
│   │   │       ├── ✅ theme.ts — 184 qator
│   │   │       └── ✅ welcome.ts — 17 qator
│   │   └── ✅ tsconfig.json — 13 qator
│   ├── 📁 frontend/
│   │   ├── 📦 .env.local — maxfiy, faqat metadata
│   │   ├── ✅ .eslintrc.json — 4 qator
│   │   ├── 📦 .frontend-err.log — 13770 bayt metadata
│   │   ├── 📦 .frontend-out.log — 2458 bayt metadata
│   │   ├── ✅ .gitignore — 37 qator
│   │   ├── 📦 .next — generated-build; ichki fayllar kengaytirilmagan
│   │   ├── 📁 app/
│   │   │   ├── 📁 admin/
│   │   │   │   ├── 📁 analytics/
│   │   │   │   │   └── ✅ page.tsx — 163 qator
│   │   │   │   ├── 📁 config/
│   │   │   │   │   └── ✅ page.tsx — 578 qator
│   │   │   │   ├── 📁 jlpt/
│   │   │   │   │   ├── 📁 [testId]/
│   │   │   │   │   │   └── ✅ page.tsx — 827 qator
│   │   │   │   │   └── ✅ page.tsx — 273 qator
│   │   │   │   ├── ✅ layout.tsx — 20 qator
│   │   │   │   ├── ✅ page.tsx — 161 qator
│   │   │   │   ├── 📁 topics/
│   │   │   │   │   └── ✅ page.tsx — 795 qator
│   │   │   │   ├── 📁 upload/
│   │   │   │   │   └── ✅ page.tsx — 484 qator
│   │   │   │   ├── 📁 users/
│   │   │   │   │   └── ✅ page.tsx — 546 qator
│   │   │   │   └── 📁 words/
│   │   │   │       └── ✅ page.tsx — 1097 qator
│   │   │   ├── 📁 auth/
│   │   │   │   ├── 📁 login/
│   │   │   │   │   └── ✅ page.tsx — 435 qator
│   │   │   │   └── 📁 register/
│   │   │   │       └── ✅ page.tsx — 514 qator
│   │   │   ├── 📁 chat/
│   │   │   │   └── ✅ page.tsx — 727 qator
│   │   │   ├── 📁 dictionary/
│   │   │   │   ├── 📁 [bookId]/
│   │   │   │   │   └── ✅ page.tsx — 146 qator
│   │   │   │   ├── ✅ page.tsx — 913 qator
│   │   │   │   ├── 📁 topics/
│   │   │   │   │   └── 📁 [topicId]/
│   │   │   │   │       └── ✅ page.tsx — 90 qator
│   │   │   │   ├── 📁 users/
│   │   │   │   │   └── 📁 [username]/
│   │   │   │   │       └── ✅ page.tsx — 319 qator
│   │   │   │   └── 📁 words/
│   │   │   │       ├── 📁 [wordId]/
│   │   │   │       │   └── ✅ page.tsx — 197 qator
│   │   │   │       └── ✅ page.tsx — 212 qator
│   │   │   ├── ✅ error.tsx — 22 qator
│   │   │   ├── 📦 favicon.ico — 25931 bayt metadata
│   │   │   ├── 📁 fonts/
│   │   │   │   ├── 📦 GeistMonoVF.woff — 67864 bayt metadata
│   │   │   │   └── 📦 GeistVF.woff — 66268 bayt metadata
│   │   │   ├── 📁 games/
│   │   │   │   ├── 📁 blocks/
│   │   │   │   │   └── ✅ page.tsx — 178 qator
│   │   │   │   ├── 📁 cards/
│   │   │   │   │   └── ✅ page.tsx — 118 qator
│   │   │   │   ├── 📁 match/
│   │   │   │   │   └── ✅ page.tsx — 90 qator
│   │   │   │   ├── 📁 mixed/
│   │   │   │   │   └── ✅ page.tsx — 236 qator
│   │   │   │   ├── ✅ page.tsx — 566 qator
│   │   │   │   ├── 📁 shooter/
│   │   │   │   │   └── ✅ page.tsx — 99 qator
│   │   │   │   ├── 📁 test/
│   │   │   │   │   └── ✅ page.tsx — 98 qator
│   │   │   │   └── 📁 write/
│   │   │   │       └── ✅ page.tsx — 102 qator
│   │   │   ├── ✅ globals.css — 386 qator
│   │   │   ├── 📁 jlpt/
│   │   │   │   ├── 📁 [section]/
│   │   │   │   │   └── ✅ page.tsx — 192 qator
│   │   │   │   ├── 📁 full/
│   │   │   │   │   └── ✅ page.tsx — 220 qator
│   │   │   │   ├── ✅ page.tsx — 355 qator
│   │   │   │   ├── 📁 result/
│   │   │   │   │   └── 📁 [attemptId]/
│   │   │   │   │       └── ✅ page.tsx — 213 qator
│   │   │   │   ├── 📁 review/
│   │   │   │   │   └── 📁 [attemptId]/
│   │   │   │   │       └── ✅ page.tsx — 391 qator
│   │   │   │   ├── 📁 run/
│   │   │   │   │   ├── 📁 [testId]/
│   │   │   │   │   │   └── ✅ page.tsx — 9 qator
│   │   │   │   │   └── 📁 set/
│   │   │   │   │       └── 📁 [setId]/
│   │   │   │   │           └── ✅ page.tsx — 9 qator
│   │   │   │   └── 📁 test/
│   │   │   │       └── 📁 [testId]/
│   │   │   │           └── ✅ page.tsx — 223 qator
│   │   │   ├── ✅ layout.tsx — 58 qator
│   │   │   ├── 📁 leaderboard/
│   │   │   │   └── ✅ page.tsx — 225 qator
│   │   │   ├── 📁 library/
│   │   │   │   ├── 📁 books/
│   │   │   │   │   └── 📁 [bookId]/
│   │   │   │   │       └── ✅ page.tsx — 440 qator
│   │   │   │   ├── ✅ page.tsx — 904 qator
│   │   │   │   └── 📁 topics/
│   │   │   │       ├── 📁 [topicId]/
│   │   │   │       │   └── ✅ page.tsx — 695 qator
│   │   │   │       └── 📁 new/
│   │   │   │           └── ✅ page.tsx — 140 qator
│   │   │   ├── ✅ not-found.tsx — 10 qator
│   │   │   ├── 📁 onboarding/
│   │   │   │   ├── 📁 first-lesson/
│   │   │   │   │   └── ✅ page.tsx — 252 qator
│   │   │   │   └── 📁 tour/
│   │   │   │       └── ✅ page.tsx — 7 qator
│   │   │   ├── ✅ page.tsx — 561 qator
│   │   │   ├── 📁 premium/
│   │   │   │   └── ✅ page.tsx — 1019 qator
│   │   │   ├── 📁 profile/
│   │   │   │   ├── ✅ page.tsx — 667 qator
│   │   │   │   └── 📁 saved/
│   │   │   │       └── ✅ page.tsx — 332 qator
│   │   │   └── 📁 tools/
│   │   │       ├── 📁 alifbo/
│   │   │       │   └── ✅ page.tsx — 180 qator
│   │   │       ├── ✅ page.tsx — 81 qator
│   │   │       └── 📁 pomodoro/
│   │   │           └── ✅ page.tsx — 232 qator
│   │   ├── 📁 components/
│   │   │   ├── 📁 admin/
│   │   │   │   ├── ✅ AdminGuard.tsx — 38 qator
│   │   │   │   └── ✅ AdminNav.tsx — 53 qator
│   │   │   ├── 📁 auth/
│   │   │   │   ├── ✅ OnboardingQuiz.tsx — 498 qator
│   │   │   │   └── ✅ SetupProfileModal.tsx — 361 qator
│   │   │   ├── 📁 chat/
│   │   │   │   ├── ✅ SakuraPetals.tsx — 58 qator
│   │   │   │   └── ✅ SenseiAvatar.tsx — 241 qator
│   │   │   ├── 📁 dictionary/
│   │   │   │   ├── ✅ BookCard.tsx — 256 qator
│   │   │   │   ├── ✅ TopicCard.tsx — 128 qator
│   │   │   │   ├── ✅ WordCard.tsx — 188 qator
│   │   │   │   ├── ✅ WordDetail.tsx — 260 qator
│   │   │   │   ├── ✅ WordFilters.tsx — 164 qator
│   │   │   │   └── ✅ WordResultRow.tsx — 157 qator
│   │   │   ├── 📁 games/
│   │   │   │   ├── ✅ BlockBlastGame.tsx — 536 qator
│   │   │   │   ├── ✅ BlockQuestion.tsx — 212 qator
│   │   │   │   ├── ✅ FlashcardGame.tsx — 205 qator
│   │   │   │   ├── ✅ GameResults.tsx — 165 qator
│   │   │   │   ├── ✅ GameSetup.tsx — 326 qator
│   │   │   │   ├── ✅ MatchGame.tsx — 235 qator
│   │   │   │   ├── ✅ MixedGame.tsx — 546 qator
│   │   │   │   ├── ✅ ShooterCanvas.tsx — 635 qator
│   │   │   │   ├── ✅ ShooterResults.tsx — 176 qator
│   │   │   │   ├── ✅ TestGame.tsx — 169 qator
│   │   │   │   └── ✅ WriteGame.tsx — 196 qator
│   │   │   ├── 📁 jlpt/
│   │   │   │   ├── ✅ ExamGuard.tsx — 137 qator
│   │   │   │   ├── ✅ ExamRunner.tsx — 633 qator
│   │   │   │   ├── ✅ ListenPlayer.tsx — 151 qator
│   │   │   │   ├── ✅ StartAction.tsx — 103 qator
│   │   │   │   └── ✅ StartTestButton.tsx — 98 qator
│   │   │   ├── 📁 landing/
│   │   │   │   └── ✅ LandingPage.tsx — 922 qator
│   │   │   ├── 📁 layout/
│   │   │   │   ├── ✅ AppLayoutShell.tsx — 459 qator
│   │   │   │   ├── ✅ DashboardTour.tsx — 279 qator
│   │   │   │   ├── ✅ Footer.tsx — 94 qator
│   │   │   │   ├── ✅ MaintenanceScreen.tsx — 49 qator
│   │   │   │   ├── ✅ MobileActionSheet.tsx — 115 qator
│   │   │   │   ├── ✅ NavBar.tsx — 299 qator
│   │   │   │   ├── ✅ SectionTour.tsx — 52 qator
│   │   │   │   ├── ✅ SpotlightTour.tsx — 244 qator
│   │   │   │   └── ✅ ThemeToggle.tsx — 36 qator
│   │   │   ├── 📁 library/
│   │   │   │   ├── ✅ PrivateCardImage.tsx — 26 qator
│   │   │   │   ├── ✅ TopicStudy.tsx — 204 qator
│   │   │   │   └── ✅ Visibility.tsx — 85 qator
│   │   │   ├── 📁 premium/
│   │   │   │   ├── ✅ PremiumBadge.tsx — 81 qator
│   │   │   │   ├── ✅ SubscriptionCard.tsx — 261 qator
│   │   │   │   └── ✅ UpgradeNotice.tsx — 139 qator
│   │   │   └── 📁 ui/
│   │   │       ├── ✅ BadgeIcon.tsx — 61 qator
│   │   │       ├── ✅ BrandMark.tsx — 22 qator
│   │   │       ├── ✅ LeagueIcon.tsx — 31 qator
│   │   │       └── ✅ Pagination.tsx — 111 qator
│   │   ├── 📁 context/
│   │   │   ├── ✅ AuthContext.tsx — 255 qator
│   │   │   └── ✅ ThemeContext.tsx — 82 qator
│   │   ├── 📁 hooks/
│   │   │   ├── ✅ useBooks.ts — 53 qator
│   │   │   ├── ✅ useDashboard.ts — 105 qator
│   │   │   ├── ✅ useGameSession.ts — 77 qator
│   │   │   ├── ✅ useGameSubmit.ts — 53 qator
│   │   │   ├── ✅ useSafeTimeout.ts — 36 qator
│   │   │   ├── ✅ useTopics.ts — 48 qator
│   │   │   └── ✅ useWords.ts — 101 qator
│   │   ├── 📁 lib/
│   │   │   ├── ✅ answerCheck.ts — 119 qator
│   │   │   ├── ✅ api.ts — 144 qator
│   │   │   ├── ✅ blockPuzzle.ts — 237 qator
│   │   │   ├── ✅ gameAudio.ts — 185 qator
│   │   │   ├── ✅ jlpt.ts — 185 qator
│   │   │   ├── ✅ jlptApi.ts — 135 qator
│   │   │   ├── ✅ onboarding.ts — 61 qator
│   │   │   ├── ✅ senseiVoice.ts — 177 qator
│   │   │   ├── ✅ shooterRules.ts — 101 qator
│   │   │   ├── ✅ siteConfig.ts — 120 qator
│   │   │   ├── ✅ speak.ts — 70 qator
│   │   │   ├── ✅ types.ts — 352 qator
│   │   │   ├── ✅ useSpeechRecognition.ts — 223 qator
│   │   │   └── ✅ utils.ts — 35 qator
│   │   ├── 📦 next-env.d.ts — 6 qator
│   │   ├── ✅ next.config.mjs — 26 qator
│   │   ├── 📦 node_modules — dependencies; ichki fayllar kengaytirilmagan
│   │   ├── ✅ package.json — 39 qator
│   │   ├── ✅ postcss.config.mjs — 9 qator
│   │   ├── 📁 public/
│   │   │   ├── 📦 brand-mark.png — 8561 bayt metadata
│   │   │   ├── ✅ delete-account.html — 25 qator
│   │   │   └── ✅ privacy.html — 46 qator
│   │   ├── ✅ README.md — 37 qator
│   │   ├── ✅ tailwind.config.ts — 135 qator
│   │   ├── ✅ tsconfig.json — 27 qator
│   │   └── 📦 tsconfig.tsbuildinfo — 120601 bayt metadata
│   └── 📁 mobile/
│       ├── 📦 .env.example — 189 bayt metadata
│       ├── 📁 android/
│       │   ├── ✅ .gitignore — 102 qator
│       │   ├── 📦 .gradle — generated-build; ichki fayllar kengaytirilmagan
│       │   ├── 📁 app/
│       │   │   ├── ✅ .gitignore — 3 qator
│       │   │   ├── 📦 build — generated-build; ichki fayllar kengaytirilmagan
│       │   │   ├── ✅ build.gradle — 55 qator
│       │   │   ├── ✅ capacitor.build.gradle — 20 qator
│       │   │   ├── 📦 proguard-rules.pro — 751 bayt metadata
│       │   │   └── 📁 src/
│       │   │       ├── 📁 androidTest/
│       │   │       │   └── 📁 java/
│       │   │       │       └── 📁 com/
│       │   │       │           └── 📁 getcapacitor/
│       │   │       │               └── 📁 myapp/
│       │   │       │                   └── ✅ ExampleInstrumentedTest.java — 27 qator
│       │   │       ├── 📁 main/
│       │   │       │   ├── ✅ AndroidManifest.xml — 42 qator
│       │   │       │   ├── 📁 assets/
│       │   │       │   │   ├── ✅ capacitor.config.json — 7 qator
│       │   │       │   │   ├── ✅ capacitor.plugins.json — 2 qator
│       │   │       │   │   └── 📁 public/
│       │   │       │   │       ├── 📁 assets/
│       │   │       │   │       │   ├── ✅ index-DyPAfRQY.css — 2 qator
│       │   │       │   │       │   └── ✅ index-ZUbIzHqg.js — 9 qator
│       │   │       │   │       ├── ✅ cordova_plugins.js — 1 qator
│       │   │       │   │       ├── ✅ cordova.js — 1 qator
│       │   │       │   │       └── ✅ index.html — 15 qator
│       │   │       │   ├── 📁 java/
│       │   │       │   │   └── 📁 com/
│       │   │       │   │       └── 📁 vocabjp/
│       │   │       │   │           └── 📁 mobile/
│       │   │       │   │               └── ✅ MainActivity.java — 6 qator
│       │   │       │   └── 📁 res/
│       │   │       │       ├── 📁 drawable/
│       │   │       │       │   ├── ✅ ic_launcher_background.xml — 171 qator
│       │   │       │       │   └── 📦 splash.png — 4040 bayt metadata
│       │   │       │       ├── 📁 drawable-land-hdpi/
│       │   │       │       │   └── 📦 splash.png — 7705 bayt metadata
│       │   │       │       ├── 📁 drawable-land-mdpi/
│       │   │       │       │   └── 📦 splash.png — 4040 bayt metadata
│       │   │       │       ├── 📁 drawable-land-xhdpi/
│       │   │       │       │   └── 📦 splash.png — 9251 bayt metadata
│       │   │       │       ├── 📁 drawable-land-xxhdpi/
│       │   │       │       │   └── 📦 splash.png — 13984 bayt metadata
│       │   │       │       ├── 📁 drawable-land-xxxhdpi/
│       │   │       │       │   └── 📦 splash.png — 17683 bayt metadata
│       │   │       │       ├── 📁 drawable-port-hdpi/
│       │   │       │       │   └── 📦 splash.png — 7934 bayt metadata
│       │   │       │       ├── 📁 drawable-port-mdpi/
│       │   │       │       │   └── 📦 splash.png — 4096 bayt metadata
│       │   │       │       ├── 📁 drawable-port-xhdpi/
│       │   │       │       │   └── 📦 splash.png — 9875 bayt metadata
│       │   │       │       ├── 📁 drawable-port-xxhdpi/
│       │   │       │       │   └── 📦 splash.png — 13346 bayt metadata
│       │   │       │       ├── 📁 drawable-port-xxxhdpi/
│       │   │       │       │   └── 📦 splash.png — 17489 bayt metadata
│       │   │       │       ├── 📁 drawable-v24/
│       │   │       │       │   └── ✅ ic_launcher_foreground.xml — 35 qator
│       │   │       │       ├── 📁 layout/
│       │   │       │       │   └── ✅ activity_main.xml — 13 qator
│       │   │       │       ├── 📁 mipmap-anydpi-v26/
│       │   │       │       │   ├── ✅ ic_launcher_round.xml — 5 qator
│       │   │       │       │   └── ✅ ic_launcher.xml — 5 qator
│       │   │       │       ├── 📁 mipmap-hdpi/
│       │   │       │       │   ├── 📦 ic_launcher_foreground.png — 3450 bayt metadata
│       │   │       │       │   ├── 📦 ic_launcher_round.png — 4341 bayt metadata
│       │   │       │       │   └── 📦 ic_launcher.png — 2786 bayt metadata
│       │   │       │       ├── 📁 mipmap-mdpi/
│       │   │       │       │   ├── 📦 ic_launcher_foreground.png — 2110 bayt metadata
│       │   │       │       │   ├── 📦 ic_launcher_round.png — 2725 bayt metadata
│       │   │       │       │   └── 📦 ic_launcher.png — 1869 bayt metadata
│       │   │       │       ├── 📁 mipmap-xhdpi/
│       │   │       │       │   ├── 📦 ic_launcher_foreground.png — 5036 bayt metadata
│       │   │       │       │   ├── 📦 ic_launcher_round.png — 6593 bayt metadata
│       │   │       │       │   └── 📦 ic_launcher.png — 3981 bayt metadata
│       │   │       │       ├── 📁 mipmap-xxhdpi/
│       │   │       │       │   ├── 📦 ic_launcher_foreground.png — 9793 bayt metadata
│       │   │       │       │   ├── 📦 ic_launcher_round.png — 10455 bayt metadata
│       │   │       │       │   └── 📦 ic_launcher.png — 6644 bayt metadata
│       │   │       │       ├── 📁 mipmap-xxxhdpi/
│       │   │       │       │   ├── 📦 ic_launcher_foreground.png — 15529 bayt metadata
│       │   │       │       │   ├── 📦 ic_launcher_round.png — 15916 bayt metadata
│       │   │       │       │   └── 📦 ic_launcher.png — 9441 bayt metadata
│       │   │       │       ├── 📁 values/
│       │   │       │       │   ├── ✅ ic_launcher_background.xml — 4 qator
│       │   │       │       │   ├── ✅ strings.xml — 8 qator
│       │   │       │       │   └── ✅ styles.xml — 22 qator
│       │   │       │       └── 📁 xml/
│       │   │       │           ├── ✅ config.xml — 6 qator
│       │   │       │           └── ✅ file_paths.xml — 5 qator
│       │   │       └── 📁 test/
│       │   │           └── 📁 java/
│       │   │               └── 📁 com/
│       │   │                   └── 📁 getcapacitor/
│       │   │                       └── 📁 myapp/
│       │   │                           └── ✅ ExampleUnitTest.java — 19 qator
│       │   ├── 📦 build — generated-build; ichki fayllar kengaytirilmagan
│       │   ├── ✅ build.gradle — 30 qator
│       │   ├── 📁 capacitor-cordova-android-plugins/
│       │   │   ├── ✅ build.gradle — 59 qator
│       │   │   ├── ✅ cordova.variables.gradle — 7 qator
│       │   │   └── 📁 src/
│       │   │       └── 📁 main/
│       │   │           ├── ✅ AndroidManifest.xml — 8 qator
│       │   │           ├── 📁 java/
│       │   │           │   └── 📦 .gitkeep — 0 bayt metadata
│       │   │           └── 📁 res/
│       │   │               └── 📦 .gitkeep — 1 bayt metadata
│       │   ├── ✅ capacitor.settings.gradle — 4 qator
│       │   ├── 📁 gradle/
│       │   │   └── 📁 wrapper/
│       │   │       ├── 📦 gradle-wrapper.jar — 43764 bayt metadata
│       │   │       └── ✅ gradle-wrapper.properties — 8 qator
│       │   ├── ✅ gradle.properties — 23 qator
│       │   ├── ✅ gradlew — 252 qator
│       │   ├── ✅ gradlew.bat — 95 qator
│       │   ├── ✅ settings.gradle — 5 qator
│       │   └── ✅ variables.gradle — 16 qator
│       ├── ✅ capacitor.config.ts — 11 qator
│       ├── 📦 dist — generated-build; ichki fayllar kengaytirilmagan
│       ├── ✅ index.html — 14 qator
│       ├── 📁 ios/
│       │   ├── ✅ .gitignore — 14 qator
│       │   ├── 📁 App/
│       │   │   ├── 📁 App/
│       │   │   │   ├── ✅ AppDelegate.swift — 45 qator
│       │   │   │   ├── 📁 Assets.xcassets/
│       │   │   │   │   ├── 📁 AppIcon.appiconset/
│       │   │   │   │   │   ├── 📦 AppIcon-512@2x.png — 110522 bayt metadata
│       │   │   │   │   │   └── ✅ Contents.json — 15 qator
│       │   │   │   │   ├── ✅ Contents.json — 6 qator
│       │   │   │   │   └── 📁 Splash.imageset/
│       │   │   │   │       ├── ✅ Contents.json — 23 qator
│       │   │   │   │       ├── 📦 splash-2732x2732-1.png — 41273 bayt metadata
│       │   │   │   │       ├── 📦 splash-2732x2732-2.png — 41273 bayt metadata
│       │   │   │   │       └── 📦 splash-2732x2732.png — 41273 bayt metadata
│       │   │   │   ├── 📁 Base.lproj/
│       │   │   │   │   ├── ✅ LaunchScreen.storyboard — 33 qator
│       │   │   │   │   └── ✅ Main.storyboard — 20 qator
│       │   │   │   ├── ✅ capacitor.config.json — 8 qator
│       │   │   │   ├── ✅ config.xml — 6 qator
│       │   │   │   ├── ✅ Info.plist — 71 qator
│       │   │   │   ├── 📁 public/
│       │   │   │   │   ├── 📁 assets/
│       │   │   │   │   │   ├── ✅ index-DyPAfRQY.css — 2 qator
│       │   │   │   │   │   └── ✅ index-ZUbIzHqg.js — 9 qator
│       │   │   │   │   ├── ✅ cordova_plugins.js — 1 qator
│       │   │   │   │   ├── ✅ cordova.js — 1 qator
│       │   │   │   │   └── ✅ index.html — 15 qator
│       │   │   │   └── ✅ SceneDelegate.swift — 25 qator
│       │   │   ├── 📁 App.xcodeproj/
│       │   │   │   ├── ✅ project.pbxproj — 381 qator
│       │   │   │   └── 📁 project.xcworkspace/
│       │   │   │       └── 📁 xcshareddata/
│       │   │   │           └── ✅ IDEWorkspaceChecks.plist — 9 qator
│       │   │   └── 📁 CapApp-SPM/
│       │   │       ├── ✅ .gitignore — 10 qator
│       │   │       ├── ✅ Package.swift — 26 qator
│       │   │       ├── ✅ README.md — 6 qator
│       │   │       └── 📁 Sources/
│       │   │           └── 📁 CapApp-SPM/
│       │   │               └── ✅ CapApp-SPM.swift — 2 qator
│       │   ├── 📁 capacitor-cordova-ios-plugins/
│       │   │   ├── 📦 CordovaPluginsResources.podspec — 379 bayt metadata
│       │   │   ├── 📁 resources/
│       │   │   │   └── 📦 .gitkeep — 1 bayt metadata
│       │   │   └── 📁 sources/
│       │   │       └── 📦 .gitkeep — 1 bayt metadata
│       │   └── ✅ debug.xcconfig — 2 qator
│       ├── 📦 node_modules — dependencies; ichki fayllar kengaytirilmagan
│       ├── ✅ package.json — 31 qator
│       ├── ✅ README.md — 14 qator
│       ├── 📁 scripts/
│       │   └── ✅ native-sync.mjs — 29 qator
│       ├── 📁 src/
│       │   ├── ✅ api.ts — 42 qator
│       │   ├── ✅ App.tsx — 109 qator
│       │   ├── ✅ main.tsx — 11 qator
│       │   └── ✅ styles.css — 67 qator
│       ├── ✅ tsconfig.json — 15 qator
│       └── ✅ vite.config.ts — 12 qator
├── 📦 artifacts — binary/generated media inventory; ichki fayllar kengaytirilmagan
├── 📁 brag-output/
│   ├── ✅ brag-plan.md — 55 qator
│   ├── 📦 brag.jpg — 180130 bayt metadata
│   ├── 📦 brag.mp4 — 4479767 bayt metadata
│   ├── ✅ share-copy.txt — 2 qator
│   └── 📁 work/
│       ├── ✅ audio.py — 269 qator
│       ├── ✅ extract-icons.mjs — 17 qator
│       ├── 📦 final_sheet.png — 565983 bayt metadata
│       ├── 📁 frames/
│       │   ├── 📦 f0000.jpg — 180130 bayt metadata
│       │   ├── 📦 f0001.jpg — 76669 bayt metadata
│       │   ├── 📦 f0002.jpg — 82542 bayt metadata
│       │   ├── 📦 f0003.jpg — 84903 bayt metadata
│       │   ├── 📦 f0004.jpg — 86482 bayt metadata
│       │   ├── 📦 f0005.jpg — 87528 bayt metadata
│       │   ├── 📦 f0006.jpg — 86878 bayt metadata
│       │   ├── 📦 f0007.jpg — 86087 bayt metadata
│       │   ├── 📦 f0008.jpg — 86095 bayt metadata
│       │   ├── 📦 f0009.jpg — 86646 bayt metadata
│       │   ├── 📦 f0010.jpg — 93286 bayt metadata
│       │   ├── 📦 f0011.jpg — 95479 bayt metadata
│       │   ├── 📦 f0012.jpg — 96728 bayt metadata
│       │   ├── 📦 f0013.jpg — 97286 bayt metadata
│       │   ├── 📦 f0014.jpg — 98156 bayt metadata
│       │   ├── 📦 f0015.jpg — 98883 bayt metadata
│       │   ├── 📦 f0016.jpg — 101024 bayt metadata
│       │   ├── 📦 f0017.jpg — 102898 bayt metadata
│       │   ├── 📦 f0018.jpg — 103402 bayt metadata
│       │   ├── 📦 f0019.jpg — 104010 bayt metadata
│       │   ├── 📦 f0020.jpg — 104117 bayt metadata
│       │   ├── 📦 f0021.jpg — 103805 bayt metadata
│       │   ├── 📦 f0022.jpg — 103762 bayt metadata
│       │   ├── 📦 f0023.jpg — 103782 bayt metadata
│       │   ├── 📦 f0024.jpg — 103778 bayt metadata
│       │   ├── 📦 f0025.jpg — 103749 bayt metadata
│       │   ├── 📦 f0026.jpg — 103808 bayt metadata
│       │   ├── 📦 f0027.jpg — 103881 bayt metadata
│       │   ├── 📦 f0028.jpg — 103827 bayt metadata
│       │   ├── 📦 f0029.jpg — 103854 bayt metadata
│       │   ├── 📦 f0030.jpg — 103947 bayt metadata
│       │   ├── 📦 f0031.jpg — 103837 bayt metadata
│       │   ├── 📦 f0032.jpg — 103685 bayt metadata
│       │   ├── 📦 f0033.jpg — 103706 bayt metadata
│       │   ├── 📦 f0034.jpg — 104038 bayt metadata
│       │   ├── 📦 f0035.jpg — 104297 bayt metadata
│       │   ├── 📦 f0036.jpg — 104068 bayt metadata
│       │   ├── 📦 f0037.jpg — 103906 bayt metadata
│       │   ├── 📦 f0038.jpg — 109504 bayt metadata
│       │   ├── 📦 f0039.jpg — 113159 bayt metadata
│       │   ├── 📦 f0040.jpg — 115406 bayt metadata
│       │   ├── 📦 f0041.jpg — 117470 bayt metadata
│       │   ├── 📦 f0042.jpg — 118854 bayt metadata
│       │   ├── 📦 f0043.jpg — 119482 bayt metadata
│       │   ├── 📦 f0044.jpg — 121812 bayt metadata
│       │   ├── 📦 f0045.jpg — 124985 bayt metadata
│       │   ├── 📦 f0046.jpg — 127411 bayt metadata
│       │   ├── 📦 f0047.jpg — 129767 bayt metadata
│       │   ├── 📦 f0048.jpg — 130063 bayt metadata
│       │   ├── 📦 f0049.jpg — 129014 bayt metadata
│       │   ├── 📦 f0050.jpg — 128824 bayt metadata
│       │   ├── 📦 f0051.jpg — 129009 bayt metadata
│       │   ├── 📦 f0052.jpg — 129270 bayt metadata
│       │   ├── 📦 f0053.jpg — 129800 bayt metadata
│       │   ├── 📦 f0054.jpg — 129555 bayt metadata
│       │   ├── 📦 f0055.jpg — 129645 bayt metadata
│       │   ├── 📦 f0056.jpg — 131304 bayt metadata
│       │   ├── 📦 f0057.jpg — 131982 bayt metadata
│       │   ├── 📦 f0058.jpg — 133074 bayt metadata
│       │   ├── 📦 f0059.jpg — 132860 bayt metadata
│       │   ├── 📦 f0060.jpg — 133181 bayt metadata
│       │   ├── 📦 f0061.jpg — 133629 bayt metadata
│       │   ├── 📦 f0062.jpg — 133465 bayt metadata
│       │   ├── 📦 f0063.jpg — 132402 bayt metadata
│       │   ├── 📦 f0064.jpg — 131843 bayt metadata
│       │   ├── 📦 f0065.jpg — 130777 bayt metadata
│       │   ├── 📦 f0066.jpg — 128668 bayt metadata
│       │   ├── 📦 f0067.jpg — 126707 bayt metadata
│       │   ├── 📦 f0068.jpg — 124907 bayt metadata
│       │   ├── 📦 f0069.jpg — 123442 bayt metadata
│       │   ├── 📦 f0070.jpg — 122114 bayt metadata
│       │   ├── 📦 f0071.jpg — 121447 bayt metadata
│       │   ├── 📦 f0072.jpg — 120757 bayt metadata
│       │   ├── 📦 f0073.jpg — 119940 bayt metadata
│       │   ├── 📦 f0074.jpg — 119510 bayt metadata
│       │   ├── 📦 f0075.jpg — 118816 bayt metadata
│       │   ├── 📦 f0076.jpg — 118383 bayt metadata
│       │   ├── 📦 f0077.jpg — 118131 bayt metadata
│       │   ├── 📦 f0078.jpg — 117835 bayt metadata
│       │   ├── 📦 f0079.jpg — 118031 bayt metadata
│       │   ├── 📦 f0080.jpg — 117943 bayt metadata
│       │   ├── 📦 f0081.jpg — 117655 bayt metadata
│       │   ├── 📦 f0082.jpg — 117554 bayt metadata
│       │   ├── 📦 f0083.jpg — 117517 bayt metadata
│       │   ├── 📦 f0084.jpg — 116623 bayt metadata
│       │   ├── 📦 f0085.jpg — 120237 bayt metadata
│       │   ├── 📦 f0086.jpg — 116865 bayt metadata
│       │   ├── 📦 f0087.jpg — 114133 bayt metadata
│       │   ├── 📦 f0088.jpg — 111142 bayt metadata
│       │   ├── 📦 f0089.jpg — 102402 bayt metadata
│       │   ├── 📦 f0090.jpg — 87787 bayt metadata
│       │   ├── 📦 f0091.jpg — 88068 bayt metadata
│       │   ├── 📦 f0092.jpg — 92953 bayt metadata
│       │   ├── 📦 f0093.jpg — 88869 bayt metadata
│       │   ├── 📦 f0094.jpg — 85868 bayt metadata
│       │   ├── 📦 f0095.jpg — 86114 bayt metadata
│       │   ├── 📦 f0096.jpg — 85863 bayt metadata
│       │   ├── 📦 f0097.jpg — 84713 bayt metadata
│       │   ├── 📦 f0098.jpg — 84857 bayt metadata
│       │   ├── 📦 f0099.jpg — 84467 bayt metadata
│       │   ├── 📦 f0100.jpg — 85488 bayt metadata
│       │   ├── 📦 f0101.jpg — 88857 bayt metadata
│       │   ├── 📦 f0102.jpg — 91915 bayt metadata
│       │   ├── 📦 f0103.jpg — 93352 bayt metadata
│       │   ├── 📦 f0104.jpg — 100381 bayt metadata
│       │   ├── 📦 f0105.jpg — 102028 bayt metadata
│       │   ├── 📦 f0106.jpg — 103818 bayt metadata
│       │   ├── 📦 f0107.jpg — 105328 bayt metadata
│       │   ├── 📦 f0108.jpg — 111983 bayt metadata
│       │   ├── 📦 f0109.jpg — 115213 bayt metadata
│       │   ├── 📦 f0110.jpg — 121607 bayt metadata
│       │   ├── 📦 f0111.jpg — 128207 bayt metadata
│       │   ├── 📦 f0112.jpg — 133260 bayt metadata
│       │   ├── 📦 f0113.jpg — 136954 bayt metadata
│       │   ├── 📦 f0114.jpg — 140380 bayt metadata
│       │   ├── 📦 f0115.jpg — 144245 bayt metadata
│       │   ├── 📦 f0116.jpg — 147581 bayt metadata
│       │   ├── 📦 f0117.jpg — 152684 bayt metadata
│       │   ├── 📦 f0118.jpg — 155483 bayt metadata
│       │   ├── 📦 f0119.jpg — 157724 bayt metadata
│       │   ├── 📦 f0120.jpg — 164676 bayt metadata
│       │   ├── 📦 f0121.jpg — 166373 bayt metadata
│       │   ├── 📦 f0122.jpg — 167581 bayt metadata
│       │   ├── 📦 f0123.jpg — 167889 bayt metadata
│       │   ├── 📦 f0124.jpg — 169599 bayt metadata
│       │   ├── 📦 f0125.jpg — 171707 bayt metadata
│       │   ├── 📦 f0126.jpg — 172292 bayt metadata
│       │   ├── 📦 f0127.jpg — 172965 bayt metadata
│       │   ├── 📦 f0128.jpg — 174533 bayt metadata
│       │   ├── 📦 f0129.jpg — 176468 bayt metadata
│       │   ├── 📦 f0130.jpg — 177493 bayt metadata
│       │   ├── 📦 f0131.jpg — 178231 bayt metadata
│       │   ├── 📦 f0132.jpg — 178828 bayt metadata
│       │   ├── 📦 f0133.jpg — 178809 bayt metadata
│       │   ├── 📦 f0134.jpg — 180298 bayt metadata
│       │   ├── 📦 f0135.jpg — 181430 bayt metadata
│       │   ├── 📦 f0136.jpg — 182358 bayt metadata
│       │   ├── 📦 f0137.jpg — 182966 bayt metadata
│       │   ├── 📦 f0138.jpg — 183374 bayt metadata
│       │   ├── 📦 f0139.jpg — 183566 bayt metadata
│       │   ├── 📦 f0140.jpg — 183099 bayt metadata
│       │   ├── 📦 f0141.jpg — 183288 bayt metadata
│       │   ├── 📦 f0142.jpg — 183701 bayt metadata
│       │   ├── 📦 f0143.jpg — 183940 bayt metadata
│       │   ├── 📦 f0144.jpg — 183842 bayt metadata
│       │   ├── 📦 f0145.jpg — 184332 bayt metadata
│       │   ├── 📦 f0146.jpg — 184295 bayt metadata
│       │   ├── 📦 f0147.jpg — 184958 bayt metadata
│       │   ├── 📦 f0148.jpg — 184864 bayt metadata
│       │   ├── 📦 f0149.jpg — 184641 bayt metadata
│       │   ├── 📦 f0150.jpg — 184696 bayt metadata
│       │   ├── 📦 f0151.jpg — 184463 bayt metadata
│       │   ├── 📦 f0152.jpg — 184164 bayt metadata
│       │   ├── 📦 f0153.jpg — 184060 bayt metadata
│       │   ├── 📦 f0154.jpg — 184756 bayt metadata
│       │   ├── 📦 f0155.jpg — 185001 bayt metadata
│       │   ├── 📦 f0156.jpg — 184491 bayt metadata
│       │   ├── 📦 f0157.jpg — 184648 bayt metadata
│       │   ├── 📦 f0158.jpg — 184455 bayt metadata
│       │   ├── 📦 f0159.jpg — 184311 bayt metadata
│       │   ├── 📦 f0160.jpg — 184445 bayt metadata
│       │   ├── 📦 f0161.jpg — 184359 bayt metadata
│       │   ├── 📦 f0162.jpg — 184435 bayt metadata
│       │   ├── 📦 f0163.jpg — 184525 bayt metadata
│       │   ├── 📦 f0164.jpg — 185304 bayt metadata
│       │   ├── 📦 f0165.jpg — 185594 bayt metadata
│       │   ├── 📦 f0166.jpg — 186364 bayt metadata
│       │   ├── 📦 f0167.jpg — 186660 bayt metadata
│       │   ├── 📦 f0168.jpg — 186359 bayt metadata
│       │   ├── 📦 f0169.jpg — 194811 bayt metadata
│       │   ├── 📦 f0170.jpg — 197189 bayt metadata
│       │   ├── 📦 f0171.jpg — 197600 bayt metadata
│       │   ├── 📦 f0172.jpg — 199103 bayt metadata
│       │   ├── 📦 f0173.jpg — 198631 bayt metadata
│       │   ├── 📦 f0174.jpg — 198559 bayt metadata
│       │   ├── 📦 f0175.jpg — 198453 bayt metadata
│       │   ├── 📦 f0176.jpg — 198448 bayt metadata
│       │   ├── 📦 f0177.jpg — 198818 bayt metadata
│       │   ├── 📦 f0178.jpg — 198435 bayt metadata
│       │   ├── 📦 f0179.jpg — 197989 bayt metadata
│       │   ├── 📦 f0180.jpg — 197623 bayt metadata
│       │   ├── 📦 f0181.jpg — 197409 bayt metadata
│       │   ├── 📦 f0182.jpg — 197595 bayt metadata
│       │   ├── 📦 f0183.jpg — 197145 bayt metadata
│       │   ├── 📦 f0184.jpg — 197496 bayt metadata
│       │   ├── 📦 f0185.jpg — 197514 bayt metadata
│       │   ├── 📦 f0186.jpg — 197231 bayt metadata
│       │   ├── 📦 f0187.jpg — 197118 bayt metadata
│       │   ├── 📦 f0188.jpg — 196671 bayt metadata
│       │   ├── 📦 f0189.jpg — 196361 bayt metadata
│       │   ├── 📦 f0190.jpg — 196369 bayt metadata
│       │   ├── 📦 f0191.jpg — 196337 bayt metadata
│       │   ├── 📦 f0192.jpg — 196477 bayt metadata
│       │   ├── 📦 f0193.jpg — 195878 bayt metadata
│       │   ├── 📦 f0194.jpg — 195715 bayt metadata
│       │   ├── 📦 f0195.jpg — 195570 bayt metadata
│       │   ├── 📦 f0196.jpg — 195646 bayt metadata
│       │   ├── 📦 f0197.jpg — 195784 bayt metadata
│       │   ├── 📦 f0198.jpg — 196040 bayt metadata
│       │   ├── 📦 f0199.jpg — 196349 bayt metadata
│       │   ├── 📦 f0200.jpg — 196349 bayt metadata
│       │   ├── 📦 f0201.jpg — 195925 bayt metadata
│       │   ├── 📦 f0202.jpg — 195841 bayt metadata
│       │   ├── 📦 f0203.jpg — 194473 bayt metadata
│       │   ├── 📦 f0204.jpg — 191456 bayt metadata
│       │   ├── 📦 f0205.jpg — 183375 bayt metadata
│       │   ├── 📦 f0206.jpg — 173042 bayt metadata
│       │   ├── 📦 f0207.jpg — 148510 bayt metadata
│       │   ├── 📦 f0208.jpg — 92551 bayt metadata
│       │   ├── 📦 f0209.jpg — 58308 bayt metadata
│       │   ├── 📦 f0210.jpg — 55919 bayt metadata
│       │   ├── 📦 f0211.jpg — 56980 bayt metadata
│       │   ├── 📦 f0212.jpg — 63484 bayt metadata
│       │   ├── 📦 f0213.jpg — 69160 bayt metadata
│       │   ├── 📦 f0214.jpg — 73677 bayt metadata
│       │   ├── 📦 f0215.jpg — 83650 bayt metadata
│       │   ├── 📦 f0216.jpg — 90240 bayt metadata
│       │   ├── 📦 f0217.jpg — 93265 bayt metadata
│       │   ├── 📦 f0218.jpg — 95796 bayt metadata
│       │   ├── 📦 f0219.jpg — 101497 bayt metadata
│       │   ├── 📦 f0220.jpg — 104060 bayt metadata
│       │   ├── 📦 f0221.jpg — 107605 bayt metadata
│       │   ├── 📦 f0222.jpg — 106218 bayt metadata
│       │   ├── 📦 f0223.jpg — 107827 bayt metadata
│       │   ├── 📦 f0224.jpg — 107448 bayt metadata
│       │   ├── 📦 f0225.jpg — 106961 bayt metadata
│       │   ├── 📦 f0226.jpg — 112855 bayt metadata
│       │   ├── 📦 f0227.jpg — 115020 bayt metadata
│       │   ├── 📦 f0228.jpg — 116354 bayt metadata
│       │   ├── 📦 f0229.jpg — 117126 bayt metadata
│       │   ├── 📦 f0230.jpg — 117659 bayt metadata
│       │   ├── 📦 f0231.jpg — 118065 bayt metadata
│       │   ├── 📦 f0232.jpg — 118531 bayt metadata
│       │   ├── 📦 f0233.jpg — 118965 bayt metadata
│       │   ├── 📦 f0234.jpg — 119469 bayt metadata
│       │   ├── 📦 f0235.jpg — 119649 bayt metadata
│       │   ├── 📦 f0236.jpg — 119828 bayt metadata
│       │   ├── 📦 f0237.jpg — 120072 bayt metadata
│       │   ├── 📦 f0238.jpg — 120484 bayt metadata
│       │   ├── 📦 f0239.jpg — 120829 bayt metadata
│       │   ├── 📦 f0240.jpg — 121097 bayt metadata
│       │   ├── 📦 f0241.jpg — 121517 bayt metadata
│       │   ├── 📦 f0242.jpg — 121987 bayt metadata
│       │   ├── 📦 f0243.jpg — 123579 bayt metadata
│       │   ├── 📦 f0244.jpg — 124383 bayt metadata
│       │   ├── 📦 f0245.jpg — 126539 bayt metadata
│       │   ├── 📦 f0246.jpg — 128215 bayt metadata
│       │   ├── 📦 f0247.jpg — 129360 bayt metadata
│       │   ├── 📦 f0248.jpg — 129923 bayt metadata
│       │   ├── 📦 f0249.jpg — 130709 bayt metadata
│       │   ├── 📦 f0250.jpg — 132617 bayt metadata
│       │   ├── 📦 f0251.jpg — 135139 bayt metadata
│       │   ├── 📦 f0252.jpg — 137535 bayt metadata
│       │   ├── 📦 f0253.jpg — 138728 bayt metadata
│       │   ├── 📦 f0254.jpg — 140069 bayt metadata
│       │   ├── 📦 f0255.jpg — 141071 bayt metadata
│       │   ├── 📦 f0256.jpg — 143860 bayt metadata
│       │   ├── 📦 f0257.jpg — 147643 bayt metadata
│       │   ├── 📦 f0258.jpg — 149086 bayt metadata
│       │   ├── 📦 f0259.jpg — 150760 bayt metadata
│       │   ├── 📦 f0260.jpg — 152290 bayt metadata
│       │   ├── 📦 f0261.jpg — 154139 bayt metadata
│       │   ├── 📦 f0262.jpg — 158830 bayt metadata
│       │   ├── 📦 f0263.jpg — 160362 bayt metadata
│       │   ├── 📦 f0264.jpg — 161508 bayt metadata
│       │   ├── 📦 f0265.jpg — 162648 bayt metadata
│       │   ├── 📦 f0266.jpg — 163204 bayt metadata
│       │   ├── 📦 f0267.jpg — 164131 bayt metadata
│       │   ├── 📦 f0268.jpg — 165036 bayt metadata
│       │   ├── 📦 f0269.jpg — 165598 bayt metadata
│       │   ├── 📦 f0270.jpg — 166159 bayt metadata
│       │   ├── 📦 f0271.jpg — 168273 bayt metadata
│       │   ├── 📦 f0272.jpg — 170784 bayt metadata
│       │   ├── 📦 f0273.jpg — 172043 bayt metadata
│       │   ├── 📦 f0274.jpg — 172708 bayt metadata
│       │   ├── 📦 f0275.jpg — 173100 bayt metadata
│       │   ├── 📦 f0276.jpg — 173607 bayt metadata
│       │   ├── 📦 f0277.jpg — 173935 bayt metadata
│       │   ├── 📦 f0278.jpg — 174098 bayt metadata
│       │   ├── 📦 f0279.jpg — 174414 bayt metadata
│       │   ├── 📦 f0280.jpg — 174739 bayt metadata
│       │   ├── 📦 f0281.jpg — 174824 bayt metadata
│       │   ├── 📦 f0282.jpg — 175083 bayt metadata
│       │   ├── 📦 f0283.jpg — 175144 bayt metadata
│       │   ├── 📦 f0284.jpg — 175448 bayt metadata
│       │   ├── 📦 f0285.jpg — 175593 bayt metadata
│       │   ├── 📦 f0286.jpg — 175693 bayt metadata
│       │   ├── 📦 f0287.jpg — 175808 bayt metadata
│       │   ├── 📦 f0288.jpg — 175877 bayt metadata
│       │   ├── 📦 f0289.jpg — 175994 bayt metadata
│       │   ├── 📦 f0290.jpg — 175868 bayt metadata
│       │   ├── 📦 f0291.jpg — 176045 bayt metadata
│       │   ├── 📦 f0292.jpg — 175899 bayt metadata
│       │   ├── 📦 f0293.jpg — 178669 bayt metadata
│       │   ├── 📦 f0294.jpg — 180681 bayt metadata
│       │   ├── 📦 f0295.jpg — 182204 bayt metadata
│       │   ├── 📦 f0296.jpg — 182566 bayt metadata
│       │   ├── 📦 f0297.jpg — 182975 bayt metadata
│       │   ├── 📦 f0298.jpg — 182978 bayt metadata
│       │   ├── 📦 f0299.jpg — 183199 bayt metadata
│       │   ├── 📦 f0300.jpg — 182986 bayt metadata
│       │   ├── 📦 f0301.jpg — 182951 bayt metadata
│       │   ├── 📦 f0302.jpg — 182821 bayt metadata
│       │   ├── 📦 f0303.jpg — 182902 bayt metadata
│       │   ├── 📦 f0304.jpg — 182902 bayt metadata
│       │   ├── 📦 f0305.jpg — 182855 bayt metadata
│       │   ├── 📦 f0306.jpg — 184351 bayt metadata
│       │   ├── 📦 f0307.jpg — 184193 bayt metadata
│       │   ├── 📦 f0308.jpg — 182763 bayt metadata
│       │   ├── 📦 f0309.jpg — 182657 bayt metadata
│       │   ├── 📦 f0310.jpg — 178080 bayt metadata
│       │   ├── 📦 f0311.jpg — 171310 bayt metadata
│       │   ├── 📦 f0312.jpg — 163028 bayt metadata
│       │   ├── 📦 f0313.jpg — 147153 bayt metadata
│       │   ├── 📦 f0314.jpg — 106516 bayt metadata
│       │   ├── 📦 f0315.jpg — 56516 bayt metadata
│       │   ├── 📦 f0316.jpg — 68353 bayt metadata
│       │   ├── 📦 f0317.jpg — 71624 bayt metadata
│       │   ├── 📦 f0318.jpg — 74152 bayt metadata
│       │   ├── 📦 f0319.jpg — 75488 bayt metadata
│       │   ├── 📦 f0320.jpg — 77511 bayt metadata
│       │   ├── 📦 f0321.jpg — 80347 bayt metadata
│       │   ├── 📦 f0322.jpg — 84734 bayt metadata
│       │   ├── 📦 f0323.jpg — 87470 bayt metadata
│       │   ├── 📦 f0324.jpg — 94428 bayt metadata
│       │   ├── 📦 f0325.jpg — 98674 bayt metadata
│       │   ├── 📦 f0326.jpg — 103739 bayt metadata
│       │   ├── 📦 f0327.jpg — 108857 bayt metadata
│       │   ├── 📦 f0328.jpg — 114966 bayt metadata
│       │   ├── 📦 f0329.jpg — 120805 bayt metadata
│       │   ├── 📦 f0330.jpg — 122623 bayt metadata
│       │   ├── 📦 f0331.jpg — 126606 bayt metadata
│       │   ├── 📦 f0332.jpg — 128968 bayt metadata
│       │   ├── 📦 f0333.jpg — 132854 bayt metadata
│       │   ├── 📦 f0334.jpg — 133493 bayt metadata
│       │   ├── 📦 f0335.jpg — 133937 bayt metadata
│       │   ├── 📦 f0336.jpg — 136296 bayt metadata
│       │   ├── 📦 f0337.jpg — 137162 bayt metadata
│       │   ├── 📦 f0338.jpg — 137023 bayt metadata
│       │   ├── 📦 f0339.jpg — 137068 bayt metadata
│       │   ├── 📦 f0340.jpg — 137589 bayt metadata
│       │   ├── 📦 f0341.jpg — 137368 bayt metadata
│       │   ├── 📦 f0342.jpg — 137626 bayt metadata
│       │   ├── 📦 f0343.jpg — 137423 bayt metadata
│       │   ├── 📦 f0344.jpg — 137300 bayt metadata
│       │   ├── 📦 f0345.jpg — 137268 bayt metadata
│       │   ├── 📦 f0346.jpg — 137424 bayt metadata
│       │   ├── 📦 f0347.jpg — 137374 bayt metadata
│       │   ├── 📦 f0348.jpg — 137582 bayt metadata
│       │   ├── 📦 f0349.jpg — 137285 bayt metadata
│       │   ├── 📦 f0350.jpg — 137325 bayt metadata
│       │   ├── 📦 f0351.jpg — 137323 bayt metadata
│       │   ├── 📦 f0352.jpg — 137392 bayt metadata
│       │   ├── 📦 f0353.jpg — 137813 bayt metadata
│       │   ├── 📦 f0354.jpg — 138470 bayt metadata
│       │   ├── 📦 f0355.jpg — 139590 bayt metadata
│       │   ├── 📦 f0356.jpg — 138891 bayt metadata
│       │   ├── 📦 f0357.jpg — 139936 bayt metadata
│       │   ├── 📦 f0358.jpg — 140046 bayt metadata
│       │   ├── 📦 f0359.jpg — 139054 bayt metadata
│       │   ├── 📦 f0360.jpg — 137906 bayt metadata
│       │   ├── 📦 f0361.jpg — 137833 bayt metadata
│       │   ├── 📦 f0362.jpg — 139094 bayt metadata
│       │   ├── 📦 f0363.jpg — 139626 bayt metadata
│       │   ├── 📦 f0364.jpg — 140012 bayt metadata
│       │   ├── 📦 f0365.jpg — 140059 bayt metadata
│       │   ├── 📦 f0366.jpg — 142459 bayt metadata
│       │   ├── 📦 f0367.jpg — 144326 bayt metadata
│       │   ├── 📦 f0368.jpg — 144678 bayt metadata
│       │   ├── 📦 f0369.jpg — 145564 bayt metadata
│       │   ├── 📦 f0370.jpg — 148533 bayt metadata
│       │   ├── 📦 f0371.jpg — 150219 bayt metadata
│       │   ├── 📦 f0372.jpg — 150827 bayt metadata
│       │   ├── 📦 f0373.jpg — 151545 bayt metadata
│       │   ├── 📦 f0374.jpg — 154062 bayt metadata
│       │   ├── 📦 f0375.jpg — 155790 bayt metadata
│       │   ├── 📦 f0376.jpg — 156061 bayt metadata
│       │   ├── 📦 f0377.jpg — 156768 bayt metadata
│       │   ├── 📦 f0378.jpg — 160643 bayt metadata
│       │   ├── 📦 f0379.jpg — 161558 bayt metadata
│       │   ├── 📦 f0380.jpg — 160861 bayt metadata
│       │   ├── 📦 f0381.jpg — 161549 bayt metadata
│       │   ├── 📦 f0382.jpg — 165529 bayt metadata
│       │   ├── 📦 f0383.jpg — 166713 bayt metadata
│       │   ├── 📦 f0384.jpg — 166299 bayt metadata
│       │   ├── 📦 f0385.jpg — 167832 bayt metadata
│       │   ├── 📦 f0386.jpg — 168106 bayt metadata
│       │   ├── 📦 f0387.jpg — 168146 bayt metadata
│       │   ├── 📦 f0388.jpg — 168117 bayt metadata
│       │   ├── 📦 f0389.jpg — 168014 bayt metadata
│       │   ├── 📦 f0390.jpg — 168137 bayt metadata
│       │   ├── 📦 f0391.jpg — 168271 bayt metadata
│       │   ├── 📦 f0392.jpg — 168063 bayt metadata
│       │   ├── 📦 f0393.jpg — 167869 bayt metadata
│       │   ├── 📦 f0394.jpg — 167966 bayt metadata
│       │   ├── 📦 f0395.jpg — 168155 bayt metadata
│       │   ├── 📦 f0396.jpg — 168176 bayt metadata
│       │   ├── 📦 f0397.jpg — 168183 bayt metadata
│       │   ├── 📦 f0398.jpg — 168152 bayt metadata
│       │   ├── 📦 f0399.jpg — 168192 bayt metadata
│       │   ├── 📦 f0400.jpg — 168094 bayt metadata
│       │   ├── 📦 f0401.jpg — 168179 bayt metadata
│       │   ├── 📦 f0402.jpg — 168141 bayt metadata
│       │   ├── 📦 f0403.jpg — 168073 bayt metadata
│       │   ├── 📦 f0404.jpg — 168137 bayt metadata
│       │   ├── 📦 f0405.jpg — 168134 bayt metadata
│       │   ├── 📦 f0406.jpg — 168167 bayt metadata
│       │   ├── 📦 f0407.jpg — 168090 bayt metadata
│       │   ├── 📦 f0408.jpg — 168002 bayt metadata
│       │   ├── 📦 f0409.jpg — 168094 bayt metadata
│       │   ├── 📦 f0410.jpg — 168160 bayt metadata
│       │   ├── 📦 f0411.jpg — 168060 bayt metadata
│       │   ├── 📦 f0412.jpg — 168219 bayt metadata
│       │   ├── 📦 f0413.jpg — 168247 bayt metadata
│       │   ├── 📦 f0414.jpg — 168168 bayt metadata
│       │   ├── 📦 f0415.jpg — 168206 bayt metadata
│       │   ├── 📦 f0416.jpg — 168053 bayt metadata
│       │   ├── 📦 f0417.jpg — 168118 bayt metadata
│       │   ├── 📦 f0418.jpg — 168058 bayt metadata
│       │   ├── 📦 f0419.jpg — 167878 bayt metadata
│       │   ├── 📦 f0420.jpg — 168091 bayt metadata
│       │   ├── 📦 f0421.jpg — 168026 bayt metadata
│       │   ├── 📦 f0422.jpg — 168048 bayt metadata
│       │   ├── 📦 f0423.jpg — 168048 bayt metadata
│       │   ├── 📦 f0424.jpg — 168121 bayt metadata
│       │   ├── 📦 f0425.jpg — 168026 bayt metadata
│       │   ├── 📦 f0426.jpg — 167818 bayt metadata
│       │   ├── 📦 f0427.jpg — 167763 bayt metadata
│       │   ├── 📦 f0428.jpg — 167420 bayt metadata
│       │   ├── 📦 f0429.jpg — 167388 bayt metadata
│       │   ├── 📦 f0430.jpg — 165805 bayt metadata
│       │   ├── 📦 f0431.jpg — 163751 bayt metadata
│       │   ├── 📦 f0432.jpg — 153185 bayt metadata
│       │   ├── 📦 f0433.jpg — 141422 bayt metadata
│       │   ├── 📦 f0434.jpg — 112913 bayt metadata
│       │   ├── 📦 f0435.jpg — 56363 bayt metadata
│       │   ├── 📦 f0436.jpg — 57366 bayt metadata
│       │   ├── 📦 f0437.jpg — 63294 bayt metadata
│       │   ├── 📦 f0438.jpg — 68587 bayt metadata
│       │   ├── 📦 f0439.jpg — 72266 bayt metadata
│       │   ├── 📦 f0440.jpg — 75071 bayt metadata
│       │   ├── 📦 f0441.jpg — 77941 bayt metadata
│       │   ├── 📦 f0442.jpg — 80076 bayt metadata
│       │   ├── 📦 f0443.jpg — 87252 bayt metadata
│       │   ├── 📦 f0444.jpg — 93185 bayt metadata
│       │   ├── 📦 f0445.jpg — 101944 bayt metadata
│       │   ├── 📦 f0446.jpg — 108505 bayt metadata
│       │   ├── 📦 f0447.jpg — 115021 bayt metadata
│       │   ├── 📦 f0448.jpg — 116832 bayt metadata
│       │   ├── 📦 f0449.jpg — 117758 bayt metadata
│       │   ├── 📦 f0450.jpg — 119081 bayt metadata
│       │   ├── 📦 f0451.jpg — 122737 bayt metadata
│       │   ├── 📦 f0452.jpg — 125495 bayt metadata
│       │   ├── 📦 f0453.jpg — 125462 bayt metadata
│       │   ├── 📦 f0454.jpg — 130677 bayt metadata
│       │   ├── 📦 f0455.jpg — 133393 bayt metadata
│       │   ├── 📦 f0456.jpg — 135131 bayt metadata
│       │   ├── 📦 f0457.jpg — 136054 bayt metadata
│       │   ├── 📦 f0458.jpg — 136408 bayt metadata
│       │   ├── 📦 f0459.jpg — 137463 bayt metadata
│       │   ├── 📦 f0460.jpg — 136773 bayt metadata
│       │   ├── 📦 f0461.jpg — 138902 bayt metadata
│       │   ├── 📦 f0462.jpg — 141235 bayt metadata
│       │   ├── 📦 f0463.jpg — 141990 bayt metadata
│       │   ├── 📦 f0464.jpg — 143178 bayt metadata
│       │   ├── 📦 f0465.jpg — 144410 bayt metadata
│       │   ├── 📦 f0466.jpg — 152172 bayt metadata
│       │   ├── 📦 f0467.jpg — 155299 bayt metadata
│       │   ├── 📦 f0468.jpg — 156597 bayt metadata
│       │   ├── 📦 f0469.jpg — 157838 bayt metadata
│       │   ├── 📦 f0470.jpg — 160713 bayt metadata
│       │   ├── 📦 f0471.jpg — 162064 bayt metadata
│       │   ├── 📦 f0472.jpg — 163307 bayt metadata
│       │   ├── 📦 f0473.jpg — 164002 bayt metadata
│       │   ├── 📦 f0474.jpg — 164379 bayt metadata
│       │   ├── 📦 f0475.jpg — 163171 bayt metadata
│       │   ├── 📦 f0476.jpg — 163143 bayt metadata
│       │   ├── 📦 f0477.jpg — 163791 bayt metadata
│       │   ├── 📦 f0478.jpg — 163760 bayt metadata
│       │   ├── 📦 f0479.jpg — 163762 bayt metadata
│       │   ├── 📦 f0480.jpg — 163656 bayt metadata
│       │   ├── 📦 f0481.jpg — 163198 bayt metadata
│       │   ├── 📦 f0482.jpg — 163883 bayt metadata
│       │   ├── 📦 f0483.jpg — 163859 bayt metadata
│       │   ├── 📦 f0484.jpg — 164099 bayt metadata
│       │   ├── 📦 f0485.jpg — 164653 bayt metadata
│       │   ├── 📦 f0486.jpg — 165002 bayt metadata
│       │   ├── 📦 f0487.jpg — 164804 bayt metadata
│       │   ├── 📦 f0488.jpg — 164405 bayt metadata
│       │   ├── 📦 f0489.jpg — 164706 bayt metadata
│       │   ├── 📦 f0490.jpg — 164819 bayt metadata
│       │   ├── 📦 f0491.jpg — 164905 bayt metadata
│       │   ├── 📦 f0492.jpg — 164875 bayt metadata
│       │   ├── 📦 f0493.jpg — 165195 bayt metadata
│       │   ├── 📦 f0494.jpg — 165356 bayt metadata
│       │   ├── 📦 f0495.jpg — 165140 bayt metadata
│       │   ├── 📦 f0496.jpg — 164965 bayt metadata
│       │   ├── 📦 f0497.jpg — 164979 bayt metadata
│       │   ├── 📦 f0498.jpg — 164816 bayt metadata
│       │   ├── 📦 f0499.jpg — 164538 bayt metadata
│       │   ├── 📦 f0500.jpg — 164521 bayt metadata
│       │   ├── 📦 f0501.jpg — 164651 bayt metadata
│       │   ├── 📦 f0502.jpg — 164446 bayt metadata
│       │   ├── 📦 f0503.jpg — 165047 bayt metadata
│       │   ├── 📦 f0504.jpg — 165029 bayt metadata
│       │   ├── 📦 f0505.jpg — 164898 bayt metadata
│       │   ├── 📦 f0506.jpg — 164329 bayt metadata
│       │   ├── 📦 f0507.jpg — 164467 bayt metadata
│       │   ├── 📦 f0508.jpg — 164239 bayt metadata
│       │   ├── 📦 f0509.jpg — 163550 bayt metadata
│       │   ├── 📦 f0510.jpg — 163671 bayt metadata
│       │   ├── 📦 f0511.jpg — 163633 bayt metadata
│       │   ├── 📦 f0512.jpg — 163384 bayt metadata
│       │   ├── 📦 f0513.jpg — 163655 bayt metadata
│       │   ├── 📦 f0514.jpg — 162971 bayt metadata
│       │   ├── 📦 f0515.jpg — 162662 bayt metadata
│       │   ├── 📦 f0516.jpg — 162128 bayt metadata
│       │   ├── 📦 f0517.jpg — 163334 bayt metadata
│       │   ├── 📦 f0518.jpg — 162750 bayt metadata
│       │   ├── 📦 f0519.jpg — 161664 bayt metadata
│       │   ├── 📦 f0520.jpg — 159712 bayt metadata
│       │   ├── 📦 f0521.jpg — 158403 bayt metadata
│       │   ├── 📦 f0522.jpg — 149821 bayt metadata
│       │   ├── 📦 f0523.jpg — 139475 bayt metadata
│       │   ├── 📦 f0524.jpg — 110640 bayt metadata
│       │   ├── 📦 f0525.jpg — 59142 bayt metadata
│       │   ├── 📦 f0526.jpg — 65808 bayt metadata
│       │   ├── 📦 f0527.jpg — 68959 bayt metadata
│       │   ├── 📦 f0528.jpg — 70689 bayt metadata
│       │   ├── 📦 f0529.jpg — 72075 bayt metadata
│       │   ├── 📦 f0530.jpg — 73049 bayt metadata
│       │   ├── 📦 f0531.jpg — 74207 bayt metadata
│       │   ├── 📦 f0532.jpg — 74746 bayt metadata
│       │   ├── 📦 f0533.jpg — 75526 bayt metadata
│       │   ├── 📦 f0534.jpg — 75838 bayt metadata
│       │   ├── 📦 f0535.jpg — 77518 bayt metadata
│       │   ├── 📦 f0536.jpg — 79903 bayt metadata
│       │   ├── 📦 f0537.jpg — 81535 bayt metadata
│       │   ├── 📦 f0538.jpg — 81585 bayt metadata
│       │   ├── 📦 f0539.jpg — 81950 bayt metadata
│       │   ├── 📦 f0540.jpg — 82190 bayt metadata
│       │   ├── 📦 f0541.jpg — 82264 bayt metadata
│       │   ├── 📦 f0542.jpg — 84285 bayt metadata
│       │   ├── 📦 f0543.jpg — 86230 bayt metadata
│       │   ├── 📦 f0544.jpg — 86609 bayt metadata
│       │   ├── 📦 f0545.jpg — 87120 bayt metadata
│       │   ├── 📦 f0546.jpg — 91504 bayt metadata
│       │   ├── 📦 f0547.jpg — 92121 bayt metadata
│       │   ├── 📦 f0548.jpg — 93505 bayt metadata
│       │   ├── 📦 f0549.jpg — 95165 bayt metadata
│       │   ├── 📦 f0550.jpg — 96862 bayt metadata
│       │   ├── 📦 f0551.jpg — 97766 bayt metadata
│       │   ├── 📦 f0552.jpg — 98468 bayt metadata
│       │   ├── 📦 f0553.jpg — 99051 bayt metadata
│       │   ├── 📦 f0554.jpg — 105300 bayt metadata
│       │   ├── 📦 f0555.jpg — 109406 bayt metadata
│       │   ├── 📦 f0556.jpg — 111968 bayt metadata
│       │   ├── 📦 f0557.jpg — 114125 bayt metadata
│       │   ├── 📦 f0558.jpg — 114740 bayt metadata
│       │   ├── 📦 f0559.jpg — 115437 bayt metadata
│       │   ├── 📦 f0560.jpg — 115743 bayt metadata
│       │   ├── 📦 f0561.jpg — 115969 bayt metadata
│       │   ├── 📦 f0562.jpg — 115915 bayt metadata
│       │   ├── 📦 f0563.jpg — 116809 bayt metadata
│       │   ├── 📦 f0564.jpg — 117758 bayt metadata
│       │   ├── 📦 f0565.jpg — 117924 bayt metadata
│       │   ├── 📦 f0566.jpg — 118372 bayt metadata
│       │   ├── 📦 f0567.jpg — 118116 bayt metadata
│       │   ├── 📦 f0568.jpg — 118550 bayt metadata
│       │   ├── 📦 f0569.jpg — 119034 bayt metadata
│       │   ├── 📦 f0570.jpg — 119200 bayt metadata
│       │   ├── 📦 f0571.jpg — 119896 bayt metadata
│       │   ├── 📦 f0572.jpg — 120330 bayt metadata
│       │   ├── 📦 f0573.jpg — 120633 bayt metadata
│       │   ├── 📦 f0574.jpg — 120540 bayt metadata
│       │   ├── 📦 f0575.jpg — 120667 bayt metadata
│       │   ├── 📦 f0576.jpg — 120858 bayt metadata
│       │   ├── 📦 f0577.jpg — 120386 bayt metadata
│       │   ├── 📦 f0578.jpg — 120621 bayt metadata
│       │   ├── 📦 f0579.jpg — 120625 bayt metadata
│       │   ├── 📦 f0580.jpg — 120930 bayt metadata
│       │   ├── 📦 f0581.jpg — 121124 bayt metadata
│       │   ├── 📦 f0582.jpg — 121571 bayt metadata
│       │   ├── 📦 f0583.jpg — 121762 bayt metadata
│       │   ├── 📦 f0584.jpg — 121940 bayt metadata
│       │   ├── 📦 f0585.jpg — 122669 bayt metadata
│       │   ├── 📦 f0586.jpg — 123123 bayt metadata
│       │   ├── 📦 f0587.jpg — 123327 bayt metadata
│       │   ├── 📦 f0588.jpg — 123774 bayt metadata
│       │   ├── 📦 f0589.jpg — 124617 bayt metadata
│       │   ├── 📦 f0590.jpg — 124780 bayt metadata
│       │   ├── 📦 f0591.jpg — 124917 bayt metadata
│       │   ├── 📦 f0592.jpg — 125388 bayt metadata
│       │   ├── 📦 f0593.jpg — 125495 bayt metadata
│       │   ├── 📦 f0594.jpg — 126052 bayt metadata
│       │   ├── 📦 f0595.jpg — 125789 bayt metadata
│       │   ├── 📦 f0596.jpg — 125474 bayt metadata
│       │   ├── 📦 f0597.jpg — 125421 bayt metadata
│       │   ├── 📦 f0598.jpg — 125488 bayt metadata
│       │   ├── 📦 f0599.jpg — 125454 bayt metadata
│       │   ├── 📦 f0600.jpg — 124587 bayt metadata
│       │   ├── 📦 f0601.jpg — 124506 bayt metadata
│       │   ├── 📦 f0602.jpg — 123918 bayt metadata
│       │   ├── 📦 f0603.jpg — 123376 bayt metadata
│       │   ├── 📦 f0604.jpg — 122517 bayt metadata
│       │   ├── 📦 f0605.jpg — 122138 bayt metadata
│       │   ├── 📦 f0606.jpg — 121925 bayt metadata
│       │   ├── 📦 f0607.jpg — 121865 bayt metadata
│       │   ├── 📦 f0608.jpg — 121597 bayt metadata
│       │   ├── 📦 f0609.jpg — 121430 bayt metadata
│       │   ├── 📦 f0610.jpg — 121399 bayt metadata
│       │   ├── 📦 f0611.jpg — 120823 bayt metadata
│       │   ├── 📦 f0612.jpg — 120883 bayt metadata
│       │   ├── 📦 f0613.jpg — 120644 bayt metadata
│       │   ├── 📦 f0614.jpg — 120592 bayt metadata
│       │   ├── 📦 f0615.jpg — 120588 bayt metadata
│       │   ├── 📦 f0616.jpg — 120387 bayt metadata
│       │   ├── 📦 f0617.jpg — 120479 bayt metadata
│       │   ├── 📦 f0618.jpg — 120582 bayt metadata
│       │   ├── 📦 f0619.jpg — 120800 bayt metadata
│       │   ├── 📦 f0620.jpg — 120655 bayt metadata
│       │   ├── 📦 f0621.jpg — 120517 bayt metadata
│       │   ├── 📦 f0622.jpg — 120756 bayt metadata
│       │   ├── 📦 f0623.jpg — 120800 bayt metadata
│       │   ├── 📦 f0624.jpg — 120629 bayt metadata
│       │   ├── 📦 f0625.jpg — 120606 bayt metadata
│       │   ├── 📦 f0626.jpg — 120796 bayt metadata
│       │   ├── 📦 f0627.jpg — 120671 bayt metadata
│       │   ├── 📦 f0628.jpg — 120637 bayt metadata
│       │   └── 📦 f0629.jpg — 120241 bayt metadata
│       ├── ✅ icons.json — 17 qator
│       ├── 📦 node_modules — dependencies; ichki fayllar kengaytirilmagan
│       ├── 📦 package-lock.json — 538 qator
│       ├── ✅ package.json — 17 qator
│       ├── ✅ render.mjs — 45 qator
│       ├── 📦 sheet_1.png — 834441 bayt metadata
│       ├── 📦 sheet_2.png — 775886 bayt metadata
│       ├── 📦 sheet_3.png — 718884 bayt metadata
│       ├── 📦 soundtrack.wav — 3704444 bayt metadata
│       ├── 📦 spec.png — 1178121 bayt metadata
│       ├── 📁 stills/
│       │   ├── 📦 list.txt — 49 qator
│       │   ├── 📦 list2.txt — 19 qator
│       │   ├── 📦 t0.50.png — 308917 bayt metadata
│       │   ├── 📦 t1.30.png — 338347 bayt metadata
│       │   ├── 📦 t10.40.png — 353283 bayt metadata
│       │   ├── 📦 t10.60.png — 272042 bayt metadata
│       │   ├── 📦 t11.50.png — 328955 bayt metadata
│       │   ├── 📦 t11.70.png — 329257 bayt metadata
│       │   ├── 📦 t12.40.png — 349829 bayt metadata
│       │   ├── 📦 t12.90.png — 374452 bayt metadata
│       │   ├── 📦 t13.50.png — 369727 bayt metadata
│       │   ├── 📦 t14.35.png — 382428 bayt metadata
│       │   ├── 📦 t14.40.png — 388656 bayt metadata
│       │   ├── 📦 t15.10.png — 314523 bayt metadata
│       │   ├── 📦 t16.40.png — 347449 bayt metadata
│       │   ├── 📦 t17.35.png — 360552 bayt metadata
│       │   ├── 📦 t17.40.png — 365439 bayt metadata
│       │   ├── 📦 t18.00.png — 309880 bayt metadata
│       │   ├── 📦 t19.00.png — 349795 bayt metadata
│       │   ├── 📦 t2.00.png — 434535 bayt metadata
│       │   ├── 📦 t2.60.png — 374275 bayt metadata
│       │   ├── 📦 t20.50.png — 347073 bayt metadata
│       │   ├── 📦 t3.10.png — 364800 bayt metadata
│       │   ├── 📦 t3.40.png — 294643 bayt metadata
│       │   ├── 📦 t3.70.png — 379453 bayt metadata
│       │   ├── 📦 t4.60.png — 379830 bayt metadata
│       │   ├── 📦 t5.80.png — 401120 bayt metadata
│       │   ├── 📦 t6.50.png — 389427 bayt metadata
│       │   ├── 📦 t6.80.png — 405906 bayt metadata
│       │   ├── 📦 t6.90.png — 411821 bayt metadata
│       │   ├── 📦 t7.60.png — 245010 bayt metadata
│       │   ├── 📦 t8.60.png — 275259 bayt metadata
│       │   └── 📦 t9.95.png — 303486 bayt metadata
│       ├── 📦 video.built.html — 562 qator
│       ├── ✅ video.html — 546 qator
│       └── 📦 wave.png — 15399 bayt metadata
├── 📁 data/
│   └── 📁 minna-no-nihongo/
│       ├── ✅ lesson-01.csv — 48 qator
│       ├── ✅ lesson-01.json — 1111 qator
│       ├── ✅ lesson-02.csv — 49 qator
│       ├── ✅ lesson-02.json — 1094 qator
│       ├── ✅ lesson-03.csv — 47 qator
│       ├── ✅ lesson-03.json — 1048 qator
│       ├── ✅ lesson-04.csv — 62 qator
│       ├── ✅ lesson-04.json — 2646 qator
│       ├── ✅ lesson-05.csv — 61 qator
│       ├── ✅ lesson-05.json — 2763 qator
│       ├── ✅ lesson-06.csv — 57 qator
│       ├── ✅ lesson-06.json — 2359 qator
│       ├── ✅ lesson-07.csv — 50 qator
│       ├── ✅ lesson-07.json — 1894 qator
│       ├── ✅ lesson-08.csv — 65 qator
│       ├── ✅ lesson-08.json — 2675 qator
│       ├── ✅ lesson-09.csv — 56 qator
│       ├── ✅ lesson-09.json — 2240 qator
│       ├── ✅ lesson-10.csv — 50 qator
│       ├── ✅ lesson-10.json — 2062 qator
│       ├── ✅ lesson-11.csv — 63 qator
│       ├── ✅ lesson-11.json — 2433 qator
│       ├── ✅ lesson-12.csv — 52 qator
│       ├── ✅ lesson-12.json — 2049 qator
│       ├── ✅ lesson-13.csv — 42 qator
│       ├── ✅ lesson-13.json — 1745 qator
│       ├── ✅ lesson-14.csv — 43 qator
│       ├── ✅ lesson-14.json — 1776 qator
│       ├── ✅ lesson-15.csv — 31 qator
│       ├── ✅ lesson-15.json — 1428 qator
│       ├── ✅ lesson-16.csv — 55 qator
│       └── ✅ lesson-16.json — 2240 qator
├── ✅ docker-compose.yml — 22 qator
├── 📁 docs/
│   ├── ✅ EDUJP_BACKEND_AUDIT_2026_10_07.md — 408 qator
│   ├── ✅ EDUJP_CLIENTS_AUDIT_2026_10_07.md — 626 qator
│   ├── ✅ EDUJP_DATABASE_AUDIT_2026_10_07.md — 575 qator
│   ├── ✅ EDUJP_FILE_TREE_2026_10_07.md — 4 qator
│   ├── ✅ EDUJP_INVENTORY_2026_10_07.json — 8623 qator
│   ├── ✅ EDUJP_MISC_INVENTORY_2026_10_07.json — 1175 qator
│   ├── ✅ EDUJP_STRUCTURE_2026_10_07.md — 264 qator
│   └── ✅ windows-setup.md — 115 qator
├── ✅ EXPO_GOOGLE_KIRISH_TAHLILI_2026_10_04.md — 102 qator
├── ✅ EXPO_MOBILE_UI_TAHLILI_2026_10_06.md — 169 qator
├── ✅ GOOGLE_KIRISH_TUZATISHLAR_CHECKLIST.md — 58 qator
├── 📁 infra/
│   └── 📁 vps/
│       ├── ✅ backup-vocabjp.sh — 15 qator
│       ├── ✅ fail2ban-sshd.local — 7 qator
│       ├── ✅ import-lessons.cjs — 172 qator
│       ├── ✅ lesson-import-plan.cjs — 151 qator
│       ├── ✅ migrate-book.cjs — 117 qator
│       ├── ✅ nginx-domain.conf — 103 qator
│       ├── ✅ nginx-http.conf — 31 qator
│       ├── ✅ nginx-ip-https.conf — 48 qator
│       ├── ✅ README.md — 65 qator
│       ├── ✅ rotate-default-admin.cjs — 45 qator
│       ├── ✅ update-words.cjs — 112 qator
│       ├── ✅ verify-bots.cjs — 48 qator
│       ├── ✅ vocabjp-backend.service — 25 qator
│       ├── ✅ vocabjp-backup.service — 8 qator
│       ├── ✅ vocabjp-backup.timer — 11 qator
│       └── ✅ vocabjp-frontend.service — 26 qator
├── 📦 jprq.exe — 5916160 bayt metadata
├── ✅ loadtest.yml — 26 qator
├── ✅ LOYIHA_TAHLILI_2026_10_04.md — 1096 qator
├── ✅ mevalar_yapon_sozlari.csv — 20 qator
├── ✅ MOBILE_APP_PLAN.md — 33 qator
├── 📦 ngrok.exe — 31770400 bayt metadata
├── 📦 node_modules — dependencies; ichki fayllar kengaytirilmagan
├── ✅ OYINLAR_MUTANOSIBLIK_TAHLILI_2026_10_02.md — 101 qator
├── ✅ OYINLAR_VA_BACKEND_TAHLILI.md — 697 qator
├── ✅ package.json — 33 qator
├── 📁 packages/
│   └── 📁 shared/
│       ├── ✅ package.json — 11 qator
│       └── 📁 src/
│           ├── ✅ index.ts — 7 qator
│           └── 📁 types/
│               ├── ✅ auth.ts — 33 qator
│               ├── ✅ game.ts — 60 qator
│               ├── ✅ user.ts — 66 qator
│               └── ✅ vocabulary.ts — 107 qator
├── 📦 platform-tools — platform-tools; ichki fayllar kengaytirilmagan
├── 📦 platform-tools.zip — 8092164 bayt metadata
├── 📦 pnpm-lock.yaml — 14574 qator
├── ✅ pnpm-workspace.yaml — 16 qator
├── ✅ QUIZLET_BILAN_TAQQOSLASH_VA_YODLASH_TAKLIFLARI.md — 737 qator
├── ✅ README.md — 70 qator
├── ✅ SAHIFALAR_TAHLILI_2026_10_05.md — 328 qator
├── 📁 scripts/
│   ├── ✅ allow-expo-lan-origin.cjs — 41 qator
│   ├── ✅ check-profile-gifs.cjs — 53 qator
│   ├── ✅ check-profile-images.cjs — 64 qator
│   ├── ✅ create-play-review-account.cjs — 78 qator
│   ├── ✅ deploy-icons-web.cjs — 170 qator
│   ├── ✅ deploy-kosmik-lock.cjs — 49 qator
│   ├── ✅ deploy-mixed-games.cjs — 84 qator
│   ├── ✅ deploy-mixed-scoring-web.cjs — 66 qator
│   ├── ✅ deploy-palette.cjs — 72 qator
│   ├── ✅ deploy-play-policy-pages.cjs — 120 qator
│   ├── ✅ deploy-privacy-consent-web.cjs — 80 qator
│   ├── ✅ deploy-profile-gifs.cjs — 44 qator
│   ├── ✅ deploy-profile-images.cjs — 52 qator
│   ├── ✅ deploy.js — 44 qator
│   ├── ✅ fix-profile-media-headers.cjs — 22 qator
│   ├── ✅ install-play-billing-key.cjs — 99 qator
│   ├── 📁 lessons/
│   │   ├── ✅ build-bundle.cjs — 37 qator
│   │   ├── ✅ build-lesson.cjs — 23 qator
│   │   ├── ✅ preview-plan.cjs — 57 qator
│   │   ├── ✅ remote-import.cjs — 71 qator
│   │   ├── ✅ remote-update.cjs — 62 qator
│   │   ├── 📁 source/
│   │   │   ├── ✅ helpers.cjs — 60 qator
│   │   │   ├── ✅ lesson-11.cjs — 715 qator
│   │   │   ├── ✅ lesson-12.cjs — 642 qator
│   │   │   ├── ✅ lesson-13.cjs — 534 qator
│   │   │   ├── ✅ lesson-14.cjs — 555 qator
│   │   │   ├── ✅ lesson-15.cjs — 403 qator
│   │   │   └── ✅ lesson-16.cjs — 719 qator
│   │   └── ✅ validate-lesson.cjs — 101 qator
│   ├── 📁 lib/
│   │   ├── ✅ matcha-palette.cjs — 55 qator
│   │   ├── ✅ premium-palette.cjs — 19 qator
│   │   └── ✅ ssh.js — 98 qator
│   ├── ✅ remote.js — 44 qator
│   ├── ✅ vocab-json-to-csv.js — 80 qator
│   └── 📁 windows/
│       ├── ✅ local-db.ps1 — 46 qator
│       ├── ✅ setup-android-tools.ps1 — 21 qator
│       └── ✅ setup-dev.ps1 — 83 qator
├── ✅ tsconfig.json — 5 qator
├── 📦 uploads — binary/generated media inventory; ichki fayllar kengaytirilmagan
└── ✅ vocabjp_backup.sql — 9590513 bayt metadata
```

Semantik batafsil: [umumiy tuzilma](EDUJP_STRUCTURE_2026_10_07.md), [backend](EDUJP_BACKEND_AUDIT_2026_10_07.md), [baza](EDUJP_DATABASE_AUDIT_2026_10_07.md), [klientlar](EDUJP_CLIENTS_AUDIT_2026_10_07.md).
