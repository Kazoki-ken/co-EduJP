-- The exam sweep job looks for ACTIVE attempts past their deadline.
CREATE INDEX "course_exam_attempts_state_deadline_at_idx" ON "course_exam_attempts"("state", "deadline_at");
