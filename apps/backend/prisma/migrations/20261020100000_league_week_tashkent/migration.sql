-- League weeks move from Monday 00:00 UTC to Monday 00:00 Tashkent (UTC+5).
-- Existing week keys shift back five hours so this week's points stay in one
-- row and the reset job still recognises weeks it has already processed.
-- Only rows still on the old UTC-midnight grid are touched, so the migration
-- cannot shift anything twice.
UPDATE "weekly_stats"
SET "start_date" = "start_date" - INTERVAL '5 hours',
    "end_date" = "end_date" - INTERVAL '5 hours'
WHERE "start_date" = date_trunc('day', "start_date");

UPDATE "league_logs"
SET "week_start" = "week_start" - INTERVAL '5 hours'
WHERE "week_start" = date_trunc('day', "week_start");
