BEGIN;

CREATE TABLE "course_reminder_preferences" (
  "course_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "minute_of_day" INTEGER NOT NULL DEFAULT 1140,
  "time_zone" TEXT NOT NULL DEFAULT 'Asia/Tashkent',
  "expo_token" TEXT,
  "login_session_id" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "course_reminder_preferences_pkey" PRIMARY KEY ("course_id", "user_id")
);
CREATE INDEX "course_reminder_preferences_enabled_minute_of_day_idx" ON "course_reminder_preferences"("enabled", "minute_of_day");
ALTER TABLE "course_reminder_preferences" ADD CONSTRAINT "course_reminder_preferences_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "course_reminder_preferences" ADD CONSTRAINT "course_reminder_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "course_notifications" (
  "id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "dedupe_key" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "retry_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "sent_at" TIMESTAMP(3),
  "error_code" TEXT,
  "provider_ticket_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "course_notifications_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "course_notifications_course_id_user_id_kind_dedupe_key_key" ON "course_notifications"("course_id", "user_id", "kind", "dedupe_key");
CREATE INDEX "course_notifications_state_retry_at_idx" ON "course_notifications"("state", "retry_at");
ALTER TABLE "course_notifications" ADD CONSTRAINT "course_notifications_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "course_notifications" ADD CONSTRAINT "course_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
