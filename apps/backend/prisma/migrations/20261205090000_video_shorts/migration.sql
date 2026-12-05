-- Video Shorts: YouTube / R2 / Bunny clips with timed lines, tappable words,
-- a quiz question and per-learner progress. Video files are not stored here.
CREATE TABLE "short_videos" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "jlpt_level" TEXT,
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
    "shadowing" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "short_lines_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "short_line_words" (
    "id" TEXT NOT NULL,
    "line_id" TEXT NOT NULL,
    "word_id" TEXT NOT NULL,
    "surface" TEXT NOT NULL,
    "char_start" INTEGER NOT NULL,
    "char_end" INTEGER NOT NULL,

    CONSTRAINT "short_line_words_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "short_questions" (
    "id" TEXT NOT NULL,
    "short_id" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "choices" TEXT[],
    "correct_idx" INTEGER NOT NULL,

    CONSTRAINT "short_questions_pkey" PRIMARY KEY ("id")
);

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

CREATE UNIQUE INDEX "short_videos_provider_external_id_start_sec_key" ON "short_videos"("provider", "external_id", "start_sec");
CREATE INDEX "short_videos_status_format_published_at_idx" ON "short_videos"("status", "format", "published_at");
CREATE UNIQUE INDEX "short_lines_short_id_idx_key" ON "short_lines"("short_id", "idx");
CREATE INDEX "short_line_words_line_id_idx" ON "short_line_words"("line_id");
CREATE INDEX "short_line_words_word_id_idx" ON "short_line_words"("word_id");
CREATE UNIQUE INDEX "short_questions_short_id_key" ON "short_questions"("short_id");
CREATE INDEX "short_progress_user_id_updated_at_idx" ON "short_progress"("user_id", "updated_at");
CREATE INDEX "short_progress_short_id_idx" ON "short_progress"("short_id");

ALTER TABLE "short_videos" ADD CONSTRAINT "short_videos_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "short_lines" ADD CONSTRAINT "short_lines_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "short_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "short_line_words" ADD CONSTRAINT "short_line_words_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "short_questions" ADD CONSTRAINT "short_questions_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "short_progress" ADD CONSTRAINT "short_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "short_progress" ADD CONSTRAINT "short_progress_short_id_fkey" FOREIGN KEY ("short_id") REFERENCES "short_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
