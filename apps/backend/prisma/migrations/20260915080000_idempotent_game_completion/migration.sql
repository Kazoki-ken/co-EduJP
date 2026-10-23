-- Keep the completed session response so network retries can return the exact
-- original result without applying rewards a second time.
ALTER TABLE "game_sessions" ADD COLUMN "result_json" JSONB;

-- Older deployments allowed more than one row for the same user and ISO week.
-- Merge their counters into the oldest row before enforcing the invariant.
WITH totals AS (
  SELECT
    "user_id",
    "start_date",
    MIN("id") AS "keep_id",
    MAX("end_date") AS "end_date",
    SUM("words_learned")::INTEGER AS "words_learned",
    SUM("games_played")::INTEGER AS "games_played",
    SUM("correct_answers")::INTEGER AS "correct_answers",
    SUM("total_questions")::INTEGER AS "total_questions",
    SUM("coins_earned")::INTEGER AS "coins_earned",
    SUM("xp_earned")::INTEGER AS "xp_earned",
    MIN("created_at") AS "created_at"
  FROM "weekly_stats"
  GROUP BY "user_id", "start_date"
)
UPDATE "weekly_stats" AS ws
SET
  "end_date" = totals."end_date",
  "words_learned" = totals."words_learned",
  "games_played" = totals."games_played",
  "correct_answers" = totals."correct_answers",
  "total_questions" = totals."total_questions",
  "coins_earned" = totals."coins_earned",
  "xp_earned" = totals."xp_earned",
  "created_at" = totals."created_at"
FROM totals
WHERE ws."id" = totals."keep_id";

WITH keepers AS (
  SELECT "user_id", "start_date", MIN("id") AS "keep_id"
  FROM "weekly_stats"
  GROUP BY "user_id", "start_date"
)
DELETE FROM "weekly_stats" AS ws
USING keepers
WHERE ws."user_id" = keepers."user_id"
  AND ws."start_date" = keepers."start_date"
  AND ws."id" <> keepers."keep_id";

DROP INDEX IF EXISTS "weekly_stats_user_id_start_date_idx";
CREATE UNIQUE INDEX "weekly_stats_user_id_start_date_key"
  ON "weekly_stats"("user_id", "start_date");
