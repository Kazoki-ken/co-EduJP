-- The video course (learning-centre contract) is cancelled: drop every course table and type.
-- Production held no course rows when this was written.
DROP TABLE IF EXISTS "course_mixed_sessions" CASCADE;
DROP TABLE IF EXISTS "course_notifications" CASCADE;
DROP TABLE IF EXISTS "course_reminder_preferences" CASCADE;
DROP TABLE IF EXISTS "course_lesson_revisions" CASCADE;
DROP TABLE IF EXISTS "course_exam_attempts" CASCADE;
DROP TABLE IF EXISTS "course_lesson_progress" CASCADE;
DROP TABLE IF EXISTS "course_media_assets" CASCADE;
DROP TABLE IF EXISTS "course_enrollments" CASCADE;
DROP TABLE IF EXISTS "course_staff" CASCADE;
DROP TABLE IF EXISTS "course_audits" CASCADE;
DROP TABLE IF EXISTS "course_releases" CASCADE;
DROP TABLE IF EXISTS "course_lessons" CASCADE;
DROP TABLE IF EXISTS "course_chapters" CASCADE;
DROP TABLE IF EXISTS "courses" CASCADE;

DROP TYPE IF EXISTS "CourseAttemptState";
DROP TYPE IF EXISTS "CourseReviewState";
DROP TYPE IF EXISTS "CourseStaffRole";
