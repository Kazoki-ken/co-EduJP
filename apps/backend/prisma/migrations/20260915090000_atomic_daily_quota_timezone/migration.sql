-- Pin daily quota rollover to a profile timezone. Existing profiles stay NULL
-- until their next authenticated quota use, when the current client offset is
-- captured without changing an already-running quota day.
ALTER TABLE "profiles"
  ADD COLUMN IF NOT EXISTS "quota_timezone_offset" INTEGER;

DO $$ BEGIN
  ALTER TABLE "profiles"
    ADD CONSTRAINT "profiles_quota_timezone_offset_range"
    CHECK (
      "quota_timezone_offset" IS NULL
      OR "quota_timezone_offset" BETWEEN -840 AND 840
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
