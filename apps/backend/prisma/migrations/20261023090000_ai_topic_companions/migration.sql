-- AI topic companions: admin-written conversation cards (AiTopic), the
-- characters a learner picks to talk about them (AiCharacter) and liked cards.
-- Topic sessions reuse ai_sessions/ai_turns, so they share the Sensei token budget.

-- AlterTable
ALTER TABLE "ai_profiles" ADD COLUMN     "character_id" TEXT;

-- AlterTable
ALTER TABLE "ai_sessions" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'SENSEI',
ADD COLUMN     "topic_id" TEXT;

-- CreateTable
CREATE TABLE "ai_topics" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "prompt" TEXT NOT NULL,
    "image_url" TEXT,
    "color" TEXT NOT NULL DEFAULT '#7b78e0',
    "language" TEXT NOT NULL DEFAULT 'ja',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_characters" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "prompt" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#7b78e0',
    "tts_voice" TEXT NOT NULL DEFAULT 'Kore',
    "tts_style" TEXT NOT NULL DEFAULT 'Warm, natural and clear, with brief pauses.',
    "ja_voice" TEXT NOT NULL DEFAULT 'ja-JP-NanamiNeural',
    "uz_voice" TEXT NOT NULL DEFAULT 'uz-UZ-MadinaNeural',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_topic_favorites" (
    "user_id" TEXT NOT NULL,
    "topic_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_topic_favorites_pkey" PRIMARY KEY ("user_id","topic_id")
);

-- CreateIndex
CREATE INDEX "ai_topics_enabled_sort_order_idx" ON "ai_topics"("enabled", "sort_order");

-- CreateIndex
CREATE INDEX "ai_topic_favorites_topic_id_idx" ON "ai_topic_favorites"("topic_id");

-- CreateIndex
CREATE INDEX "ai_sessions_topic_id_idx" ON "ai_sessions"("topic_id");

-- AddForeignKey
ALTER TABLE "ai_profiles" ADD CONSTRAINT "ai_profiles_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "ai_characters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "ai_topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_topic_favorites" ADD CONSTRAINT "ai_topic_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_topic_favorites" ADD CONSTRAINT "ai_topic_favorites_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "ai_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Starting characters. Admins edit or replace them in the admin panel.
INSERT INTO "ai_characters" ("id", "name", "description", "prompt", "color", "tts_voice", "tts_style", "ja_voice", "uz_voice", "sort_order", "updated_at") VALUES
('char-friendly', 'Do‘stona', 'Iliq, quvnoq va qo‘llab-quvvatlaydigan do‘st.', 'A warm, cheerful friend. Curious about the learner''s life and opinions, shares small personal-feeling stories, praises effort and keeps the mood light.', '#f2b84b', 'Kore', 'A warm, friendly young woman. Natural, relaxed pace with a smile in the voice.', 'ja-JP-NanamiNeural', 'uz-UZ-MadinaNeural', 0, CURRENT_TIMESTAMP),
('char-joker', 'Hazilkash', 'Hazil, kinoya va kutilmagan savollar.', 'A playful joker. Teases lightly, makes witty remarks and silly comparisons, but always kind. Turns the topic into fun stories and surprising questions.', '#ef6c57', 'Puck', 'A playful, upbeat young man. Lively rhythm, light comedic timing.', 'ja-JP-KeitaNeural', 'uz-UZ-SardorNeural', 1, CURRENT_TIMESTAMP),
('char-wise', 'Donishmand', 'Vazmin, chuqur fikrli va tinglovchi.', 'A calm, thoughtful elder. Speaks slowly and kindly, shares wisdom and gentle life lessons, asks reflective questions and listens carefully.', '#7b78e0', 'Charon', 'A calm, wise older man. Slow, warm, thoughtful delivery with pauses.', 'ja-JP-KeitaNeural', 'uz-UZ-SardorNeural', 2, CURRENT_TIMESTAMP),
('char-curious', 'Qiziquvchan', 'Energiyaga to‘la, ko‘p savol beradi.', 'An energetic, endlessly curious companion. Reacts with enthusiasm, asks lots of short questions and pushes the learner to say more about their ideas.', '#4fb38a', 'Aoede', 'An energetic, curious young woman. Bright and fast, but clearly articulated.', 'ja-JP-NanamiNeural', 'uz-UZ-MadinaNeural', 3, CURRENT_TIMESTAMP),
('char-expert', 'Ekspert', 'Aniq faktlar, qisqa va jiddiy izohlar.', 'A serious, knowledgeable expert. Gives accurate facts and clear explanations about the topic, keeps answers short and structured, asks the learner''s opinion.', '#5b8def', 'Fenrir', 'A confident, professional male expert. Clear, steady and precise.', 'ja-JP-KeitaNeural', 'uz-UZ-SardorNeural', 4, CURRENT_TIMESTAMP);
