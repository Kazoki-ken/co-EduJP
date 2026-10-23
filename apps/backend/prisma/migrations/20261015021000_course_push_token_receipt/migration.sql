BEGIN;
ALTER TABLE "course_notifications" ADD COLUMN "sent_token_hash" TEXT;
COMMIT;
