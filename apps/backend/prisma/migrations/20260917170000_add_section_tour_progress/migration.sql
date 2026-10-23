ALTER TABLE "profiles"
ADD COLUMN "section_tours_completed" JSONB NOT NULL DEFAULT '{}'::jsonb;
