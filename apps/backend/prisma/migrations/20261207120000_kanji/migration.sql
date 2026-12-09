-- CreateTable
CREATE TABLE "kanji_categories" (
    "id" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "kanji_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kanji" (
    "char" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "meaning" TEXT NOT NULL,
    "onyomi" TEXT NOT NULL,
    "kunyomi" TEXT NOT NULL,
    "romaji" TEXT NOT NULL,
    "stroke_count" INTEGER NOT NULL,
    "note" TEXT,
    "parts" JSONB NOT NULL DEFAULT '[]',
    "examples" JSONB NOT NULL DEFAULT '[]',
    "strokes" JSONB NOT NULL,

    CONSTRAINT "kanji_pkey" PRIMARY KEY ("char")
);

-- CreateTable
CREATE TABLE "user_kanji_progress" (
    "user_id" TEXT NOT NULL,
    "kanji_char" TEXT NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "next_review_date" TIMESTAMP(3),
    "last_reviewed_at" TIMESTAMP(3),
    "guided_done" BOOLEAN NOT NULL DEFAULT false,
    "recall_done" BOOLEAN NOT NULL DEFAULT false,
    "learned_at" TIMESTAMP(3),

    CONSTRAINT "user_kanji_progress_pkey" PRIMARY KEY ("user_id","kanji_char")
);

-- CreateTable
CREATE TABLE "saved_kanji" (
    "user_id" TEXT NOT NULL,
    "kanji_char" TEXT NOT NULL,
    "saved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_kanji_pkey" PRIMARY KEY ("user_id","kanji_char")
);

-- CreateIndex
CREATE INDEX "kanji_categories_level_order_idx" ON "kanji_categories"("level", "order");

-- CreateIndex
CREATE UNIQUE INDEX "kanji_categories_level_slug_key" ON "kanji_categories"("level", "slug");

-- CreateIndex
CREATE INDEX "kanji_level_category_id_order_idx" ON "kanji"("level", "category_id", "order");

-- CreateIndex
CREATE INDEX "user_kanji_progress_user_id_next_review_date_idx" ON "user_kanji_progress"("user_id", "next_review_date");

-- CreateIndex
CREATE INDEX "saved_kanji_user_id_saved_at_idx" ON "saved_kanji"("user_id", "saved_at");

-- AddForeignKey
ALTER TABLE "kanji" ADD CONSTRAINT "kanji_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "kanji_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_kanji_progress" ADD CONSTRAINT "user_kanji_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_kanji_progress" ADD CONSTRAINT "user_kanji_progress_kanji_char_fkey" FOREIGN KEY ("kanji_char") REFERENCES "kanji"("char") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_kanji" ADD CONSTRAINT "saved_kanji_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_kanji" ADD CONSTRAINT "saved_kanji_kanji_char_fkey" FOREIGN KEY ("kanji_char") REFERENCES "kanji"("char") ON DELETE CASCADE ON UPDATE CASCADE;

