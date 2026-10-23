ALTER TABLE "profiles"
ADD COLUMN "learning_goal" TEXT,
ADD COLUMN "learning_level" TEXT,
ADD COLUMN "daily_learning_minutes" INTEGER,
ADD COLUMN "learning_blocker" TEXT,
ADD COLUMN "learning_styles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "referral_source" TEXT,
ADD COLUMN "onboarding_completed_at" TIMESTAMP(3),
ADD COLUMN "first_lesson_completed_at" TIMESTAMP(3);

CREATE INDEX "profiles_onboarding_completed_at_idx"
ON "profiles"("onboarding_completed_at");
