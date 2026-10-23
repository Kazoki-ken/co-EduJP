ALTER TABLE "users" ADD COLUMN "google_profile_pending" BOOLEAN NOT NULL DEFAULT false;

-- Recover accounts that still have the exact legacy Google placeholder username.
UPDATE "users"
SET "google_profile_pending" = true
WHERE "google_id" IS NOT NULL
  AND "username" = 'user_' || LEFT("google_id", 8);
