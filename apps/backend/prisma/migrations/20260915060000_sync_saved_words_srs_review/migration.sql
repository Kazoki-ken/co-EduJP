-- Distinguish the unlimited SRS review flow from ordinary games.
ALTER TABLE "game_sessions"
ADD COLUMN "review_only" BOOLEAN NOT NULL DEFAULT false;

-- Put existing saved words into the new queue without overwriting history.
INSERT INTO "user_word_progress" (
  "user_id", "word_id", "xp", "level", "next_review_date"
)
SELECT "user_id", "word_id", 0, 1, "saved_at"
FROM "saved_words"
ON CONFLICT ("user_id", "word_id") DO NOTHING;
