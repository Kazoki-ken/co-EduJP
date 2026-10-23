BEGIN;

CREATE TABLE "course_lesson_revisions" (
  "id" TEXT NOT NULL,
  "course_id" TEXT NOT NULL,
  "lesson_id" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "content" JSONB NOT NULL,
  "review_state" "CourseReviewState" NOT NULL,
  "editor_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "course_lesson_revisions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "course_lesson_revisions_lesson_id_version_key" ON "course_lesson_revisions"("lesson_id", "version");
CREATE INDEX "course_lesson_revisions_course_id_created_at_idx" ON "course_lesson_revisions"("course_id", "created_at");
ALTER TABLE "course_lesson_revisions" ADD CONSTRAINT "course_lesson_revisions_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "course_lesson_revisions" ADD CONSTRAINT "course_lesson_revisions_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "course_lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
