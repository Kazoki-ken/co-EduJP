-- Keep one idempotency record per processed league week.
-- If an older deployment wrote duplicates, retain the earliest record.
DELETE FROM "league_logs" AS newer
USING "league_logs" AS older
WHERE newer."week_start" = older."week_start"
  AND (newer."processed_at", newer."id") > (older."processed_at", older."id");

CREATE UNIQUE INDEX "league_logs_week_start_key"
ON "league_logs"("week_start");
