-- JLPT is the only source of coins. Persist the awarded amount on the attempt
-- so finish retries and result pages can report the exact same reward.
ALTER TABLE "jlpt_attempts"
ADD COLUMN "coins_earned" INTEGER NOT NULL DEFAULT 0;

-- A learner's own cards have the same study status as official cards. Existing
-- personal cards become saved cards, and every saved card gets an SRS row.
INSERT INTO "saved_words" ("user_id", "word_id", "saved_at")
SELECT "author_id", "id", NOW()
FROM "words"
WHERE "is_user_created" = TRUE
  AND "author_id" IS NOT NULL
ON CONFLICT ("user_id", "word_id") DO NOTHING;

INSERT INTO "user_word_progress" (
  "user_id", "word_id", "xp", "level", "next_review_date"
)
SELECT "user_id", "word_id", 0, 1, NOW()
FROM "saved_words"
ON CONFLICT ("user_id", "word_id") DO NOTHING;
