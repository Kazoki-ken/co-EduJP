-- Darslar: shorts, long videos and podcasts with timed lines, tappable words,
-- word candidates waiting for review, questions, saves and banners.
-- Media files are not stored here (YouTube / Cloudflare R2).
-- CreateTable
CREATE TABLE "short_videos" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'YOUTUBE',
    "external_id" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL DEFAULT 'EASY',
    "topic" TEXT,
    "start_sec" INTEGER,
    "end_sec" INTEGER,
    "duration_sec" INTEGER NOT NULL DEFAULT 0,
    "channel_name" TEXT,
    "thumbnail_url" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "broken_reason" TEXT,
    "checked_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_lines" (
    "id" TEXT NOT NULL,
    "short_id" TEXT NOT NULL,
    "idx" INTEGER NOT NULL,
    "start_ms" INTEGER NOT NULL,
    "end_ms" INTEGER NOT NULL,
    "jp" TEXT NOT NULL,
    "kana" TEXT NOT NULL,
    "romaji" TEXT,
    "uz" TEXT NOT NULL,
    "furigana" JSONB,
    "grammar" TEXT,
    "shadowing" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "short_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_line_words" (
    "id" TEXT NOT NULL,
    "line_id" TEXT NOT NULL,
    "word_id" TEXT,
    "candidate_id" TEXT,
    "surface" TEXT NOT NULL,
    "char_start" INTEGER NOT NULL,
    "char_end" INTEGER NOT NULL,
    "form_note" TEXT,

    CONSTRAINT "short_line_words_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "word_candidates" (
    "id" TEXT NOT NULL,
    "japanese_word" TEXT NOT NULL,
    "hiragana" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "short_id" TEXT,
    "word_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "word_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_questions" (
    "id" TEXT NOT NULL,
    "short_id" TEXT NOT NULL,
    "idx" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "choices" TEXT[],
    "correct_idx" INTEGER NOT NULL,
    "line_idx" INTEGER,

    CONSTRAINT "short_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "short_progress" (
    "user_id" TEXT NOT NULL,
    "short_id" TEXT NOT NULL,
    "watched_ms" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "liked" BOOLEAN NOT NULL DEFAULT false,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "best_speak_score" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_progress_pkey" PRIMARY KEY ("user_id","short_id")
);

-- CreateTable
CREATE TABLE "short_word_saves" (
    "user_id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "short_id" TEXT,
    "line_id" TEXT,
    "saved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "short_word_saves_pkey" PRIMARY KEY ("user_id","word_id")
);

-- CreateTable
CREATE TABLE "short_banners" (
    "id" TEXT NOT NULL,
    "eyebrow" TEXT,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "image_url" TEXT,
    "short_id" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "short_banners_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "short_videos_status_format_published_at_idx" ON "short_videos"("status", "format", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "short_videos_provider_external_id_start_sec_key" ON "short_videos"("provider", "external_id", "start_sec");

-- CreateIndex
CREATE UNIQUE INDEX "short_lines_short_id_idx_key" ON "short_lines"("short_id", "idx");

-- CreateIndex
CREATE INDEX "short_line_words_line_id_idx" ON "short_line_words"("line_id");

-- CreateIndex
CREATE INDEX "short_line_words_word_id_idx" ON "short_line_words"("word_id");

-- CreateIndex
CREATE INDEX "short_line_words_candidate_id_idx" ON "short_line_words"("candidate_id");

-- CreateIndex
CREATE INDEX "word_candidates_status_created_at_idx" ON "word_candidates"("status", "created_at");

-- CreateIndex
CREATE INDEX "word_candidates_japanese_word_hiragana_idx" ON "word_candidates"("japanese_word", "hiragana");

-- CreateIndex
CREATE UNIQUE INDEX "short_questions_short_id_idx_key" ON "short_questions"("short_id", "idx");

-- CreateIndex
CREATE INDEX "short_progress_user_id_updated_at_idx" ON "short_progress"("user_id", "updated_at");

-- CreateIndex
CREATE INDEX "short_progress_short_id_idx" ON "short_progress"("short_id");

-- CreateIndex
CREATE INDEX "short_word_saves_user_id_saved_at_idx" ON "short_word_saves"("user_id", "saved_at");

-- CreateIndex
CREATE INDEX "short_banners_active_sort_order_idx" ON "short_banners"("active", "sort_order");

-- AddForeignKey
ALTER TABLE "short_videos" ADD CONSTRAINT "short_videos_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_lines" ADD CONSTRAINT "short_lines_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "short_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "word_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_candidates" ADD CONSTRAINT "word_candidates_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_candidates" ADD CONSTRAINT "word_candidates_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_questions" ADD CONSTRAINT "short_questions_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_progress" ADD CONSTRAINT "short_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_progress" ADD CONSTRAINT "short_progress_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_word_saves" ADD CONSTRAINT "short_word_saves_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_word_saves" ADD CONSTRAINT "short_word_saves_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_word_saves" ADD CONSTRAINT "short_word_saves_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_word_saves" ADD CONSTRAINT "short_word_saves_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "short_lines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "short_banners" ADD CONSTRAINT "short_banners_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- A tappable word points at exactly one thing: a dictionary word or a candidate.
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_one_target"
  CHECK (("word_id" IS NOT NULL) <> ("candidate_id" IS NOT NULL));
