BEGIN;

-- CreateEnum
CREATE TYPE "CourseStaffRole" AS ENUM ('OPERATOR', 'REVIEWER', 'OWNER');

-- CreateEnum
CREATE TYPE "CourseReviewState" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'RETURNED');

-- CreateEnum
CREATE TYPE "CourseAttemptState" AS ENUM ('ACTIVE', 'PASSED', 'FAILED', 'INTERRUPTED');

-- CreateTable
CREATE TABLE "courses" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "require_word_level_2" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),
    "release_version" INTEGER NOT NULL DEFAULT 0,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_chapters" (
    "id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,

    CONSTRAINT "course_chapters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_lessons" (
    "id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "chapter_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "draft" JSONB NOT NULL,
    "draft_version" INTEGER NOT NULL DEFAULT 1,
    "review_state" "CourseReviewState" NOT NULL DEFAULT 'DRAFT',
    "last_editor_id" TEXT,
    "approved_hash" TEXT,
    "published" JSONB,
    "published_version" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_staff" (
    "course_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "CourseStaffRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_staff_pkey" PRIMARY KEY ("course_id","user_id")
);

-- CreateTable
CREATE TABLE "course_enrollments" (
    "course_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "source" TEXT NOT NULL,
    "external_id" TEXT,

    CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("course_id","user_id")
);

-- CreateTable
CREATE TABLE "course_lesson_progress" (
    "lesson_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "unlocked_at" TIMESTAMP(3),
    "vocabulary_at" TIMESTAMP(3),
    "grammar_at" TIMESTAMP(3),
    "examples_at" TIMESTAMP(3),
    "exam_at" TIMESTAMP(3),
    "playback" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "course_lesson_progress_pkey" PRIMARY KEY ("lesson_id","user_id")
);

-- CreateTable
CREATE TABLE "course_media_assets" (
    "id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "duration_seconds" DOUBLE PRECISION,
    "storage_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_exam_attempts" (
    "id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "state" "CourseAttemptState" NOT NULL DEFAULT 'ACTIVE',
    "number" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '{}',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline_at" TIMESTAMP(3) NOT NULL,
    "heartbeat_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),
    "correct" INTEGER,
    "total" INTEGER,
    "reason" TEXT,

    CONSTRAINT "course_exam_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_audits" (
    "id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "actor_id" TEXT,
    "action" TEXT NOT NULL,
    "target_id" TEXT,
    "reason" TEXT NOT NULL,
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_audits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "courses_slug_key" ON "courses"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "course_chapters_course_id_position_key" ON "course_chapters"("course_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "course_lessons_course_id_position_key" ON "course_lessons"("course_id", "position");

-- CreateIndex
CREATE INDEX "course_staff_user_id_idx" ON "course_staff"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_enrollments_external_id_key" ON "course_enrollments"("external_id");

-- CreateIndex
CREATE INDEX "course_enrollments_user_id_expires_at_idx" ON "course_enrollments"("user_id", "expires_at");

-- CreateIndex
CREATE INDEX "course_lesson_progress_user_id_idx" ON "course_lesson_progress"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_media_assets_provider_id_key" ON "course_media_assets"("provider_id");

-- CreateIndex
CREATE INDEX "course_media_assets_course_id_status_idx" ON "course_media_assets"("course_id", "status");

-- CreateIndex
CREATE INDEX "course_exam_attempts_lesson_id_user_id_finished_at_idx" ON "course_exam_attempts"("lesson_id", "user_id", "finished_at");

-- CreateIndex
CREATE INDEX "course_audits_course_id_created_at_idx" ON "course_audits"("course_id", "created_at");

-- AddForeignKey
ALTER TABLE "course_chapters" ADD CONSTRAINT "course_chapters_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lessons_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lessons_chapter_id_fkey" FOREIGN KEY ("chapter_id") REFERENCES "course_chapters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_staff" ADD CONSTRAINT "course_staff_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_staff" ADD CONSTRAINT "course_staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_lesson_progress" ADD CONSTRAINT "course_lesson_progress_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "course_lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_lesson_progress" ADD CONSTRAINT "course_lesson_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_media_assets" ADD CONSTRAINT "course_media_assets_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_exam_attempts" ADD CONSTRAINT "course_exam_attempts_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "course_lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_exam_attempts" ADD CONSTRAINT "course_exam_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_audits" ADD CONSTRAINT "course_audits_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_audits" ADD CONSTRAINT "course_audits_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Only one active exam per learner/lesson, even under concurrent start requests.
CREATE UNIQUE INDEX "course_exam_one_active_idx" ON "course_exam_attempts"("lesson_id", "user_id") WHERE "state" = 'ACTIVE';
ALTER TABLE "course_exam_attempts" ADD CONSTRAINT "course_exam_number_positive" CHECK ("number" > 0);
ALTER TABLE "course_chapters" ADD CONSTRAINT "course_chapter_position_positive" CHECK ("position" > 0);
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lesson_position_positive" CHECK ("position" > 0);
ALTER TABLE "course_media_assets" ADD CONSTRAINT "course_video_duration_positive" CHECK ("duration_seconds" IS NULL OR "duration_seconds" > 0);

COMMIT;
